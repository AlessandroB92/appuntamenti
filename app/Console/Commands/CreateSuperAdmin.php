<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;

class CreateSuperAdmin extends Command
{
    protected $signature = 'app:create-super-admin';

    protected $description = 'Create the first platform super administrator';

    public function handle(): int
    {
        if (User::where('role', 'super_admin')->exists()) {
            $this->error('Il super admin è già stato creato.');

            return self::FAILURE;
        }

        $name = $this->ask('Nome del super admin');
        $email = $this->ask('Email del super admin');
        $password = $this->secret('Password (minimo 8 caratteri)');
        $confirmation = $this->secret('Conferma password');

        if (! is_string($name) || trim($name) === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error('Inserisci un nome e un indirizzo email validi.');

            return self::FAILURE;
        }

        if (! is_string($password) || strlen($password) < 8 || $password !== $confirmation) {
            $this->error('Le password devono coincidere e contenere almeno 8 caratteri.');

            return self::FAILURE;
        }

        if (User::where('email', $email)->exists()) {
            $this->error('Esiste già un account con questa email.');

            return self::FAILURE;
        }

        User::create([
            'name' => trim($name),
            'email' => strtolower($email),
            'password' => Hash::make($password),
            'role' => 'super_admin',
            'company_id' => null,
        ]);

        $this->info('Super admin creato. Ora puoi accedere dalla pagina di login.');

        return self::SUCCESS;
    }
}
