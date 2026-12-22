<?php

namespace Database\Seeders;

use App\Models\Company;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            return;
        }

        $company = Company::firstOrCreate(['slug' => 'studio-demo'], [
            'name' => 'Studio Demo Srl',
            'trade_name' => 'Studio Demo',
            'email' => 'info@studio.example.test',
            'pec' => 'pec@studio.example.test',
            'address' => 'Via Esempio',
            'street_number' => '10',
            'city' => 'Palermo',
            'province' => 'PA',
            'postal_code' => '90100',
        ]);

        foreach (['company_admin' => 'admin', 'operator' => 'operatore'] as $role => $name) {
            User::withTrashed()->firstOrCreate(['email' => $name.'@studio.example.test'], [
                'name' => ucfirst($name).' Demo',
                'company_id' => $company->id,
                'role' => $role,
                'password' => Str::random(48),
            ]);
        }
    }
}
