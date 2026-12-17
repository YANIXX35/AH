import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';

import { invoiceStatus } from '@/components/labels';
import { Badge, Card, EmptyState, ErrorState, Loading, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';
import { colors, spacing } from '@/lib/theme';
import type { InvoiceList, InvoiceStatus } from '@/lib/types';

const FILTERS: { key: InvoiceStatus | 'all'; label: string }[] = [
  { key: 'all', label: 'Toutes' },
  { key: 'unpaid', label: 'Non payées' },
  { key: 'partially_paid', label: 'Partielles' },
  { key: 'paid', label: 'Payées' },
];

export default function InvoicesScreen() {
  const [status, setStatus] = useState<InvoiceStatus | 'all'>('all');
  const [search, setSearch] = useState('');

  const query = useInfiniteQuery({
    queryKey: ['invoices', status, search],
    queryFn: ({ pageParam }) =>
      api.get<InvoiceList>('/invoices', { page: pageParam, status: status === 'all' ? undefined : status, search }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
  });

  const invoices = query.data?.pages.flatMap((page) => page.data) ?? [];
  const totals = query.data?.pages[0]?.totals;

  return (
    <View style={styles.screen}>
      <View style={{ padding: spacing.lg, paddingBottom: 0, gap: spacing.sm }}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher un client ou un numéro"
          placeholderTextColor={colors.muted}
          style={{ backgroundColor: '#FFF', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: colors.border }}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {FILTERS.map((f) => (
            <Pressable
              key={f.key}
              onPress={() => setStatus(f.key)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: status === f.key ? colors.primary : colors.primaryLight,
              }}
            >
              <Text style={{ color: status === f.key ? '#FFF' : colors.primary, fontWeight: '600' }}>{f.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {totals ? (
          <Card style={{ padding: spacing.md }}>
            <View style={styles.between}>
              <Text style={styles.listSubtitle}>Reste à encaisser</Text>
              <Text style={styles.listAmount}>{formatMoney(totals.outstanding)}</Text>
            </View>
            {totals.overdue_count > 0 ? (
              <Text style={{ color: colors.danger, marginTop: 4 }}>{totals.overdue_count} facture(s) en retard</Text>
            ) : null}
          </Card>
        ) : null}
      </View>

      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : (
        <FlatList
          data={invoices}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
          onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && query.fetchNextPage()}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={<EmptyState message="Aucune facture." />}
          renderItem={({ item }) => {
            const s = invoiceStatus[item.status] ?? { label: item.status, tone: 'neutral' as const };
            return (
              <Pressable onPress={() => router.push(`/invoice/${item.id}`)} style={styles.listItem}>
                <View style={styles.between}>
                  <Text style={styles.listTitle} numberOfLines={1}>
                    {item.client_name}
                  </Text>
                  <Text style={styles.listAmount}>{formatMoney(item.total_amount, item.currency)}</Text>
                </View>
                <View style={styles.between}>
                  <Text style={styles.listSubtitle}>
                    {item.number} · {formatDate(item.issue_date)}
                  </Text>
                  <Badge label={item.is_overdue ? 'En retard' : s.label} tone={item.is_overdue ? 'danger' : s.tone} />
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}
