<?php

namespace App\Services;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class UserLifecycle
{
    public function archive(User $user): void
    {
        DB::transaction(function () use ($user) {
            $current = User::lockForUpdate()->findOrFail($user->id);
            abort_if($current->isSuperAdmin(), 403);
            $now = CarbonImmutable::now(Availability::ZONE);
            if (DB::table('appointments')->where('operator_id', $current->id)
                ->whereNull('cancelled_at')->whereNull('outcome')
                ->where(fn ($query) => $query->where('day', '>', $now->toDateString())
                    ->orWhere(fn ($today) => $today->where('day', $now->toDateString())->where('ends', '>', $now->format('H:i:s'))))
                ->exists()) {
                throw ValidationException::withMessages(['archive' => 'Sposta o annulla gli appuntamenti in programma prima di eliminare questo operatore.']);
            }

            // Invalidate existing login sessions and remember-me cookies.
            $current->setRememberToken(Str::random(60));
            $current->save();
            $current->delete();
            DB::table('sessions')->where('user_id', $current->id)->delete();
            Password::broker()->deleteToken($current);
            Cache::forget("chat:online:{$current->company_id}:{$current->id}");
        });
    }
}
