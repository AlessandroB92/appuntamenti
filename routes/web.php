<?php

use App\Http\Controllers\Admin\BookingPageController;
use App\Http\Controllers\Admin\CompanyController;
use App\Http\Controllers\Admin\ConfigurationController;
use App\Http\Controllers\Admin\OpeningHoursController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Admin\UserProfileController;
use App\Http\Controllers\BookingController;
use App\Http\Controllers\CalendarController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\ManageBookingController;
use App\Models\Company;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'welcome')->name('home');

Route::get('appuntamento/{appointment}', [ManageBookingController::class, 'show'])
    ->whereNumber('appointment')->middleware('signed')->name('booking.manage');
Route::post('appuntamento/{appointment}', [ManageBookingController::class, 'update'])
    ->whereNumber('appointment')->middleware(['signed', 'throttle:40,1,manage'])->name('booking.change');

Route::prefix('prenota/{company:slug}')->name('booking.')->group(function () {
    Route::get('/', [BookingController::class, 'show'])->name('show');
    Route::get('logo', [BookingPageController::class, 'logo'])->name('logo');
    Route::get('orari', [BookingController::class, 'times'])->middleware('throttle:60,1,times')->name('times');
    Route::post('/', [BookingController::class, 'store'])->middleware('throttle:10,1,book')->name('store');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::prefix('chat/{company}')->controller(ChatController::class)->group(function () {
        Route::get('/', 'index');
        Route::get('appointments', 'appointments');
        Route::get('files/{message}', 'file')->whereNumber('message');
        Route::put('reactions/{message}', 'react')->whereNumber('message')->middleware('throttle:60,1,reactions');
        Route::post('messages', 'send')->middleware('throttle:40,1,chat-send');
        Route::post('read', 'read');
        Route::put('support', 'support')->middleware('throttle:10,1,chat-support');
    });
    Route::get('dashboard', function (Request $request) {
        if ($request->user()->isOperator()) {
            return app(CalendarController::class)->dashboard($request);
        }
        if ($request->user()->isCompanyAdmin()) {
            abort_unless($request->user()->company_id !== null, 403);

            return to_route('calendar.index', $request->user()->company_id);
        }

        return Inertia::render('dashboard', [
            'role' => $request->user()->role,
            'companyCount' => $request->user()->isSuperAdmin() ? Company::count() : null,
            'userCount' => $request->user()->isSuperAdmin() ? User::whereIn('role', ['company_admin', 'operator'])->count() : null,
        ]);
    })->name('dashboard');

    Route::get('azienda', function (Request $request) {
        $user = $request->user();

        if ($user->isSuperAdmin()) {
            return to_route('admin.companies.index');
        }

        abort_unless($user->isCompanyAdmin(), 403);
        abort_unless($user->company_id !== null, 403);

        return to_route('calendar.index', $user->company_id);
    })->name('company.home');

    Route::middleware('super-admin')->prefix('admin')->name('admin.')->group(function () {
        Route::get('users', [UserProfileController::class, 'index'])->name('users.index');
        Route::delete('users/{user}', [UserProfileController::class, 'destroy'])->whereNumber('user')->name('users.destroy');
        Route::patch('users/{user}/restore', [UserProfileController::class, 'restore'])->whereNumber('user')->withTrashed()->name('users.restore');
        Route::patch('companies/{company}', [CompanyController::class, 'update'])->name('companies.update');
        Route::patch('users/{user}', [UserProfileController::class, 'update'])->whereNumber('user')->name('users.update');
        Route::get('companies', [CompanyController::class, 'index'])->name('companies.index');
        Route::post('companies', [CompanyController::class, 'store'])->name('companies.store');
    });

    Route::middleware('company-access:calendar')->prefix('admin/companies/{company}/calendar')->name('calendar.')->group(function () {
        Route::get('/', [CalendarController::class, 'index'])->name('index');
        Route::get('slots', [CalendarController::class, 'slots'])->name('slots');
        Route::post('/', [CalendarController::class, 'save'])->name('store');
        Route::patch('{appointment}/outcome', [CalendarController::class, 'outcome'])->whereNumber('appointment')->name('outcome');
        Route::put('{appointment}', [CalendarController::class, 'save'])->whereNumber('appointment')->name('update');
        Route::delete('{appointment}', [CalendarController::class, 'cancel'])->whereNumber('appointment')->name('cancel');
    });

    Route::middleware('company-access:calendar')->prefix('admin/companies/{company}')->name('admin.companies.')->group(function () {
        Route::get('hours', [OpeningHoursController::class, 'edit'])->name('hours');
        Route::post('blocks', [OpeningHoursController::class, 'store'])->name('blocks.store');
        Route::delete('blocks/{block}', [OpeningHoursController::class, 'destroy'])->whereNumber('block')->name('blocks.destroy');
    });

    Route::middleware('company-access')->prefix('admin/companies/{company}')->name('admin.companies.')->group(function () {
        Route::get('/', [CompanyController::class, 'show'])->name('show');
        Route::put('hours', [OpeningHoursController::class, 'update'])->name('hours.update');

        Route::middleware('super-admin')->group(function () {
            Route::get('appearance', [BookingPageController::class, 'edit'])->name('appearance');
            Route::post('appearance', [BookingPageController::class, 'update'])->name('appearance.update');
            Route::get('configuration', [ConfigurationController::class, 'index'])->name('configuration');
            Route::post('locations', [ConfigurationController::class, 'storeLocation'])->name('locations.store');
            Route::post('services', [ConfigurationController::class, 'storeService'])->name('services.store');
            Route::put('services/{service}', [ConfigurationController::class, 'updateService'])->whereNumber('service')->name('services.update');
            Route::get('team', [UserController::class, 'index'])->name('team');
            Route::post('team', [UserController::class, 'store'])->name('team.store');
            Route::put('team/{operator}/services', [UserController::class, 'updateServices'])->whereNumber('operator')->name('team.services');
        });
    });
});

require __DIR__.'/settings.php';
