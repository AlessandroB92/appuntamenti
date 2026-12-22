<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;

class Unavailability extends Model
{
    public $timestamps = false;

    protected $fillable = ['operator_id', 'first_day', 'last_day', 'starts', 'ends', 'reason', 'holiday'];

    /**
     * @return Collection<int, Appointment>
     */
    public function conflicts(): Collection
    {
        return Appointment::where('company_id', $this->company_id)->whereNull('cancelled_at')
            ->whereBetween('day', [$this->first_day, $this->last_day])
            ->when($this->operator_id, fn ($q) => $q->where('operator_id', $this->operator_id))
            ->when($this->starts, fn ($q) => $q->where('starts', '<', $this->ends)->where('ends', '>', $this->starts))
            ->orderBy('day')->orderBy('starts')->get(['id', 'day', 'starts', 'customer', 'operator_id']);
    }
}
