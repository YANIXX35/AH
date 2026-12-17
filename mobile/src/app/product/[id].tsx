import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';

import { movementType } from '@/components/labels';
import { Badge, Card, EmptyState, ErrorState, Loading, Row, SectionTitle, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDate, formatMoney, formatQuantity } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { StockProductDetail } from '@/lib/types';

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery({
    queryKey: ['product', id],
    queryFn: () => api.get<{ data: StockProductDetail }>(`/stock/products/${id}`).then((r) => r.data),
  });

  if (query.isPending) {
    return <Loading />;
  }
  if (query.isError) {
    return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  }

  const product = query.data;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card>
        <View style={styles.between}>
          <Text style={{ fontSize: 18, fontWeight: '800', flex: 1 }}>{product.name}</Text>
          {product.is_low_stock ? <Badge label="Stock bas" tone="danger" /> : null}
        </View>
        <View style={{ marginTop: 12 }}>
          <Row label="En stock" value={formatQuantity(product.quantity_on_hand, product.unit)} />
          <Row label="Coût moyen" value={formatMoney(product.average_cost)} />
          {product.sale_price !== null ? <Row label="Prix de vente" value={formatMoney(product.sale_price)} /> : null}
          {product.reorder_threshold !== null ? (
            <Row label="Seuil d'alerte" value={formatQuantity(product.reorder_threshold, product.unit)} />
          ) : null}
          {product.sku ? <Row label="Référence" value={product.sku} /> : null}
        </View>
      </Card>

      <SectionTitle>Mouvements</SectionTitle>
      {product.movements.length === 0 ? <EmptyState message="Aucun mouvement enregistré." /> : null}
      {product.movements.map((m) => (
        <View key={m.id} style={styles.listItem}>
          <View style={styles.between}>
            <Text style={styles.listTitle}>{movementType[m.type] ?? m.type}</Text>
            <Text style={[styles.listAmount, { color: m.type === 'sortie' ? colors.danger : colors.success }]}>
              {m.type === 'sortie' ? '−' : '+'}
              {formatQuantity(Math.abs(m.quantity), product.unit)}
            </Text>
          </View>
          <Text style={styles.listSubtitle}>
            {formatDate(m.date)} · stock après : {formatQuantity(m.quantity_after, product.unit)}
            {m.reason ? ` · ${m.reason}` : ''}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}
