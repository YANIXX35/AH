<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Équivalent JSON de EnsurePremiumAccountingAccess : la comptabilité (dont
 * l'import de pièces) demande un abonnement Premium actif. Le web redirige
 * vers la page de paiement ; l'API répond 402 pour que l'app l'explique.
 */
class EnsureMobilePremiumAccounting
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user !== null && ! $user->hasActivePremiumPeriod()) {
            return response()->json([
                'message' => 'Comptabilité indisponible : activez Enterprise Premium depuis la version web pour débloquer ce module.',
                'code' => 'premium_required',
            ], 402);
        }

        return $next($request);
    }
}
