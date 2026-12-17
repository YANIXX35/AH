import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';

import { Card, EmptyState, ErrorState, Kpi, Loading, Row, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';
import { colors, spacing } from '@/lib/theme';
import type { Paginated, TreasurySummary, TreasuryTransaction } from '@/lib/types';

const TYPES = [
  { key: undefined, label: 'Tout' },
  { key: 'encaissement', label: 'Encaissements' },
  { key: 'decaissement', label: 'Décaissements' },
] as const;

const statusLabel: Record<string, string> = { planifie: 'Planifiée', effectue: 'Effectuée', annule: 'Annulée' };

export default function TreasuryScreen() {
  const [type, setType] = useState<(typeof TYPES)[number]['key']>(undefined);

  const summary = useQuery({ queryKey: ['treasury', 'summary'], queryFn: () => api.get<TreasurySummary>('/treasury/summary') });
  const list = useInfiniteQuery({
    queryKey: ['treasury', 'transactions', type],
    queryFn: ({ pageParam }) => api.get<Paginated<TreasuryTransaction>>('/treasury/transactions', { page: pageParam, type }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
  });

  if (summary.isPending || list.isPending) {
    return <Loading />;
  }
  if (summary.isError) {
    return <ErrorState message={summary.error.message} onRetry={() => summary.refetch()} />;
  }
  if (list.isError) {
    return <ErrorState message={list.error.message} onRetry={() => list.refetch()} />;
  }

  const s = summary.data;
  const transactions = list.data.pages.flatMap((page) => page.data);

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={transactions}
      keyExtractor={(item) => String(item.id)}
      refreshControl={
        <RefreshControl
          refreshing={summary.isRefetching || list.isRefetching}
          onRefresh={() => {
            summary.refetch();
            list.refetch();
          }}
        />
      }
      onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage()}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={
        <View style={{ gap: spacing.md, marginBottom: spacing.sm }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Kpi label="Solde" value={formatMoney(s.balance)} tone={s.balance < 0 ? 'danger' : 'default'} />
            <Kpi label="Projection fin de mois" value={formatMoney(s.month_end_projection)} />
          </View>
          <Card>
            <Text style={[styles.listSubtitle, { marginBottom: 6 }]}>
              Du {formatDate(s.date_from)} au {formatDate(s.date_to)}
            </Text>
            <Row label="Encaissements" value={formatMoney(s.cash_in)} />
            <Row label="Décaissements" value={formatMoney(s.cash_out)} />
            <Row label="Encaissements prévus" value={formatMoney(s.planned_cash_in)} />
            <Row label="Décaissements prévus" value={formatMoney(s.planned_cash_out)} />
            {s.autonomy_days !== null ? <Row label="Autonomie" value={`${Math.round(s.autonomy_days)} jours`} /> : null}
          </Card>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {TYPES.map((t) => (
              <Pressable
                key={t.label}
                onPress={() => setType(t.key)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: type === t.key ? colors.primary : colors.primaryLight,
                }}
              >
                <Text style={{ color: type === t.key ? '#FFF' : colors.primary, fontWeight: '600' }}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.listSubtitle}>Pour saisir une opération ou payer par Mobile Money, utilisez la version web.</Text>
        </View>
      }
      ListEmptyComponent={<EmptyState message="Aucune opération." />}
      renderItem={({ item }) => (
        <View style={[styles.listItem, { marginBottom: 8 }]}>
          <View style={styles.between}>
            <Text style={[styles.listTitle, { flex: 1 }]} numberOfLines={1}>
              {item.description}
            </Text>
            <Text style={[styles.listAmount, { color: item.type === 'encaissement' ? colors.success : colors.danger }]}>
              {item.type === 'encaissement' ? '+' : '−'} {formatMoney(item.amount)}
            </Text>
          </View>
          <Text style={styles.listSubtitle}>
            {formatDate(item.date)} · {statusLabel[item.status] ?? item.status}
            {item.payment_method ? ` · ${item.payment_method}` : ''}
          </Text>
        </View>
      )}
    />
  );
}
