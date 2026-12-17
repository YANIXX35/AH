import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Alert, Image, ScrollView, Text, View } from 'react-native';

import { documentStatus } from '@/components/labels';
import { Badge, Button, Card, ErrorState, styles } from '@/components/ui';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatMoney } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { UploadResult } from '@/lib/types';

type Pending = { uri: string; name: string; mimeType: string };

export default function ScanScreen() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [files, setFiles] = useState<Pending[]>([]);

  const upload = useMutation({
    mutationFn: async (items: Pending[]) => {
      const form = new FormData();
      items.forEach((item) => {
        // React Native envoie un fichier local à partir de { uri, name, type }.
        form.append('documents[]', { uri: item.uri, name: item.name, type: item.mimeType } as unknown as Blob);
      });
      return apiRequest<UploadResult>('/documents', { method: 'POST', body: form });
    },
    onSuccess: () => {
      setFiles([]);
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  if (user && !user.is_premium) {
    return (
      <ErrorState message="L’envoi de pièces comptables est inclus dans Enterprise Premium. Activez-le depuis la version web de PME360." />
    );
  }

  const addFromCamera = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Appareil photo', 'Autorisez l’appareil photo dans les réglages pour scanner une pièce.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled) {
      const asset = result.assets[0];
      setFiles((current) => [
        ...current,
        { uri: asset.uri, name: asset.fileName ?? `piece-${Date.now()}.jpg`, mimeType: asset.mimeType ?? 'image/jpeg' },
      ]);
    }
  };

  const addFromLibrary = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['image/*', 'application/pdf'],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (!result.canceled) {
      setFiles((current) => [
        ...current,
        ...result.assets.map((asset) => ({
          uri: asset.uri,
          name: asset.name,
          mimeType: asset.mimeType ?? 'application/octet-stream',
        })),
      ]);
    }
  };

  const summary = upload.data?.summary;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card>
        <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>Envoyer une pièce comptable</Text>
        <Text style={[styles.listSubtitle, { marginTop: 6 }]}>
          Photographiez une facture, un reçu ou un relevé : PME360 le lit automatiquement et prépare l’écriture.
        </Text>
      </Card>

      <Button title="Prendre une photo" onPress={addFromCamera} />
      <Button title="Choisir un fichier (photo ou PDF)" variant="secondary" onPress={addFromLibrary} />

      {files.map((file, index) => (
        <View key={`${file.uri}-${index}`} style={[styles.listItem, styles.between]}>
          {file.mimeType.startsWith('image/') ? (
            <Image source={{ uri: file.uri }} style={{ width: 48, height: 48, borderRadius: 8 }} />
          ) : (
            <View style={{ width: 48, height: 48, borderRadius: 8, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>PDF</Text>
            </View>
          )}
          <Text style={[styles.listTitle, { flex: 1 }]} numberOfLines={1}>
            {file.name}
          </Text>
          <Text style={{ color: colors.danger }} onPress={() => setFiles((current) => current.filter((_, i) => i !== index))}>
            Retirer
          </Text>
        </View>
      ))}

      {files.length > 0 ? (
        <Button
          title={`Envoyer ${files.length} pièce(s)`}
          onPress={() => upload.mutate(files)}
          loading={upload.isPending}
          disabled={files.length > 10}
        />
      ) : null}
      {files.length > 10 ? <Text style={{ color: colors.danger }}>Dix pièces au maximum par envoi.</Text> : null}

      {upload.isError ? (
        <Text style={{ color: colors.danger }}>
          {upload.error instanceof ApiError ? upload.error.message : 'L’envoi a échoué.'}
        </Text>
      ) : null}

      {summary ? (
        <Card style={{ gap: 8 }}>
          <Text style={{ fontWeight: '700', fontSize: 16 }}>Envoi terminé</Text>
          <Text style={styles.listSubtitle}>
            {summary.created} importée(s)
            {summary.auto_validated ? ` · ${summary.auto_validated} comptabilisée(s)` : ''}
            {summary.pending_review ? ` · ${summary.pending_review} à vérifier sur le web` : ''}
            {summary.duplicates ? ` · ${summary.duplicates} doublon(s) ignoré(s)` : ''}
            {summary.failed ? ` · ${summary.failed} illisible(s)` : ''}
          </Text>
          {upload.data?.data.map((d) => {
            const s = documentStatus(d.status);
            return (
              <View key={d.id} style={styles.between}>
                <Text style={[styles.listSubtitle, { flex: 1 }]} numberOfLines={1}>
                  {d.name}
                  {d.amount ? ` · ${formatMoney(d.amount)}` : ''}
                </Text>
                <Badge label={s.label} tone={s.tone} />
              </View>
            );
          })}
        </Card>
      ) : null}
    </ScrollView>
  );
}
