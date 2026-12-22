<?php

namespace App\Jobs;

use App\Models\Appointment;
use App\Services\Availability;
use App\Services\BookingCalendar;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Mail\Message;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

class SendBookingConfirmation implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [30, 120];

    private bool $forOperator = false;

    public function __construct(
        private int $id,
        private string $recipientKey,
        private string $revision,
        private string $event,
        private ?string $previous = null,
        bool $forOperator = false,
    ) {
        $this->forOperator = $forOperator;
    }

    public static function schedule(int|Appointment $record, string $event = 'created', ?string $previous = null): void
    {
        // A mail transport or queue failure must not invalidate an accepted booking.
        try {
            $appointment = $record instanceof Appointment ? $record : Appointment::findOrFail($record);
            self::dispatch($appointment->id, $appointment->recipientKey(), $appointment->revision(), $event, $previous, true)->afterCommit();
            if ($appointment->email && $appointment->notify_customer) {
                self::dispatch($appointment->id, $appointment->recipientKey(), $appointment->revision(), $event, $previous)->afterCommit();
            }
        } catch (\Throwable $e) {
            report($e);
        }
    }

    public function handle(): void
    {
        $booking = Appointment::with(['company', 'service', 'location', 'operator'])->find($this->id);
        $event = $this->event ?? 'created';
        if (! $booking || (bool) $booking->cancelled_at !== ($event === 'cancelled')
            || ! hash_equals($this->recipientKey, $booking->recipientKey())
            || (isset($this->revision) && $this->revision !== $booking->revision())) {
            return;
        }

        $company = $booking->company;
        $forOperator = $this->forOperator;
        $operator = $booking->operator;
        if ($forOperator && (! $operator?->isOperator() || $operator->trashed() || ! $operator->hasVerifiedEmail()
            || $operator->company_id !== $booking->company_id)) {
            return;
        }
        $recipient = $forOperator ? $operator->email : $booking->email;
        if (! $recipient || (! $forOperator && ! $booking->notify_customer)) {
            return;
        }
        if ($event === 'reminder' && (! $company->is_active
            || ! $booking->startTime()->isFuture())) {
            return;
        }
        $title = match ($event) {
            'reminder' => 'Promemoria appuntamento',
            'updated' => 'Appuntamento aggiornato',
            'moved' => 'Appuntamento spostato',
            'cancelled' => 'Appuntamento annullato',
            default => 'Appuntamento confermato',
        };
        $expires = CarbonImmutable::parse($booking->day, Availability::ZONE)->endOfDay()->addDay();
        if ($expires->isPast()) {
            return;
        }
        $url = $forOperator ? null : URL::temporarySignedRoute('booking.manage', $expires, [
            'appointment' => $booking->id, 'key' => $this->recipientKey,
        ]);
        $path = $company->booking_page['logo'] ?? null;
        $disk = Storage::disk('local');
        $logo = $path ? $disk->get($path) : null;
        $mime = $logo ? (new \finfo(FILEINFO_MIME_TYPE))->buffer($logo) : null;
        if (! in_array($mime, ['image/png', 'image/jpeg', 'image/webp'], true)) {
            $logo = null;
        }

        $calendar = $booking->cancelled_at ? null : new BookingCalendar($booking);
        Mail::send('booking.summary', [
            'forOperator' => $forOperator,
            'previous' => $this->previous ?? null,
            'googleUrl' => $calendar?->googleUrl(),
            ...$booking->summary(), 'manageUrl' => $url, 'logo' => $logo,
            'logoMime' => $mime, 'title' => $title, 'event' => $event,
        ], function (Message $message) use ($recipient, $company, $title, $calendar) {
            if ($calendar) {
                $message->attachData($calendar->ics(), 'appuntamento.ics', ['mime' => 'text/calendar']);
            }
            $message->to($recipient)
                ->from(config('mail.from.address'), $company->name)
                ->subject($title.' · '.$company->name);
            if ($company->email) {
                $message->replyTo($company->email, $company->name);
            }
        });
    }
}
