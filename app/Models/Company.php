<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'slug', 'email', 'phone', 'is_active'])]
class Company extends Model
{
    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'opening_hours' => 'array', 'booking_page' => 'array'];
    }

    public function bookingPage(): array
    {
        $page = $this->booking_page ?? [];
        if (isset($page['logo'])) {
            $page['logo'] = route('booking.logo', ['company' => $this->slug, 'v' => md5($page['logo'])], false);
        }

        return $page;
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function unavailabilities(): HasMany
    {
        return $this->hasMany(Unavailability::class);
    }

    public function locations(): HasMany
    {
        return $this->hasMany(Location::class);
    }

    public function services(): HasMany
    {
        return $this->hasMany(Service::class);
    }
}
