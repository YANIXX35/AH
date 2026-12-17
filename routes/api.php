<?php

use App\Http\Controllers\Api\Mobile\AuthController;
use App\Http\Controllers\Api\Mobile\DashboardController;
use App\Http\Controllers\Api\Mobile\DocumentController;
use App\Http\Controllers\Api\Mobile\InvoiceController;
use App\Http\Controllers\Api\Mobile\NotificationController;
use App\Http\Controllers\Api\Mobile\StockController;
use App\Http\Controllers\Api\Mobile\TreasuryController;
use Illuminate\Support\Facades\Route;

/*
| API de l'application mobile PME360 (Expo / React Native), sous /api/mobile/v1.
| Authentification par jeton Sanctum ; mêmes droits par module que le web.
*/
Route::prefix('mobile/v1')->name('api.mobile.')->group(function () {
    Route::post('/auth/login', [AuthController::class, 'login'])
        ->middleware('throttle:auth-sensitive')
        ->name('auth.login');

    Route::middleware(['auth:sanctum', 'mobile.account', 'throttle:mobile-api'])->group(function () {
        Route::get('/me', [AuthController::class, 'me'])->name('me');
        Route::post('/auth/logout', [AuthController::class, 'logout'])->name('auth.logout');

        Route::get('/dashboard', [DashboardController::class, 'show'])
            ->middleware('module.permission:dashboard')
            ->name('dashboard');

        Route::middleware('module.permission:invoicing')->group(function () {
            Route::get('/invoices', [InvoiceController::class, 'index'])->name('invoices.index');
            Route::get('/invoices/{invoice}', [InvoiceController::class, 'show'])->name('invoices.show');
            Route::get('/invoices/{invoice}/pdf', [InvoiceController::class, 'pdf'])->name('invoices.pdf');
        });

        Route::middleware('module.permission:treasury')->group(function () {
            Route::get('/treasury/summary', [TreasuryController::class, 'summary'])->name('treasury.summary');
            Route::get('/treasury/transactions', [TreasuryController::class, 'transactions'])->name('treasury.transactions');
        });

        Route::middleware('module.permission:stock')->group(function () {
            Route::get('/stock/products', [StockController::class, 'index'])->name('stock.index');
            Route::post('/stock/products', [StockController::class, 'store'])
                ->middleware('throttle:finance-write')
                ->name('stock.store');
            Route::get('/stock/products/{product}', [StockController::class, 'show'])->name('stock.show');
        });

        Route::middleware(['module.permission:accounting', 'mobile.premium.accounting'])->group(function () {
            Route::get('/documents', [DocumentController::class, 'index'])->name('documents.index');
            Route::post('/documents', [DocumentController::class, 'store'])
                ->middleware('throttle:ocr-intensive')
                ->name('documents.store');
        });

        Route::get('/notifications', [NotificationController::class, 'index'])->name('notifications.index');
        Route::post('/notifications/read-all', [NotificationController::class, 'readAll'])->name('notifications.read-all');
        Route::post('/notifications/{notification}/read', [NotificationController::class, 'read'])->name('notifications.read');
    });
});
