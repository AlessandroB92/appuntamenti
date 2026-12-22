<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->string('trade_name', 150)->nullable();
            $table->string('vat_number', 11)->nullable()->unique();
            $table->string('tax_code', 16)->nullable()->unique();
            $table->string('sdi_code', 7)->nullable();
            $table->string('pec')->nullable();
            $table->string('website')->nullable();
            $table->string('address')->nullable();
            $table->string('street_number', 20)->nullable();
            $table->string('postal_code', 5)->nullable();
            $table->string('city', 100)->nullable();
            $table->string('province', 2)->nullable();
            $table->char('country_code', 2)->default('IT');
        });
        Schema::table('users', function (Blueprint $table) {
            $table->softDeletes();
            $table->index(['company_id', 'role', 'deleted_at']);
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['company_id', 'role', 'deleted_at']);
            $table->dropSoftDeletes();
        });
        Schema::table('companies', function (Blueprint $table) {
            $table->dropUnique(['vat_number']);
            $table->dropUnique(['tax_code']);
            $table->dropColumn(['trade_name', 'vat_number', 'tax_code', 'sdi_code', 'pec', 'website', 'address', 'street_number', 'postal_code', 'city', 'province', 'country_code']);
        });
    }
};
