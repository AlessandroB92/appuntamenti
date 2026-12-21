<?php

namespace App\Http\Middleware;

use App\Models\Company;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureCompanyAccess
{
    public function handle(Request $request, Closure $next, string $area = 'management'): Response
    {
        $user = $request->user();
        $routeCompany = $request->route('company');
        $companyId = $routeCompany instanceof Company ? $routeCompany->id : (int) $routeCompany;

        abort_unless(
            $user && ($user->isSuperAdmin() || (
                (int) $user->company_id === $companyId &&
                ($user->isCompanyAdmin() || ($area === 'calendar' && $user->isOperator()))
            )),
            403,
        );

        return $next($request);
    }
}
