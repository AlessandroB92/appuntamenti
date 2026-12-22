<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class CompanyRegistryAndArchiveTest extends TestCase
{
    use RefreshDatabase;

    public function test_registry_create_update_and_duplicate_validation(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        $this->actingAs($admin);
        $data = ['name' => 'Studio Demo Srl', 'vat_number' => '12345678903', 'tax_code' => '12345678903', 'pec' => 'PEC@example.test', 'sdi_code' => 'abc1234', 'postal_code' => '00100', 'province' => 'rm', 'city' => 'Roma', 'address' => 'Via Demo', 'street_number' => '1'];
        $this->post('/admin/companies', $data)->assertSessionHasNoErrors();
        $company = Company::where('name', $data['name'])->sole();
        $this->assertEquals('ABC1234', $company->sdi_code);
        $this->assertEquals('pec@example.test', $company->pec);
        $this->assertEquals('00100', $company->postal_code);
        $this->post('/admin/companies', $data)->assertSessionHasErrors(['vat_number', 'tax_code']);
        $this->patch('/admin/companies/'.$company->id, [...$data, 'name' => 'Studio Nuovo'])->assertSessionHasNoErrors();
        $this->assertEquals('Studio Nuovo', $company->refresh()->name);
        $this->actingAs(User::factory()->create(['company_id' => $company->id, 'role' => 'company_admin']))
            ->patch('/admin/companies/'.$company->id, $data)->assertForbidden();
    }

    public function test_archive_and_restore_with_permission_checks(): void
    {
        $this->withoutVite();
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio']);
        $admin = User::factory()->create(['role' => 'super_admin']);
        $user = User::factory()->create(['company_id' => $company->id]);
        $path = '/admin/users/'.$user->id;
        DB::table('sessions')->insert(['id' => 'demo-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);
        $this->actingAs($user)->delete($path)->assertForbidden();
        $this->actingAs($admin)->delete('/admin/users/'.$admin->id)->assertForbidden();
        $this->delete($path)->assertSessionHasNoErrors();
        $this->assertSoftDeleted($user);
        $this->assertDatabaseMissing('sessions', ['id' => 'demo-session']);
        $this->assertNull(User::find($user->id));
        $this->get('/admin/users')->assertInertia(fn (AssertableInertia $page) => $page->where('profiles.total', 0));
        $this->get('/admin/users?status=deleted')->assertInertia(fn (AssertableInertia $page) => $page->where('profiles.total', 1)->where('profiles.data.0.id', $user->id));
        $this->patch($path.'/restore')->assertSessionHasNoErrors();
        $this->assertNotNull(User::find($user->id));
    }

    public function test_future_appointments_prevent_archive_and_history_is_preserved(): void
    {
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio']);
        $admin = User::factory()->create(['role' => 'super_admin']);
        $operator = User::factory()->create(['company_id' => $company->id]);
        $location = $company->locations()->create(['name' => 'Sede']);
        $service = $company->services()->create(['name' => 'Servizio', 'location_id' => $location->id, 'duration_minutes' => 30]);
        $operator->services()->attach($service);
        $id = DB::table('appointments')->insertGetId([
            'company_id' => $company->id, 'location_id' => $location->id, 'service_id' => $service->id,
            'operator_id' => $operator->id, 'customer' => 'Cliente', 'day' => '2099-01-01', 'starts' => '10:00', 'ends' => '10:30',
        ]);
        $path = '/admin/users/'.$operator->id;
        $this->actingAs($admin)->delete($path)->assertSessionHasErrors('archive');
        DB::table('appointments')->where('id', $id)->update(['cancelled_at' => now()]);
        $this->delete($path)->assertSessionHasNoErrors();
        $this->assertSoftDeleted($operator);
        $this->assertDatabaseHas('appointments', ['id' => $id, 'operator_id' => $operator->id]);
        $this->assertSame(0, $service->operators()->count());
        $this->patch($path.'/restore')->assertSessionHasNoErrors();
        $this->assertSame(1, $service->operators()->count());
    }

    public function test_demo_seeder_is_repeatable(): void
    {
        $this->seed();
        $this->seed();
        $this->assertDatabaseCount('companies', 1);
        $this->assertDatabaseCount('users', 2);
    }
}
