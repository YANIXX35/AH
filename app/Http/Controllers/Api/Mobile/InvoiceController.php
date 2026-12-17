<?php

namespace App\Http\Controllers\Api\Mobile;

use App\Models\Invoice;
use App\Support\CompanyLogo;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class InvoiceController extends MobileController
{
    private const STATUSES = ['draft', 'unpaid', 'partially_paid', 'paid', 'cancelled'];

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['nullable', Rule::in(self::STATUSES)],
            'search' => ['nullable', 'string', 'max:100'],
        ]);

        $userIds = $this->dataUserIds($request);

        $invoices = Invoice::query()
            ->whereIn('user_id', $userIds)
            ->when($request->query('status'), fn ($q, $status) => $q->where('status', $status))
            ->when($request->query('search'), function ($q, $search) {
                $q->where(function ($q) use ($search) {
                    $q->where('invoice_number', 'like', "%{$search}%")
                        ->orWhere('client_name', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('issue_date')
            ->orderByDesc('id')
            ->paginate(20);

        $open = Invoice::query()->whereIn('user_id', $userIds)->whereIn('status', ['unpaid', 'partially_paid']);

        return response()->json([
            'data' => collect($invoices->items())->map(fn (Invoice $i) => self::invoicePayload($i))->values(),
            'meta' => [
                'current_page' => $invoices->currentPage(),
                'last_page' => $invoices->lastPage(),
                'total' => $invoices->total(),
            ],
            'totals' => [
                'outstanding' => $this->money((clone $open)->selectRaw('COALESCE(SUM(total_amount - amount_paid), 0) as v')->value('v')),
                'overdue_count' => (clone $open)->where('due_date', '<', now()->toDateString())->count(),
            ],
        ]);
    }

    public function show(Request $request, Invoice $invoice): JsonResponse
    {
        $this->authorizeInvoice($request, $invoice);
        $invoice->load(['items', 'payments']);

        return response()->json([
            'data' => array_merge(self::invoicePayload($invoice), [
                'client_contact' => $invoice->client_contact,
                'client_address' => $invoice->client_address,
                'client_tax_id' => $invoice->client_tax_id,
                'subtotal' => $this->money($invoice->subtotal),
                'tax_rate' => (float) $invoice->tax_rate,
                'tax_amount' => $this->money($invoice->tax_amount),
                'notes' => $invoice->notes,
                'items' => $invoice->items->map(fn ($item) => [
                    'description' => $item->description,
                    'quantity' => (float) $item->quantity,
                    'unit_price' => $this->money($item->unit_price),
                    'line_total' => $this->money($item->line_total),
                ])->values(),
                'payments' => $invoice->payments->map(fn ($payment) => [
                    'amount' => $this->money($payment->amount),
                    'paid_at' => $payment->paid_at?->toDateString(),
                    'method' => $payment->method,
                    'reference' => $payment->reference,
                ])->values(),
            ]),
        ]);
    }

    public function pdf(Request $request, Invoice $invoice): Response
    {
        $this->authorizeInvoice($request, $invoice);
        $invoice->load(['items', 'user']);

        $pdf = Pdf::loadView('invoicing.pdf', [
            'invoice' => $invoice,
            'companyLogo' => CompanyLogo::toDataUri($invoice->user->company_logo),
        ]);

        return response($pdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="'.str_replace('"', '', $invoice->invoice_number).'.pdf"',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public static function invoicePayload(Invoice $invoice): array
    {
        $total = (float) $invoice->total_amount;
        $paid = (float) $invoice->amount_paid;

        return [
            'id' => $invoice->id,
            'number' => $invoice->invoice_number,
            'client_name' => $invoice->client_name,
            'issue_date' => $invoice->issue_date?->toDateString(),
            'due_date' => $invoice->due_date?->toDateString(),
            'currency' => $invoice->currency ?: 'XOF',
            'total_amount' => round($total, 2),
            'amount_paid' => round($paid, 2),
            'amount_due' => round(max(0, $total - $paid), 2),
            'status' => $invoice->status,
            'is_overdue' => in_array($invoice->status, ['unpaid', 'partially_paid'], true)
                && $invoice->due_date !== null
                && $invoice->due_date->lt(now()->startOfDay()),
        ];
    }

    private function authorizeInvoice(Request $request, Invoice $invoice): void
    {
        abort_unless($this->ownsDataUserId($request, (int) $invoice->user_id), 404);
    }
}
