<?php

namespace App\Http\Controllers\Api\Mobile;

use App\Models\TreasuryTransaction;
use App\Services\Treasury\TreasuryBalanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Trésorerie en lecture. La saisie d'une opération reste sur le web : elle
 * peut ouvrir un paiement Stripe ou FedaPay qui demande une redirection.
 */
class TreasuryController extends MobileController
{
    public function summary(Request $request, TreasuryBalanceService $balanceService): JsonResponse
    {
        $request->validate([
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
        ]);

        $data = $balanceService->build(
            $this->dataUserIds($request),
            $request->query('date_from'),
            $request->query('date_to')
        );

        return response()->json([
            'date_from' => $data['dateFrom'],
            'date_to' => $data['dateTo'],
            'opening_balance' => $this->money($data['soldeOuverture']),
            'balance' => $this->money($data['soldeActuel']),
            'actual_balance' => $this->money($data['soldeActuelReel']),
            'cash_in' => $this->money($data['encaissementsEffectues']),
            'cash_out' => $this->money($data['decaissementsEffectues']),
            'planned_cash_in' => $this->money($data['perfIndicators']['encaissementsPlanifies']),
            'planned_cash_out' => $this->money($data['perfIndicators']['decaissementsPlanifies']),
            'month_end_projection' => $this->money($data['perfIndicators']['projectionFinMois']),
            'autonomy_days' => $data['perfIndicators']['autonomieJours'] !== null
                ? (float) $data['perfIndicators']['autonomieJours']
                : null,
            'daily_balances' => collect($data['dailyBalances'])
                ->map(fn ($balance, $date) => ['date' => (string) $date, 'balance' => $this->money($balance)])
                ->values(),
        ]);
    }

    public function transactions(Request $request): JsonResponse
    {
        $request->validate([
            'type' => ['nullable', Rule::in(['encaissement', 'decaissement'])],
            'status' => ['nullable', Rule::in(['planifie', 'effectue', 'annule'])],
        ]);

        $transactions = TreasuryTransaction::query()
            ->whereIn('user_id', $this->dataUserIds($request))
            ->when($request->query('type'), fn ($q, $type) => $q->where('type', $type))
            ->when($request->query('status'), fn ($q, $status) => $q->where('status', $status))
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->paginate(30);

        return response()->json([
            'data' => collect($transactions->items())->map(fn (TreasuryTransaction $t) => self::transactionPayload($t))->values(),
            'meta' => [
                'current_page' => $transactions->currentPage(),
                'last_page' => $transactions->lastPage(),
                'total' => $transactions->total(),
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public static function transactionPayload(TreasuryTransaction $transaction): array
    {
        return [
            'id' => $transaction->id,
            'type' => $transaction->type,
            'description' => $transaction->description,
            'amount' => round((float) $transaction->amount, 2),
            'date' => $transaction->transaction_date?->toDateString(),
            'status' => $transaction->status,
            'reference' => $transaction->reference,
            'payment_method' => $transaction->mobile_method ?: $transaction->payment_provider ?: $transaction->payment_module,
        ];
    }
}
