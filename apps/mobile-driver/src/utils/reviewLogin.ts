import * as SecureStore from 'expo-secure-store';
import client from '../api/client';

// App Store review sign-in. Sign-in normally needs a one-time code emailed to
// the account holder, which Apple's reviewers cannot receive. Entering the
// review phone and email below signs into a dedicated demo driver account (no real
// rides, money or personal data) through the existing device-login flow.
//
// The demo device key is injected at build time via
// EXPO_PUBLIC_REVIEW_DEVICE_TOKEN and never committed. Builds without it
// behave exactly as before. Rotate the key by registering a new device on the
// demo account, which invalidates the previous one.
const REVIEW_PHONE = '+2250707957207';
const REVIEW_EMAIL = 'demo@225woyo.com';
const REVIEW_KEY = process.env.EXPO_PUBLIC_REVIEW_DEVICE_TOKEN;

export function isReviewLogin(phone: string, email: string): boolean {
  return !!REVIEW_KEY && phone === REVIEW_PHONE && email === REVIEW_EMAIL;
}

export async function reviewDeviceLogin() {
  // Reuse the demo key as this device's key, so the register-device call made
  // by signIn() re-registers the same key instead of replacing it (the server
  // keeps one device per account).
  await SecureStore.setItemAsync('deviceToken', REVIEW_KEY as string);
  const { data } = await client.post('/auth/device-login', { deviceToken: REVIEW_KEY });
  return data as { token: string; role: 'driver'; user: any; refreshToken?: string };
}
