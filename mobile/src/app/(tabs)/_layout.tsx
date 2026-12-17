import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

function icon(name: IconName) {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  }
  return TabIcon;
}

export default function TabsLayout() {
  const { status, can } = useAuth();

  if (status === 'loading') {
    return <Loading />;
  }
  if (status === 'signedOut') {
    return <Redirect href="/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen
        name="invoices"
        options={{ title: 'Factures', tabBarIcon: icon('document-text-outline'), href: can('invoicing') ? undefined : null }}
      />
      <Tabs.Screen
        name="scan"
        options={{ title: 'Scanner', tabBarIcon: icon('camera-outline'), href: can('accounting') ? undefined : null }}
      />
      <Tabs.Screen
        name="stock"
        options={{ title: 'Stock', tabBarIcon: icon('cube-outline'), href: can('stock') ? undefined : null }}
      />
      <Tabs.Screen name="more" options={{ title: 'Plus', tabBarIcon: icon('menu-outline') }} />
    </Tabs>
  );
}
