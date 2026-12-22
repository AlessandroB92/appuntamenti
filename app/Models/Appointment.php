<?php

namespace App\Models;

use App\Services\Availability;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Appointment extends Model
{
    protected function casts(): array
    {
        return ['notify_customer' => 'boolean'];
    }

    public function timeLabel(): string
    {
        return $this->startTime()->format('d/m/Y H:i').' – '.substr($this->ends, 0, 5);
    }

    /** @return BelongsTo<Company, $this> */
    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    /** @return BelongsTo<User, $this> */
    public function operator(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }

    /** @return BelongsTo<Service, $this> */
    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    /** @return BelongsTo<Location, $this> */
    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    // Revoke the link when the booking is reassigned to another customer.
    public function recipientKey(): string
    {
        return hash_hmac('sha256', serialize([$this->id, $this->company_id, $this->email, $this->customer]), config('app.key'));
    }

    public function revision(): string
    {
        return hash('sha256', serialize($this->only([
            'day', 'starts', 'ends', 'location_id', 'operator_id', 'service_id', 'cancelled_at',
        ])));
    }

    public function startTime(): CarbonImmutable
    {
        return CarbonImmutable::parse($this->day.' '.$this->starts, Availability::ZONE);
    }

    public function deadline(): CarbonImmutable
    {
        return $this->startTime()->subHours($this->company->booking_page['notice_hours'] ?? 0);
    }

    public function canChange(): bool
    {
        return ! $this->cancelled_at && $this->company->is_active && $this->deadline()->isFuture();
    }

    public function durationMinutes(): int
    {
        $end = CarbonImmutable::parse($this->day.' '.$this->ends, Availability::ZONE);

        return (int) $this->startTime()->diffInMinutes($end);
    }

    /**
     * @return array<string, mixed>
     */
    public function summary(): array
    {
        $start = $this->startTime();
        $end = CarbonImmutable::parse($this->day.' '.$this->ends, Availability::ZONE);
        $start->locale('it');
        $color = $this->company->booking_page['color'] ?? '#087668';

        return [
            'appointment' => $this,
            'company' => $this->company,
            'date' => $start->isoFormat('dddd D MMMM YYYY'),
            'time' => $start->format('H:i').' – '.$end->format('H:i'),
            'minutes' => $this->durationMinutes(),
            'deadline' => $this->deadline()->format('d/m/Y H:i'),
            'canChange' => $this->canChange(),
            'color' => $color,
            'ink' => sprintf('#%02x%02x%02x', ...array_map(fn ($n) => (int) ($n * 0.44), sscanf($color, '#%02x%02x%02x'))),
        ];
    }
}
