<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Company;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;

class ConfigurationController extends Controller
{
    public function index(Request $request, Company $company): InertiaResponse
    {
        return Inertia::render('admin/configuration', [
            'company' => $company,
            'companies' => Company::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'isSuperAdmin' => $request->user()->isSuperAdmin(),
            'locations' => $company->locations()->withCount('services')->orderBy('name')->get(['id', 'name', 'address']),
            'services' => $company->services()->with('location:id,name')->orderBy('name')->get(['id', 'location_id', 'name', 'duration_minutes', 'is_active', 'description']),
            'success' => session('success'),
        ]);
    }

    public function storeLocation(Request $request, Company $company): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'address' => ['nullable', 'string', 'max:255'],
        ]);

        $company->locations()->create($data);

        return to_route('admin.companies.configuration', $company)->with('success', 'Sede creata.');
    }

    public function storeService(Request $request, Company $company): RedirectResponse
    {
        $company->services()->create($this->serviceData($request, $company));

        return to_route('admin.companies.configuration', $company)->with('success', 'Servizio creato.');
    }

    public function updateService(Request $request, Company $company, int $service): RedirectResponse
    {
        $record = $company->services()->findOrFail($service);
        $record->update($this->serviceData($request, $company, $record->id));

        return to_route('admin.companies.configuration', $company)->with('success', 'Servizio aggiornato.');
    }

    /**
     * @return array<string, mixed>
     */
    private function serviceData(Request $request, Company $company, ?int $ignoreId = null): array
    {
        $unique = Rule::unique('services', 'name')->where('location_id', $request->integer('location_id'));
        if ($ignoreId !== null) {
            $unique->ignore($ignoreId);
        }

        return $request->validate([
            'location_id' => [
                'bail',
                'required',
                'integer',
                Rule::exists('locations', 'id')->where('company_id', $company->id),
            ],
            'name' => ['bail', 'required', 'string', 'max:150', $unique],
            'duration_minutes' => ['required', 'integer', 'min:5', 'max:480'],
            'description' => ['nullable', 'string', 'max:240'],
        ], [
            'name.unique' => 'Esiste già un servizio con questo nome nella sede selezionata.',
            'location_id.exists' => 'Seleziona una sede di questa azienda.',
        ]);
    }
}
