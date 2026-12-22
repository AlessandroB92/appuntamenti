<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Company;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;

class CompanyController extends Controller
{
    public function index(): InertiaResponse
    {
        return Inertia::render('admin/companies', [
            'companies' => Company::query()
                ->withCount(['users', 'locations', 'services'])
                ->orderBy('name')
                ->get(),
            'success' => session('success'),
        ]);
    }

    public function show(Request $request, Company $company): InertiaResponse|RedirectResponse
    {
        if ($request->user()->isCompanyAdmin()) {
            return to_route('calendar.index', $company);
        }

        return Inertia::render('admin/company', [
            'company' => $company,
            'companies' => $request->user()->isSuperAdmin()
                ? Company::query()->where('is_active', true)->orderBy('name')->get(['id', 'name'])
                : collect([$company->only(['id', 'name'])]),
            'isSuperAdmin' => $request->user()->isSuperAdmin(),
            'counts' => [
                'users' => $company->users()->count(),
                'locations' => $company->locations()->count(),
                'services' => $company->services()->count(),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->registryData($request);

        $baseSlug = Str::slug($data['name']) ?: 'azienda';
        $slug = $baseSlug;
        $suffix = 2;

        while (Company::where('slug', $slug)->exists()) {
            $slug = $baseSlug.'-'.$suffix;
            $suffix++;
        }

        $company = Company::create([
            ...$data,
            'slug' => $slug,
            'is_active' => true,
        ]);

        return to_route('admin.companies.show', $company)->with('success', 'Azienda creata.');
    }

    public function update(Request $request, Company $company): RedirectResponse
    {
        $company->update($this->registryData($request, $company));

        return back()->with('success', 'Anagrafica aggiornata.');
    }

    /** @return array<string, mixed> */
    private function registryData(Request $request, ?Company $company = null): array
    {
        foreach (['tax_code', 'sdi_code', 'province'] as $field) {
            if (is_string($request->input($field))) {
                $request->merge([$field => strtoupper(trim($request->input($field)))]);
            }
        }
        foreach (['email', 'pec'] as $field) {
            if (is_string($request->input($field))) {
                $request->merge([$field => strtolower(trim($request->input($field)))]);
            }
        }
        $vat = Rule::unique('companies', 'vat_number');
        $tax = Rule::unique('companies', 'tax_code');
        if ($company) {
            $vat->ignore($company->id);
            $tax->ignore($company->id);
        }

        return $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'trade_name' => ['nullable', 'string', 'max:150'],
            'vat_number' => ['nullable', 'digits:11', $vat],
            'tax_code' => ['nullable', 'regex:/^(?:[A-Z0-9]{16}|[0-9]{11})$/', $tax],
            'sdi_code' => ['nullable', 'regex:/^[A-Z0-9]{7}$/'],
            'email' => ['nullable', 'email', 'max:255'],
            'pec' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
            'website' => ['nullable', 'url:http,https', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'street_number' => ['nullable', 'string', 'max:20'],
            'postal_code' => ['nullable', 'digits:5'],
            'city' => ['nullable', 'string', 'max:100'],
            'province' => ['nullable', 'regex:/^[A-Z]{2}$/'],
            'country_code' => ['sometimes', 'required', 'in:IT'],
        ], [
            'vat_number.digits' => 'Inserisci 11 cifre.',
            'vat_number.unique' => 'Partita IVA già associata a un’azienda.',
            'tax_code.unique' => 'Codice fiscale già associato a un’azienda.',
            'tax_code.regex' => 'Inserisci un codice fiscale di 16 caratteri o 11 cifre.',
            'sdi_code.regex' => 'Inserisci 7 caratteri alfanumerici.',
            'postal_code.digits' => 'Inserisci 5 cifre.',
            'province.regex' => 'Inserisci la sigla di due lettere.',
        ]);
    }
}
