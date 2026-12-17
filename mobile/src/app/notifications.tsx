import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';

import { EmptyState, ErrorState, Loading, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { AppNotification, Paginated } from '@/lib/types';

export default function NotificationsScreen() {
  const queryClient = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: ['notifications'],
    queryFn: ({ pageParam }) => api.get<Paginated<AppNotification>>('/notifications', { page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
  });

  const markRead = useMutation({
    mutationFn: (id: number) => api.post(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const markAll = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  if (query.isPending) {
    return <Loading />;
  }
  if (query.isError) {
    return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  }

  const items = query.data.pages.flatMap((page) => page.data);
  const unread = query.data.pages[0]?.meta.unread ?? 0;

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () =>
            unread > 0 ? (
              <Text style={{ color: '#FFF', fontWeight: '600' }} onPress={() => markAll.mutate()}>
                Tout lire
              </Text>
            ) : null,
        }}
      />
      <FlatList
        style={styles.screen}
        contentContainerStyle={styles.content}
        data={items}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
        onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && query.fetchNextPage()}
        ListEmptyComponent={<EmptyState message="Aucune notification." />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => !item.read && markRead.mutate(item.id)}
            style={[styles.listItem, !item.read && { borderColor: colors.primary, backgroundColor: colors.primaryLight }]}
          >
            <View style={styles.between}>
              <Text style={[styles.listTitle, { flex: 1 }]}>{item.title}</Text>
              <Text style={styles.listSubtitle}>{formatDate(item.created_at)}</Text>
            </View>
            {item.body ? <Text style={styles.listSubtitle}>{item.body}</Text> : null}
          </Pressable>
        )}
      />
    </>
  );
}
