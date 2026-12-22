<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Models\User;
use Illuminate\Support\Facades\Validator;
use Laravel\Fortify\Contracts\ResetsUserPasswords;

class ResetUserPassword implements ResetsUserPasswords
{
    use PasswordValidationRules;

    /**
     * Validate and reset the user's forgotten password.
     *
     * @param  array<string, string>  $input
     */
    public function reset(User $user, array $input): void
    {
        Validator::make($input, [
            'password' => $this->passwordRules(),
        ])->validate();

        // Fortify has already validated the single-use token for this email.
        if (($user->isCompanyAdmin() || $user->isOperator()) && ! $user->hasVerifiedEmail()) {
            $user->setAttribute('email_verified_at', now());
        }

        $user->forceFill([
            'password' => $input['password'],
        ])->save();
    }
}
