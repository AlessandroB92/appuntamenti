<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Company;
use App\Models\User;
use App\Services\Availability;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BookingConfirmationTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;

    private array $data;

    protected function setUp(): void
    {
        parent::setUp();
        config(['mail.default' => 'array', 'queue.default' => 'sync']);
        $this->company = Company::create(['name' => 'Studio', 'slug' => 'studio', 'email' => 'studio@example.test'])->refresh();
        $this->company->opening_hours = array_fill(0, 7, [['start' => '09:00', 'end' => '18:00']]);
        $this->company->booking_page = ['color' => '#892488'];
        $this->company->save();
        $location = $this->company->locations()->create(['name' => 'Centro', 'address' => 'Via Roma 1']);
        $service = $this->company->services()->create(['name' => 'Visita', 'location_id' => $location->id, 'duration_minutes' => 45]);
        $operator = User::factory()->create(['role' => 'operator', 'name' => 'Anna', 'company_id' => $this->company->id]);
        $operator->services()->attach($service);
        $this->data = [
            'service_id' => $service->id, 'operator_id' => $operator->id, 'location_id' => $location->id,
            'day' => now(Availability::ZONE)->addDays(2)->toDateString(), 'starts' => '10:00', 'minutes' => 45,
            'customer' => 'Mario Rossi', 'first' => 'Mario', 'last' => 'Rossi', 'view' => 'day',
            'email' => 'cliente@example.test', 'phone' => '12345678',
        ];
    }

    public function test_chat_shares_only_calendar_details_visible_to_the_reader(): void
    {
        [$booking] = $this->confirmedBooking();
        $base = '/chat/'.$this->company->id;
        $other = User::factory()->create(['role' => 'operator', 'company_id' => $this->company->id]);
        $this->actingAs($booking->operator)->getJson($base.'/appointments?day='.$booking->day)->assertJsonPath('0.id', $booking->id);
        $this->postJson($base.'/messages', ['peer' => 0, 'appointment_id' => $booking->id])->assertNoContent();
        $this->getJson($base.'?peer=0')->assertJsonPath('messages.0.appointment.customer', 'Mario Rossi');
        $this->actingAs($other)->getJson($base.'?peer=0')->assertJsonPath('messages.0.appointment', null)->assertDontSee('Mario Rossi');
        $this->getJson($base.'/appointments?day='.$booking->day)->assertJsonCount(0);
        $this->postJson($base.'/messages', ['peer' => 0, 'appointment_id' => $booking->id])->assertNotFound();
    }

    public function test_public_confirmation_contains_a_signed_live_summary(): void
    {
        $this->withoutExceptionHandling();
        $this->post('/prenota/studio', $this->data)->assertRedirect();
        $mail = Mail::mailer()->getSymfonyTransport()->messages()->last()->getOriginalMessage();
        $this->assertSame('cliente@example.test', $mail->getTo()[0]->getAddress());
        $html = $mail->getHtmlBody();
        $this->assertStringNotContainsString('<form', $html);
        $this->assertStringNotContainsString('<script', $html);
        foreach (['Mario Rossi', 'Visita', '45 minuti', 'Anna', 'Via Roma 1', '10:45', '#892488', 'Gestisci prenotazione'] as $text) {
            $this->assertStringContainsString($text, $html);
        }
        preg_match('/href="([^"]+appuntamento\/[^"]+)"/', $html, $matches);
        $url = html_entity_decode($matches[1]);
        $this->get($url)->assertOk()->assertSee('10:45');
        $this->withExceptionHandling();
        $this->get($url.'x')->assertForbidden();
        $this->travel(5)->days();
        $this->get($url)->assertForbidden();
        $this->travelBack();
        $booking = Appointment::sole();
        $booking->cancelled_at = now();
        $booking->save();
        $this->get($url)->assertOk()->assertSee('Appuntamento annullato');
        $booking->email = 'altro@example.test';
        $booking->save();
        $this->get($url)->assertForbidden();
    }

    private function confirmedBooking(): array
    {
        $this->post('/prenota/studio', $this->data)->assertSessionHasNoErrors();
        $messages = Mail::mailer()->getSymfonyTransport()->messages();
        $operatorMail = $messages->first()->getOriginalMessage();
        $this->assertSame($this->data['operator_id'], User::where('email', $operatorMail->getTo()[0]->getAddress())->sole()->id);
        $this->assertStringContainsString('Mario Rossi', $operatorMail->getHtmlBody());
        $this->assertStringNotContainsString('/appuntamento/', $operatorMail->getHtmlBody());
        $html = $messages->last()->getOriginalMessage()->getHtmlBody();
        preg_match('/href="([^"]+appuntamento\/[^"]+)"/', $html, $matches);

        return [Appointment::sole(), html_entity_decode($matches[1]), $messages];
    }

    public function test_management_calendar_filters_the_full_week_and_selects_the_first_available_day(): void
    {
        [$booking, $url, $messages] = $this->confirmedBooking();
        $initial = $this->get($url)->assertOk()->assertViewIs('booking.manage')
            ->assertSee('Riepilogo appuntamento')->assertSee('Domande frequenti')
            ->assertSee('Settimana successiva')->assertSee('Via Roma 1')->assertSee('Anna');
        $week = $initial->viewData('week');
        $this->assertCount(7, $week);
        $this->assertSame($booking->day, $initial->viewData('selectedDay'));
        $this->assertArrayNotHasKey('10:00', $week[$booking->day]);

        $monday = $booking->startTime()->startOfWeek(1)->addWeek();
        $tuesday = $monday->addDay()->toDateString();
        $hours = array_fill(0, 7, []);
        $hours[1] = [['start' => '09:00', 'end' => '10:00']];
        $this->company->opening_hours = $hours;
        $this->company->save();
        $form = ['action' => 'times', 'revision' => $booking->revision(), 'day' => $monday->toDateString()];
        $response = $this->post($url, $form + ['change_week' => 1])->assertOk()
            ->assertViewHas('selectedDay', $tuesday);
        $this->assertSame(['09:00' => '09:45', '09:15' => '10:00'], $response->viewData('week')[$tuesday]);
        $this->assertSame([], $response->viewData('week')[$monday->toDateString()]);
        $this->post($url, $form)->assertViewHas('selectedDay', $monday->toDateString())
            ->assertSee('Nessun altro orario disponibile per questo giorno.');

        $this->company->opening_hours = array_fill(0, 7, []);
        $this->company->save();
        $this->post($url, $form)->assertOk()->assertSee('Nessun orario disponibile questa settimana.')
            ->assertSee('Annulla appuntamento')->assertDontSee('name="starts"', false);
        $this->assertCount(2, $messages);
        $this->assertSame($this->data['day'], $booking->refresh()->day);
    }

    public function test_unavailable_service_keeps_the_summary_and_cancellation_without_a_calendar(): void
    {
        [$booking, $url] = $this->confirmedBooking();
        $booking->operator->services()->detach($booking->service_id);
        $this->get($url)->assertOk()->assertSee('Visita')->assertSee('10:45')
            ->assertSee('Annulla appuntamento')->assertDontSee('Settimana successiva');
    }

    public function test_closure_warns_and_keeps_existing_booking_while_blocking_overlapping_slots(): void
    {
        $this->withoutVite();
        [$booking, $url, $messages] = $this->confirmedBooking();
        $this->actingAs(User::factory()->create(['role' => 'company_admin', 'company_id' => $this->company->id]));
        $base = '/admin/companies/'.$this->company->id;
        $payload = ['kind' => 'closure', 'first_day' => $booking->day, 'last_day' => $booking->day,
            'starts' => '10:30', 'ends' => '12:00', 'reason' => 'Inventario'];
        $this->post($base.'/blocks', $payload)->assertSessionHasErrors('confirmed');
        $this->assertDatabaseCount('unavailabilities', 0);
        $this->post($base.'/blocks', $payload + ['confirmed' => true])->assertSessionHasNoErrors();
        $hours = $this->get($base.'/hours')->assertOk()->inertiaProps('blocks');
        $this->assertSame($booking->id, $hours[0]['conflicting'][0]['id']);
        $this->assertNull($booking->refresh()->cancelled_at);
        $this->assertCount(2, $messages);
        $this->post($base.'/calendar', ['starts' => '11:00'] + $this->data)->assertSessionHasErrors('starts');
        auth()->logout();
        $this->post('/prenota/studio', ['starts' => '11:00'] + $this->data)->assertSessionHasErrors('starts');
        $slots = $this->get($url)->assertOk()->viewData('week')[$booking->day];
        $this->assertArrayHasKey('09:45', $slots);
        $this->assertArrayNotHasKey('10:15', $slots);
        $this->assertArrayHasKey('12:00', $slots);
        $this->post($url, ['action' => 'move', 'revision' => $booking->revision(), 'day' => $booking->day, 'starts' => '11:00'])->assertStatus(409);
    }

    public function test_operator_absence_is_personal_and_does_not_close_the_other_agenda(): void
    {
        $this->withoutVite();
        $base = '/admin/companies/'.$this->company->id;
        $op = User::findOrFail($this->data['operator_id']);
        $other = User::factory()->create(['role' => 'operator', 'company_id' => $this->company->id]);
        $other->services()->attach($this->data['service_id']);
        $this->actingAs($op);
        $day = $this->data['day'];
        $data = ['kind' => 'absence', 'operator_id' => $op->id, 'first_day' => $day, 'last_day' => now()->addDays(5)->toDateString(), 'reason' => 'Ferie'];
        $this->post($base.'/blocks', ['kind' => 'closure'] + $data)->assertForbidden();
        $this->post($base.'/blocks', ['operator_id' => $other->id] + $data)->assertForbidden();
        $this->put($base.'/hours', ['week' => []])->assertForbidden();
        $this->post($base.'/blocks', $data)->assertSessionHasNoErrors();
        $block = $this->company->unavailabilities()->sole();
        $this->actingAs($other)->delete($base.'/blocks/'.$block->id)->assertForbidden();
        $this->assertSame([], $this->get($base.'/hours')->assertOk()->inertiaProps('blocks'));
        $this->post('/prenota/studio', $this->data)->assertSessionHasErrors('starts');
        $this->post('/prenota/studio', ['operator_id' => null] + $this->data)->assertSessionHasNoErrors();
        $this->assertSame($other->id, Appointment::sole()->operator_id);
        $this->actingAs($op)->delete($base.'/blocks/'.$block->id)->assertRedirect();
        $this->assertDatabaseCount('unavailabilities', 0);
    }

    public function test_national_holidays_are_imported_once_per_company(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-16 12:00', Availability::ZONE));
        $this->actingAs(User::factory()->create(['role' => 'super_admin']));
        $path = '/admin/companies/'.$this->company->id.'/blocks';
        for ($i = 0; $i < 2; $i++) {
            $this->post($path, ['kind' => 'holidays', 'year' => 2027])->assertSessionHasNoErrors();
        }
        $this->assertDatabaseCount('unavailabilities', 13);
        $this->assertDatabaseHas('unavailabilities', ['first_day' => '2027-03-29']);
        $this->assertDatabaseHas('unavailabilities', ['first_day' => '2027-10-04']);
    }

    public function test_daily_agenda_and_outcomes_are_scoped_and_reversible(): void
    {
        $this->withoutVite();
        [$booking, , $messages] = $this->confirmedBooking();
        $path = '/admin/companies/'.$this->company->id.'/calendar/'.$booking->id;
        $operator = $booking->operator;
        $other = User::factory()->create(['role' => 'operator', 'company_id' => $this->company->id]);
        $this->actingAs($operator);
        $this->assertSame($booking->id, $this->get('/dashboard')->assertOk()->inertiaProps('upcoming.id'));
        $this->patch($path.'/outcome', ['outcome' => 'completed'])->assertSessionHasErrors('outcome');
        $this->travelTo($booking->startTime()->addHour());
        $this->actingAs($other)->patch($path.'/outcome', ['outcome' => 'completed'])->assertNotFound();
        $this->assertSame([], $this->get('/dashboard')->assertOk()->inertiaProps('agenda'));
        $this->actingAs($operator)->patch($path.'/outcome', ['outcome' => 'completed'])->assertSessionHasNoErrors();
        $this->assertSame('completed', $this->get('/dashboard')->assertOk()->inertiaProps('agenda.0.outcome'));
        $this->delete($path)->assertSessionHasErrors('starts');
        foreach (['company_admin' => 'no_show', 'super_admin' => null] as $role => $value) {
            $this->actingAs(User::factory()->create(['role' => $role, 'company_id' => $this->company->id]))
                ->patch($path.'/outcome', ['outcome' => $value])->assertSessionHasNoErrors();
            $this->assertSame($value, $booking->refresh()->outcome);
        }
        $this->assertCount(2, $messages);
        $this->delete($path, ['notify_customer' => false])->assertRedirect();
        $this->patch($path.'/outcome', ['outcome' => 'completed'])->assertNotFound();
    }

    public function test_calendar_exports_keep_italian_times_and_a_stable_id(): void
    {
        $this->travelTo(CarbonImmutable::parse('2027-01-02 12:00', Availability::ZONE));
        $this->data['day'] = '2027-01-12';
        [$booking, $url, $messages] = $this->confirmedBooking();
        $mail = $messages->last()->getOriginalMessage();
        preg_match('/href="(https:\/\/calendar\.google\.com\/[^"]+)"/', $mail->getHtmlBody(), $matches);
        parse_str(parse_url(html_entity_decode($matches[1]), PHP_URL_QUERY), $params);
        $this->assertSame('20270112T090000Z/20270112T094500Z', $params['dates']);
        $this->assertSame('Centro, Via Roma 1', $params['location']);
        $this->assertStringNotContainsString('cliente@example.test', $matches[1]);
        $part = $mail->getAttachments()[0];
        $this->assertSame('appuntamento.ics', $part->getFilename());
        $ics = $part->getBody();
        $this->assertStringContainsString('LOCATION:Centro\, Via Roma 1', $ics);
        $this->assertStringContainsString('DTSTART:20270112T090000Z', $ics);
        $this->assertStringContainsString('TRIGGER:-PT30M', $ics);
        preg_match('/UID:[a-f0-9]{64}/', $ics, $uid);
        $this->travel(2)->minutes();
        $this->post($url, ['action' => 'move', 'day' => '2027-07-12', 'starts' => '10:00',
            'revision' => $booking->revision()])->assertRedirect();
        $updated = $messages->last()->getOriginalMessage()->getAttachments()[0]->getBody();
        $this->assertStringContainsString($uid[0], $updated);
        $this->assertStringContainsString('DTSTART:20270712T080000Z', $updated);
        $this->assertStringContainsString('DTEND:20270712T084500Z', $updated);
    }

    public function test_customer_moves_then_cancels_with_explicit_confirmation(): void
    {
        [$booking, $url, $messages] = $this->confirmedBooking();
        $this->get($url)->assertOk()->assertSee('Sposta appuntamento')->assertSee($booking->revision());
        $day = $booking->startTime()->addDay()->toDateString();
        $form = ['day' => $day, 'revision' => $booking->revision()];
        $this->post($url, ['action' => 'times'] + $form)->assertOk()->assertSee('value="11:00"', false);
        $this->assertCount(2, $messages);
        $this->post($url, ['action' => 'move', 'starts' => '11:00'] + $form)->assertRedirect($url);
        $this->assertCount(4, $messages);
        $mail = $messages->last()->getOriginalMessage();
        $this->assertSame('Appuntamento spostato · Studio', $mail->getSubject());
        $this->assertStringContainsString('11:45', $mail->getHtmlBody());
        preg_match('/href="([^"]+appuntamento\/[^"]+)"/', $mail->getHtmlBody(), $matches);
        $newUrl = html_entity_decode($matches[1]);
        $this->assertNotSame($url, $newUrl);
        $this->get($newUrl)->assertOk()->assertSee('11:45');
        $this->assertSame($day, $booking->refresh()->day);
        $this->assertSame($this->data['operator_id'], $booking->operator_id);
        $this->assertArrayHasKey('10:00', app(Availability::class)->slots($this->company, $this->data['day'], $booking->operator_id, 45, null));
        $this->post($url, ['action' => 'cancel', 'confirmed' => '1'] + $form)->assertStatus(409);
        $cancel = ['action' => 'cancel', 'revision' => $booking->revision()];
        $this->post($newUrl, $cancel)->assertStatus(422);
        $this->assertNull($booking->refresh()->cancelled_at);
        $cancel['confirmed'] = '1';
        $this->post($newUrl, $cancel)->assertRedirect($newUrl);
        $this->assertNotNull($booking->refresh()->cancelled_at);
        $this->get($newUrl)->assertOk()->assertSee('Appuntamento annullato')->assertDontSee('Conferma annullamento');
        $this->post($newUrl, $cancel)->assertStatus(409);
        $this->assertArrayHasKey('11:00', app(Availability::class)->slots($this->company, $day, $booking->operator_id, 45, null));
        $this->assertCount(6, $messages);
        $this->assertSame('Appuntamento annullato · Studio', $messages->last()->getOriginalMessage()->getSubject());
        $this->assertStringNotContainsString('Gestisci prenotazione', $messages->last()->getOriginalMessage()->getHtmlBody());
        $this->assertStringNotContainsString('calendar.google.com', $messages->last()->getOriginalMessage()->getHtmlBody());
        $this->assertCount(0, $messages->last()->getOriginalMessage()->getAttachments());
    }

    public function test_customer_cannot_overwrite_a_busy_slot_or_reuse_an_invalid_link(): void
    {
        [$booking, $url, $messages] = $this->confirmedBooking();
        $form = ['action' => 'move', 'revision' => $booking->revision(), 'day' => $booking->day, 'starts' => '12:00'];
        $this->post($url.'x', $form)->assertForbidden();
        $this->post($url, ['starts' => '10:00'] + $form)->assertStatus(409);
        $this->post($url, ['starts' => '18:00'] + $form)->assertStatus(409);
        $this->post($url, ['action' => 'times'] + $form)->assertSee('value="12:00"', false);
        $this->post('/prenota/studio', ['starts' => '12:15'] + $this->data)->assertSessionHasNoErrors();
        $this->post($url, $form)->assertStatus(409)->assertDontSee('value="12:00"', false);
        $this->assertSame('10:00', $booking->refresh()->starts);
        $booking->email = 'altro@example.test';
        $booking->save();
        $this->post($url, $form)->assertForbidden();
        $this->assertCount(4, $messages);
    }

    public function test_same_day_move_respects_original_duration_and_operator_availability(): void
    {
        [$booking, $url, $messages] = $this->confirmedBooking();
        $booking->service->update(['duration_minutes' => 15]);
        $form = ['action' => 'move', 'day' => $booking->day, 'starts' => '10:15', 'revision' => $booking->revision()];
        $this->post($url, ['day' => '2000-01-01'] + $form)->assertStatus(422);
        $this->post($url, ['starts' => '17:30'] + $form)->assertStatus(409);
        $this->post($url, $form)->assertRedirect($url);
        $this->assertSame('11:00', substr($booking->refresh()->ends, 0, 5));
        $booking->operator->services()->detach($booking->service_id);
        $this->post($url, ['revision' => $booking->revision(), 'starts' => '12:00'] + $form)->assertStatus(409);
        $this->assertSame('10:15', substr($booking->refresh()->starts, 0, 5));
        $this->assertCount(4, $messages);
    }

    public function test_only_super_admin_sets_notice_and_it_is_checked_on_submit(): void
    {
        [$booking, $url, $messages] = $this->confirmedBooking();
        $settings = ['color' => '#892488', 'remove_logo' => false, 'notice_hours' => 24];
        $path = route('admin.companies.appearance.update', $this->company);
        $this->actingAs(User::factory()->create(['role' => 'company_admin', 'company_id' => $this->company->id]))
            ->post($path, $settings)->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'super_admin']));
        $this->post($path, ['notice_hours' => -1] + $settings)->assertSessionHasErrors('notice_hours');
        $this->post($path, $settings)->assertSessionHasNoErrors();
        $this->assertSame(24, $this->company->refresh()->booking_page['notice_hours']);
        auth()->logout();
        $this->travelTo($booking->startTime()->subHours(25));
        $this->get($url)->assertSee('Conferma annullamento');
        $this->post($url, ['action' => 'move', 'revision' => $booking->revision(),
            'day' => $booking->startTime()->subDay()->toDateString(), 'starts' => '12:00'])->assertStatus(409);
        $this->travelTo($booking->startTime()->subHours(24));
        $this->get($url)->assertDontSee('Conferma annullamento')->assertDontSee('Sposta appuntamento');
        $this->post($url, ['action' => 'times', 'day' => $booking->day, 'revision' => $booking->revision()])->assertStatus(409);
        $this->post($url, ['action' => 'cancel', 'revision' => $booking->revision(), 'confirmed' => 1])->assertStatus(409);
        $this->assertNull($booking->refresh()->cancelled_at);
        $this->assertCount(2, $messages);
    }

    public function test_calendar_notifies_on_creation_move_and_cancellation(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'super_admin']));
        $url = '/admin/companies/'.$this->company->id.'/calendar';
        $this->post($url, ['email' => null] + $this->data)->assertSessionHasNoErrors();
        $messages = Mail::mailer()->getSymfonyTransport()->messages();
        $this->assertCount(1, $messages);
        $this->post($url, $this->data)->assertSessionHasErrors('starts');
        $this->assertCount(1, $messages);
        $this->post($url, ['starts' => '11:00'] + $this->data)->assertSessionHasNoErrors();
        $this->assertCount(3, $messages);
        $booking = Appointment::whereNotNull('email')->sole();
        $this->put($url.'/'.$booking->id, ['starts' => '12:00'] + $this->data)->assertSessionHasNoErrors();
        $this->assertCount(5, $messages);
        $html = $messages->last()->getOriginalMessage()->getHtmlBody();
        $this->assertStringContainsString($booking->timeLabel(), $html);
        $this->assertStringContainsString('12:45', $html);
        $this->delete($url.'/'.$booking->id)->assertRedirect();
        $this->assertCount(7, $messages);
        $this->withoutVite();
        $this->get($url)->assertInertia(fn ($page) => $page->hasFlash('toast', [
            'type' => 'success', 'message' => 'Appuntamento annullato.',
        ]));
        $this->get($url)->assertInertia(fn ($page) => $page->missingFlash('toast'));
        $this->assertStringContainsString('annullato', $messages->last()->getOriginalMessage()->getSubject());
    }

    public function test_operator_receives_updates_and_reminder_without_customer_email(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'super_admin']));
        $url = '/admin/companies/'.$this->company->id.'/calendar';
        $data = ['email' => null] + $this->data;
        $this->post($url, $data)->assertSessionHasNoErrors();
        $booking = Appointment::sole();
        $this->put($url.'/'.$booking->id, ['customer' => 'Maria Rossi'] + $data)->assertSessionHasNoErrors();
        $this->travelTo($booking->startTime()->utc()->subHours(24));
        $this->artisan('appointments:remind')->assertSuccessful();
        $messages = Mail::mailer()->getSymfonyTransport()->messages();
        $this->assertCount(3, $messages);
        foreach ($messages as $sent) {
            $mail = $sent->getOriginalMessage();
            $this->assertSame($booking->operator->email, $mail->getTo()[0]->getAddress());
            $this->assertStringNotContainsString('/appuntamento/', $mail->getHtmlBody());
        }
        $this->assertStringContainsString('aggiornato', $messages[1]->getOriginalMessage()->getSubject());
        $this->assertStringContainsString('Promemoria', $messages[2]->getOriginalMessage()->getSubject());
    }

    public function test_calendar_opt_out_and_reminder_deduplication(): void
    {
        [$booking, $url, $messages] = $this->confirmedBooking();
        $path = '/admin/companies/'.$this->company->id.'/calendar';
        $this->actingAs(User::factory()->create(['role' => 'company_admin', 'company_id' => $this->company->id]));
        $this->post($path, ['starts' => '10:45', 'notify_customer' => false] + $this->data)->assertSessionHasNoErrors();
        $silent = Appointment::whereKeyNot($booking->id)->sole();
        $this->put($path.'/'.$silent->id, ['starts' => '11:00', 'notify_customer' => false] + $this->data)->assertSessionHasNoErrors();
        $this->travelTo($booking->startTime()->utc()->subHours(24)->subMinute());
        $this->artisan('appointments:remind')->assertSuccessful();
        $this->assertCount(4, $messages);
        $this->travel(1)->minutes();
        $this->artisan('appointments:remind')->assertSuccessful();
        $this->artisan('appointments:remind')->assertSuccessful();
        $this->assertCount(6, $messages);
        $this->assertStringContainsString('Promemoria', $messages->last()->getOriginalMessage()->getSubject());
        $this->travel(1)->hours();
        $this->artisan('appointments:remind')->assertSuccessful();
        $this->delete($path.'/'.$silent->id, ['notify_customer' => false])->assertRedirect();
        $this->assertCount(8, $messages);
        $this->assertCount(2, $messages->filter(fn ($mail) => $mail->getOriginalMessage()->getTo()[0]->getAddress() === 'cliente@example.test'));
    }

    public function test_a_queued_reminder_is_discarded_after_a_move_and_rescheduled_once(): void
    {
        [$booking, $url, $messages] = $this->confirmedBooking();
        config(['queue.default' => 'database']);
        $this->travelTo($booking->startTime()->utc()->subHours(24));
        $this->artisan('appointments:remind')->assertSuccessful();
        $this->assertDatabaseCount('jobs', 2);
        $this->post($url, ['action' => 'move', 'day' => $booking->startTime()->addDays(2)->toDateString(),
            'starts' => '11:00', 'revision' => $booking->revision()])->assertRedirect();
        $this->artisan('queue:work', ['--max-jobs' => 2, '--stop-when-empty' => true, '--sleep' => 0])->assertSuccessful();
        $this->assertCount(2, $messages);
        $this->artisan('queue:work', ['--max-jobs' => 2, '--stop-when-empty' => true, '--sleep' => 0])->assertSuccessful();
        $this->assertCount(4, $messages);
        $this->travelTo($booking->refresh()->startTime()->utc()->subHours(24));
        $this->artisan('appointments:remind')->assertSuccessful();
        $this->artisan('appointments:remind')->assertSuccessful();
        $this->assertDatabaseCount('jobs', 2);
        $this->post($url, ['action' => 'cancel', 'confirmed' => 1, 'revision' => $booking->revision()])->assertRedirect();
        $this->artisan('queue:work', ['--max-jobs' => 2, '--stop-when-empty' => true, '--sleep' => 0])->assertSuccessful();
        $this->assertCount(4, $messages);
    }

    public function test_queue_skips_an_obsolete_move_after_cancellation(): void
    {
        [$booking, $url, $messages] = $this->confirmedBooking();
        config(['queue.default' => 'database']);
        $this->post($url, ['action' => 'move', 'revision' => $booking->revision(), 'day' => $booking->day,
            'starts' => '11:00'])->assertRedirect($url);
        $this->post($url, ['action' => 'cancel', 'revision' => $booking->refresh()->revision(),
            'confirmed' => '1'])->assertRedirect($url);
        $this->assertDatabaseCount('jobs', 4);
        $this->artisan('queue:work', ['--max-jobs' => 2, '--stop-when-empty' => true, '--sleep' => 0])->assertSuccessful();
        $this->assertCount(2, $messages);
        $this->artisan('queue:work', ['--max-jobs' => 2, '--stop-when-empty' => true, '--sleep' => 0])->assertSuccessful();
        $this->assertCount(4, $messages);
        $this->assertStringContainsString('Appuntamento annullato', $messages->last()->getOriginalMessage()->getSubject());
    }

    public function test_logo_is_embedded_when_processing_the_database_queue(): void
    {
        config(['queue.default' => 'database']);
        $disk = Storage::fake('local');
        $disk->put('booking-logos/studio.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='));
        $this->company->booking_page = ['logo' => 'booking-logos/studio.png'];
        $this->company->save();
        $this->post('/prenota/studio', $this->data)->assertSessionHasNoErrors();
        $this->assertDatabaseCount('jobs', 2);
        $this->artisan('queue:work', ['--max-jobs' => 2, '--stop-when-empty' => true, '--sleep' => 0])->assertSuccessful();
        $mail = Mail::mailer()->getSymfonyTransport()->messages()->last()->getOriginalMessage();
        $this->assertStringContainsString('cid:', $mail->getHtmlBody());
        $this->assertCount(2, $mail->getAttachments());
        $this->assertContains('appuntamento.ics', array_map(fn ($part) => $part->getFilename(), $mail->getAttachments()));
    }
}
