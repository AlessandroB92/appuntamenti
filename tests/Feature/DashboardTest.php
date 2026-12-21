<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\User;
use Inertia\Testing\AssertableInertia;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_the_login_page()
    {
        $response = $this->get(route('dashboard'));
        $response->assertRedirect(route('login'));
    }

    public function test_super_admin_keeps_platform_dashboard()
    {
        $this->withoutVite();
        $user = User::factory()->create(['role' => 'super_admin']);
        $this->actingAs($user);

        $response = $this->get(route('dashboard'));
        $response->assertOk();
    }

    public function test_company_admin_lands_on_own_daily_calendar(): void
    {
        $this->withoutVite();
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio']);
        $other = Company::create(['name' => 'Altro', 'slug' => 'altro']);
        $this->actingAs(User::factory()->create(['role' => 'company_admin', 'company_id' => $company->id]));
        $calendar = route('calendar.index', $company);
        foreach (['/dashboard', '/azienda', route('admin.companies.show', $company)] as $entry) {
            $this->get($entry)->assertRedirect($calendar);
        }
        $this->get($calendar)->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->component('admin/calendar')->where('view', 'day')->where('company.id', $company->id)
            ->where('bookingPath', '/prenota/studio')->where('personal', false)->has('days', 1));
        $this->get($calendar.'?view=week')->assertInertia(fn (AssertableInertia $page) => $page->has('days', 7));
        $this->get(route('calendar.index', $other))->assertForbidden();
        $this->get(route('admin.companies.configuration', $company))->assertForbidden();
    }

    public function test_operator_still_has_personal_calendar(): void
    {
        $this->withoutVite();
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio']);
        $this->actingAs(User::factory()->create(['role' => 'operator', 'company_id' => $company->id]));
        $this->get('/dashboard')->assertInertia(fn (AssertableInertia $page) => $page
            ->component('operator-dashboard')->has('agenda', 0)->where('upcoming', null));
        $this->get(route('calendar.index', $company))->assertInertia(fn (AssertableInertia $page) => $page
            ->component('admin/calendar')->where('personal', true)->where('view', 'week')->where('bookingPath', null));
    }
}
