import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Button from './Button';
import { day, DriverAccount, fcfa, percent } from '../hooks/useDriverAccount';
import { T } from '../theme';

export function PausedNotice({ account, onPress }: { account: DriverAccount; onPress?: () => void }) {
  return (
    <TouchableOpacity style={styles.paused} onPress={onPress} disabled={!onPress} activeOpacity={0.8}>
      <Ionicons name="pause-circle" size={22} color={T.danger} />
      <View style={styles.flex}>
        <Text style={styles.pausedTitle}>Courses en pause</Text>
        <Text style={styles.body}>
          Vous devez {fcfa(account.limit)} F ou plus de commission. {onPress ? 'Touchez ici pour recharger votre solde et reprendre les courses.' : 'Rechargez votre solde pour recevoir de nouvelles courses.'}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function PracticeNotice({ account }: { account: DriverAccount }) {
  const p = account.practiceMonth ?? { commission: 0, fares: 0 };
  return (
    <>
      <View style={styles.info}>
        <Text style={styles.infoTitle}>Période d’essai : rien n’est prélevé</Text>
        <Text style={styles.body}>
          {account.startsAt ? `La commission de ${percent(account.rate)} commence le ${day(account.startsAt)}. ` : `Une commission de ${percent(account.rate)} s’appliquera plus tard. `}
          Voici ce qu’elle aurait été.
        </Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>Commission d’essai ce mois-ci</Text>
        <Text style={styles.trial}>{fcfa(p.commission)} FCFA</Text>
        <Text style={styles.body}>{fcfa(p.fares)} F de courses. Vous avez gardé 100 %.</Text>
      </View>
    </>
  );
}

// On the Gains page (with the button) and at the top of the balance page.
export default function BalanceCard({ account, showButton }: { account: DriverAccount; showButton?: boolean }) {
  const router = useRouter();
  const { balance, charging, ridesPaused, warnBelow, limit, startsAt, rate, mode } = account;
  const low = charging && !ridesPaused && balance < warnBelow;
  const practice = mode === 'practice';
  const note = ridesPaused ? `Limite : ${fcfa(-limit)} FCFA`
    : low ? 'Solde faible. Rechargez pour continuer à recevoir des courses.'
    : charging ? `Votre solde paie la commission de ${percent(rate)} sur les courses en espèces.`
    : mode === 'live' && startsAt ? `La commission de ${percent(rate)} commence le ${day(startsAt)}.`
    : balance < 0 ? 'Commission restant à payer.'
    : 'Ce montant vous est dû pour les courses payées dans l’application.';

  return (
    <View style={styles.stack}>
      {practice && <PracticeNotice account={account} />}
      {(!practice || balance !== 0) && (
        <View style={[styles.card, styles.center]}>
          <Text style={styles.eyebrow}>Solde commission</Text>
          <Text style={[styles.amount, { color: ridesPaused ? T.danger : low ? T.warning : T.text }]}>{fcfa(balance)}</Text>
          <Text style={styles.currency}>FCFA</Text>
          <Text style={[styles.body, styles.centerText]}>{note}</Text>
        </View>
      )}
      {showButton && (
        <Button
          label={account.topUpEnabled ? 'Recharger et historique' : 'Voir l’historique'}
          variant={account.topUpEnabled ? 'primary' : 'outline'}
          onPress={() => router.push('/(driver)/balance')}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex:        { flex: 1 },
  stack:       { gap: 12 },
  center:      { alignItems: 'center' },
  centerText:  { textAlign: 'center', marginTop: 8 },
  card:        { backgroundColor: T.surface, borderRadius: T.r20, padding: 20, borderWidth: 1, borderColor: T.border },
  eyebrow:     { color: T.sub, fontSize: 13, fontWeight: T.semi },
  amount:      { fontSize: 42, fontWeight: T.xbold, lineHeight: 50 },
  currency:    { color: T.sub, fontSize: 13 },
  trial:       { color: T.text, fontSize: 24, fontWeight: T.xbold, marginVertical: 4 },
  body:        { color: T.sub, fontSize: 13, lineHeight: 19 },
  paused:      { flexDirection: 'row', gap: 10, backgroundColor: '#FEF2F2', borderRadius: T.r16, padding: 14, borderWidth: 1, borderColor: T.danger },
  pausedTitle: { color: T.text, fontSize: 15, fontWeight: T.bold, marginBottom: 2 },
  info:        { backgroundColor: '#EFF6FF', borderRadius: T.r16, padding: 16, borderWidth: 1, borderColor: '#2563EB' },
  infoTitle:   { color: T.text, fontSize: 15, fontWeight: T.bold, marginBottom: 4 },
});
