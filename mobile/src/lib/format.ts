const numberFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

/** Montant en francs CFA, sans décimales : « 1 250 000 F CFA ». */
export function formatMoney(value: number | null | undefined, currency = 'XOF'): string {
  const amount = numberFormat.format(Math.round(value ?? 0));
  return currency === 'XOF' || currency === 'FCFA' ? `${amount} F CFA` : `${amount} ${currency}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatQuantity(value: number, unit?: string | null): string {
  const quantity = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value);
  return unit ? `${quantity} ${unit}` : quantity;
}
