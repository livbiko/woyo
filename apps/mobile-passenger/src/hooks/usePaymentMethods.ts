import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import client from '../api/client';

export type PaymentMethod = 'cash' | 'wallet' | 'orange_money' | 'wave' | 'mtn_momo';

// Every page lists them all; the ones that cannot be used yet are greyed out.
// The operators are shown by name only: their logos need their permission.
export const PAYMENT_METHODS = [
  { id: 'cash',         label: 'Espèces',      icon: 'cash-outline' },
  { id: 'wallet',       label: 'Portefeuille', icon: 'wallet-outline' },
  { id: 'orange_money', label: 'Orange Money', icon: null },
  { id: 'wave',         label: 'Wave',         icon: null },
  { id: 'mtn_momo',     label: 'MTN MoMo',     icon: null },
] as const;

// Which payment methods the passenger can really use now. The server knows which
// operators are ready, so a new one appears here without an app update.
export function usePaymentMethods() {
  const [mobileMoney, setMobileMoney] = useState<string[]>([]);
  const [topUp, setTopUp]             = useState<boolean | null>(null); // null: not known
  const [balance, setBalance]         = useState<number | null>(null);

  useFocusEffect(useCallback(() => {
    client.get('/payment/methods').then(({ data }) => {
      setMobileMoney(data.mobileMoney ?? []);
      setTopUp(data.topUp ?? null);
    }).catch(() => {});
    client.get('/wallet/balance').then(({ data }) => setBalance(data.balance)).catch(() => {});
  }, []));

  // The wallet is useless when it is empty and cannot be topped up.
  const canUse = (method: PaymentMethod) =>
    method === 'cash' ||
    (method === 'wallet' ? topUp === true || (balance ?? 0) > 0 : mobileMoney.includes(method));

  return { canUse, topUp, balance };
}
