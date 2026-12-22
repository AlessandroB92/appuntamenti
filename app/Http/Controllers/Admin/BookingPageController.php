<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Company;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class BookingPageController extends Controller
{
    public function edit(Company $company): Response
    {
        return Inertia::render('admin/appearance', [
            'company' => $company->only(['id', 'slug', 'name', 'email', 'phone', 'is_active']),
            'companies' => Company::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'page' => $company->bookingPage(),
            'success' => session('success'),
        ]);
    }

    public function update(Request $request, Company $company): RedirectResponse
    {
        $data = $request->validate([
            'logo' => ['nullable', 'image', 'mimes:png,jpg,jpeg,webp', 'max:2048', 'dimensions:max_width=3000,max_height=3000'],
            'remove_logo' => ['required', 'boolean'],
            'color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'description' => ['nullable', 'string', 'max:300'],
            'notice_hours' => ['sometimes', 'required', 'integer', 'between:0,8760'],
            'faq' => ['nullable', 'array', 'list', 'max:12'],
            'faq.*' => ['array:question,answer'],
            'faq.*.question' => ['required', 'string', 'max:160'],
            'faq.*.answer' => ['required', 'string', 'max:800'],
        ], [
            'logo.*' => 'Usa un file PNG, JPEG o WebP fino a 2 MB e 3000 × 3000 pixel.',
            'color.regex' => 'Inserisci un colore nel formato #087668.',
            'notice_hours.*' => 'Inserisci un numero intero di ore da 0 a 8760.',
            'faq.*.question.required' => 'Inserisci la domanda.',
            'faq.*.answer.required' => 'Inserisci la risposta.',
        ]);

        $previous = $company->booking_page['logo'] ?? null;
        $logo = $data['remove_logo'] ? null : $previous;
        if ($request->hasFile('logo')) {
            $logo = $request->file('logo')->store('booking-logos', 'local');
            if (! $logo) {
                throw ValidationException::withMessages(['logo' => 'Caricamento non riuscito. Riprova.']);
            }
        }

        $company->booking_page = [
            'logo' => $logo,
            'description' => $data['description'] ?? null,
            'notice_hours' => (int) ($data['notice_hours'] ?? $company->booking_page['notice_hours'] ?? 0),
            'color' => $data['color'],
            'faq' => $data['faq'] ?? [],
        ];
        try {
            $company->saveOrFail();
        } catch (\Throwable $e) {
            if ($logo && $logo !== $previous) {
                Storage::disk('local')->delete($logo);
            }
            throw $e;
        }
        if ($previous && $previous !== $logo) {
            Storage::disk('local')->delete($previous);
        }

        return to_route('admin.companies.appearance', $company)->with('success', 'Pagina di prenotazione aggiornata.');
    }

    public function logo(Request $request, Company $company): StreamedResponse
    {
        $file = $company->booking_page['logo'] ?? null;
        abort_unless($file && ($company->is_active || $request->user()?->isSuperAdmin()), 404);

        return Storage::disk('local')->response($file, null, [
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }
}
