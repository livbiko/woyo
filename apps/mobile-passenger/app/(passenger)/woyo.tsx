import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator, Alert, Image, Keyboard, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from '../../src/components/SafeArea';
import { Ionicons } from '@expo/vector-icons';
import { currentPosition } from '../../src/lib/currentPosition';
import client from '../../src/api/client';
import { useSocket } from '../../src/hooks/useSocket';
import { PAYMENT_METHODS, usePaymentMethods, type PaymentMethod } from '../../src/hooks/usePaymentMethods';
import { askForNotifications } from '../../src/hooks/usePushNotifications';
import { T } from '../../src/theme';

const GOOGLE_MAPS_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';

interface PlaceSuggestion { placeId: string; description: string; mainText: string; secondaryText: string; }
interface Quartier { _id: string; name: string; fare: number; }
interface LocaliteCity { _id: string; name: string; fare: number; quartiers: Quartier[]; }
interface MatchableLocalite { _id: string; name: string; fare: number; }

// "Le Plateau" and "Port-Bouet" (Google) are "Plateau" and "Port-Bouët" in our list.
const plain = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[-\s]+/g, ' ').replace(/^(le|la) /, '').trim();

// The area that sets the price: the passenger's quartier where the city has some
// (Cocody, Plateau…), else the city. `places` goes from the nearest name to the widest.
const findZone = (cities: LocaliteCity[], places: string[]): MatchableLocalite | undefined => {
  const names = places.map(plain);
  const nearest = <Z extends MatchableLocalite>(zones: Z[]) => {
    for (const name of names) {
      const zone = zones.find(z => plain(z.name) === name);
      if (zone) return zone;
    }
  };
  const city = nearest(cities);
  return nearest(city ? city.quartiers : cities.flatMap(c => c.quartiers)) ?? city;
};

const fetchPlaceSuggestions = async (input: string, location: { latitude: number; longitude: number } | null): Promise<PlaceSuggestion[]> => {
  if (input.length < 2) return [];
  const loc = location ? `&location=${location.latitude},${location.longitude}&radius=50000` : '';
  const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(input)}${loc}&region=ci&language=fr&key=${GOOGLE_MAPS_KEY}`;
  const res = await fetch(url);
  const json = await res.json();
  if (json.status !== 'OK') return [];
  return (json.predictions || []).slice(0, 5).map((p: any) => ({
    placeId: p.place_id, description: p.description,
    mainText: p.structured_formatting?.main_text ?? p.description,
    secondaryText: p.structured_formatting?.secondary_text ?? '',
  }));
};

const getPlaceCoords = async (placeId: string) => {
  const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=geometry&key=${GOOGLE_MAPS_KEY}`;
  const res = await fetch(url);
  const json = await res.json();
  if (json.status !== 'OK') throw new Error('Impossible de localiser ce lieu.');
  return json.result.geometry.location as { lat: number; lng: number };
};

// The address, and the names of the places around it. The address alone often says
// only "Abidjan"; the quartier is in the other names.
const reverseGeocode = async (lat: number, lng: number): Promise<{ address: string; places: string[] }> => {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=fr&key=${GOOGLE_MAPS_KEY}`;
  const res = await fetch(url);
  const json = await res.json();
  if (json.status !== 'OK' || !json.results.length) return { address: 'Ma position', places: [] };
  const isPlace = (type: string) => /^(sublocality|locality|administrative_area_level_3)/.test(type);
  return {
    address: json.results[0].formatted_address,
    places: json.results.flatMap((r: any) => r.address_components.filter((c: any) => c.types.some(isPlace)).map((c: any) => c.long_name)),
  };
};

// The app's home page. `onTrack` opens the ride once a driver is found.
export default function WoyoScreen({ firstName, destination, onTrack }: { firstName?: string; destination?: string; onTrack?: () => void }) {
  const router = useRouter();
  const tripId = useRef<string | null>(null);
  const { socket } = useSocket();
  const { localiteId: preLocaliteId, fare: preFare } = useLocalSearchParams<{ localiteId?: string; fare?: string }>();

  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [pickupAddress, setPickupAddress] = useState('Ma position');
  const [pickupPlaces, setPickupPlaces] = useState<string[]>([]);
  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [pickupInput, setPickupInput] = useState('');
  const [pickupEditing, setPickupEditing] = useState(false);
  const [pickupSuggestions, setPickupSuggestions] = useState<PlaceSuggestion[]>([]);

  const [dropoffAddress, setDropoffAddress] = useState('');
  const [dropoffCoords, setDropoffCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [dropoffSuggestions, setDropoffSuggestions] = useState<PlaceSuggestion[]>([]);

  const [localites, setLocalites] = useState<LocaliteCity[]>([]);
  const [selectedCity, setSelectedCity] = useState('');
  const [locationMatchStatus, setLocationMatchStatus] = useState<'loading' | 'matched' | 'unmatched'>('loading');

  const [gpsFailed, setGpsFailed] = useState(false);
  const [pricesFailed, setPricesFailed] = useState(false);
  const typedPickup = useRef(false);

  const { canUse: isReady } = usePaymentMethods();
  // The server does not check the wallet's balance for a shared ride.
  const canUse = (m: PaymentMethod) => m !== 'wallet' && isReady(m);
  const [chosenMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const paymentMethod = canUse(chosenMethod) ? chosenMethod : 'cash';
  const [booking, setBooking] = useState(false);

  // Post-booking state
  const [phase, setPhase] = useState<'form' | 'searching' | 'joined' | 'no_driver'>('form');
  const [joinedData, setJoinedData] = useState<{ fare: number; driver: { name: string; vehiclePlate: string; vehicleType: string; rating: number }; distKm: string } | null>(null);
  const [searchFare, setSearchFare] = useState(0);

  const dropoffDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pickupDebounce  = useRef<ReturnType<typeof setTimeout> | null>(null);

  const matchableLocalites: MatchableLocalite[] = localites.flatMap(c => [c, ...c.quartiers]);
  const selectedCityObj = matchableLocalites.find(c => c._id === selectedCity);
  const effectiveLocaliteId = selectedCity;
  const effectiveFare = selectedCityObj?.fare ?? 0;
  const noPosition = gpsFailed && pickupAddress === 'Ma position';
  const canBook = !!dropoffCoords && !!effectiveLocaliteId && locationMatchStatus === 'matched';

  useEffect(() => {
    // Refused, no signal or no network: ask for the address instead of waiting forever.
    // A position that comes later is still used, unless an address was chosen meanwhile.
    const slow = setTimeout(() => setGpsFailed(true), 15000);
    (async () => {
      try {
        const coords = await currentPosition();
        if (!coords) { setGpsFailed(true); return; }
        setLocation(coords);
        const { address, places } = await reverseGeocode(coords.latitude, coords.longitude);
        if (typedPickup.current) return;
        if (address === 'Ma position') { setGpsFailed(true); return; }
        setPickupPlaces(places);
        setPickupAddress(address);
      } catch {
        setGpsFailed(true);
      } finally {
        clearTimeout(slow);
      }
    })();
    loadLocalites();
    return () => clearTimeout(slow);
  }, []);

  // "Book again" in the history brings the destination here.
  useEffect(() => { if (destination) handleDropoffChange(destination); }, [destination]);

  useEffect(() => {
    if (!socket) return;
    const onJoined = (data: any) => {
      setBooking(false);
      setJoinedData({ fare: data.fare, driver: data.driver, distKm: data.distKm });
      setPhase('joined');
    };
    const onNoDriver = () => {
      setBooking(false);
      setPhase('no_driver');
    };
    socket.on('woyo_trip_joined', onJoined);
    socket.on('no_driver_found', onNoDriver);
    return () => {
      socket.off('woyo_trip_joined', onJoined);
      socket.off('no_driver_found', onNoDriver);
    };
  }, [socket]);

  useEffect(() => {
    if (localites.length === 0) return;
    if (!pickupAddress || pickupAddress === 'Ma position') { setLocationMatchStatus('loading'); return; }
    const zone = findZone(localites, [...pickupPlaces, ...pickupAddress.split(',')]);
    setSelectedCity(zone?._id ?? '');
    setLocationMatchStatus(zone ? 'matched' : 'unmatched');
  }, [pickupAddress, pickupPlaces, localites]);

  const loadLocalites = async () => {
    setPricesFailed(false);
    try {
      const { data } = await client.get('/woyo/localites');
      if (data.success) {
        setLocalites(data.localites);
        if (preLocaliteId) {
          const match = (data.localites as LocaliteCity[]).flatMap((c): MatchableLocalite[] => [c, ...c.quartiers]).find(c => c._id === preLocaliteId);
          if (match) setSelectedCity(match._id);
        }
      }
    } catch { setPricesFailed(true); }
  };

  const handlePickupChange = (text: string) => {
    setPickupInput(text);
    if (pickupDebounce.current) clearTimeout(pickupDebounce.current);
    if (text.length < 2) { setPickupSuggestions([]); return; }
    pickupDebounce.current = setTimeout(async () => {
      const results = await fetchPlaceSuggestions(text, location);
      setPickupSuggestions(results);
    }, 350);
  };

  const handleSelectPickup = async (s: PlaceSuggestion) => {
    setPickupEditing(false);
    setPickupSuggestions([]);
    setPickupInput('');
    Keyboard.dismiss();
    // The price depends on the area: don't show one before the area is known.
    setPickupCoords(null);
    setLocationMatchStatus('loading');
    try {
      const coords = await getPlaceCoords(s.placeId);
      const { places } = await reverseGeocode(coords.lat, coords.lng);
      typedPickup.current = true;
      setPickupCoords(coords);
      setPickupPlaces(places);
      setPickupAddress(s.description);
    } catch {
      Alert.alert('Erreur', 'Impossible de localiser ce lieu. Vérifiez votre connexion et réessayez.');
      setLocationMatchStatus(selectedCity ? 'matched' : 'unmatched');
    }
  };

  const handleDropoffChange = (text: string) => {
    setDropoffAddress(text);
    setDropoffCoords(null);
    if (dropoffDebounce.current) clearTimeout(dropoffDebounce.current);
    if (text.length < 2) { setDropoffSuggestions([]); return; }
    dropoffDebounce.current = setTimeout(async () => {
      const results = await fetchPlaceSuggestions(text, location);
      setDropoffSuggestions(results);
    }, 350);
  };

  const handleSelectDropoff = async (s: PlaceSuggestion) => {
    setDropoffAddress(s.description);
    setDropoffSuggestions([]);
    Keyboard.dismiss();
    try { setDropoffCoords(await getPlaceCoords(s.placeId)); } catch {}
  };

  const handleBook = async () => {
    const pLat = pickupCoords?.lat ?? location?.latitude;
    const pLng = pickupCoords?.lng ?? location?.longitude;
    if (!pLat || !pLng || !dropoffCoords || !effectiveLocaliteId) return;
    setBooking(true);
    try {
      const { data } = await client.post('/rides/woyo', {
        pickupAddress, pickupLat: pLat, pickupLng: pLng,
        dropoffAddress, dropoffLat: dropoffCoords.lat, dropoffLng: dropoffCoords.lng,
        paymentMethod, localiteId: effectiveLocaliteId,
      });
      askForNotifications();
      if (data.joined && data.trip) {
        // Immediate join — socket event may come too; set state defensively
        setJoinedData({ fare: data.fare, driver: data.trip.driver, distKm: '—' });
        setPhase('joined');
        setBooking(false);
      } else {
        tripId.current = data.trip?._id ?? null;
        setSearchFare(data.fare ?? effectiveFare);
        setPhase('searching');
        setBooking(false);
      }
    } catch (err: any) {
      setBooking(false);
      if (err.code === 'NO_WOYO_DRIVER') {
        setPhase('no_driver');
      } else {
        Alert.alert('Erreur', err.message ?? 'Une erreur est survenue.');
      }
    }
  };

  const handleCancel = async () => {
    try {
      if (tripId.current) await client.post(`/rides/${tripId.current}/cancel`, { reason: 'Annulé par le passager' });
      tripId.current = null;
      handleReset();
    } catch (err: any) {
      Alert.alert('Erreur', err.message ?? 'Impossible d\'annuler la course.');
    }
  };

  const handleReset = () => {
    setPhase('form');
    setDropoffAddress('');
    setDropoffCoords(null);
    setJoinedData(null);
    setSearchFare(0);
  };

  if (phase === 'searching') {
    return (
      <SafeAreaView style={s.flex}>
        <View style={s.centeredState}>
          <ActivityIndicator color={T.teal} size="large" />
          <Text style={s.stateTitle}>Recherche d'un chauffeur Woyo…</Text>
          <Text style={s.stateSub}>Tarif fixe : {searchFare} FCFA / passager</Text>
          <TouchableOpacity style={s.secondaryBtn} onPress={handleCancel}>
            <Text style={s.secondaryBtnText}>Annuler</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'no_driver') {
    return (
      <SafeAreaView style={s.flex}>
        <View style={s.centeredState}>
          <Text style={[s.stateEmoji]}>😔</Text>
          <Text style={s.stateTitle}>Aucun chauffeur Woyo disponible</Text>
          <Text style={s.stateSub}>Aucun chauffeur Woyo n'est disponible dans votre zone pour l'instant. Réessayez dans quelques minutes.</Text>
          <TouchableOpacity style={s.primaryBtn} onPress={handleReset}>
            <Text style={s.primaryBtnText}>Réessayer</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.secondaryBtn} onPress={handleReset}>
            <Text style={s.secondaryBtnText}>Retour</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'joined') {
    const d = joinedData;
    return (
      <SafeAreaView style={s.flex}>
        <View style={s.centeredState}>
          <Text style={s.stateEmoji}>🚐</Text>
          <Text style={s.stateTitle}>Course Woyo confirmée !</Text>
          {d?.driver && (
            <View style={s.driverCard}>
              <Text style={s.driverName}>{d.driver.name}</Text>
              <Text style={s.driverPlate}>{d.driver.vehiclePlate}</Text>
              <View style={s.driverRow}>
                <Ionicons name="star" size={14} color={T.warning} />
                <Text style={s.driverRating}> {d.driver.rating?.toFixed(1) ?? '—'}</Text>
              </View>
            </View>
          )}
          {d && <Text style={s.fareConfirmed}>{d.fare} FCFA / passager</Text>}
          <Text style={s.stateSub}>Votre chauffeur arrive. Soyez prêt à votre point de départ.</Text>
          <TouchableOpacity style={s.primaryBtn} onPress={() => (onTrack ? onTrack() : router.replace('/(passenger)/'))}>
            <Text style={s.primaryBtnText}>Suivre ma course</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.flex}>
      {/* Header */}
      <View style={s.header}>
        <Image source={require('../../assets/woyo-logo-red.png')} style={s.logo} />
        <View style={s.flexText}>
          <Text style={s.headerTitle}>{firstName ? `Bonjour, ${firstName} !` : 'Woyo'}</Text>
          <Text style={s.headerSub}>Course partagée à prix fixe</Text>
        </View>
      </View>

      <ScrollView style={s.flex} contentContainerStyle={s.scrollContent} keyboardShouldPersistTaps="handled">

        {/* Fare badge */}
        {effectiveFare > 0 && (
          <View style={s.fareBadge}>
            <Text style={s.fareBadgeLabel}>Tarif fixe</Text>
            <Text style={s.fareBadgeValue}>{effectiveFare} FCFA / passager</Text>
          </View>
        )}

        {/* Address section */}
        <Text style={s.sectionLabel}>Itinéraire</Text>
        <View style={s.addressBox}>
          {/* Pickup */}
          <TouchableOpacity style={s.addrRow} onPress={() => setPickupEditing(true)} activeOpacity={0.8}>
            <View style={[s.addrDot, { backgroundColor: T.success }]} />
            {pickupEditing ? (
              <TextInput
                style={s.addrInput}
                autoFocus
                value={pickupInput}
                onChangeText={handlePickupChange}
                placeholder="Adresse de départ"
                placeholderTextColor={T.muted}
                onBlur={() => { if (!pickupInput) setPickupEditing(false); }}
              />
            ) : (
              <Text style={s.addrText} numberOfLines={1}>{pickupAddress}</Text>
            )}
          </TouchableOpacity>
          {pickupEditing && pickupSuggestions.length > 0 && (
            <View style={s.suggestions}>
              {pickupSuggestions.map(s2 => (
                <TouchableOpacity key={s2.placeId} style={s.suggestionRow} onPress={() => handleSelectPickup(s2)}>
                  <Ionicons name="location-outline" size={14} color={T.muted} />
                  <View style={s.suggestionText}>
                    <Text style={s.suggestionMain}>{s2.mainText}</Text>
                    {!!s2.secondaryText && <Text style={s.suggestionSub}>{s2.secondaryText}</Text>}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={s.addrDivider} />

          {/* Dropoff */}
          <View style={s.addrRow}>
            <View style={[s.addrDot, { backgroundColor: T.teal }]} />
            <TextInput
              style={s.addrInput}
              value={dropoffAddress}
              onChangeText={handleDropoffChange}
              placeholder="Destination"
              placeholderTextColor={T.muted}
            />
          </View>
          {dropoffSuggestions.length > 0 && (
            <View style={s.suggestions}>
              {dropoffSuggestions.map(s2 => (
                <TouchableOpacity key={s2.placeId} style={s.suggestionRow} onPress={() => handleSelectDropoff(s2)}>
                  <Ionicons name="location-outline" size={14} color={T.muted} />
                  <View style={s.suggestionText}>
                    <Text style={s.suggestionMain}>{s2.mainText}</Text>
                    {!!s2.secondaryText && <Text style={s.suggestionSub}>{s2.secondaryText}</Text>}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Position section */}
        <Text style={s.sectionLabel}>Votre position</Text>
        <View style={s.positionCard}>
          <TouchableOpacity style={s.positionRow} disabled={!noPosition} onPress={() => setPickupEditing(true)} activeOpacity={0.8}>
            <View style={s.positionIconWrap}>
              <Ionicons name="location" size={18} color={T.teal} />
            </View>
            <Text style={s.positionAddress} numberOfLines={3}>
              {noPosition
                ? 'Position introuvable. Touchez ici pour saisir votre adresse de départ.'
                : pickupAddress === 'Ma position' ? 'Détection GPS en cours…' : pickupAddress}
            </Text>
          </TouchableOpacity>
          {pricesFailed && (
            <TouchableOpacity onPress={loadLocalites}>
              <Text style={s.positionUnmatched}>Les tarifs n'ont pas pu être chargés. Touchez ici pour réessayer.</Text>
            </TouchableOpacity>
          )}
          {locationMatchStatus === 'loading' && !noPosition && !pricesFailed && (
            <ActivityIndicator color={T.teal} size="small" style={s.positionLoading} />
          )}
          {locationMatchStatus === 'matched' && selectedCityObj && (
            <>
              <View style={s.positionZone}>
                <Ionicons name="checkmark-circle" size={14} color={T.teal} />
                <Text style={{ color: T.teal, fontSize: 12, fontWeight: '600', marginLeft: 4 }}>
                  Zone détectée : {selectedCityObj.name}
                </Text>
              </View>
              <View style={s.positionFareRow}>
                <Text style={s.positionFareLabel}>Prix de la course</Text>
                <Text style={s.positionFareValue}>{effectiveFare} FCFA</Text>
              </View>
            </>
          )}
          {locationMatchStatus === 'unmatched' && (
            <Text style={s.positionUnmatched}>
              Zone non couverte. Rapprochez-vous d'une zone Woyo.
            </Text>
          )}
        </View>

        {/* Payment */}
        <Text style={s.sectionLabel}>Paiement</Text>
        <View style={s.payRow}>
          {PAYMENT_METHODS.map(m => (
            <TouchableOpacity
              key={m.id}
              disabled={!canUse(m.id)}
              style={[s.payOption, paymentMethod === m.id && s.payOptionSelected, !canUse(m.id) && s.payNotReady]}
              onPress={() => setPaymentMethod(m.id)}
              activeOpacity={0.8}
            >
              {m.icon && <Ionicons name={m.icon} size={18} color={paymentMethod === m.id ? '#fff' : T.muted} />}
              <View>
                <Text style={[s.payLabel, paymentMethod === m.id && { color: '#fff' }]}>{m.label}</Text>
                {!canUse(m.id) && <Text style={s.payNotReadyText}>Bientôt disponible</Text>}
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Info callout */}
        <View style={s.infoBox}>
          <Ionicons name="information-circle-outline" size={16} color={T.blue} />
          <Text style={s.infoText}>Le tarif est fixe par passager. Vous pouvez être mis en relation avec un chauffeur qui transporte déjà d'autres passagers.</Text>
        </View>

        {/* Book button */}
        <TouchableOpacity
          style={[s.bookBtn, (!canBook || booking) && s.bookBtnDisabled]}
          onPress={handleBook}
          disabled={!canBook || booking}
          activeOpacity={0.85}
        >
          {booking
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.bookBtnText}>
                {effectiveFare > 0 ? `Réserver — ${effectiveFare} FCFA` : 'Réserver une course Woyo'}
              </Text>
          }
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, backgroundColor: T.bg },
  scrollContent: { padding: 16, paddingBottom: 40 },

  header: { flexDirection: 'row', alignItems: 'center', padding: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: T.border },
  logo: { width: 44, height: 44, borderRadius: 11, marginRight: 12 },
  flexText: { flex: 1 },
  headerSub: { fontSize: 13, color: T.sub, marginTop: 2 },
  headerTitle: { fontSize: 17, fontWeight: T.semi, color: T.text },

  fareBadge: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: T.teal + '14', borderRadius: T.r12, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: T.teal + '30' },
  fareBadgeLabel: { fontSize: 13, color: T.sub },
  fareBadgeValue: { fontSize: 15, fontWeight: T.bold, color: T.teal },

  sectionLabel: { fontSize: 13, fontWeight: T.semi, color: T.sub, marginBottom: 8, marginTop: 4 },
  sectionLabelSmall: { fontSize: 12, color: T.muted, marginBottom: 6, marginTop: 8 },

  addressBox: { backgroundColor: T.surface, borderRadius: T.r12, borderWidth: 1, borderColor: T.border, marginBottom: 20, overflow: 'hidden' },
  addrRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12 },
  addrDot: { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  addrText: { flex: 1, fontSize: 14, color: T.text },
  addrInput: { flex: 1, fontSize: 14, color: T.text },
  addrDivider: { height: 1, backgroundColor: T.border, marginLeft: 32 },

  suggestions: { backgroundColor: T.bg, borderTopWidth: 1, borderTopColor: T.border },
  suggestionRow: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: T.border },
  suggestionText: { flex: 1 },
  suggestionMain: { fontSize: 13, color: T.text },
  suggestionSub: { fontSize: 11, color: T.muted, marginTop: 1 },

  chipRow: { gap: 8, paddingBottom: 4, marginBottom: 4 },
  chip: { flexDirection: 'column', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: T.rFull, borderWidth: 1, borderColor: T.border, backgroundColor: T.surface, minWidth: 80 },
  chipSelected: { backgroundColor: T.teal, borderColor: T.teal },
  chipText: { fontSize: 13, fontWeight: T.semi, color: T.text },
  chipTextSelected: { color: '#fff' },
  chipFare: { fontSize: 11, color: T.muted, marginTop: 2 },

  positionCard:      { backgroundColor: T.surface, borderRadius: T.r12, borderWidth: 1, borderColor: T.border, padding: 14, marginBottom: 20 },
  positionRow:       { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 },
  positionIconWrap:  { width: 32, height: 32, borderRadius: 16, backgroundColor: T.tealDim, alignItems: 'center', justifyContent: 'center' },
  positionAddress:   { flex: 1, fontSize: 13, color: T.text, lineHeight: 18 },
  positionZone:      { flexDirection: 'row', alignItems: 'center', marginBottom: 10, marginTop: 2 },
  positionFareRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: T.tealDim, borderRadius: 8, padding: 10, borderWidth: 1, borderColor: T.tealBorder },
  positionFareLabel: { color: T.sub, fontSize: 12 },
  positionFareValue: { color: T.teal, fontSize: 16, fontWeight: T.bold },
  positionLoading:   { marginTop: 4 },
  positionUnmatched: { fontSize: 12, color: T.danger, marginTop: 4 },

  payRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginBottom: 16 },
  payOption: { width: '48%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: T.r12, borderWidth: 1, borderColor: T.border, backgroundColor: T.surface },
  payNotReady: { opacity: 0.65 },
  payNotReadyText: { fontSize: 10, color: T.sub },
  payOptionSelected: { backgroundColor: T.teal, borderColor: T.teal },
  payLabel: { fontSize: 13, fontWeight: T.semi, color: T.muted },

  infoBox: { flexDirection: 'row', gap: 8, backgroundColor: T.blue + '10', borderRadius: T.r12, padding: 12, marginBottom: 20, borderWidth: 1, borderColor: T.blue + '30' },
  infoText: { flex: 1, fontSize: 12, color: T.sub, lineHeight: 18 },

  bookBtn: { backgroundColor: T.teal, borderRadius: T.r16, padding: 16, alignItems: 'center' },
  bookBtnDisabled: { opacity: 0.45 },
  bookBtnText: { color: '#fff', fontSize: 16, fontWeight: T.bold },

  // Post-booking states
  centeredState: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 12 },
  stateEmoji: { fontSize: 52, marginBottom: 8 },
  stateTitle: { fontSize: 20, fontWeight: T.bold, color: T.text, textAlign: 'center' },
  stateSub: { fontSize: 14, color: T.sub, textAlign: 'center', lineHeight: 20 },

  driverCard: { backgroundColor: T.surface, borderRadius: T.r16, padding: 16, alignItems: 'center', width: '100%', borderWidth: 1, borderColor: T.border, marginTop: 8 },
  driverName: { fontSize: 16, fontWeight: T.bold, color: T.text },
  driverPlate: { fontSize: 14, color: T.sub, marginTop: 2 },
  driverRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  driverRating: { fontSize: 13, color: T.text },
  fareConfirmed: { fontSize: 18, fontWeight: T.bold, color: T.teal, marginTop: 4 },

  primaryBtn: { backgroundColor: T.teal, borderRadius: T.r16, paddingHorizontal: 32, paddingVertical: 14, marginTop: 8, width: '100%', alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: T.bold },
  secondaryBtn: { borderRadius: T.r16, paddingHorizontal: 32, paddingVertical: 12, borderWidth: 1, borderColor: T.border, width: '100%', alignItems: 'center' },
  secondaryBtnText: { color: T.sub, fontSize: 14 },
});
