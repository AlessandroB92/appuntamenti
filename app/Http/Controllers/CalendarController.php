<?php

namespace App\Http\Controllers;

use App\Jobs\SendBookingConfirmation;
use App\Models\Appointment;
use App\Models\Company;
use App\Models\User;
use App\Services\Availability;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CalendarController extends Controller
{
    private function appointments(Request $request, Company $company): Builder
    {
        $user = $request->user();

        return DB::table('appointments')->where('appointments.company_id', $company->id)
            ->whereNull('cancelled_at')
            ->when($user->isOperator(), fn ($q) => $q->where('operator_id', $user->id));
    }

    public function dashboard(Request $request): Response
    {
        $user = $request->user();
        $company = $user->company;
        abort_unless($user->isOperator() && $company, 403);
        $now = CarbonImmutable::now(Availability::ZONE);
        $day = $now->toDateString();
        $agenda = $this->appointments($request, $company)
            ->join('services as s', 's.id', '=', 'appointments.service_id')
            ->join('locations as l', 'l.id', '=', 'appointments.location_id')
            ->select('appointments.id', 'customer', 'day', 'starts', 'ends', 'outcome', 's.name as service', 'l.name as location')
            ->orderBy('day')->orderBy('starts');

        return Inertia::render('operator-dashboard', [
            'company' => $company->only(['id', 'name']),
            'today' => $day,
            'time' => $now->format('H:i'),
            'agenda' => (clone $agenda)->where('day', $day)->get(),
            'upcoming' => $agenda->where('day', '>', $day)->whereNull('outcome')->first(),
        ]);
    }

    public function outcome(Request $request, Company $company, int $appointment): RedirectResponse
    {
        $data = $request->validate(['outcome' => 'present|nullable|in:completed,no_show']);
        DB::transaction(function () use ($request, $company, $appointment, $data) {
            $query = $this->appointments($request, $company)->where('id', $appointment);
            $row = $query->lockForUpdate()->first() ?? abort(404);
            if (CarbonImmutable::parse($row->day.' '.$row->starts, Availability::ZONE)->isFuture()) {
                throw ValidationException::withMessages(['outcome' => 'Puoi registrare l’esito dall’inizio dell’appuntamento.']);
            }
            $query->update(['outcome' => $data['outcome'], 'updated_at' => now()]);
        });

        return back()->with('success', 'Esito aggiornato.');
    }

    public function index(Request $request, Company $company, Availability $availability): Response
    {
        abort_unless(validator($request->query(), [
            'date' => 'sometimes|date_format:Y-m-d',
            'view' => 'sometimes|in:day,week,month',
        ])->passes(), 404);
        $user = $request->user();
        $today = CarbonImmutable::today(Availability::ZONE);
        $date = CarbonImmutable::parse($request->input('date', $today->toDateString()), Availability::ZONE);
        $view = $request->input('view', $user->isCompanyAdmin() ? 'day' : 'week');
        $first = match ($view) {
            'month' => $date->startOfMonth()->startOfWeek(1),
            'week' => $date->startOfWeek(1),
            default => $date,
        };
        $last = match ($view) {
            'month' => $date->endOfMonth()->endOfWeek(0),
            'week' => $first->addDays(6),
            default => $date,
        };
        $days = [];
        for ($d = $first; $d <= $last; $d = $d->addDay()) {
            $dateKey = $d->toDateString();
            $days[] = ['date' => $dateKey, 'hours' => $availability->hours($company, $d, $user->isOperator() ? $user->id : null),
                'blocks' => $availability->blocks($company, $dateKey)
                    ->filter(fn ($row) => ! $user->isOperator() || ! $row->operator_id || $row->operator_id === $user->id)
                    ->values()->map->only(['operator_id', 'starts', 'ends', 'reason'])];
        }

        $operators = $company->users()->where('role', 'operator')
            ->when($user->isOperator(), fn ($q) => $q->whereKey($user->id))
            ->with(['services' => fn ($q) => $q->where('services.company_id', $company->id)
                ->where('is_active', true)->select('services.id')])
            ->orderBy('name')->get(['id', 'name']);

        return Inertia::render('admin/calendar', [
            'company' => $company->only(['id', 'name']),
            'bookingPath' => $user->isCompanyAdmin() && $company->is_active ? '/prenota/'.$company->slug : null,
            'companies' => $user->isSuperAdmin() ? Company::orderBy('name')->get(['id', 'name']) : [],
            'isSuperAdmin' => $user->isSuperAdmin(),
            'personal' => $user->isOperator(),
            'today' => $today->toDateString(),
            'date' => $date->toDateString(),
            'view' => $view,
            'days' => $days,
            'operators' => $operators,
            'locations' => $company->locations()->orderBy('name')->get(['id', 'name']),
            'services' => $company->services()->orderBy('name')->get(['id', 'name', 'location_id', 'duration_minutes']),
            'events' => $this->appointments($request, $company)
                ->whereBetween('day', [$first->toDateString(), $last->toDateString()])
                ->orderBy('day')->orderBy('starts')->get(),
            'success' => session('success'),
        ]);
    }

    /**
     * @return array<int, mixed>
     */
    private function options(Request $request, Company $company, Availability $availability, ?int $except): array
    {
        $data = $request->validate([
            'day' => 'required|date_format:Y-m-d',
            'operator_id' => 'required|integer',
            'service_id' => 'required|integer',
        ]);
        $operator = (int) $data['operator_id'];
        abort_if($request->user()->isOperator() && $operator !== $request->user()->id, 403);
        $service = $company->services()->where('is_active', true)
            ->whereHas('operators', fn ($q) => $q->where('users.company_id', $company->id)->whereKey($operator))
            ->find((int) $data['service_id']);
        if (! $service) {
            throw ValidationException::withMessages(['service_id' => 'Servizio non disponibile per questo operatore.']);
        }

        return [$data, $service, $availability->slots($company, $data['day'], $operator, $service->duration_minutes, $except)];
    }

    public function slots(Request $request, Company $company, Availability $availability): JsonResponse
    {
        $except = $request->integer('except') ?: null;
        if ($except) {
            abort_unless($this->appointments($request, $company)->where('id', $except)->exists(), 404);
        }
        [, , $slots] = $this->options($request, $company, $availability, $except);

        return response()->json(['slots' => $slots])->header('Cache-Control', 'no-store');
    }

    public function save(Request $request, Company $company, Availability $availability, ?int $appointment = null): RedirectResponse
    {
        $fields = $request->validate([
            'customer' => 'required|string|max:150',
            'phone' => 'nullable|string|max:40',
            'email' => 'nullable|email|max:255',
            'notify_customer' => 'sometimes|boolean',
            'starts' => 'required|date_format:H:i',
            'view' => 'required|in:day,week,month',
        ]);
        $conflict = ['starts' => 'Orario non più disponibile. Scegli un’altra fascia.'];
        try {
            [$saved, $before] = DB::transaction(function () use ($request, $company, $availability, $appointment, $fields, $conflict) {
                $existing = $this->appointments($request, $company)->where('id', $appointment);
                $before = null;
                if ($appointment !== null) {
                    $before = (new Appointment)->newFromBuilder((array) ($existing->lockForUpdate()->first() ?? abort(404)));
                    if ($before->outcome) {
                        throw ValidationException::withMessages(['starts' => 'Rimuovi prima l’esito registrato.']);
                    }
                }
                if (! User::where('company_id', $company->id)->whereKey($request->integer('operator_id'))->lockForUpdate()->first()) {
                    throw ValidationException::withMessages(['operator_id' => 'Operatore non disponibile.']);
                }
                [$data, $service, $slots] = $this->options($request, $company, $availability, $appointment);
                if (! isset($slots[$fields['starts']])) {
                    throw ValidationException::withMessages($conflict);
                }
                $row = [
                    ...$data,
                    'company_id' => $company->id,
                    'location_id' => $service->location_id,
                    'customer' => $fields['customer'],
                    'phone' => $fields['phone'] ?? null,
                    'email' => $fields['email'] ?? null,
                    'notify_customer' => $fields['notify_customer'] ?? $before->notify_customer ?? true,
                    'starts' => $fields['starts'],
                    'ends' => $slots[$fields['starts']],
                    'updated_at' => now(),
                ];
                if ($appointment !== null) {
                    if ($before->day !== $row['day'] || substr($before->starts, 0, 5) !== $row['starts']
                        || $before->email !== $row['email']) {
                        $row['reminder_queued_at'] = null;
                    }
                    $existing->update($row);

                    return [Appointment::findOrFail($appointment), $before];
                }

                $id = DB::table('appointments')->insertGetId([...$row, 'created_at' => now()]);

                return [Appointment::findOrFail($id), null];
            });
        } catch (QueryException $error) {
            if ($error->getCode() !== '23P01') {
                throw $error;
            }
            throw ValidationException::withMessages($conflict);
        }

        if (! $before || $before->email !== $saved->email) {
            SendBookingConfirmation::schedule($saved);
        } elseif ($before->timeLabel() !== $saved->timeLabel()) {
            SendBookingConfirmation::schedule($saved, 'moved', $before->timeLabel());
        } elseif ($before->revision() !== $saved->revision() || $before->customer !== $saved->customer) {
            SendBookingConfirmation::schedule($saved, 'updated');
        }

        return to_route('calendar.index', ['company' => $company, 'date' => $request->input('day'), 'view' => $fields['view']])
            ->with('success', $appointment ? 'Appuntamento aggiornato.' : 'Appuntamento creato.');
    }

    public function cancel(Request $request, Company $company, int $appointment): RedirectResponse
    {
        $request->validate(['notify_customer' => 'sometimes|boolean']);
        $saved = DB::transaction(function () use ($request, $company, $appointment) {
            $query = $this->appointments($request, $company)->where('id', $appointment);
            $current = $query->lockForUpdate()->first() ?? abort(404);
            if ($current->outcome) {
                throw ValidationException::withMessages(['starts' => 'Rimuovi prima l’esito registrato.']);
            }
            $query->update(['cancelled_at' => now(), 'updated_at' => now(),
                'notify_customer' => $request->boolean('notify_customer', (bool) $current->notify_customer)]);

            return Appointment::findOrFail($appointment);
        });
        SendBookingConfirmation::schedule($saved, 'cancelled');

        return back()->with('success', 'Appuntamento annullato.');
    }
}
