<?php

namespace App\Services;

use App\Models\Company;
use App\Models\Unavailability;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class Availability
{
    public const ZONE = 'Europe/Rome';

    /**
     * @return Collection<int, Unavailability>
     */
    public function blocks(Company $company, string $day): Collection
    {
        $company->loadMissing('unavailabilities');

        return $company->unavailabilities->filter(fn ($row) => $row->first_day <= $day && $row->last_day >= $day)->values();
    }

    /**
     * @return array<int, array{start: string, end: string}>
     */
    public function hours(Company $company, CarbonImmutable $date, ?int $operator = null): array
    {
        $hours = $company->opening_hours[$date->dayOfWeekIso - 1] ?? [];
        foreach ($this->blocks($company, $date->toDateString()) as $row) {
            if ($row->operator_id !== null && $row->operator_id !== $operator) {
                continue;
            }
            if (! $row->starts) {
                return [];
            }
            $from = substr($row->starts, 0, 5);
            $to = substr($row->ends, 0, 5);
            $remaining = [];
            foreach ($hours as $period) {
                if ($period['start'] < $from) {
                    $remaining[] = ['start' => $period['start'], 'end' => min($period['end'], $from)];
                }
                if ($period['end'] > $to) {
                    $remaining[] = ['start' => max($period['start'], $to), 'end' => $period['end']];
                }
            }
            $hours = $remaining;
        }

        return $hours;
    }

    // Local wall-clock times. Offer quarter-hour steps and the first minute after a booking.
    /**
     * @param  iterable<\stdClass>|null  $busy
     * @return array<string, string>
     */
    public function slots(Company $company, string $day, int $operator, int $duration, ?int $except, ?iterable $busy = null): array
    {
        $now = CarbonImmutable::now(self::ZONE);
        $date = CarbonImmutable::parse($day, self::ZONE);
        $hours = $this->hours($company, $date, $operator);
        if (! $hours || $day < $now->toDateString()) {
            return [];
        }

        $busy ??= DB::table('appointments')->where('operator_id', $operator)
            ->where('day', $day)->whereNull('cancelled_at')
            ->when($except, fn ($q) => $q->where('id', '!=', $except))
            ->orderBy('starts')->get(['starts', 'ends']);

        $slots = [];
        foreach ($hours as $period) {
            $open = $date->setTimeFromTimeString($period['start']);
            $close = $date->setTimeFromTimeString($period['end']);
            $candidates = [];
            for ($time = $open; $time < $close; $time = $time->addMinutes(15)) {
                $candidates[] = $time;
            }
            foreach ($busy as $event) {
                $candidates[] = $date->setTimeFromTimeString($event->ends);
            }
            // Keep an off-grid start editable even if the preceding appointment was cancelled.
            if ($except) {
                $original = DB::table('appointments')->where('id', $except)
                    ->where('day', $day)->where('operator_id', $operator)->value('starts');
                if ($original) {
                    $candidates[] = $date->setTimeFromTimeString($original);
                }
            }
            foreach ($candidates as $start) {
                $end = $start->addMinutes($duration);
                if ($start < $open || $start < $now || $end > $close || $end->format('H:i') <= $start->format('H:i')) {
                    continue;
                }
                foreach ($busy as $event) {
                    if ($event->starts < $end->format('H:i:s') && $event->ends > $start->format('H:i:s')) {
                        continue 2;
                    }
                }
                $slots[$start->format('H:i')] = $end->format('H:i');
            }
        }
        ksort($slots);

        return $slots;
    }
}
