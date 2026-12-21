<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->boolean('notify_customer')->default(true);
            $table->timestamp('reminder_queued_at')->nullable();
            $table->index(['reminder_queued_at', 'day']);
        });
    }

    public function down(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->dropIndex(['reminder_queued_at', 'day']);
            $table->dropColumn(['notify_customer', 'reminder_queued_at']);
        });
    }
};
