import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ComponentProps } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';

import { Card, styles } from '@/components/ui';
import { API_BASE_URL } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate } from '@/lib/format';
import { colors } from '@/lib/theme';

function Item({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.listItem, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
      <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.primary} />
      <Text style={[styles.listTitle, { flex: 1, color: danger ? colors.danger : colors.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

export default function MoreScreen() {
  const { user, can, signOut } = useAuth();

  const confirmSignOut = () =>
    Alert.alert('Déconnexion', 'Voulez-vous vous déconnecter de PME360 ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: () => signOut() },
    ]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card>
        <Text style={{ fontSize: 18, fontWeight: '800' }}>{user?.name}</Text>
        <Text style={styles.listSubtitle}>{user?.email}</Text>
        {user?.company_name ? <Text style={[styles.listSubtitle, { marginTop: 4 }]}>{user.company_name}</Text> : null}
        <Text style={{ marginTop: 8, color: user?.is_premium ? colors.success : colors.muted, fontWeight: '600' }}>
          {user?.is_premium
            ? `Enterprise Premium${user.premium_ends_at ? ` jusqu’au ${formatDate(user.premium_ends_at)}` : ''}`
            : 'Offre gratuite'}
        </Text>
      </Card>

      {user?.must_change_password ? (
        <Card style={{ backgroundColor: colors.warningLight, borderColor: colors.warningLight }}>
          <Text style={{ color: colors.warning }}>Pensez à changer votre mot de passe provisoire depuis la version web.</Text>
        </Card>
      ) : null}

      <View style={{ gap: 8 }}>
        {can('treasury') ? <Item icon="wallet-outline" label="Trésorerie" onPress={() => router.push('/treasury')} /> : null}
        <Item icon="notifications-outline" label="Notifications" onPress={() => router.push('/notifications')} />
        <Item icon="globe-outline" label="Ouvrir la version web" onPress={() => Linking.openURL(`${API_BASE_URL}/dashboard`)} />
        {can('support') ? (
          <Item icon="help-buoy-outline" label="Support" onPress={() => Linking.openURL(`${API_BASE_URL}/support`)} />
        ) : null}
        <Item icon="log-out-outline" label="Se déconnecter" onPress={confirmSignOut} danger />
      </View>
    </ScrollView>
  );
}
