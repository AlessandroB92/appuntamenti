<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class AdminProfilesTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_super_admin_can_list_or_update_profiles(): void
    {
        $target = User::factory()->create();
        foreach (['company_admin', 'operator'] as $role) {
            $this->actingAs(User::factory()->create(['role' => $role]));
            $this->get('/admin/users')->assertForbidden();
            $this->patch('/admin/users/'.$target->id, ['name' => 'Altro'])->assertForbidden();
        }
    }

    public function test_filters_and_profile_changes_are_scoped(): void
    {
        config(['mail.default' => 'array']);
        $messages = Mail::mailer()->getSymfonyTransport()->messages();
        $this->withoutVite();
        $admin = User::factory()->create(['role' => 'super_admin']);
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio']);
        $user = User::factory()->create(['name' => 'Alice', 'company_id' => $company->id, 'role' => 'company_admin']);
        User::factory()->create(['name' => 'Alice', 'company_id' => $company->id]);
        $this->actingAs($admin);
        $url = '/admin/users?q=ALICE&role=company_admin&company='.$company->id;
        $this->get($url)->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->component('admin/profiles')->where('profiles.total', 1)->where('profiles.data.0.id', $user->id)
            ->missing('profiles.data.0.password'));
        $path = '/admin/users/'.$user->id;
        $this->from($url)->patch($path, ['name' => 'Alice Rossi', 'email' => $user->email])->assertRedirect($url);
        $this->assertSame('Alice Rossi', $user->refresh()->name);
        $this->assertNotNull($user->email_verified_at);
        $this->assertCount(0, $messages);
        $this->patch($path, ['name' => 'Alice Rossi', 'email' => 'New@Example.test'])->assertSessionHasNoErrors();
        $this->assertSame('new@example.test', $user->refresh()->email);
        $this->assertNull($user->email_verified_at);
        $this->assertSame($company->id, $user->company_id);
        $this->assertSame('company_admin', $user->role);
        $message = $messages->sole()->getOriginalMessage();
        $this->assertSame('new@example.test', $message->getTo()[0]->getAddress());
        $this->assertStringContainsString('/email/verify/'.$user->id.'/'.sha1($user->email), $message->getHtmlBody());
        $this->assertStringContainsString('signature=', $message->getHtmlBody());
        $this->actingAs($user)->post(route('verification.send'))->assertRedirect();
        $this->assertCount(2, $messages);
    }

    public function test_mail_failure_keeps_the_profile_and_shows_a_warning(): void
    {
        config(['mail.default' => 'array']);
        Event::listen(MessageSending::class, fn () => throw new \RuntimeException('SMTP offline'));
        $user = User::factory()->create();
        $this->actingAs(User::factory()->create(['role' => 'super_admin']))
            ->patch('/admin/users/'.$user->id, ['name' => $user->name, 'email' => 'changed@example.test'])
            ->assertSessionHas('warning')->assertSessionMissing('success');
        $this->assertSame('changed@example.test', $user->refresh()->email);
        $this->assertNull($user->email_verified_at);
    }

    public function test_protects_admin_and_rejects_duplicate_email_or_privilege_changes(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        $user = User::factory()->create();
        $this->actingAs($admin);
        $this->patch('/admin/users/'.$admin->id, [])->assertForbidden();
        $this->patch('/admin/users/'.$user->id, [
            'name' => 'Altro', 'email' => $admin->email, 'role' => 'super_admin', 'company_id' => 1,
        ])->assertSessionHasErrors(['role', 'company_id', 'email']);
        $this->assertSame('operator', $user->refresh()->role);
    }
}
