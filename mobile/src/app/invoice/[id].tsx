import { useQuery } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';

import { invoiceStatus } from '@/components/labels';
import { Badge, Button, Card, ErrorState, Loading, Row, SectionTitle, styles } from '@/components/ui';
import { api, API_PREFIX, authHeaders } from '@/lib/api';
import { formatDate, formatMoney, formatQuantity } from '@/lib/format';
import type { InvoiceDetail } from '@/lib/types';

export default function InvoiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [sharing, setSharing] = useState(false);
  const query = useQuery({
    queryKey: ['invoice', id],
    queryFn: () => api.get<{ data: InvoiceDetail }>(`/invoices/${id}`).then((r) => r.data),
  });

  if (query.isPending) {
    return <Loading />;
  }
  if (query.isError) {
    return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  }

  const invoice = query.data;
  const s = invoiceStatus[invoice.status] ?? { label: invoice.status, tone: 'neutral' as const };

  const sharePdf = async () => {
    setSharing(true);
    try {
      const safeName = invoice.number.replace(/[^A-Za-z0-9_-]/g, '_');
      const target = new File(Paths.cache, `${safeName}.pdf`);
      if (target.exists) {
        target.delete();
      }
      const file = await File.downloadFileAsync(`${API_PREFIX}/invoices/${invoice.id}/pdf`, target, {
        headers: await authHeaders(),
      });
      await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: `Facture ${invoice.number}` });
    } catch {
      Alert.alert('PDF indisponible', 'Le PDF de la facture n’a pas pu être téléchargé.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card>
        <View style={styles.between}>
          <Text style={{ fontSize: 18, fontWeight: '800' }}>{invoice.number}</Text>
          <Badge label={invoice.is_overdue ? 'En retard' : s.label} tone={invoice.is_overdue ? 'danger' : s.tone} />
        </View>
        <Text style={[styles.listSubtitle, { marginTop: 4 }]}>{invoice.client_name}</Text>
        <View style={{ marginTop: 12 }}>
          <Row label="Émise le" value={formatDate(invoice.issue_date)} />
          <Row label="Échéance" value={formatDate(invoice.due_date)} />
          {invoice.client_tax_id ? <Row label="NCC client" value={invoice.client_tax_id} /> : null}
        </View>
      </Card>

      <SectionTitle>Lignes</SectionTitle>
      <Card>
        {invoice.items.map((item, index) => (
          <View key={index} style={{ paddingVertical: 8, borderBottomWidth: index < invoice.items.length - 1 ? 1 : 0, borderColor: '#EEF0F4' }}>
            <Text style={styles.listTitle}>{item.description}</Text>
            <View style={styles.between}>
              <Text style={styles.listSubtitle}>
                {formatQuantity(item.quantity)} × {formatMoney(item.unit_price, invoice.currency)}
              </Text>
              <Text style={styles.listAmount}>{formatMoney(item.line_total, invoice.currency)}</Text>
            </View>
          </View>
        ))}
      </Card>

      <Card>
        <Row label="Total HT" value={formatMoney(invoice.subtotal, invoice.currency)} />
        <Row label={`TVA (${invoice.tax_rate} %)`} value={formatMoney(invoice.tax_amount, invoice.currency)} />
        <Row label="Total TTC" value={formatMoney(invoice.total_amount, invoice.currency)} />
        <Row label="Déjà payé" value={formatMoney(invoice.amount_paid, invoice.currency)} />
        <Row label="Reste à payer" value={formatMoney(invoice.amount_due, invoice.currency)} />
      </Card>

      {invoice.payments.length > 0 ? <SectionTitle>Paiements</SectionTitle> : null}
      {invoice.payments.map((p, index) => (
        <View key={index} style={[styles.listItem, styles.between]}>
          <Text style={styles.listSubtitle}>
            {formatDate(p.paid_at)}
            {p.method ? ` · ${p.method}` : ''}
          </Text>
          <Text style={styles.listAmount}>{formatMoney(p.amount, invoice.currency)}</Text>
        </View>
      ))}

      <Button title="Partager le PDF" onPress={sharePdf} loading={sharing} />
    </ScrollView>
  );
}
