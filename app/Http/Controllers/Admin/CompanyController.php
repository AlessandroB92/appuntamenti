<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Company;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;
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
                ->get(['id', 'name', 'slug', 'email', 'phone', 'is_active', 'created_at']),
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
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
        ]);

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
}
