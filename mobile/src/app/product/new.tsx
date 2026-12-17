import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, TextInput } from 'react-native';

import { Button, Card, styles } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { colors } from '@/lib/theme';
import type { StockProduct } from '@/lib/types';

function toNumber(value: string): number | undefined {
  const normalized = value.replace(/\s/g, '').replace(',', '.');
  if (!normalized) {
    return undefined;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export default function NewProductScreen() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [unit, setUnit] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [threshold, setThreshold] = useState('');

  const create = useMutation({
    mutationFn: () =>
      api.post<{ data: StockProduct }>('/stock/products', {
        name: name.trim(),
        sku: sku.trim() || undefined,
        unit: unit.trim() || undefined,
        sale_price: toNumber(salePrice),
        reorder_threshold: toNumber(threshold),
      }),
    onSuccess: ({ data }) => {
      queryClient.invalidateQueries({ queryKey: ['stock'] });
      router.replace(`/product/${data.id}`);
    },
  });

  const field = (label: string, value: string, onChange: (v: string) => void, numeric = false, placeholder = '') => (
    <>
      <Text style={{ fontWeight: '600', color: colors.text, marginTop: 8 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, marginTop: 4, color: colors.text }}
      />
    </>
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card>
        {field('Nom du produit *', name, setName, false, 'Sac de riz 25 kg')}
        {field('Référence', sku, setSku, false, 'RIZ-25')}
        {field('Unité', unit, setUnit, false, 'sac, kg, pièce…')}
        {field('Prix de vente (F CFA)', salePrice, setSalePrice, true)}
        {field("Seuil d'alerte", threshold, setThreshold, true)}
        <Text style={[styles.listSubtitle, { marginTop: 12 }]}>
          Le produit démarre à zéro : les entrées et sorties sont enregistrées dans ERPNext.
        </Text>
      </Card>
      {create.isError ? (
        <Text style={{ color: colors.danger }}>{create.error instanceof ApiError ? create.error.message : 'Création impossible.'}</Text>
      ) : null}
      <Button title="Créer le produit" onPress={() => create.mutate()} loading={create.isPending} disabled={!name.trim()} />
    </ScrollView>
  );
}
