import type { InvoiceStatus } from '@/lib/types';

export const invoiceStatus: Record<InvoiceStatus, { label: string; tone: 'success' | 'danger' | 'warning' | 'neutral' }> = {
  paid: { label: 'Payée', tone: 'success' },
  partially_paid: { label: 'Partiellement payée', tone: 'warning' },
  unpaid: { label: 'Non payée', tone: 'danger' },
  cancelled: { label: 'Annulée', tone: 'neutral' },
  draft: { label: 'Brouillon', tone: 'neutral' },
};

export function documentStatus(status: string): { label: string; tone: 'success' | 'danger' | 'warning' | 'neutral' } {
  switch (status) {
    case 'validated':
      return { label: 'Comptabilisée', tone: 'success' };
    case 'pending_validation':
      return { label: 'À vérifier', tone: 'warning' };
    case 'ocr_failed':
      return { label: 'Lecture échouée', tone: 'danger' };
    default:
      return { label: 'En cours', tone: 'neutral' };
  }
}

export const movementType: Record<string, string> = {
  entree: 'Entrée',
  sortie: 'Sortie',
  ajustement: 'Ajustement',
};
