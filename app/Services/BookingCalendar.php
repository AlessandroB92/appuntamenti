<?php

namespace App\Services;

use App\Models\Appointment;
use Carbon\CarbonImmutable;

class BookingCalendar
{
    private const UTC = 'Ymd\THis\Z';

    public function __construct(private Appointment $booking) {}

    /**
     * @return array<string, mixed>
     */
    private function fields(): array
    {
        $booking = $this->booking;
        $location = $booking->location;

        return [
            'text' => $booking->company->name.' · '.$booking->service->name,
            'details' => 'Operatore: '.$booking->operator->name,
            'location' => implode(', ', array_filter([$location->name, $location->address])),
            'start' => $booking->startTime()->utc()->format(self::UTC),
            'end' => CarbonImmutable::parse($booking->day.' '.$booking->ends, Availability::ZONE)->utc()->format(self::UTC),
        ];
    }

    public function googleUrl(): string
    {
        $data = $this->fields();

        return 'https://calendar.google.com/calendar/render?'.http_build_query([
            'action' => 'TEMPLATE',
            'dates' => $data['start'].'/'.$data['end'],
            'stz' => Availability::ZONE,
            'etz' => Availability::ZONE,
            'text' => $data['text'],
            'details' => $data['details'],
            'location' => $data['location'],
        ], '', '&', PHP_QUERY_RFC3986);
    }

    private function escape(string $value): string
    {
        return strtr($value, [
            '\\' => '\\\\', ',' => '\,', ';' => '\;',
            "\r\n" => '\n', "\r" => '\n', "\n" => '\n',
        ]);
    }

    private function fold(string $line): string
    {
        $parts = [];
        while (strlen($line) > 75) {
            $part = mb_strcut($line, 0, 75, 'UTF-8');
            $parts[] = $part;
            $line = ' '.substr($line, strlen($part));
        }
        $parts[] = $line;

        return implode("\r\n", $parts);
    }

    public function ics(): string
    {
        $data = $this->fields();
        $uid = hash_hmac('sha256', 'calendar:'.$this->booking->id, config('app.key'));
        $lines = [
            'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Appuntamenti//Prenotazioni//IT',
            'BEGIN:VEVENT',
            'UID:'.$uid,
            'SEQUENCE:'.$this->booking->updated_at->timestamp,
            'DTSTAMP:'.gmdate(self::UTC),
            'DTSTART:'.$data['start'],
            'DTEND:'.$data['end'],
            'SUMMARY:'.$this->escape($data['text']),
            'DESCRIPTION:'.$this->escape($data['details']),
            'LOCATION:'.$this->escape($data['location']),
            'STATUS:CONFIRMED',
            'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY',
            'DESCRIPTION:Promemoria appuntamento', 'END:VALARM',
            'END:VEVENT', 'END:VCALENDAR',
        ];

        return implode("\r\n", array_map($this->fold(...), $lines))."\r\n";
    }
}
