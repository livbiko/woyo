import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Alert, Linking, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from '../../src/components/SafeArea';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import AboveKeyboard, { useKeyboardOpen } from '../../src/components/AboveKeyboard';
import Button from '../../src/components/Button';
import client from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';
import { safeError } from '../../src/utils/errorMessage';
import { T } from '../../src/theme';

const CODE_LENGTH = 6;

// Drivers are added by the team after an online application, never by signing in.
const DRIVER_SIGNUP_URL = 'https://225woyo.com/drive/register';
const NOT_A_DRIVER = 'Email non inscrit comme chauffeur'; // start of the server's message

export default function OTPScreen() {
  const { phone, role, email, channel } = useLocalSearchParams<{
    phone: string;
    role: 'passenger' | 'driver';
    email?: string;
    channel?: string;
  }>();
  const router = useRouter();
  const { signIn, deviceToken } = useAuth();
  const [code, setCode] = useState('');
  const typing = useKeyboardOpen(); // the logo hides then, to leave room on a small phone
  const [loading, setLoading] = useState(false);
  const input = useRef<TextInput>(null);

  const sentByEmail = channel === 'email';

  const onChangeCode = (text: string) => {
    if (loading) return;
    const next = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(next);
    if (next.length === CODE_LENGTH && next !== code) handleVerify(next);
  };

  const handleVerify = async (entered = code) => {
    if (entered.length !== CODE_LENGTH) return Alert.alert('Erreur', 'Entrez le code à 6 chiffres.');
    setLoading(true);
    try {
      // Always resolve device token — fallback to SecureStore if context not yet ready
      const dt = deviceToken ?? await SecureStore.getItemAsync('deviceToken') ?? undefined;
      const { data } = await client.post('/auth/verify-otp', { phone, code: entered, role, email, deviceToken: dt });
      await signIn(data.token, data.role, data.user, data.refreshToken);
      router.replace('/(driver)/');
    } catch (err: any) {
      const message = safeError(err);
      if (role === 'driver' && message.startsWith(NOT_A_DRIVER)) {
        Alert.alert(
          'Pas encore inscrit ?',
          "Cet email n'est pas inscrit comme chauffeur. Remplissez le formulaire en ligne : notre équipe vérifie votre dossier, puis active votre compte.",
          [
            { text: 'Fermer', style: 'cancel' },
            { text: "S'inscrire", onPress: () => { Linking.openURL(DRIVER_SIGNUP_URL).catch(() => Alert.alert('Inscription', DRIVER_SIGNUP_URL)); } },
          ]
        );
      } else {
        Alert.alert('Erreur', message);
      }
      setCode('');
      input.current?.focus();
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <AboveKeyboard>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

        {/* Logo */}
        {!typing && (
          <View style={styles.logoCircle}>
            <Text style={styles.logoLetter}>W</Text>
          </View>
        )}

        <Text style={styles.heading}>Vérification</Text>
        {sentByEmail ? (
          <Text style={styles.sub}>
            Code envoyé par email à{'\n'}
            <Text style={styles.phoneHighlight}>{email}</Text>
            {'\n'}<Text style={styles.emailHint}>Vérifiez aussi vos spams.</Text>
          </Text>
        ) : (
          <Text style={styles.sub}>
            Code envoyé au{'\n'}
            <Text style={styles.phoneHighlight}>{phone}</Text>
          </Text>
        )}

        {/* One field drawn as six boxes, so a pasted or suggested code fills them all */}
        <View style={styles.codeRow}>
          {Array.from({ length: CODE_LENGTH }, (_, i) => (
            <View key={i} style={[styles.digitBox, i <= code.length && styles.digitBoxFilled]}>
              <Text style={styles.digit}>{code[i] ?? ''}</Text>
            </View>
          ))}
          <TextInput
            ref={input}
            style={styles.codeInput}
            value={code}
            onChangeText={onChangeCode}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            accessibilityLabel="Code à 6 chiffres"
            autoFocus
            caretHidden
          />
        </View>

        <Button
          label="Vérifier le code"
          onPress={() => handleVerify()}
          loading={loading}
          disabled={code.length !== CODE_LENGTH}
          style={styles.btn}
        />

        <TouchableOpacity onPress={() => router.back()} style={styles.backWrap}>
          <Ionicons name="arrow-back" size={15} color={T.muted} />
          <Text style={styles.backText}>Modifier le numéro ou renvoyer un code</Text>
        </TouchableOpacity>
      </ScrollView>
      </AboveKeyboard>
    </SafeAreaView>
  );
}

const BOX = 40;

const styles = StyleSheet.create({
  safe:             { flex: 1, backgroundColor: T.bg },
  container:        { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 16, justifyContent: 'center', alignItems: 'center' },

  logoCircle:       { width: 68, height: 68, borderRadius: 34, backgroundColor: T.teal, alignItems: 'center', justifyContent: 'center', marginBottom: 28, shadowColor: T.teal, shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 5 }, elevation: 10 },
  logoLetter:       { color: T.bg, fontSize: 28, fontWeight: T.xbold },

  heading:          { color: T.text, fontSize: 26, fontWeight: T.xbold, marginBottom: 8 },
  sub:              { color: T.sub, fontSize: 15, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  phoneHighlight:   { color: T.text, fontWeight: T.bold },
  emailHint:        { color: T.muted, fontSize: 12, fontStyle: 'italic' },

  codeRow:          { flexDirection: 'row', gap: 8, marginBottom: 24 },
  digitBox:         { width: BOX, height: BOX + 6, borderRadius: T.r8, borderWidth: 2, borderColor: T.border, backgroundColor: T.card, alignItems: 'center', justifyContent: 'center' },
  digitBoxFilled:   { borderColor: T.teal, backgroundColor: T.tealDim },
  digit:            { color: T.text, fontSize: 20, fontWeight: T.xbold, textAlign: 'center' },
  codeInput:        { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.02, color: 'transparent' },

  btn:              { width: '100%' },

  backWrap:         { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 24 },
  backText:         { color: T.muted, fontSize: 13 },
});
