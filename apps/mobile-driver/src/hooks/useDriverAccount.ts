import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import client from '../api/client';

export interface DriverAccount {
  balance: number;
  ridesPaused: boolean;
  mode: 'off' | 'practice' | 'live';
  charging: boolean;
  rate: number;
  startsAt: string | null;
  limit: number;
  warnBelow: number;
  topUpEnabled: boolean;
  practiceMonth: { commission: number; fares: number } | null;
}

export const fcfa = (n: number) => n.toLocaleString('fr-CI');
export const percent = (rate: number) => `${Math.round(rate * 100)} %`;
export const day = (iso: string) => new Date(iso).toLocaleDateString('fr-CI', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Abidjan' });

// Nothing to show while there is no commission and no money on the account.
export const hasBalancePage = (a: DriverAccount | null) => !!a && (a.mode !== 'off' || a.balance !== 0);

// Loaded when the screen opens and when the app comes back, e.g. from the payment page.
// No socket here: a second connection would take over the one that receives ride offers.
export function useDriverAccount() {
  const [account, setAccount] = useState<DriverAccount | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async (): Promise<DriverAccount | null> => {
    try {
      const { data } = await client.get('/drivers/account');
      setAccount(data);
      setFailed(false);
      return data;
    } catch {
      setFailed(true); // keep the last known balance on screen
      return null;
    }
  }, []);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') reload(); });
    return () => sub.remove();
  }, [reload]);

  return { account, failed, reload };
}
