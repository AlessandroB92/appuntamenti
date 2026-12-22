<?php

namespace App\Http\Controllers\Admin;

use App\Concerns\ProfileValidationRules;
use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\User;
use App\Services\UserLifecycle;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class UserProfileController extends Controller
{
    use ProfileValidationRules;

    public function index(Request $request): Response
    {
        $search = Str::limit(trim((string) $request->string('q')), 255, '');
        $company = $request->integer('company');
        $role = $request->input('role');
        $role = in_array($role, ['operator', 'company_admin'], true) ? $role : '';

        $status = $request->input('status') === 'deleted' ? 'deleted' : 'active';

        $profiles = User::query()
            ->when($status === 'deleted', fn ($query) => $query->onlyTrashed())
            ->whereIn('role', ['company_admin', 'operator'])
            ->with('company:id,name')
            ->when($company, fn ($query) => $query->where('company_id', $company))
            ->when($role, fn ($query) => $query->where('role', $role))
            ->when($search !== '', fn ($query) => $query->where(fn ($match) => $match
                ->whereLike('name', "%{$search}%")->orWhereLike('email', "%{$search}%")))
            ->orderBy('name')->orderBy('id')
            ->paginate(12, ['id', 'company_id', 'name', 'email', 'role', 'email_verified_at', 'deleted_at'])
            ->withQueryString();

        return Inertia::render('admin/profiles', [
            'profiles' => $profiles,
            'companies' => Company::orderBy('name')->get(['id', 'name']),
            'filters' => ['q' => $search, 'company' => $company ? (string) $company : '', 'role' => $role, 'status' => $status],
            'success' => session('success'),
            'warning' => session('warning'),
        ]);
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        abort_unless($user->isCompanyAdmin() || $user->isOperator(), 403);

        if (is_string($request->input('email'))) {
            $request->merge(['email' => Str::lower(trim($request->input('email')))]);
        }

        $data = $request->validate([
            ...$this->profileRules($user->id),
            'role' => ['missing'],
            'company_id' => ['missing'],
            'password' => ['missing'],
            'email_verified_at' => ['missing'],
        ], [
            'email.unique' => 'Questo indirizzo è già associato a un altro account.',
            'email.email' => 'Inserisci un indirizzo email valido.',
            'required' => 'Compila questo campo.',
            'max' => 'Usa al massimo 255 caratteri.',
        ]);

        $user->fill($data);
        $changed = $user->isDirty('email');
        if ($changed) {
            $user->email_verified_at = null;
        }
        $user->save();

        if (! $changed) {
            return back()->with('success', 'Profilo aggiornato.');
        }

        try {
            $user->sendEmailVerificationNotification();
        } catch (\Exception $exception) {
            report($exception);

            return back()->with('warning', 'Profilo aggiornato, ma l’invio del link di verifica non è riuscito. L’utente può richiederlo dopo aver effettuato l’accesso con la nuova email.');
        }

        return back()->with('success', 'Profilo aggiornato. Link di verifica inviato a '.$user->email.'.');
    }

    public function destroy(User $user, UserLifecycle $lifecycle): RedirectResponse
    {
        abort_unless($user->isCompanyAdmin() || $user->isOperator(), 403);
        $lifecycle->archive($user);

        return back()->with('success', 'Utente eliminato. Puoi ripristinarlo dall’archivio.');
    }

    public function restore(User $user): RedirectResponse
    {
        abort_unless($user->isCompanyAdmin() || $user->isOperator(), 403);
        abort_unless($user->trashed(), 404);
        $user->restore();

        return back()->with('success', 'Utente ripristinato.');
    }
}
