<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('ALTER TABLE appointments ADD CONSTRAINT appointments_tenant_key UNIQUE (company_id, id)');
        DB::statement('ALTER TABLE chat_messages ADD CONSTRAINT messages_reply_tenant_fk FOREIGN KEY (company_id, reply_id) REFERENCES chat_messages (company_id, id)');
        DB::statement('ALTER TABLE chat_messages ADD CONSTRAINT messages_appointment_tenant_fk FOREIGN KEY (company_id, appointment_id) REFERENCES appointments (company_id, id)');
        DB::statement('ALTER TABLE chat_messages ADD CONSTRAINT messages_recipient_tenant_fk FOREIGN KEY (company_id, recipient_id) REFERENCES users (company_id, id)');
        DB::unprepared(<<<'SQL'
            CREATE FUNCTION check_chat_sender_tenant() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM users
                    WHERE id = NEW.sender_id AND (company_id = NEW.company_id
                        OR (role = 'super_admin' AND NEW.recipient_id IS NULL))) THEN
                    RAISE EXCEPTION 'Invalid chat sender tenant' USING ERRCODE = '23514';
                END IF;
                RETURN NEW;
            END;
            $$;
            CREATE TRIGGER chat_sender_tenant_guard BEFORE INSERT OR UPDATE OF company_id, sender_id, recipient_id
                ON chat_messages FOR EACH ROW EXECUTE FUNCTION check_chat_sender_tenant();
            SQL);
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('DROP TRIGGER chat_sender_tenant_guard ON chat_messages');
        DB::statement('DROP FUNCTION check_chat_sender_tenant()');
        DB::statement('ALTER TABLE chat_messages DROP CONSTRAINT messages_reply_tenant_fk, DROP CONSTRAINT messages_appointment_tenant_fk, DROP CONSTRAINT messages_recipient_tenant_fk');
        DB::statement('ALTER TABLE appointments DROP CONSTRAINT appointments_tenant_key');
    }
};
