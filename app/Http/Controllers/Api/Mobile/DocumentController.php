<?php

namespace App\Http\Controllers\Api\Mobile;

use App\Http\Controllers\AccountingController;
use App\Models\AccountingDocument;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;

/**
 * Pièces comptables : photo ou PDF envoyé depuis le téléphone, lu par l'OCR
 * via le même circuit que l'écran web (AccountingController::importUploadedDocuments).
 * La validation des pièces que l'OCR n'a pas su lire reste sur le web.
 */
class DocumentController extends MobileController
{
    private const STATUSES = ['validated', 'pending_validation', 'ocr_failed', 'processing'];

    public function index(Request $request): JsonResponse
    {
        $request->validate(['status' => ['nullable', Rule::in(self::STATUSES)]]);

        $documents = AccountingDocument::query()
            ->whereIn('user_id', $this->dataUserIds($request))
            ->when($request->query('status'), fn ($q, $status) => $q->where('status', $status))
            ->latest()
            ->paginate(20);

        return response()->json([
            'data' => collect($documents->items())->map(fn (AccountingDocument $d) => self::documentPayload($d))->values(),
            'meta' => [
                'current_page' => $documents->currentPage(),
                'last_page' => $documents->lastPage(),
                'total' => $documents->total(),
            ],
        ]);
    }

    public function store(Request $request, AccountingController $accounting): JsonResponse
    {
        $request->validate([
            'documents' => ['required', 'array', 'min:1', 'max:10'],
            'documents.*' => ['file', 'max:20480', 'mimes:pdf,jpg,jpeg,png,heic,heif'],
        ], [
            'documents.required' => 'Ajoutez au moins une photo ou un PDF.',
            'documents.max' => 'Dix documents au maximum par envoi.',
            'documents.*.max' => 'Fichier trop volumineux : 20 Mo au maximum.',
            'documents.*.mimes' => 'Formats acceptés : photo (JPG, PNG, HEIC) ou PDF.',
        ]);

        $files = array_values(array_filter(
            (array) $request->file('documents', []),
            fn ($file) => $file instanceof UploadedFile && $file->isValid()
        ));

        if ($files === []) {
            return response()->json(['message' => 'Aucun fichier valide reçu.'], 422);
        }

        $result = $accounting->importUploadedDocuments($files);

        return response()->json([
            'data' => collect($result['documents'])->map(fn (AccountingDocument $d) => self::documentPayload($d))->values(),
            'summary' => [
                'created' => count($result['documents']),
                'duplicates' => $result['duplicates'],
                'failed' => $result['failed'],
                'auto_validated' => $result['auto_validated'],
                'pending_review' => $result['pending_review'],
            ],
        ], 201);
    }

    /**
     * @return array<string, mixed>
     */
    public static function documentPayload(AccountingDocument $document): array
    {
        $data = (array) ($document->extracted_data ?? []);

        return [
            'id' => $document->id,
            'name' => $document->original_name,
            'type' => $document->document_type,
            'status' => $document->status,
            'confidence' => $document->confidence !== null ? (float) $document->confidence : null,
            'amount' => isset($data['amount_ttc']) && is_numeric($data['amount_ttc']) ? round((float) $data['amount_ttc'], 2) : null,
            'created_at' => $document->created_at?->toIso8601String(),
        ];
    }
}
