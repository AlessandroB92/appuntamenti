<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class LocalDevTunnel
{
    public function handle(Request $request, Closure $next): Response
    {
        // VS Code rewrites Host to localhost. Only restore the configured demo host.
        $host = config('app.dev_tunnel_host');
        if (app()->environment('local') && $host
            && in_array($request->server->get('REMOTE_ADDR'), ['127.0.0.1', '::1'], true)
            && $request->headers->get('X-Forwarded-Proto') === 'https'
            && $request->headers->get('X-Forwarded-Host') === $host) {
            $request->headers->set('Host', $host);
            $request->server->set('HTTPS', 'on');
            $request->server->set('SERVER_PORT', 443);

            // Avoid hanging chunked responses through the development tunnel.
            $response = $next($request);
            $content = $response->getContent();
            if (is_string($content) && $content !== '' && ! $response->headers->has('Transfer-Encoding')) {
                $response->headers->set('Content-Length', (string) strlen($content));
            }

            return $response;
        }

        return $next($request);
    }
}
