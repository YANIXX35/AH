<?php

namespace Tests\Feature;

use App\Http\Controllers\AccountingController;
use App\Models\AccountingDocument;
use App\Models\AppNotification;
use App\Models\EnterpriseLicense;
use App\Models\Invoice;
use App\Models\StockProduct;
use App\Models\TreasuryTransaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Mockery\MockInterface;
use Tests\TestCase;

class MobileApiTest extends TestCase
{
    use RefreshDatabase;

    private const API = '/api/mobile/v1';

    // ---- Authentification ----------------------------------------------

    public function test_a_company_account_logs_in_and_receives_a_token(): void
    {
        $user = User::factory()->create(['email' => 'pme@example.com', 'company_name' => 'Boutique Awa']);

        $response = $this->postJson(self::API.'/auth/login', [
            'email' => 'pme@example.com',
            'password' => 'password',
            'device_name' => 'Pixel 8',
        ]);

        $response->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('user.company_name', 'Boutique Awa')
            ->assertJsonStructure(['token', 'expires_at', 'user' => ['modules' => ['dashboard', 'invoicing']]]);

        $this->assertSame(1, $user->tokens()->count());
        $this->getJson(self::API.'/me', ['Authorization' => 'Bearer '.$response->json('token')])
            ->assertOk()
            ->assertJsonPath('user.email', 'pme@example.com');
    }

    public function test_wrong_password_is_rejected(): void
    {
        User::factory()->create(['email' => 'pme@example.com']);

        $this->postJson(self::API.'/auth/login', [
            'email' => 'pme@example.com',
            'password' => 'mauvais',
            'device_name' => 'Pixel 8',
        ])->assertStatus(422)->assertJsonValidationErrors('email');
    }

    public function test_suspended_account_cannot_log_in(): void
    {
        User::factory()->create(['email' => 'pme@example.com', 'account_suspended' => true]);

        $this->postJson(self::API.'/auth/login', [
            'email' => 'pme@example.com',
            'password' => 'password',
            'device_name' => 'Pixel 8',
        ])->assertForbidden()->assertJsonPath('code', 'account_suspended');
    }

    public function test_internal_portals_are_not_allowed_on_mobile(): void
    {
        User::factory()->create(['email' => 'admin@example.com', 'is_platform_admin' => true]);
        User::factory()->create(['email' => 'cabinet@example.com', 'is_accountant' => true]);

        foreach (['admin@example.com', 'cabinet@example.com'] as $email) {
            $this->postJson(self::API.'/auth/login', [
                'email' => $email,
                'password' => 'password',
                'device_name' => 'Pixel 8',
            ])->assertForbidden()->assertJsonPath('code', 'account_not_supported');
        }
    }

    public function test_token_of_an_account_suspended_later_is_revoked(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('mobile:test', ['mobile'])->plainTextToken;
        $user->forceFill(['account_suspended' => true])->save();

        $this->getJson(self::API.'/me', ['Authorization' => 'Bearer '.$token])
            ->assertForbidden()
            ->assertJsonPath('code', 'account_suspended');
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_logout_revokes_the_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('mobile:test', ['mobile'])->plainTextToken;

        $this->postJson(self::API.'/auth/logout', [], ['Authorization' => 'Bearer '.$token])->assertOk();

        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_guests_get_a_json_401(): void
    {
        $this->get(self::API.'/dashboard')->assertUnauthorized()->assertJsonStructure(['message']);
    }

    // ---- Tableau de bord -------------------------------------------------

    public function test_dashboard_returns_the_company_figures(): void
    {
        $user = User::factory()->create();
        TreasuryTransaction::factory()->create([
            'user_id' => $user->id,
            'type' => 'encaissement',
            'status' => 'effectue',
            'amount' => 250000,
            'transaction_date' => now()->toDateString(),
        ]);
        Sanctum::actingAs($user, ['mobile']);

        $this->getJson(self::API.'/dashboard')
            ->assertOk()
            ->assertJsonStructure([
                'period_label',
                'kpis' => ['turnover_month', 'cash_balance', 'projected_balance', 'pending_documents_count'],
                'charts' => ['labels', 'cash_in', 'cash_out'],
                'latest_transactions',
                'recent_documents',
            ])
            ->assertJsonPath('latest_transactions.0.amount', 250000);
    }

    public function test_module_permissions_apply_to_the_api(): void
    {
        $viewer = User::factory()->create(['role_key' => 'viewer']);
        Sanctum::actingAs($viewer, ['mobile']);

        $this->getJson(self::API.'/dashboard')->assertOk();
        $this->getJson(self::API.'/invoices')->assertForbidden();
        $this->getJson(self::API.'/stock/products')->assertForbidden();
        $this->getJson(self::API.'/treasury/summary')->assertForbidden();
    }

    // ---- Factures ----------------------------------------------------------

    public function test_invoices_are_listed_only_for_the_company(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $mine = $this->invoice($owner, ['invoice_number' => 'FAC-001', 'total_amount' => 118000, 'amount_paid' => 18000]);
        $this->invoice($other, ['invoice_number' => 'FAC-999']);
        Sanctum::actingAs($owner, ['mobile']);

        $this->getJson(self::API.'/invoices')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.number', 'FAC-001')
            ->assertJsonPath('data.0.amount_due', 100000)
            ->assertJsonPath('totals.outstanding', 100000);

        $this->getJson(self::API."/invoices/{$mine->id}")
            ->assertOk()
            ->assertJsonPath('data.number', 'FAC-001');
    }

    public function test_another_company_invoice_is_not_found(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $invoice = $this->invoice($owner);
        Sanctum::actingAs($intruder, ['mobile']);

        $this->getJson(self::API."/invoices/{$invoice->id}")->assertNotFound();
        $this->get(self::API."/invoices/{$invoice->id}/pdf")->assertNotFound();
    }

    public function test_teammates_of_the_same_license_share_invoices(): void
    {
        $creator = User::factory()->create(['is_platform_admin' => true]);
        $license = EnterpriseLicense::query()->forceCreate([
            'license_key' => 'LIC-MOBILE-TEST',
            'label' => 'Licence test',
            'max_seats' => 3,
            'created_by_user_id' => $creator->id,
        ]);
        $owner = User::factory()->create(['enterprise_license_id' => $license->id]);
        $teammate = User::factory()->create(['enterprise_license_id' => $license->id]);
        $this->invoice($owner, ['invoice_number' => 'FAC-EQUIPE']);
        Sanctum::actingAs($teammate, ['mobile']);

        $this->getJson(self::API.'/invoices')
            ->assertOk()
            ->assertJsonPath('data.0.number', 'FAC-EQUIPE');
    }

    // ---- Trésorerie --------------------------------------------------------

    public function test_treasury_transactions_are_scoped_and_filtered(): void
    {
        $user = User::factory()->create();
        $other = User::factory()->create();
        TreasuryTransaction::factory()->create(['user_id' => $user->id, 'type' => 'encaissement', 'status' => 'effectue']);
        TreasuryTransaction::factory()->create(['user_id' => $user->id, 'type' => 'decaissement', 'status' => 'effectue']);
        TreasuryTransaction::factory()->create(['user_id' => $other->id, 'type' => 'encaissement', 'status' => 'effectue']);
        Sanctum::actingAs($user, ['mobile']);

        $this->getJson(self::API.'/treasury/transactions')->assertOk()->assertJsonCount(2, 'data');
        $this->getJson(self::API.'/treasury/transactions?type=decaissement')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.type', 'decaissement');
        $this->getJson(self::API.'/treasury/summary')
            ->assertOk()
            ->assertJsonStructure(['balance', 'cash_in', 'cash_out', 'daily_balances']);
    }

    // ---- Stock -------------------------------------------------------------

    public function test_stock_products_are_scoped_and_low_stock_is_flagged(): void
    {
        $user = User::factory()->create();
        $other = User::factory()->create();
        $low = $this->product($user, ['name' => 'Riz', 'quantity_on_hand' => 2, 'reorder_threshold' => 10]);
        $this->product($user, ['name' => 'Huile', 'quantity_on_hand' => 50, 'reorder_threshold' => 10]);
        $foreign = $this->product($other, ['name' => 'Secret']);
        Sanctum::actingAs($user, ['mobile']);

        $this->getJson(self::API.'/stock/products')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('totals.low_stock_count', 1);
        $this->getJson(self::API.'/stock/products?low_stock=1')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $low->id)
            ->assertJsonPath('data.0.is_low_stock', true);
        $this->getJson(self::API."/stock/products/{$foreign->id}")->assertNotFound();
    }

    public function test_a_product_can_be_created_from_the_app(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['mobile']);

        $this->postJson(self::API.'/stock/products', ['name' => 'Sac de ciment', 'unit' => 'sac', 'sale_price' => 5500])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Sac de ciment')
            ->assertJsonPath('data.quantity_on_hand', 0);

        $this->postJson(self::API.'/stock/products', ['name' => 'Sac de ciment'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');
    }

    // ---- Pièces comptables -------------------------------------------------

    public function test_document_upload_requires_premium(): void
    {
        $user = User::factory()->create(['is_premium' => false]);
        Sanctum::actingAs($user, ['mobile']);

        $this->postJson(self::API.'/documents', ['documents' => [UploadedFile::fake()->image('facture.jpg')]])
            ->assertStatus(402)
            ->assertJsonPath('code', 'premium_required');
    }

    public function test_document_upload_uses_the_shared_ocr_import(): void
    {
        $user = User::factory()->create(['is_premium' => true, 'premium_ends_at' => now()->addMonth()]);
        $document = AccountingDocument::query()->create([
            'user_id' => $user->id,
            'original_name' => 'facture.jpg',
            'stored_path' => 'accounting-documents/facture.jpg',
            'document_type' => 'facture_achat',
            'status' => 'pending_validation',
            'document_hash' => sha1('facture'),
            'extracted_data' => ['amount_ttc' => 59000],
            'confidence' => 72,
        ]);
        $this->mock(AccountingController::class, function (MockInterface $mock) use ($document) {
            $mock->shouldReceive('importUploadedDocuments')->once()->andReturn([
                'documents' => [$document],
                'duplicates' => 0,
                'failed' => 0,
                'auto_validated' => 0,
                'pending_review' => 1,
            ]);
        });
        Sanctum::actingAs($user, ['mobile']);

        $this->postJson(self::API.'/documents', ['documents' => [UploadedFile::fake()->image('facture.jpg')]])
            ->assertCreated()
            ->assertJsonPath('summary.pending_review', 1)
            ->assertJsonPath('data.0.amount', 59000);
    }

    public function test_document_upload_rejects_unsupported_files(): void
    {
        $user = User::factory()->create(['is_premium' => true, 'premium_ends_at' => now()->addMonth()]);
        Sanctum::actingAs($user, ['mobile']);

        $this->postJson(self::API.'/documents', ['documents' => [UploadedFile::fake()->create('virus.exe', 10)]])
            ->assertStatus(422)
            ->assertJsonValidationErrors('documents.0');
    }

    // ---- Notifications -----------------------------------------------------

    public function test_notifications_are_private_and_can_be_marked_read(): void
    {
        $user = User::factory()->create();
        $other = User::factory()->create();
        $mine = AppNotification::query()->create(['user_id' => $user->id, 'title' => 'Facture payée', 'body' => 'FAC-001']);
        $foreign = AppNotification::query()->create(['user_id' => $other->id, 'title' => 'Privé', 'body' => '...']);
        Sanctum::actingAs($user, ['mobile']);

        $this->getJson(self::API.'/notifications')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.unread', 1);
        $this->postJson(self::API."/notifications/{$foreign->id}/read")->assertNotFound();
        $this->postJson(self::API."/notifications/{$mine->id}/read")->assertOk();
        $this->assertNotNull($mine->fresh()->read_at);
    }

    // ---- Outils --------------------------------------------------------------

    private function invoice(User $user, array $attributes = []): Invoice
    {
        return Invoice::query()->create(array_merge([
            'user_id' => $user->id,
            'invoice_number' => 'FAC-'.fake()->unique()->numerify('####'),
            'issue_date' => now()->subDays(10)->toDateString(),
            'due_date' => now()->addDays(20)->toDateString(),
            'client_name' => 'Client SARL',
            'currency' => 'XOF',
            'subtotal' => 100000,
            'tax_rate' => 18,
            'tax_amount' => 18000,
            'total_amount' => 118000,
            'amount_paid' => 0,
            'status' => 'unpaid',
        ], $attributes));
    }

    private function product(User $user, array $attributes = []): StockProduct
    {
        return StockProduct::query()->create(array_merge([
            'user_id' => $user->id,
            'name' => fake()->unique()->word(),
            'unit' => 'u',
            'quantity_on_hand' => 0,
            'average_cost' => 0,
            'sale_price' => 0,
            'is_active' => true,
        ], $attributes));
    }
}
