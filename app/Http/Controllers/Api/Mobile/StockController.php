<?php

namespace App\Http\Controllers\Api\Mobile;

use App\Domain\Inventory\StockService;
use App\Http\Requests\StockProductRequest;
use App\Models\StockProduct;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Stock : consultation et création de produits, avec le même service que le
 * web. Les mouvements viennent d'ERPNext, qui fait foi (voir StockService).
 */
class StockController extends MobileController
{
    public function __construct(private readonly StockService $stockService) {}

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'low_stock' => ['nullable', 'boolean'],
        ]);

        $base = StockProduct::query()
            ->where('user_id', $this->workspaceUserId())
            ->where('is_active', true);

        $products = (clone $base)
            ->when($request->query('search'), function ($q, $search) {
                $q->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")->orWhere('sku', 'like', "%{$search}%");
                });
            })
            ->when($request->boolean('low_stock'), function ($q) {
                $q->whereNotNull('reorder_threshold')->whereColumn('quantity_on_hand', '<', 'reorder_threshold');
            })
            ->orderBy('name')
            ->paginate(30);

        return response()->json([
            'data' => collect($products->items())->map(fn (StockProduct $p) => self::productPayload($p))->values(),
            'meta' => [
                'current_page' => $products->currentPage(),
                'last_page' => $products->lastPage(),
                'total' => $products->total(),
            ],
            'totals' => [
                'stock_value' => $this->money((clone $base)->selectRaw('COALESCE(SUM(quantity_on_hand * average_cost), 0) as v')->value('v')),
                'low_stock_count' => (clone $base)
                    ->whereNotNull('reorder_threshold')
                    ->whereColumn('quantity_on_hand', '<', 'reorder_threshold')
                    ->count(),
            ],
        ]);
    }

    public function show(StockProduct $product): JsonResponse
    {
        $this->authorizeProduct($product);
        $movements = $product->movements()->latest('movement_date')->latest('id')->take(50)->get();

        return response()->json([
            'data' => array_merge(self::productPayload($product), [
                'movements' => $movements->map(fn ($m) => [
                    'id' => $m->id,
                    'type' => $m->type,
                    'quantity' => (float) $m->quantity,
                    'quantity_after' => (float) $m->quantity_after,
                    'unit_cost' => $m->unit_cost !== null ? round((float) $m->unit_cost, 2) : null,
                    'date' => $m->movement_date?->toDateString(),
                    'reason' => $m->reason,
                ])->values(),
            ]),
        ]);
    }

    public function store(StockProductRequest $request): JsonResponse
    {
        $product = $this->stockService->createProduct($this->workspaceUserId(), $request->user()->id, $request->validated());

        return response()->json(['data' => self::productPayload($product->refresh())], 201);
    }

    /**
     * @return array<string, mixed>
     */
    public static function productPayload(StockProduct $product): array
    {
        $quantity = (float) $product->quantity_on_hand;
        $threshold = $product->reorder_threshold !== null ? (float) $product->reorder_threshold : null;

        return [
            'id' => $product->id,
            'sku' => $product->sku,
            'name' => $product->name,
            'unit' => $product->unit,
            'quantity_on_hand' => $quantity,
            'average_cost' => round((float) $product->average_cost, 2),
            'sale_price' => $product->sale_price !== null ? round((float) $product->sale_price, 2) : null,
            'reorder_threshold' => $threshold,
            'is_low_stock' => $threshold !== null && $quantity < $threshold,
        ];
    }

    private function authorizeProduct(StockProduct $product): void
    {
        abort_unless((int) $product->user_id === $this->workspaceUserId() && $product->is_active, 404);
    }
}
