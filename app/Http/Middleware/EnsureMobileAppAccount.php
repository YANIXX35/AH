<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Garde de l'API mobile : l'application est réservée aux comptes entreprise
 * (propriétaire PME et collaborateurs de sa licence). Les portails internes
 * (admin, cabinet comptable, analyste, commerciaux) restent sur le web, car ils
 * reposent sur un « dossier client » en session que l'API sans état n'a pas.
 *
 * Un compte suspendu perd aussitôt le jeton utilisé, comme le web révoque ses
 * sessions (EnsureAccountNotSuspended).
 */
class EnsureMobileAppAccount
{
    public function handle(Request $request, Closure $next): Response
    {
        /** @var User|null $user */
        $user = $request->user();
        if ($user === null) {
            return response()->json(['message' => 'Non authentifié.'], 401);
        }

        if ($user->account_suspended) {
            $user->currentAccessToken()?->delete();

            return response()->json([
                'message' => 'Ce compte est suspendu. Contactez le support ou l’administrateur de la plateforme.',
                'code' => 'account_suspended',
            ], 403);
        }

        if (! self::isAllowed($user)) {
            return response()->json([
                'message' => 'L’application mobile est réservée aux comptes entreprise. Utilisez la version web.',
                'code' => 'account_not_supported',
            ], 403);
        }

        return $next($request);
    }

    public static function isAllowed(User $user): bool
    {
        if ($user->isPlatformAdmin() || $user->isAccountant() || $user->isFinancialAnalyst()) {
            return false;
        }

        return ! in_array((string) ($user->role_key ?? ''), ['commercial', 'commerciale', 'commercial_supervisor'], true);
    }
}
