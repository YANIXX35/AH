<?php

namespace App\Http\Controllers\Api\Mobile;

use App\Http\Middleware\EnsureMobileAppAccount;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends MobileController
{
    /** Durée de vie d'un jeton mobile : au-delà, l'utilisateur se reconnecte. */
    public const TOKEN_LIFETIME_DAYS = 60;

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'device_name' => ['required', 'string', 'max:100'],
        ]);

        /** @var User|null $user */
        $user = User::query()->where('email', $credentials['email'])->first();

        if ($user === null || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => 'Identifiants invalides.',
            ]);
        }

        if ($user->account_suspended) {
            return response()->json([
                'message' => 'Ce compte est suspendu. Contactez le support ou l’administrateur de la plateforme.',
                'code' => 'account_suspended',
            ], 403);
        }

        if (! EnsureMobileAppAccount::isAllowed($user)) {
            return response()->json([
                'message' => 'L’application mobile est réservée aux comptes entreprise. Utilisez la version web.',
                'code' => 'account_not_supported',
            ], 403);
        }

        $token = $user->createToken(
            'mobile:'.$credentials['device_name'],
            ['mobile'],
            now()->addDays(self::TOKEN_LIFETIME_DAYS)
        );

        return response()->json([
            'token' => $token->plainTextToken,
            'expires_at' => $token->accessToken->expires_at?->toIso8601String(),
            'user' => self::userPayload($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => self::userPayload($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Déconnecté.']);
    }
}
