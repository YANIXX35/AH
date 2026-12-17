import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { CashFlowChart } from '@/components/BarChart';
import { documentStatus } from '@/components/labels';
import { Badge, Card, ErrorState, Kpi, Loading, SectionTitle, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, formatMoney } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Dashboard } from '@/lib/types';

export default function DashboardScreen() {
  const { user, can } = useAuth();
  const query = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get<Dashboard>('/dashboard'),
    enabled: can('dashboard'),
  });

  if (!can('dashboard')) {
    return <ErrorState message="Le tableau de bord n'est pas activé pour votre compte." />;
  }
  if (query.isPending) {
    return <Loading />;
  }
  if (query.isError) {
    return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  }

  const { kpis, charts, latest_transactions, recent_documents, period_label } = query.data;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
    >
      <View>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text }}>{user?.company_name || user?.name || 'Bonjour'}</Text>
        <Text style={{ color: colors.muted, textTransform: 'capitalize' }}>{period_label}</Text>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Kpi label="Trésorerie" value={formatMoney(kpis.cash_balance, user?.currency)} tone={kpis.cash_balance < 0 ? 'danger' : 'default'} />
        <Kpi label="Solde projeté" value={formatMoney(kpis.projected_balance, user?.currency)} />
        <Kpi label="CA du mois" value={formatMoney(kpis.turnover_month, user?.currency)} tone="success" />
        <Kpi label="CA de l'année" value={formatMoney(kpis.turnover_year, user?.currency)} />
      </View>

      <Card>
        <SectionTitle>Flux des 6 derniers mois</SectionTitle>
        <View style={{ marginTop: 12 }}>
          <CashFlowChart labels={charts.labels} cashIn={charts.cash_in} cashOut={charts.cash_out} />
        </View>
      </Card>

      {kpis.pending_documents_count > 0 ? (
        <Card style={{ backgroundColor: colors.warningLight, borderColor: colors.warningLight }}>
          <Text style={{ color: colors.warning, fontWeight: '600' }}>
            {kpis.pending_documents_count} pièce(s) à vérifier sur la version web.
          </Text>
        </Card>
      ) : null}

      <View style={styles.between}>
        <SectionTitle>Dernières opérations</SectionTitle>
        {can('treasury') ? (
          <Pressable onPress={() => router.push('/treasury')}>
            <Text style={{ color: colors.primary, fontWeight: '600' }}>Tout voir</Text>
          </Pressable>
        ) : null}
      </View>
      {latest_transactions.length === 0 ? (
        <Text style={styles.listSubtitle}>Aucune opération pour le moment.</Text>
      ) : (
        latest_transactions.map((t) => (
          <View key={t.id} style={[styles.listItem, styles.between]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.listTitle} numberOfLines={1}>
                {t.description}
              </Text>
              <Text style={styles.listSubtitle}>{formatDate(t.date)}</Text>
            </View>
            <Text style={[styles.listAmount, { color: t.type === 'encaissement' ? colors.success : colors.danger }]}>
              {t.type === 'encaissement' ? '+' : '−'} {formatMoney(t.amount, user?.currency)}
            </Text>
          </View>
        ))
      )}

      {recent_documents.length > 0 ? <SectionTitle>Pièces récentes</SectionTitle> : null}
      {recent_documents.map((d) => {
        const s = documentStatus(d.status);
        return (
          <View key={d.id} style={[styles.listItem, styles.between]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.listTitle} numberOfLines={1}>
                {d.name}
              </Text>
              <Text style={styles.listSubtitle}>{formatDate(d.created_at)}</Text>
            </View>
            <Badge label={s.label} tone={s.tone} />
          </View>
        );
      })}
    </ScrollView>
  );
}
