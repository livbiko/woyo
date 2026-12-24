import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import client from '../../src/api/client';
import BalanceCard, { PausedNotice } from '../../src/components/BalanceCard';
import Button from '../../src/components/Button';
import Input from '../../src/components/Input';
import KeyboardForm, { useKeyboardForm } from '../../src/components/KeyboardForm';
import { fcfa, percent, useDriverAccount } from '../../src/hooks/useDriverAccount';
import { safeError } from '../../src/utils/errorMessage';
import { T } from '../../src/theme';

interface Entry { _id: string; type: string; amount: number; fare?: number; rate?: number; reason?: string; createdAt: string; }

const AMOUNTS = [1000, 2000, 5000];
const MIN = 500;
const POLL_MS = 5000;
const POLL_TIMES = 24; // 2 minutes

function describe(e: Entry): [string, string] {
  const fare = fcfa(e.fare ?? 0);
  switch (e.type) {
    case 'commission':  return [`Commission ${percent(e.rate ?? 0)}`, `Course de ${fare} F en espèces`];
    case 'ride_credit': return ['Course payée dans l’application', e.rate ? `${fare} F, commission déduite` : `${fare} F`];
    case 'topup':       return ['Recharge', 'Mobile money ou carte'];
    case 'payout':      return ['Versement reçu', e.reason ?? ''];
    default:            return ['Correction', e.reason ?? ''];
  }
}
const signed = (n: number) => (n > 0 ? `+${fcfa(n)}` : fcfa(n));

export default function DriverBalanceScreen() {
  const router = useRouter();
  const form = useKeyboardForm();
  const { account, failed, reload } = useDriverAccount();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [more, setMore]       = useState(false);
  const [page, setPage]       = useState(1);
  const [amount, setAmount]   = useState('');
  const [paying, setPaying]   = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmed, setConfirmed]   = useState<number | null>(null);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadEntries = useCallback(async (p: number) => {
    try {
      const { data } = await client.get(`/drivers/account/entries?page=${p}`);
      // A movement added since the last page shifts the list: keep each one once.
      setEntries((old) => (p === 1 ? data.entries : [...old, ...data.entries.filter((e: Entry) => !old.some((o) => o._id === e._id))]));
      setMore(data.more);
      setPage(p);
    } catch {}
  }, []);

  useFocusEffect(useCallback(() => { loadEntries(1); }, [loadEntries]));
  // The balance changed while the page was open: a payment was confirmed, a ride ended.
  useEffect(() => { if (account) loadEntries(1); }, [account?.balance, loadEntries]);

  const stopPoll = () => { if (poll.current) { clearInterval(poll.current); poll.current = null; } };
  useEffect(() => stopPoll, []);

  const refresh = async () => { setRefreshing(true); await Promise.all([reload(), loadEntries(1)]); setRefreshing(false); };

  const n = /^\d+$/.test(amount) ? Number(amount) : 0;

  const pay = async () => {
    if (n < MIN) { Alert.alert('Montant trop faible', `Montant minimum : ${MIN} FCFA.`); return; }
    setPaying(true);
    setConfirmed(null);
    try {
      const { data } = await client.post('/drivers/account/topup', { amount: n });
      const before = account?.balance ?? 0;
      await Linking.openURL(data.paymentUrl);
      setAmount('');
      stopPoll();
      let left = POLL_TIMES;
      poll.current = setInterval(async () => {
        const now = await reload();
        if (now && now.balance > before) {
          if (!poll.current) return; // already announced
          stopPoll();
          // On the page, not an alert: this can run while the app is still coming back
          // from the payment page, and an alert raised then is not visible.
          setConfirmed(now.balance);
        } else if (--left <= 0) stopPoll();
      }, POLL_MS);
    } catch (err: any) {
      Alert.alert('Recharge impossible', safeError(err));
    } finally { setPaying(false); }
  };

  const topUp = account?.topUpEnabled && (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Recharger</Text>
      {confirmed !== null && (
        <View style={styles.confirmed} accessibilityLiveRegion="polite">
          <Ionicons name="checkmark-circle" size={20} color={T.success} />
          <Text style={styles.confirmedText}>Recharge confirmée. Votre solde est de {fcfa(confirmed)} FCFA.</Text>
        </View>
      )}
      <View style={styles.quickRow}>
        {AMOUNTS.map((a) => {
          const on = n === a;
          return (
            <TouchableOpacity key={a} style={[styles.quick, on && styles.quickOn]} onPress={() => setAmount(String(a))}>
              <Text style={[styles.quickText, on && styles.quickTextOn]}>{fcfa(a)} F</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Input value={amount} onChangeText={setAmount} placeholder={`Autre montant (min. ${MIN} FCFA)`} keyboardType="number-pad" maxLength={7} />
      {n >= MIN && (
        <View style={styles.after}>
          <Text style={styles.afterLabel}>Solde après recharge</Text>
          <Text style={[styles.afterAmount, { color: account.balance + n > 0 ? T.success : T.text }]}>{fcfa(account.balance + n)} FCFA</Text>
          {account.ridesPaused && (
            <Text style={styles.afterLabel}>
              {account.balance + n > -account.limit ? 'Vos courses reprennent dès que le paiement est confirmé.' : 'Ce montant ne suffit pas pour reprendre les courses.'}
            </Text>
          )}
        </View>
      )}
      {!form.typing && <Button label={n >= MIN ? `Payer ${fcfa(n)} FCFA` : 'Payer'} onPress={pay} loading={paying} disabled={n < MIN} />}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.navigate('/(driver)/earnings')} style={styles.back} accessibilityRole="button" accessibilityLabel="Retour">
          <Ionicons name="arrow-back" size={22} color={T.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Solde commission</Text>
        <View style={styles.back} />
      </View>
      {!account ? (
        <View style={styles.wait}>
          {failed ? (
            <>
              <Text style={styles.empty}>Impossible d’afficher votre solde.</Text>
              <Button label="Réessayer" variant="outline" onPress={reload} />
            </>
          ) : <ActivityIndicator color={T.teal} size="large" />}
        </View>
      ) : (
        <KeyboardForm form={form} action={topUp ? { label: 'Payer', onPress: pay, loading: paying, disabled: n < MIN } : undefined}>
          <FlatList
            {...form.scrollProps}
            data={entries}
            keyExtractor={(e) => e._id}
            contentContainerStyle={styles.content}
            refreshing={refreshing}
            onRefresh={refresh}
            ListHeaderComponent={
              <View style={styles.headerStack}>
                {account.ridesPaused && <PausedNotice account={account} />}
                <BalanceCard account={account} />
                {topUp || <Text style={styles.empty}>Recharge bientôt disponible.</Text>}
                <Text style={styles.sectionTitle}>Historique</Text>
              </View>
            }
            ListEmptyComponent={<Text style={styles.empty}>Aucun mouvement pour l’instant.</Text>}
            ListFooterComponent={more ? <Button label="Voir plus" variant="ghost" onPress={() => loadEntries(page + 1)} /> : null}
            renderItem={({ item }) => {
              const [title, sub] = describe(item);
              return (
                <View style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{title}</Text>
                    {!!sub && <Text style={styles.rowSub}>{sub}</Text>}
                    <Text style={styles.rowDate}>{new Date(item.createdAt).toLocaleDateString('fr-CI', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
                  </View>
                  <Text style={[styles.rowAmount, item.amount > 0 && { color: T.success }]}>{signed(item.amount)} F</Text>
                </View>
              );
            }}
          />
        </KeyboardForm>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: T.bg },
  header:       { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12 },
  back:         { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title:        { flex: 1, textAlign: 'center', color: T.text, fontSize: 18, fontWeight: T.bold },
  wait:         { flex: 1, justifyContent: 'center', padding: 32, gap: 16 },
  content:      { paddingHorizontal: 20, paddingBottom: 32 },
  headerStack:  { gap: 14, marginBottom: 4 },
  section:      { backgroundColor: T.surface, borderRadius: T.r20, padding: 16, borderWidth: 1, borderColor: T.border, gap: 10 },
  sectionTitle: { color: T.text, fontSize: 16, fontWeight: T.bold },
  confirmed:    { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: T.r12, borderWidth: 1, borderColor: T.success, backgroundColor: `${T.success}18` },
  confirmedText:{ flex: 1, color: T.text, fontSize: 14, fontWeight: T.semi, lineHeight: 20 },
  quickRow:     { flexDirection: 'row', gap: 8 },
  quick:        { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: T.r12, borderWidth: 1.5, borderColor: T.border, backgroundColor: T.bg },
  quickOn:      { borderColor: T.teal, backgroundColor: T.tealDim },
  quickText:    { color: T.sub, fontSize: 14, fontWeight: T.semi },
  quickTextOn:  { color: T.text, fontWeight: T.bold },
  after:        { gap: 2, marginBottom: 4 },
  afterLabel:   { color: T.sub, fontSize: 13, lineHeight: 19 },
  afterAmount:  { fontSize: 22, fontWeight: T.xbold },
  empty:        { color: T.sub, fontSize: 14, textAlign: 'center', paddingVertical: 8 },
  row:          { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: T.border },
  rowText:      { flex: 1 },
  rowTitle:     { color: T.text, fontSize: 14, fontWeight: T.semi },
  rowSub:       { color: T.sub, fontSize: 13, marginTop: 1 },
  rowDate:      { color: T.sub, fontSize: 12, marginTop: 2 },
  rowAmount:    { color: T.text, fontSize: 15, fontWeight: T.bold },
});
