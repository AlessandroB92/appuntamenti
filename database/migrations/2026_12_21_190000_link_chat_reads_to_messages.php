<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement('
            DELETE FROM chat_reads WHERE NOT EXISTS (
                SELECT 1 FROM chat_messages m
                WHERE m.id = chat_reads.last_id AND m.company_id = chat_reads.company_id
                AND (
                    (chat_reads.peer = 0 AND m.recipient_id IS NULL)
                    OR (chat_reads.peer > 0 AND (
                        (m.sender_id = chat_reads.peer AND m.recipient_id = chat_reads.user_id)
                        OR (m.sender_id = chat_reads.user_id AND m.recipient_id = chat_reads.peer)
                    ))
                )
            )');
        Schema::table('chat_reads', function (Blueprint $table) {
            $table->foreign('last_id')->references('id')->on('chat_messages')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('chat_reads', fn (Blueprint $table) => $table->dropForeign(['last_id']));
    }
};
