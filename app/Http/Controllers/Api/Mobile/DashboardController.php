<?php

namespace App\Http\Controllers\Api\Mobile;

use App\Models\AccountingDocument;
use App\Models\TreasuryTransaction;
use App\Services\DashboardMetricsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class DashboardController extends MobileController
{
    public function __construct(private readonly DashboardMetricsService $metricsService) {}

    public function show(Request $request): JsonResponse
    {
        $userIds = $this->dataUserIds($request);

        // Même cache court que le tableau de bord web, mais clé propre : le web
        // y range aussi des incohérences IA dont l'app n'a pas besoin.
        $metrics = Cache::remember(
            'mobile.dashboard.'.md5(implode(',', $userIds)),
            now()->addMinutes(3),
            fn () => $this->metricsService->build($userIds)
        );

        return response()->json([
            'period_label' => $metrics['currentMonthLabel'],
            'kpis' => [
                'turnover_month' => $this->money($metrics['turnoverMonth']),
                'turnover_year' => $this->money($metrics['turnoverYear']),
                'cash_balance' => $this->money($metrics['soldeActuel']),
                'projected_balance' => $this->money($metrics['soldeProjete']),
                'cash_in_month' => $this->money($metrics['encaissementsMonth']),
                'cash_out_month' => $this->money($metrics['decaissementsMonth']),
                'documents_count' => (int) $metrics['documentsCount'],
                'pending_documents_count' => (int) $metrics['pendingDocumentsCount'],
            ],
            'charts' => [
                'labels' => array_values($metrics['chartLabels']),
                'cash_in' => array_map(fn ($v) => $this->money($v), array_values($metrics['treasuryEncChart'])),
                'cash_out' => array_map(fn ($v) => $this->money($v), array_values($metrics['treasuryDecChart'])),
                'turnover_labels' => array_values($metrics['turnoverChartLabels']),
                'turnover' => array_map(fn ($v) => $this->money($v), array_values($metrics['turnoverChartData'])),
            ],
            'latest_transactions' => collect($metrics['latestTransactions'])
                ->map(fn (TreasuryTransaction $t) => TreasuryController::transactionPayload($t))
                ->values(),
            'recent_documents' => collect($metrics['recentDocuments'])
                ->map(fn (AccountingDocument $d) => DocumentController::documentPayload($d))
                ->values(),
        ]);
    }
}
