<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        if ($request->isMethod('GET') && ($message = $request->session()->get('success'))) {
            Inertia::flash('toast', ['type' => 'success', 'message' => $message]);
        }

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'chatJoined' => (bool) data_get($request->route('company'), 'chat_support'),
            'chatCompany' => $request->user()?->isSuperAdmin()
                ? (data_get($request->route('company'), 'is_active') ? data_get($request->route('company'), 'id') : null)
                : $request->user()?->company_id,
            'chatSocket' => $request->user() && config('broadcasting.default') === 'reverb' ? [
                'key' => config('broadcasting.connections.reverb.key'),
                'host' => config('broadcasting.connections.reverb.options.host'),
                'port' => (int) config('broadcasting.connections.reverb.options.port'),
                'secure' => config('broadcasting.connections.reverb.options.scheme') === 'https',
            ] : null,
        ];
    }
}
