import { useEffect } from 'react';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// This phone's own address at Google or Apple, in the form the server expects.
const phoneAddress = async (): Promise<string> => {
  const { data } = await Notifications.getDevicePushTokenAsync();
  return Platform.OS === 'ios' ? `apns:${Constants.expoConfig?.ios?.bundleIdentifier}:${data}` : `fcm:${data}`;
};

// Sends this phone's notification address to the server, if notifications are allowed.
const registerPhone = async () => {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;
    const pushToken = await phoneAddress();
    await client.put('/auth/push-token', { pushToken });
  } catch (err: any) {
    // A ride works without notifications: the app shows the same news when it is open.
    console.warn('[notifications]', err?.message);
  }
};

// Asks to allow notifications. Called once a ride is booked, when the reason is clear.
// Asked once only: someone who refused can change it in the settings. The app remembers
// it, because Android says "denied" both before the question and after a refusal.
const ASKED = 'notifications_asked';
export const askForNotifications = async () => {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted' || await SecureStore.getItemAsync(ASKED)) return;
    await SecureStore.setItemAsync(ASKED, '1');
    await Notifications.requestPermissionsAsync();
    await registerPhone();
  } catch (err: any) {
    console.warn('[notifications]', err?.message);
  }
};

export function usePushNotifications() {
  const { token: authToken } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authToken) return;

    // Android shows no question and no notification before a channel exists.
    if (Platform.OS === 'android') {
      Notifications.setNotificationChannelAsync('default', {
        name: 'Vos courses',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#E11D2E',
      }).catch(() => {});
    }
    registerPhone();

    // Also when the app comes back: notifications may have been allowed in the settings.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') registerPhone();
    });

    const opened = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as any;
      if (data?.screen === 'passenger_home') router.replace('/(passenger)/');
    });

    return () => {
      sub.remove();
      opened.remove();
    };
  }, [authToken]);
}
