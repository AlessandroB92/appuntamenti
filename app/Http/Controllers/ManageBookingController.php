<?php

namespace App\Http\Controllers;

use App\Jobs\SendBookingConfirmation;
use App\Models\Appointment;
use App\Models\User;
use App\Services\Availability;
use Carbon\CarbonImmutable;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class ManageBookingController extends Controller
{
    public function __construct(private Availability $availability) {}

    private function checkRecipient(Request $request, Appointment $booking): void
    {
        abort_unless(hash_equals($booking->recipientKey(), (string) $request->query('key')), 403);
    }

    private function earliest(Appointment $booking): CarbonImmutable
    {
        return CarbonImmutable::now(Availability::ZONE)->addHours($booking->company->booking_page['notice_hours'] ?? 0);
    }

    private function canReschedule(Appointment $booking): bool
    {
        return $booking->service->is_active && $booking->service->company_id === $booking->company_id
            && $booking->service->location_id === $booking->location_id
            && $booking->service->operators()->where('users.company_id', $booking->company_id)->whereKey($booking->operator_id)->exists();
    }

    /**
     * @param  iterable<\stdClass>|null  $busy
     * @return array<string, string>
     */
    private function slots(Appointment $booking, string $day, ?iterable $busy = null): array
    {
        // The weekly query already excludes the current appointment.
        $slots = $this->availability->slots($booking->company ?? abort(404), $day, $booking->operator_id,
            $booking->durationMinutes(), $busy === null ? $booking->id : null, $busy);

        if ($day === $booking->day) {
            unset($slots[substr($booking->starts, 0, 5)]);
        }
        $minimum = $this->earliest($booking)->format('Y-m-d H:i');

        return array_filter($slots, fn ($time) => $day.' '.$time > $minimum, ARRAY_FILTER_USE_KEY);
    }

    /**
     * @return array<string, mixed>
     */
    private function calendar(Appointment $booking, ?string $day, bool $firstAvailable): array
    {
        $minimumDay = $this->earliest($booking)->toDateString();
        $selectedDay = $day ?? $booking->day;
        $monday = CarbonImmutable::parse($selectedDay, Availability::ZONE)->startOfWeek(1);
        $monday->locale('it');
        $sunday = $monday->addDays(6);
        $busy = DB::table('appointments')->where('operator_id', $booking->operator_id)
            ->where('id', '!=', $booking->id)->whereNull('cancelled_at')
            ->whereBetween('day', [$monday->toDateString(), $sunday->toDateString()])
            ->get(['day', 'starts', 'ends'])->groupBy('day');

        $week = [];
        for ($i = 0; $i < 7; $i++) {
            $key = $monday->addDays($i)->toDateString();
            $week[$key] = $key < $minimumDay ? [] : $this->slots($booking, $key, $busy->get($key, []));
        }
        if (($day === null || $firstAvailable) && ! $week[$selectedDay]) {
            $selectedDay = array_key_first(array_filter($week)) ?? $selectedDay;
        }

        return compact('minimumDay', 'selectedDay', 'week', 'monday', 'sunday');
    }

    public function show(Request $request, Appointment $appointment): Response
    {
        $this->checkRecipient($request, $appointment);

        return $this->page($appointment);
    }

    // Keep the same contrast for white text as bookingTheme() on the public page.
    private function readableColor(string $color): string
    {
        $rgb = sscanf($color, '#%02x%02x%02x');
        $linear = fn (int $n) => $n <= 10 ? $n / 3294.6 : (($n / 255 + 0.055) / 1.055) ** 2.4;
        while (0.2126 * $linear($rgb[0]) + 0.7152 * $linear($rgb[1]) + 0.0722 * $linear($rgb[2]) > 0.183) {
            $rgb = array_map(fn ($value) => (int) ($value * 0.95), $rgb);
        }

        return sprintf('#%02x%02x%02x', ...$rgb);
    }

    private function page(Appointment $booking, ?string $day = null, ?string $error = null, int $status = 200, bool $firstAvailable = false): Response
    {
        $summary = $booking->summary();
        $canMove = $summary['canChange'] && $this->canReschedule($booking);

        return response()->view('booking.manage', [
            ...$summary,
            'ink' => $this->readableColor($summary['color']),
            ...($canMove ? $this->calendar($booking, $day, $firstAvailable) : []),
            'canMove' => $canMove,
            'logo' => $booking->company->bookingPage()['logo'] ?? null,
            'problem' => $error,
        ], $status)->withHeaders([
            'Cache-Control' => 'private, no-store',
            'Referrer-Policy' => 'no-referrer',
            'X-Robots-Tag' => 'noindex, nofollow',
        ]);
    }

    public function update(Request $request, Appointment $appointment): Response|RedirectResponse
    {
        $this->checkRecipient($request, $appointment);
        $validator = validator($request->post(), [
            'action' => 'required|in:times,move,cancel',
            'revision' => 'required|string',
            'confirmed' => 'exclude_unless:action,cancel|accepted',
            'day' => ['exclude_if:action,cancel', 'required', 'date_format:Y-m-d',
                'after_or_equal:'.CarbonImmutable::today(Availability::ZONE)->toDateString(), 'before:9999-12-25'],
            'starts' => 'exclude_unless:action,move|required|date_format:H:i',
        ]);
        if ($validator->fails()) {
            return $this->page($appointment, error: 'Controlla i dati e conferma la tua scelta.', status: 422);
        }
        $data = $validator->validated();
        $cancel = $data['action'] === 'cancel';
        $stale = 'Operazione non eseguita. Controlla il riepilogo aggiornato e il termine per le modifiche.';
        if ($data['action'] === 'times') {
            if (! $appointment->canChange() || $data['revision'] !== $appointment->revision()) {
                return $this->page($appointment, error: $stale, status: 409);
            }

            return $this->page($appointment, $data['day'], firstAvailable: $request->boolean('change_week'));
        }

        try {
            $previous = $appointment->timeLabel();
            $saved = DB::transaction(function () use ($request, $appointment, $data, $cancel) {
                $booking = Appointment::lockForUpdate()->findOrFail($appointment->id);
                $this->checkRecipient($request, $booking);
                if (! $booking->canChange() || $booking->revision() !== $data['revision']) {
                    return false;
                }

                if ($cancel) {
                    $booking->cancelled_at = now();
                } else {
                    if (! User::whereKey($booking->operator_id)->lockForUpdate()->first()) {
                        return false;
                    }
                    $slots = $this->canReschedule($booking) ? $this->slots($booking, $data['day']) : [];
                    if (! isset($slots[$data['starts']])) {
                        return false;
                    }
                    $booking->day = $data['day'];
                    $booking->starts = $data['starts'];
                    $booking->ends = $slots[$data['starts']];
                    $booking->reminder_queued_at = null;
                }
                $booking->saveOrFail();

                return $booking->refresh();
            });
        } catch (QueryException $error) {
            if ($error->getCode() !== '23P01') {
                throw $error;
            }
            $saved = false;
        }

        if (! $saved) {
            $appointment->refresh();
            $this->checkRecipient($request, $appointment);
            $retry = ! $cancel && $appointment->canChange() && $data['revision'] === $appointment->revision();

            return $retry
                ? $this->page($appointment, $data['day'],
                    'Orario non disponibile. La prenotazione originale è invariata. Scegli un altro orario.', 409)
                : $this->page($appointment, error: $stale, status: 409);
        }

        SendBookingConfirmation::schedule($saved, $cancel ? 'cancelled' : 'moved', $cancel ? null : $previous);

        return redirect()->to($request->fullUrl(), 303)
            ->with('booking_status_'.$saved->id, $cancel ? 'Appuntamento annullato.' : 'Appuntamento spostato. Il riepilogo è aggiornato.');
    }
}
