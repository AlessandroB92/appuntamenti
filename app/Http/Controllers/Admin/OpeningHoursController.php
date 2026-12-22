<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Services\Availability;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class OpeningHoursController extends Controller
{
    /**
     * @param  array<int, mixed>|null  $hours
     * @return array<int, mixed>
     */
    private function orderedWeek(?array $hours): array
    {
        // Validation can put closed days first. Keep weekday keys so JSON stays a Monday-first list.
        return array_map(fn (int $day) => $hours[$day] ?? [], range(0, 6));
    }

    public function edit(Request $request, Company $company): Response
    {
        $super = $request->user()->isSuperAdmin();
        $personal = $request->user()->isOperator();
        $today = CarbonImmutable::today(Availability::ZONE)->toDateString();
        $operators = $company->users()->where('role', 'operator')
            ->when($personal, fn ($q) => $q->whereKey($request->user()->id))->orderBy('name')->get(['id', 'name']);
        $blocks = $company->unavailabilities()->where('last_day', '>=', $today)
            ->when($personal, fn ($q) => $q->where('operator_id', $request->user()->id))
            ->orderBy('first_day')->get();
        $conflicts = DB::table('appointments as a')
            ->join('unavailabilities as b', 'b.company_id', '=', 'a.company_id')
            ->whereIn('b.id', $blocks->modelKeys())->whereNull('a.cancelled_at')
            ->whereColumn('a.day', '>=', 'b.first_day')->whereColumn('a.day', '<=', 'b.last_day')
            ->where(fn ($q) => $q->whereNull('b.operator_id')->orWhereColumn('a.operator_id', 'b.operator_id'))
            ->where(fn ($q) => $q->whereNull('b.starts')->orWhere(fn ($q) => $q->whereColumn('a.starts', '<', 'b.ends')->whereColumn('a.ends', '>', 'b.starts')))
            ->orderBy('a.day')->orderBy('a.starts')
            ->get(['b.id as block_id', 'a.id', 'a.day', 'a.starts', 'a.customer', 'a.operator_id'])->groupBy('block_id');
        foreach ($blocks as $block) {
            $block->setAttribute('conflicting', $conflicts->get($block->id, []));
        }

        return Inertia::render('admin/hours', [
            'personal' => $personal, 'today' => $today, 'operators' => $operators, 'blocks' => $blocks,
            'company' => $company->only(['id', 'name']),
            'companies' => $super ? Company::orderBy('name')->get(['id', 'name']) : [],
            'isSuperAdmin' => $super,
            'week' => $personal ? [] : $this->orderedWeek($company->opening_hours),
            'success' => session('success'),
        ]);
    }

    /**
     * @return array<array-key, mixed>
     */
    private function holidays(int $year): array
    {
        $easter = CarbonImmutable::createMidnightDate($year, 3, 21, Availability::ZONE)->addDays(easter_days($year));

        return [
            '01-01' => 'Capodanno', '01-06' => 'Epifania',
            $easter->format('m-d') => 'Pasqua', $easter->addDay()->format('m-d') => 'Lunedì dell’Angelo',
            '04-25' => 'Liberazione', '05-01' => 'Festa del lavoro', '06-02' => 'Festa della Repubblica',
            '08-15' => 'Ferragosto', '10-04' => 'San Francesco d’Assisi', '11-01' => 'Ognissanti',
            '12-08' => 'Immacolata Concezione', '12-25' => 'Natale', '12-26' => 'Santo Stefano',
        ];
    }

    public function store(Request $request, Company $company): RedirectResponse
    {
        $today = CarbonImmutable::today(Availability::ZONE);
        $personal = $request->user()->isOperator();
        $request->validate(['kind' => 'required|in:closure,absence,holidays']);
        abort_if($personal && $request->kind !== 'absence', 403);
        $rows = [];
        if ($request->kind === 'holidays') {
            $year = $request->validate(['year' => 'required|integer|between:'.$today->year.','.($today->year + 1)])['year'];
            foreach ($this->holidays((int) $year) as $md => $name) {
                $day = $year.'-'.$md;
                if ($day >= $today->toDateString()) {
                    $rows[] = ['first_day' => $day, 'last_day' => $day, 'holiday' => $day, 'reason' => $name, 'operator_id' => null];
                }
            }
        } else {
            $row = $request->validate([
                'first_day' => 'required|date_format:Y-m-d|after_or_equal:'.$today->toDateString(),
                'last_day' => 'required|date_format:Y-m-d|after_or_equal:first_day',
                'starts' => 'nullable|required_with:ends|date_format:H:i',
                'ends' => 'nullable|required_with:starts|date_format:H:i|after:starts',
                'reason' => 'required|string|max:100',
                'operator_id' => 'nullable|required_if:kind,absence|integer|prohibited_if:kind,closure',
            ], ['last_day.after_or_equal' => 'Controlla la data finale.', 'ends.after' => 'La fine deve seguire l’inizio.',
                'first_day.after_or_equal' => 'Scegli una data da oggi in poi.']);
            if ($request->kind === 'absence') {
                abort_if($personal && (int) $row['operator_id'] !== $request->user()->id, 403);
                abort_unless($company->users()->where('role', 'operator')->whereKey($row['operator_id'])->exists(), 403);
            } else {
                $row['operator_id'] = null;
            }
            $rows[] = $row;
        }

        $count = DB::transaction(function () use ($company, $rows, $request) {
            Company::whereKey($company->id)->lockForUpdate()->firstOrFail();
            $warnings = [];
            $count = 0;
            foreach ($rows as $row) {
                $duplicate = $company->unavailabilities()->where('operator_id', $row['operator_id'])
                    ->where('first_day', '<=', $row['first_day'])->where('last_day', '>=', $row['last_day'])
                    ->where(function ($q) use ($row) {
                        $q->whereNull('starts');
                        if (isset($row['starts'])) {
                            $q->orWhere(fn ($q) => $q->where('starts', '<=', $row['starts'])->where('ends', '>=', $row['ends']));
                        }
                    })->exists();
                if ($duplicate) {
                    continue;
                }
                $block = $company->unavailabilities()->make($row);
                foreach ($block->conflicts() as $item) {
                    $warnings[] = $item->customer.' · '.$item->startTime()->format('d/m/Y H:i');
                }
                $block->save();
                $count++;
            }
            if ($warnings && ! $request->boolean('confirmed')) {
                throw ValidationException::withMessages(['confirmed' => implode("\n", $warnings)]);
            }

            return $count;
        });

        return back()->with('success', $count ? "Periodi aggiunti: $count. Gli appuntamenti esistenti restano validi." : 'Periodo già coperto o nessuna nuova festività.');
    }

    public function destroy(Request $request, Company $company, int $block): RedirectResponse
    {
        $row = $company->unavailabilities()->findOrFail($block);
        abort_if($request->user()->isOperator() && $row->operator_id !== $request->user()->id, 403);
        $row->delete();

        return back()->with('success', 'Disponibilità aggiornata.');
    }

    public function update(Request $request, Company $company): RedirectResponse
    {
        // Monday first. An empty list means the company is closed that day.
        $week = $request->validate([
            'week' => ['required', 'array', 'list', 'size:7'],
            'week.*' => ['array', 'list'],
            'week.*.*' => ['array:start,end'],
            'week.*.*.start' => ['required', 'date_format:H:i'],
            'week.*.*.end' => ['required', 'date_format:H:i'],
        ], ['week.*.*.*.date_format' => 'Inserisci un orario valido.'])['week'];

        foreach ($week as $day => $slots) {
            $previousEnd = null;
            foreach ($slots as $slot) {
                if ($slot['start'] >= $slot['end']) {
                    throw ValidationException::withMessages(["week.$day" => 'La chiusura deve seguire l’apertura.']);
                }
                if ($previousEnd !== null && $slot['start'] < $previousEnd) {
                    throw ValidationException::withMessages(["week.$day" => 'Inserisci le fasce in ordine, senza sovrapporle.']);
                }
                $previousEnd = $slot['end'];
            }
        }

        $company->opening_hours = $this->orderedWeek($week);
        $company->save();

        return to_route('admin.companies.hours', $company)->with('success', 'Orari salvati.');
    }
}
