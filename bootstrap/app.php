<?php

use App\Http\Middleware\AddSecurityHeaders;
use App\Http\Middleware\AttachRequestContext;
use App\Http\Middleware\EnforceAccountantPortalPolicy;
use App\Http\Middleware\EnsureAccountant;
use App\Http\Middleware\EnsureAccountNotSuspended;
use App\Http\Middleware\EnsureCommercial;
use App\Http\Middleware\EnsureCommercialSupervisor;
use App\Http\Middleware\EnsureFinancialAnalyst;
use App\Http\Middleware\EnsureMobileAppAccount;
use App\Http\Middleware\EnsureMobilePremiumAccounting;
use App\Http\Middleware\EnsureModulePermission;
use App\Http\Middleware\EnsurePlatformAdmin;
use App\Http\Middleware\EnsurePremiumAccountingAccess;
use App\Http\Middleware\LogMenuNavigation;
use App\Http\Middleware\SanitizeClientWorkspaceSession;
use App\Http\Middleware\SetAppLocale;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withCommands([
        __DIR__.'/../app/Console/Commands',
    ])
    ->withMiddleware(function (Middleware $middleware): void {
        // Trust Render's load-balancer so X-Forwarded-Proto / HTTPS are detected correctly.
        $middleware->trustProxies(at: '*', headers: Request::HEADER_X_FORWARDED_FOR |
            Request::HEADER_X_FORWARDED_HOST |
            Request::HEADER_X_FORWARDED_PORT |
            Request::HEADER_X_FORWARDED_PROTO);

        $middleware->alias([
            'platform.admin' => EnsurePlatformAdmin::class,
            'accountant' => EnsureAccountant::class,
            'premium.accounting' => EnsurePremiumAccountingAccess::class,
            'module.permission' => EnsureModulePermission::class,
            'commercial' => EnsureCommercial::class,
            'commercial.supervisor' => EnsureCommercialSupervisor::class,
            'financial.analyst' => EnsureFinancialAnalyst::class,
            'mobile.account' => EnsureMobileAppAccount::class,
            'mobile.premium.accounting' => EnsureMobilePremiumAccounting::class,
        ]);
        $middleware->appendToGroup('web', SetAppLocale::class);
        $middleware->appendToGroup('web', EnsureAccountNotSuspended::class);
        $middleware->appendToGroup('web', SanitizeClientWorkspaceSession::class);
        $middleware->appendToGroup('web', EnforceAccountantPortalPolicy::class);
        $middleware->appendToGroup('web', LogMenuNavigation::class);
        $middleware->appendToGroup('web', AttachRequestContext::class);
        $middleware->appendToGroup('web', AddSecurityHeaders::class);
        $middleware->validateCsrfTokens(except: [
            'webhooks/erpnext/stock-movement',
            'webhooks/erpnext/invoicing',
            'webhooks/erpnext/accounting-entry',
            'webhooks/erpnext/sport-event',
            'webhooks/erpnext/register-pme',
            'webhooks/erpnext/subscription-paid',
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // L'API mobile répond toujours en JSON, même sans en-tête Accept.
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson()
        );
    })->create();
