import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';

import { Badge, Button, Card, EmptyState, ErrorState, Loading, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { formatMoney, formatQuantity } from '@/lib/format';
import { colors, spacing } from '@/lib/theme';
import type { StockList } from '@/lib/types';

export default function StockScreen() {
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);

  const query = useInfiniteQuery({
    queryKey: ['stock', search, lowOnly],
    queryFn: ({ pageParam }) => api.get<StockList>('/stock/products', { page: pageParam, search, low_stock: lowOnly ? 1 : undefined }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
  });

  const products = query.data?.pages.flatMap((page) => page.data) ?? [];
  const totals = query.data?.pages[0]?.totals;

  return (
    <View style={styles.screen}>
      <View style={{ padding: spacing.lg, paddingBottom: 0, gap: spacing.sm }}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher un produit"
          placeholderTextColor={colors.muted}
          style={{ backgroundColor: '#FFF', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: colors.border }}
        />
        {totals ? (
          <Card style={{ padding: spacing.md, gap: 6 }}>
            <View style={styles.between}>
              <Text style={styles.listSubtitle}>Valeur du stock</Text>
              <Text style={styles.listAmount}>{formatMoney(totals.stock_value)}</Text>
            </View>
            <Pressable onPress={() => setLowOnly((v) => !v)}>
              <Text style={{ color: totals.low_stock_count > 0 ? colors.danger : colors.muted, fontWeight: '600' }}>
                {lowOnly ? 'Afficher tous les produits' : `${totals.low_stock_count} produit(s) sous le seuil d'alerte`}
              </Text>
            </Pressable>
          </Card>
        ) : null}
        <Button title="Nouveau produit" variant="secondary" onPress={() => router.push('/product/new')} />
      </View>

      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
          onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && query.fetchNextPage()}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={<EmptyState message="Aucun produit." />}
          renderItem={({ item }) => (
            <Pressable onPress={() => router.push(`/product/${item.id}`)} style={styles.listItem}>
              <View style={styles.between}>
                <Text style={[styles.listTitle, { flex: 1 }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.listAmount}>{formatQuantity(item.quantity_on_hand, item.unit)}</Text>
              </View>
              <View style={styles.between}>
                <Text style={styles.listSubtitle}>{item.sku || 'Sans référence'}</Text>
                {item.is_low_stock ? <Badge label="Stock bas" tone="danger" /> : null}
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
