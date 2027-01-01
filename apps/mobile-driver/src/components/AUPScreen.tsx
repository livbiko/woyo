import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from './SafeArea';
import { Ionicons } from '@expo/vector-icons';
import { T } from '../theme';

interface Section { title: string; body: string }

// Same text as the French page 225woyo.com/terms/drivers (apps/web/src/messages/fr.json, "termsDrivers"): change both together.
const INTRO = "Ces conditions s'appliquent aux chauffeurs qui utilisent l'application Woyo Chauffeur. En vous inscrivant comme chauffeur partenaire, vous les acceptez.";
const UPDATED = "Dernière mise à jour : décembre 2026";
const DRIVER_SECTIONS: Section[] = [
  {
    title: "1. Qui nous sommes",
    body: "Woyo est exploité par LIVBIKO LIMITED, société immatriculée en Angleterre et au pays de Galles sous le numéro 15146574 (6 Chichester Wharf, Erith, DA8 1SF, Royaume-Uni). « Woyo » et « nous » désignent cette société.",
  },
  {
    title: "2. Votre statut",
    body: "Vous êtes un prestataire indépendant, pas un salarié de Woyo. Vous choisissez quand vous êtes en ligne et quelles courses vous acceptez. Vous êtes responsable de votre véhicule, de votre assurance, de vos autorisations, de vos impôts et du respect du code de la route.",
  },
  {
    title: "3. Conditions d'accès",
    body: "• Avoir un permis de conduire valide et un véhicule en bon état, assuré et en règle.\n• Fournir des documents authentiques : pièce d'identité, permis de conduire, carte grise.\n• Attendre l'accord de notre équipe avant d'accepter des courses.\n• Garder vos documents et vos informations à jour.",
  },
  {
    title: "4. Vos engagements",
    body: "• Traiter chaque passager avec respect, sans discrimination.\n• Conduire prudemment, jamais sous l'effet de l'alcool ou d'une drogue.\n• Suivre l'itinéraire prévu ou convenu, y compris avec plusieurs passagers.\n• Garder le véhicule propre et sûr.\n• Protéger les informations des passagers et ne les utiliser que pour la course.\n• Signaler tout incident.",
  },
  {
    title: "5. Ce qui est interdit",
    body: "• La violence, le harcèlement et les menaces.\n• Retenir un passager contre sa volonté ou détourner le trajet.\n• Demander plus que le prix affiché dans l'application.\n• Prêter votre compte à une autre personne.\n• Utiliser le véhicule ou l'application pour une activité illégale.",
  },
  {
    title: "6. Revenus et commission",
    body: "La commission de Woyo est de 12 % du prix de chaque course ; vous recevez 88 %.\nOffre de lancement : la commission est de 0 % pour toutes les courses acceptées jusqu'au 30 juin 2027 inclus ; vous recevez alors 100 % du prix. La commission de 12 % s'applique aux courses acceptées à partir du 1er juillet 2027. Cette date est la même pour tous les chauffeurs.",
  },
  {
    title: "7. Votre position",
    body: "Lorsque vous êtes en ligne, l'application utilise votre position, même en arrière-plan ou écran éteint, pour vous proposer des courses proches et montrer votre arrivée au passager. Le suivi en arrière-plan s'arrête lorsque vous passez hors ligne.",
  },
  {
    title: "8. Suspension du compte",
    body: "Nous pouvons suspendre ou fermer un compte en cas de non-respect de ces conditions, de documents faux ou expirés, de mauvaises notes répétées, de danger pour une autre personne ou de demande d'une autorité. En cas de danger ou d'acte criminel, la suspension peut être immédiate. Sauf interdiction légale, nous vous en donnons la raison, et vous pouvez contester cette décision en nous écrivant.",
  },
  {
    title: "9. Données personnelles et autorités",
    body: "Notre politique de confidentialité (225woyo.com/privacy) explique quelles données nous utilisons et pourquoi. Nous coopérons avec la police, la gendarmerie et la justice, et pouvons leur transmettre des informations lorsque la loi l'exige ou l'autorise : identité, courses, positions et messages.",
  },
  {
    title: "10. Responsabilité",
    body: "Nous sommes responsables du bon fonctionnement de la mise en relation, avec un soin raisonnable. Nous ne garantissons pas un nombre de courses ni un revenu. Rien dans ces conditions ne limite une responsabilité que la loi interdit de limiter.",
  },
  {
    title: "11. Modification des conditions",
    body: "Nous pouvons modifier ces conditions. La nouvelle version est publiée sur cette page avec sa date. Nous vous prévenons dans l'application avant tout changement important, notamment de la commission.",
  },
  {
    title: "12. Droit applicable et litiges",
    body: "Écrivez-nous d'abord : nous chercherons une solution à l'amiable. Ces conditions sont soumises au droit ivoirien, et les tribunaux compétents de Côte d'Ivoire peuvent être saisis.",
  },
  {
    title: "Nous contacter",
    body: "Pour toute question ou réclamation, écrivez-nous à support@livbiko.com.",
  },
];

interface Props {
  onAccept?: () => void;
  onBack?: () => void;
  showAcceptButton?: boolean;
}

const CONFIG = { sections: DRIVER_SECTIONS, title: "Conditions pour les chauffeurs", emoji: '🛡', sub: 'Chauffeurs partenaires' };

export default function AUPScreen({ onAccept, onBack, showAcceptButton = false }: Props) {
  const cfg      = CONFIG;
  const sections = cfg.sections;
  const title    = cfg.title;

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        {onBack && (
          <TouchableOpacity style={s.backBtn} onPress={onBack}>
            <Ionicons name="arrow-back" size={22} color={T.text} />
          </TouchableOpacity>
        )}
        <Text style={s.headerTitle}>{title}</Text>
        <View style={{ width: onBack ? 36 : 0 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        <View style={s.heroBox}>
          <Text style={s.heroEmoji}>{cfg.emoji}</Text>
          <Text style={s.heroTitle}>{title}</Text>
          <Text style={s.heroSub}>Woyo — {cfg.sub}</Text>
          <Text style={s.heroSub}>{UPDATED}</Text>
        </View>

        <Text style={s.intro}>{INTRO}</Text>

        {sections.map(sec => (
          <View key={sec.title} style={s.section}>
            <Text style={s.sectionTitle}>{sec.title}</Text>
            <Text style={s.sectionBody}>{sec.body}</Text>
          </View>
        ))}

        <View style={s.footer}>
          <Text style={s.footerText}>Woyo — LIVBIKO LIMITED</Text>
          <Text style={s.footerText}>support@livbiko.com · 225woyo.com</Text>
        </View>

        {showAcceptButton && onAccept && (
          <TouchableOpacity style={s.acceptBtn} onPress={onAccept}>
            <Text style={s.acceptBtnText}>J\'ai lu et j\'accepte les conditions</Text>
          </TouchableOpacity>
        )}
        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: T.bg },
  header:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: T.border },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: T.text, fontSize: 16, fontWeight: T.bold, flex: 1, textAlign: 'center' },

  scroll: { paddingHorizontal: 20, paddingTop: 20 },

  heroBox:  { backgroundColor: T.surface, borderRadius: T.r20, padding: 24, alignItems: 'center', marginBottom: 24, borderWidth: 1, borderColor: T.border },
  heroEmoji: { fontSize: 40, marginBottom: 10 },
  heroTitle: { color: T.text, fontSize: 18, fontWeight: T.xbold, textAlign: 'center', marginBottom: 4 },
  heroSub:   { color: T.sub, fontSize: 13, textAlign: 'center' },

  intro: { color: T.sub, fontSize: 13, lineHeight: 20, marginBottom: 16 },

  section:              { backgroundColor: T.surface, borderRadius: T.r12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: T.border },
  sectionTitle:         { color: T.text, fontSize: 14, fontWeight: T.bold, marginBottom: 8 },
  sectionBody:          { color: T.sub, fontSize: 13, lineHeight: 20 },

  footer:      { alignItems: 'center', marginTop: 8, marginBottom: 20, gap: 4 },
  footerText:  { color: T.muted, fontSize: 12 },

  acceptBtn:     { backgroundColor: T.teal, borderRadius: T.r16, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  acceptBtnText: { color: '#fff', fontSize: 15, fontWeight: T.bold },
});
