<?php

namespace App\Console\Commands;

use App\Jobs\SendBookingConfirmation;
use App\Models\Appointment;
use App\Services\Availability;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class RemindAppointments extends Command
{
    protected $signature = 'appointments:remind';

    protected $description = 'Invia i promemoria 24 ore prima degli appuntamenti';

    public function handle(): void
    {
        $now = CarbonImmutable::now('UTC');
        $target = $now->addHours(24)->setTimezone(Availability::ZONE);
        $pending = Appointment::whereNull('cancelled_at')
            ->whereNull('reminder_queued_at')
            ->whereBetween('day', [$target->subHour()->toDateString(), $target->toDateString()])
            ->whereHas('company', fn ($query) => $query->where('is_active', true));

        foreach ($pending->lazyById(100) as $booking) {
            $due = $booking->startTime()->utc()->subHours(24);
            // Allow a short scheduler outage, without reminding last-minute bookings.
            if ($due > $now || $due <= $now->subHour() || $booking->created_at > $due) {
                continue;
            }

            DB::transaction(function () use ($pending, $booking, $now) {
                $current = (clone $pending)->lockForUpdate()->find($booking->id);
                if (! $current || $current->revision() !== $booking->revision()
                    || $current->recipientKey() !== $booking->recipientKey()) {
                    return;
                }
                // Use the database queue in the same transaction as the duplicate guard.
                DB::table('appointments')->where('id', $current->id)->update(['reminder_queued_at' => $now]);
                foreach ([true, false] as $forOperator) {
                    if ($forOperator || ($current->email && $current->notify_customer)) {
                        SendBookingConfirmation::dispatch($current->id, $current->recipientKey(), $current->revision(), 'reminder', null, $forOperator)
                            ->beforeCommit();
                    }
                }
            });
        }
    }
}
