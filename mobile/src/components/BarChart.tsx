import { Text, View } from 'react-native';

import { colors } from '@/lib/theme';

/** Barres simples encaissements / décaissements, sans bibliothèque native. */
export function CashFlowChart({ labels, cashIn, cashOut }: { labels: string[]; cashIn: number[]; cashOut: number[] }) {
  const max = Math.max(1, ...cashIn, ...cashOut);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8 }}>
        {labels.map((label, index) => (
          <View key={`${label}-${index}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
            <View
              style={{ flex: 1, height: Math.max(2, ((cashIn[index] ?? 0) / max) * 120), backgroundColor: colors.success, borderRadius: 3 }}
            />
            <View
              style={{ flex: 1, height: Math.max(2, ((cashOut[index] ?? 0) / max) * 120), backgroundColor: colors.danger, borderRadius: 3 }}
            />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
        {labels.map((label, index) => (
          <Text key={`${label}-l-${index}`} style={{ flex: 1, fontSize: 10, color: colors.muted, textAlign: 'center' }} numberOfLines={1}>
            {label}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 8 }}>
        <Legend color={colors.success} label="Encaissements" />
        <Legend color={colors.danger} label="Décaissements" />
      </View>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: color }} />
      <Text style={{ fontSize: 12, color: colors.muted }}>{label}</Text>
    </View>
  );
}
