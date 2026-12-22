<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Notifications\AccountInvitation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;

class UserController extends Controller
{
    public function index(Request $request, Company $company): InertiaResponse
    {
        return Inertia::render('admin/users', [
            'company' => $company,
            'companies' => Company::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'isSuperAdmin' => $request->user()->isSuperAdmin(),
            'locations' => $company->locations()
                ->with(['services' => fn ($query) => $query->where('company_id', $company->id)
                    ->where('is_active', true)->orderBy('name')
                    ->select('id', 'location_id', 'name', 'duration_minutes')])
                ->orderBy('name')->get(['id', 'name']),
            'users' => $company->users()
                ->with(['services' => fn ($query) => $query->where('services.company_id', $company->id)
                    ->where('services.is_active', true)->select('services.id')])
                ->orderBy('name')
                ->get(['id', 'company_id', 'name', 'email', 'role', 'email_verified_at']),
            'success' => session('success'),
        ]);
    }

    public function store(Request $request, Company $company): RedirectResponse
    {
        $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'role' => ['required', Rule::in(['company_admin', 'operator'])],
        ]);

        $ids = $data['role'] === 'operator' ? $this->serviceIds($request, $company) : [];
        $user = $company->users()->make([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => Str::random(64),
            'role' => $data['role'],
        ]);

        DB::transaction(function () use ($user, $ids) {
            $user->save();
            $user->services()->attach($ids);
        });

        try {
            $user->notify(new AccountInvitation(Password::broker()->createToken($user), $company->name));
        } catch (\Throwable $exception) {
            report($exception);
            Inertia::flash('toast', ['type' => 'error', 'message' => 'Account creato, ma invito non inviato. Usa il recupero password dalla pagina di accesso per richiedere un nuovo link.']);

            return to_route('admin.companies.team', $company);
        }

        return to_route('admin.companies.team', $company)->with('success', "Invito inviato a {$user->email}.");
    }

    public function updateServices(Request $request, Company $company, int $operator): RedirectResponse
    {
        $ids = $this->serviceIds($request, $company);
        $user = DB::transaction(function () use ($company, $operator, $ids) {
            $user = $company->users()->where('role', 'operator')->lockForUpdate()->findOrFail($operator);
            $user->services()->sync($ids);

            return $user;
        });

        return to_route('admin.companies.team', $company)->with('success', "Servizi aggiornati per {$user->name}.");
    }

    /**
     * @return array<int, int>
     */
    private function serviceIds(Request $request, Company $company): array
    {
        $data = $request->validate([
            'service_ids' => ['present', 'array', 'list'],
            'service_ids.*' => ['bail', 'integer', 'distinct',
                Rule::exists('services', 'id')->where('company_id', $company->id)->where('is_active', true)],
        ], ['service_ids.*.exists' => 'Un servizio non è più disponibile. Ricarica la pagina.']);

        return $data['service_ids'];
    }
}
