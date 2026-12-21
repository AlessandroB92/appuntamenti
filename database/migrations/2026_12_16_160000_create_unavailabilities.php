<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('unavailabilities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained()->cascadeOnDelete();
            $table->foreignId('operator_id')->nullable()->constrained('users')->cascadeOnDelete();
            $table->date('first_day');
            $table->date('last_day');
            $table->time('starts')->nullable();
            $table->time('ends')->nullable();
            $table->string('reason', 100);
            $table->string('holiday', 10)->nullable();
            $table->unique(['company_id', 'holiday']);
            $table->index(['company_id', 'last_day']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('unavailabilities');
    }
};
