<?php

namespace App\Http\Controllers\Api\Mobile;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\ClientWorkspace;
use Illuminate\Http\Request;

/**
 * Base des contrôleurs de l'API mobile. Le périmètre des données reprend
 * exactement celui du web (ClientWorkspace) : le compte connecté, ou toute
 * l'équipe de sa licence entreprise.
 */
abstract class MobileController extends Controller
{
    /**
     * @return list<int>
     */
    protected function dataUserIds(Request $request): array
    {
        return ClientWorkspace::dataScopeUserIds($request->user());
    }

    protected function workspaceUserId(): int
    {
        return ClientWorkspace::effectiveUserId();
    }

    protected function ownsDataUserId(Request $request, int $dataUserId): bool
    {
        return in_array($dataUserId, $this->dataUserIds($request), true);
    }

    protected function money(mixed $value): float
    {
        return round((float) $value, 2);
    }

    /**
     * @return array<string, mixed>
     */
    public static function userPayload(User $user): array
    {
        $modules = [];
        foreach (['dashboard', 'invoicing', 'treasury', 'stock', 'accounting', 'support'] as $module) {
            $modules[$module] = $user->canAccessModule($module);
        }

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'company_name' => $user->company_name,
            'currency' => $user->currency ?: 'XOF',
            'is_premium' => $user->hasActivePremiumPeriod(),
            'premium_ends_at' => $user->premium_ends_at?->toDateString(),
            'must_change_password' => (bool) ($user->must_change_password ?? false),
            'modules' => $modules,
        ];
    }
}
