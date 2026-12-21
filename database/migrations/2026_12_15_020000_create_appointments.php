<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('appointments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained()->restrictOnDelete();
            $table->foreignId('operator_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('service_id')->constrained()->restrictOnDelete();
            $table->foreignId('location_id')->constrained()->restrictOnDelete();
            $table->string('customer', 150);
            $table->string('phone', 40)->nullable();
            $table->date('day');
            $table->time('starts');
            $table->time('ends');
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();
            $table->index(['company_id', 'day']);
            $table->index(['operator_id', 'day']);
        });

        if (DB::getDriverName() === 'pgsql') {
            // Half-open ranges allow consecutive appointments without requiring btree_gist.
            DB::statement("ALTER TABLE appointments ADD CONSTRAINT appointments_no_overlap
                EXCLUDE USING gist (int8range(operator_id, operator_id, '[]') WITH &&,
                    tsrange(day + starts, day + ends, '[)') WITH &&)
                WHERE (cancelled_at IS NULL)");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('appointments');
    }
};
