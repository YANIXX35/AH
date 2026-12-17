import { Redirect } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui';
import { API_BASE_URL, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, spacing } from '@/lib/theme';

export default function LoginScreen() {
  const { status, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (status === 'signedIn') {
    return <Redirect href="/(tabs)" />;
  }

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Saisissez votre e-mail et votre mot de passe.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await signIn(email.trim().toLowerCase(), password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Connexion impossible.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={local.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={local.container} keyboardShouldPersistTaps="handled">
          <View style={local.brand}>
            <Text style={local.logo}>PME360</Text>
            <Text style={local.tagline}>Comptabilité, facturation et trésorerie de votre entreprise</Text>
          </View>

          <View style={local.form}>
            <Text style={local.label}>E-mail</Text>
            <TextInput
              style={local.input}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="username"
              placeholder="vous@entreprise.ci"
              placeholderTextColor={colors.muted}
            />
            <Text style={local.label}>Mot de passe</Text>
            <TextInput
              style={local.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              placeholder="••••••••"
              placeholderTextColor={colors.muted}
              onSubmitEditing={submit}
            />
            {error ? <Text style={local.error}>{error}</Text> : null}
            <Button title="Se connecter" onPress={submit} loading={loading} />
            <Pressable onPress={() => Linking.openURL(`${API_BASE_URL}/forgot-password`)}>
              <Text style={local.link}>Mot de passe oublié ?</Text>
            </Pressable>
            <Pressable onPress={() => Linking.openURL(API_BASE_URL)}>
              <Text style={local.link}>Pas encore de compte ? Inscrivez votre entreprise</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.xl },
  brand: { alignItems: 'center', gap: spacing.sm },
  logo: { fontSize: 40, fontWeight: '800', color: '#FFFFFF', letterSpacing: 1 },
  tagline: { color: '#CBD6E8', textAlign: 'center', fontSize: 15 },
  form: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: spacing.xl, gap: spacing.sm },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginTop: spacing.sm },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  error: { color: colors.danger, marginBottom: spacing.sm },
  link: { color: colors.accentText, textAlign: 'center', marginTop: spacing.md, fontWeight: '600' },
});
