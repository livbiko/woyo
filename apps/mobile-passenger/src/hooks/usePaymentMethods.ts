import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import client from '../api/client';

export type PaymentMethod = 'cash' | 'wallet' | 'orange_money' | 'wave' | 'mtn_momo';

// Which payment methods the passenger can really use now. The server knows which
// operators are ready, so a new one can be chosen without an app update. The
// others stay visible but greyed out.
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
