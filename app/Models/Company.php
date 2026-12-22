<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property array<string, mixed>|null $booking_page
 * @property array<int, array<int, array{start: string, end: string}>>|null $opening_hours
 */
#[Fillable(['name', 'slug', 'email', 'phone', 'is_active', 'trade_name', 'vat_number', 'tax_code', 'sdi_code', 'pec', 'website', 'address', 'street_number', 'postal_code', 'city', 'province', 'country_code'])]
class Company extends Model
{
    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'opening_hours' => 'array', 'booking_page' => 'array'];
    }

    /**
     * @return array<string, mixed>
     */
    public function bookingPage(): array
    {
        $page = $this->booking_page ?? [];
        if (isset($page['logo'])) {
            $page['logo'] = route('booking.logo', ['company' => $this->slug, 'v' => md5($page['logo'])], false);
        }

        return $page;
    }

    /** @return HasMany<User, $this> */
    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /** @return HasMany<Unavailability, $this> */
    public function unavailabilities(): HasMany
    {
        return $this->hasMany(Unavailability::class);
    }

    /** @return HasMany<Location, $this> */
    public function locations(): HasMany
    {
        return $this->hasMany(Location::class);
    }

    /** @return HasMany<Service, $this> */
    public function services(): HasMany
    {
        return $this->hasMany(Service::class);
    }
}
