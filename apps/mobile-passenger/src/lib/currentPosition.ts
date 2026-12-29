import * as Location from 'expo-location';

export type Position = { latitude: number; longitude: number };

let pending: Promise<Position | null> | null = null;

const read = async (): Promise<Position | null> => {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return null;
  const { coords } = await Location.getCurrentPositionAsync({});
  return { latitude: coords.latitude, longitude: coords.longitude };
};

// The home page and the page around it open together. Two permission requests at the
// same moment can leave one unanswered, so both wait for the same one.
// Null when the passenger refuses.
export const currentPosition = (): Promise<Position | null> => {
  pending ??= read().finally(() => { pending = null; });
  return pending;
};
