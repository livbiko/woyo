import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from './SafeArea';
import { Ionicons } from '@expo/vector-icons';
import { T } from '../theme';

interface Section { title: string; body: string }

// Same text as the French page 225woyo.com/terms (apps/web/src/messages/fr.json, "terms"): change both together.
const INTRO = "Ces conditions s'appliquent à toute personne qui utilise l'application Woyo ou le site 225woyo.com comme passager. En créant un compte ou en réservant une course, vous les acceptez. Si vous n'êtes pas d'accord, n'utilisez pas le service.";
const UPDATED = "Dernière mise à jour : décembre 2026";
const PASSENGER_SECTIONS: Section[] = [
  {
    title: "1. Qui nous sommes",
    body: "Woyo est exploité par LIVBIKO LIMITED, société immatriculée en Angleterre et au pays de Galles sous le numéro 15146574 (6 Chichester Wharf, Erith, DA8 1SF, Royaume-Uni). « Woyo » et « nous » désignent cette société.",
  },
  {
    title: "2. Le service",
    body: "Woyo met en relation des passagers et des chauffeurs indépendants en Côte d'Ivoire, pour des courses partagées à prix fixe : d'autres passagers peuvent voyager dans le même véhicule.\nWoyo est un intermédiaire. Woyo n'est pas une entreprise de transport et n'emploie pas les chauffeurs. Le service dépend des chauffeurs disponibles : nous ne pouvons pas garantir qu'un chauffeur acceptera chaque demande, ni une heure d'arrivée exacte.",
  },
  {
    title: "3. Votre compte",
    body: "• Vous devez avoir au moins 18 ans pour créer un compte.\n• Donnez des informations exactes et gardez-les à jour.\n• Votre compte est personnel. Ne communiquez jamais vos codes de connexion : notre équipe ne vous les demandera pas.\n• Vous pouvez supprimer votre compte à tout moment sur 225woyo.com/delete-account.",
  },
  {
    title: "4. Prix et paiement",
    body: "• Le prix est fixé selon la ville ou le quartier et s'affiche avant la réservation. Il s'entend par passager.\n• Vous payez avec l'un des moyens de paiement actifs dans l'application. Les espèces se remettent directement au chauffeur.\n• Un moyen de paiement affiché mais non sélectionnable n'est pas encore disponible.",
  },
  {
    title: "5. Annulation",
    body: "Vous pouvez annuler dans l'application avant la fin de la course. Une course à payer en espèces s'annule sans frais. Si des frais devaient s'appliquer à un autre moyen de paiement, ils vous seraient indiqués avant la réservation.\nMerci d'annuler le plus tôt possible : le chauffeur et les autres passagers comptent sur vous.",
  },
  {
    title: "6. Vos engagements",
    body: "• Respecter le chauffeur, les autres passagers et le véhicule.\n• Être présent au point de départ indiqué.\n• Payer le prix de la course.\n• Ne pas filmer, photographier ou enregistrer une personne sans son accord.\n• Signaler tout comportement dangereux ou inapproprié.",
  },
  {
    title: "7. Ce qui est interdit",
    body: "• Le harcèlement, les menaces, la violence et toute discrimination.\n• Les faux comptes, l'usurpation d'identité et la fraude.\n• Le transport d'objets dangereux ou illégaux.\n• Toute utilisation du service pour une activité illégale.\n• Toute tentative de perturber l'application ou d'accéder aux données d'autres personnes.",
  },
  {
    title: "8. Sécurité et SOS",
    body: "L'application permet d'alerter vos contacts d'urgence et notre équipe avec le bouton SOS, et de partager votre course. L'envoi dépend du réseau et de votre téléphone : nous ne pouvons pas garantir qu'une alerte arrivera toujours.\nWoyo ne remplace pas les services d'urgence. En cas de danger, appelez d'abord la police (110) ou la gendarmerie.",
  },
  {
    title: "9. Assistant automatique",
    body: "L'assistant de l'application est un programme d'intelligence artificielle. Il peut se tromper. Pour une question importante, contactez notre équipe.",
  },
  {
    title: "10. Suspension du compte",
    body: "Nous pouvons suspendre ou fermer un compte en cas de non-respect de ces conditions, de fraude, de danger pour une autre personne ou de demande d'une autorité. Sauf urgence ou interdiction légale, nous vous en donnons la raison. Vous pouvez contester cette décision en nous écrivant.",
  },
  {
    title: "11. Données personnelles et autorités",
    body: "Notre politique de confidentialité (225woyo.com/privacy) explique quelles données nous utilisons et pourquoi. Nous coopérons avec la police, la gendarmerie et la justice, et pouvons leur transmettre des informations lorsque la loi l'exige ou l'autorise.",
  },
  {
    title: "12. Responsabilité",
    body: "Nous sommes responsables du bon fonctionnement de la mise en relation, avec un soin raisonnable. Le chauffeur est responsable de sa conduite, de son véhicule et de son assurance.\nNous ne répondons pas des événements hors de notre contrôle, comme une panne de réseau ou un embouteillage.\nRien dans ces conditions ne limite une responsabilité que la loi interdit de limiter, notamment en cas de fraude, ou de décès ou de blessure causés par notre négligence.",
  },
  {
    title: "13. Modification des conditions",
    body: "Nous pouvons modifier ces conditions. La nouvelle version est publiée sur cette page avec sa date. Si un changement est important, nous vous prévenons dans l'application avant qu'il s'applique. Il ne s'applique pas aux courses déjà réservées.",
  },
  {
    title: "14. Droit applicable et litiges",
    body: "Écrivez-nous d'abord : nous chercherons une solution à l'amiable. Ces conditions sont soumises au droit ivoirien, et les tribunaux compétents de Côte d'Ivoire peuvent être saisis. Vous gardez toujours les droits que la loi de votre pays accorde aux consommateurs.",
  },
  {
    title: "Nous contacter",
    body: "Pour toute question ou réclamation, écrivez-nous à support@livbiko.com ou contactez notre équipe depuis l'application.",
  },
];

interface Props {
  onAccept?: () => void;
  onBack?: () => void;
  showAcceptButton?: boolean;
}

const CONFIG = { sections: PASSENGER_SECTIONS, title: "Conditions d'utilisation", emoji: '📋', sub: 'Passagers' };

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
