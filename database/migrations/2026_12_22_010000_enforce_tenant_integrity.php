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

        // PostgreSQL enforces tenant consistency even for direct SQL writes.
        DB::statement('ALTER TABLE locations ADD CONSTRAINT locations_tenant_key UNIQUE (company_id, id)');
        DB::statement('ALTER TABLE services ADD CONSTRAINT services_tenant_key UNIQUE (company_id, id)');
        DB::statement('ALTER TABLE users ADD CONSTRAINT users_tenant_key UNIQUE (company_id, id)');
        DB::statement('ALTER TABLE chat_messages ADD CONSTRAINT messages_tenant_key UNIQUE (company_id, id)');
        DB::statement('ALTER TABLE services ADD CONSTRAINT services_location_tenant_fk FOREIGN KEY (company_id, location_id) REFERENCES locations (company_id, id)');
        DB::statement('ALTER TABLE appointments ADD CONSTRAINT appointments_operator_tenant_fk FOREIGN KEY (company_id, operator_id) REFERENCES users (company_id, id)');
        DB::statement('ALTER TABLE appointments ADD CONSTRAINT appointments_service_tenant_fk FOREIGN KEY (company_id, service_id) REFERENCES services (company_id, id)');
        DB::statement('ALTER TABLE appointments ADD CONSTRAINT appointments_location_tenant_fk FOREIGN KEY (company_id, location_id) REFERENCES locations (company_id, id)');
        DB::statement('ALTER TABLE unavailabilities ADD CONSTRAINT blocks_operator_tenant_fk FOREIGN KEY (company_id, operator_id) REFERENCES users (company_id, id)');
        DB::statement('ALTER TABLE chat_reads ADD CONSTRAINT reads_message_tenant_fk FOREIGN KEY (company_id, last_id) REFERENCES chat_messages (company_id, id) ON DELETE CASCADE');
        DB::statement("ALTER TABLE users ADD CONSTRAINT users_valid_role CHECK (role IN ('super_admin','company_admin','operator') AND (role <> 'super_admin' OR company_id IS NULL))");
        DB::statement('ALTER TABLE services ADD CONSTRAINT services_valid_duration CHECK (duration_minutes BETWEEN 5 AND 480)');
        DB::statement('ALTER TABLE appointments ADD CONSTRAINT appointments_valid_times CHECK (ends > starts)');
        DB::statement('ALTER TABLE unavailabilities ADD CONSTRAINT blocks_valid_times CHECK (last_day >= first_day AND ((starts IS NULL AND ends IS NULL) OR (starts IS NOT NULL AND ends IS NOT NULL AND ends > starts)))');

        DB::unprepared("CREATE FUNCTION check_service_user_tenant() RETURNS trigger LANGUAGE plpgsql AS \$\$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM services s JOIN users u ON u.company_id = s.company_id
                    WHERE s.id = NEW.service_id AND u.id = NEW.user_id AND u.role = 'operator' AND u.deleted_at IS NULL) THEN
                    RAISE EXCEPTION 'Invalid operator/service association' USING ERRCODE = '23514';
                END IF;
                RETURN NEW;
            END;
        \$\$");
        DB::statement('CREATE TRIGGER service_user_tenant_guard BEFORE INSERT OR UPDATE ON service_user FOR EACH ROW EXECUTE FUNCTION check_service_user_tenant()');
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('DROP TRIGGER service_user_tenant_guard ON service_user');
        DB::statement('DROP FUNCTION check_service_user_tenant()');
        DB::statement('ALTER TABLE chat_reads DROP CONSTRAINT reads_message_tenant_fk');
        DB::statement('ALTER TABLE unavailabilities DROP CONSTRAINT blocks_operator_tenant_fk, DROP CONSTRAINT blocks_valid_times');
        DB::statement('ALTER TABLE appointments DROP CONSTRAINT appointments_operator_tenant_fk, DROP CONSTRAINT appointments_service_tenant_fk, DROP CONSTRAINT appointments_location_tenant_fk, DROP CONSTRAINT appointments_valid_times');
        DB::statement('ALTER TABLE services DROP CONSTRAINT services_location_tenant_fk, DROP CONSTRAINT services_valid_duration, DROP CONSTRAINT services_tenant_key');
        DB::statement('ALTER TABLE users DROP CONSTRAINT users_tenant_key, DROP CONSTRAINT users_valid_role');
        DB::statement('ALTER TABLE locations DROP CONSTRAINT locations_tenant_key');
        DB::statement('ALTER TABLE chat_messages DROP CONSTRAINT messages_tenant_key');
    }
};
