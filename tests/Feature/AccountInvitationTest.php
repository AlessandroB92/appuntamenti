<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class AccountInvitationTest extends TestCase
{
    use RefreshDatabase;

    public function test_team_invitation_is_personal_expires_and_is_single_use(): void
    {
        config(['mail.default' => 'array']);
        $this->withoutVite();
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio'])->refresh();
        $owner = User::factory()->create(['role' => 'super_admin']);
        foreach (['operator', 'company_admin'] as $role) {
            $email = $role.'@example.test';
            $this->actingAs($owner)->post(route('admin.companies.team.store', $company), [
                'name' => 'Mario', 'email' => $email, 'role' => $role, 'service_ids' => [],
            ])->assertSessionHasNoErrors()->assertSessionHas('success');
            $user = User::whereEmail($email)->sole();
            $this->assertFalse($user->hasVerifiedEmail());
            $mail = Mail::mailer()->getSymfonyTransport()->messages()->last()->getOriginalMessage();
            $this->assertSame($email, $mail->getTo()[0]->getAddress());
            $this->assertStringContainsString('60 minuti', $mail->getHtmlBody());
            preg_match('/href="([^"]+reset-password\/[^"]+)"/', $mail->getHtmlBody(), $matches);
            $link = html_entity_decode($matches[1]);
            auth()->logout();
            $this->get($link)->assertOk();
            $data = ['email' => $email, 'token' => basename(parse_url($link, PHP_URL_PATH)),
                'password' => 'Demo-Password-443!', 'password_confirmation' => 'Demo-Password-443!'];
            if ($role === 'company_admin') {
                $this->travel(61)->minutes();
                $this->post(route('password.update'), $data)->assertSessionHasErrors('email');
                $this->assertFalse($user->refresh()->hasVerifiedEmail());

                continue;
            }
            $this->post(route('password.update'), $data)->assertRedirect(route('login'));
            $this->assertTrue($user->refresh()->hasVerifiedEmail());
            $this->assertTrue(Hash::check($data['password'], $user->password));
            $this->post(route('password.update'), $data)->assertSessionHasErrors('email');
        }
    }
}
