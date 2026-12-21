<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OpeningHoursTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    public function test_admin_receives_a_monday_first_list_even_for_out_of_order_stored_days(): void
    {
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio']);
        $week = array_fill(0, 5, [['start' => '09:00', 'end' => '18:00']]);
        $week[2] = [['start' => '08:00', 'end' => '12:00'], ['start' => '14:00', 'end' => '17:00']];
        $week[5] = [];
        $week[6] = [];
        $company->opening_hours = [5 => [], 6 => []] + $week;
        $company->save();
        $url = route('admin.companies.hours', $company);
        $this->actingAs(User::factory()->create(['role' => 'company_admin', 'company_id' => $company->id]));
        $response = $this->get($url)->assertOk();
        $this->assertSame('admin/hours', $response->inertiaPage()['component']);
        $this->assertSame($week, $response->inertiaProps('week'));

        $this->actingAs(User::factory()->create(['role' => 'super_admin']));
        $this->assertSame($week, $this->get($url)->assertOk()->inertiaProps('week'));
    }

    public function test_closed_days_stay_in_position_after_saving_and_reopening(): void
    {
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio']);
        $this->actingAs(User::factory()->create(['role' => 'company_admin', 'company_id' => $company->id]));
        $url = route('admin.companies.hours', $company);
        $week = array_fill(0, 7, []);
        $this->assertSame($week, $this->get($url)->assertOk()->inertiaProps('week'));
        $week[0] = [['start' => '08:30', 'end' => '13:00']];
        $week[4] = [['start' => '10:00', 'end' => '15:30']];
        $this->put($url, ['week' => $week])->assertSessionHasNoErrors()->assertRedirect($url);
        $this->assertSame($week, $company->refresh()->opening_hours);
        $this->assertSame($week, $this->get($url)->assertOk()->inertiaProps('week'));
    }
}
