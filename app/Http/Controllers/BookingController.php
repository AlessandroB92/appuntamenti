<?php

namespace App\Http\Controllers;

use App\Jobs\SendBookingConfirmation;
use App\Models\Company;
use App\Models\Service;
use App\Models\User;
use App\Services\Availability;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class BookingController extends Controller
{
    /**
     * @return HasMany<Service, Company>
     */
    private function catalog(Company $company): HasMany
    {
        abort_unless($company->is_active, 404);

        return $company->services()->where('is_active', true)
            ->whereHas('location', fn ($q) => $q->where('company_id', $company->id))
            ->with(['location:id,name,address', 'operators' => fn ($q) => $q
                ->where('users.company_id', $company->id)->orderBy('users.id')->select('users.id', 'users.name')]);
    }

    public function show(Company $company, Availability $availability): Response
    {
        $today = CarbonImmutable::today(Availability::ZONE);
        $catalog = $this->catalog($company)->orderBy('name')->get()
            ->filter(fn ($s) => $s->operators->isNotEmpty());
        $busy = $this->busyWeek($catalog->pluck('operators')->collapse()->pluck('id')->unique(), $today);
        $services = $catalog->map(fn ($s) => [
            'id' => $s->id, 'name' => $s->name, 'minutes' => $s->duration_minutes,
            'description' => $s->description,
            'next' => $this->firstSlot($company, $s, $today, $busy, $availability),
            'location' => $s->location,
            'operators' => $s->operators->map->only(['id', 'name']),
        ])->values();

        return Inertia::render('booking', [
            'company' => $company->only(['name', 'slug', 'phone', 'email']),
            'page' => $company->bookingPage(),
            'services' => $services,
            'today' => $today->toDateString(),
            'hours' => collect(range(0, 6))->map(fn ($i) => collect($availability->hours($company, $today->startOfWeek(1)->addDays($i)))
                ->map(fn ($p) => substr($p['start'], 0, 5).' – '.substr($p['end'], 0, 5))->implode(' · ')),
            'confirmation' => session('booking.'.$company->id),
        ]);
    }

    /**
     * @return array{Service, \Illuminate\Database\Eloquent\Collection<int, User>, CarbonImmutable}
     */
    private function selection(Request $request, Company $company): array
    {
        $data = $request->validate([
            'day' => 'required|date_format:Y-m-d|after_or_equal:'.CarbonImmutable::today(Availability::ZONE)->toDateString().'|before:9999-12-25',
            'service_id' => 'required|integer',
            'operator_id' => 'nullable|integer',
        ]);
        $service = $this->catalog($company)->find((int) $data['service_id']);
        $operators = $service?->operators;
        if (isset($data['operator_id']) && $operators) {
            $operators = $operators->where('id', $data['operator_id']);
        }
        if (! $operators || $operators->isEmpty()) {
            throw ValidationException::withMessages(['service_id' => 'Servizio o operatore non disponibile. Ricarica la pagina.']);
        }

        return [$service, $operators, CarbonImmutable::parse($data['day'], Availability::ZONE)];
    }

    /**
     * @param  Collection<string, Collection<int, \stdClass>>  $busy
     * @return array{day: string, time: string}|null
     */
    private function firstSlot(Company $company, Service $service, CarbonImmutable $first, Collection $busy, Availability $availability): ?array
    {
        for ($i = 0; $i < 7; $i++) {
            $day = $first->addDays($i)->toDateString();
            $starts = [];
            foreach ($service->operators as $operator) {
                $slots = $availability->slots($company, $day, $operator->id, $service->duration_minutes,
                    null, $busy->get($day.'-'.$operator->id, []));
                if ($slots) {
                    $starts[] = array_key_first($slots);
                }
            }
            if ($starts) {
                return ['day' => $day, 'time' => min($starts)];
            }
        }

        return null;
    }

    /**
     * @param  Collection<int, mixed>  $ids
     * @return Collection<string, Collection<int, \stdClass>>
     */
    private function busyWeek(Collection $ids, CarbonImmutable $first): Collection
    {
        return DB::table('appointments')->whereIn('operator_id', $ids)
            ->whereBetween('day', [$first->toDateString(), $first->addDays(6)->toDateString()])
            ->whereNull('cancelled_at')->get(['day', 'operator_id', 'starts', 'ends'])
            ->groupBy(fn ($row) => $row->day.'-'.$row->operator_id);
    }

    public function times(Request $request, Company $company, Availability $availability): JsonResponse
    {
        [$service, $operators, $first] = $this->selection($request, $company);
        $busy = $this->busyWeek($operators->pluck('id'), $first);

        $week = [];
        for ($i = 0; $i < 7; $i++) {
            $day = $first->addDays($i)->toDateString();
            $slots = [];
            foreach ($operators as $operator) {
                $slots += $availability->slots($company, $day, $operator->id, $service->duration_minutes,
                    null, $busy->get($day.'-'.$operator->id, []));
            }
            ksort($slots);
            $week[$day] = $slots;
        }

        return response()->json($week)->header('Cache-Control', 'no-store');
    }

    public function store(Request $request, Company $company, Availability $availability): RedirectResponse
    {
        [$service, $operators, $date] = $this->selection($request, $company);
        $data = $request->validate([
            'first' => 'required|string|max:74',
            'last' => 'required|string|max:75',
            'email' => 'required|email|max:255',
            'phone' => ['required', 'string', 'max:40', 'regex:/^(?=(?:\D*\d){5})[0-9+(). \-]+$/'],
            'starts' => 'required|date_format:H:i',
            'location_id' => 'required|integer',
            'minutes' => 'required|integer',
        ], [
            'required' => 'Compila questo campo.',
            'email.email' => 'Inserisci un indirizzo email valido.',
            'phone.regex' => 'Inserisci un numero di telefono valido.',
        ]);
        if ((int) $data['location_id'] !== $service->location_id || (int) $data['minutes'] !== $service->duration_minutes) {
            throw ValidationException::withMessages(['service_id' => 'Sede o durata cambiate. Ricarica la pagina.']);
        }

        $day = $date->toDateString();
        $start = $data['starts'];
        foreach ($operators as $operator) {
            try {
                [$id, $slots] = DB::transaction(function () use ($company, $operator, $service, $availability, $day, $start, $data) {
                    if (! User::whereKey($operator->id)->lockForUpdate()->first()) {
                        return [null, []];
                    }
                    $slots = $availability->slots($company, $day, $operator->id, $service->duration_minutes, null);
                    if (! isset($slots[$start])) {
                        return [null, []];
                    }

                    return [DB::table('appointments')->insertGetId([
                        'company_id' => $company->id, 'location_id' => $service->location_id,
                        'service_id' => $service->id, 'operator_id' => $operator->id,
                        'customer' => $data['first'].' '.$data['last'], 'phone' => $data['phone'],
                        'email' => $data['email'], 'day' => $day, 'starts' => $start, 'ends' => $slots[$start],
                        'created_at' => now(), 'updated_at' => now(),
                    ]), $slots];
                });
                if (! $id) {
                    continue;
                }
            } catch (QueryException $error) {
                if ($error->getCode() === '23P01') {
                    continue;
                }
                throw $error;
            }

            SendBookingConfirmation::schedule($id);

            return to_route('booking.show', ['company' => $company->slug])->with('booking.'.$company->id, [
                'operator' => $operator->name, 'service' => $service->name, 'location' => $service->location,
                'day' => $day, 'start' => $start, 'end' => $slots[$start],
            ]);
        }

        throw ValidationException::withMessages(['starts' => 'Questo orario non è più libero. Scegline un altro.']);
    }
}
