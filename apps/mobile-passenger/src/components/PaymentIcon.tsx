import { Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PAYMENT_METHODS, type PaymentMethod } from '../hooks/usePaymentMethods';

// The operators' own logos, from their websites.
const LOGOS: Partial<Record<PaymentMethod, number>> = {
  orange_money: require('../../assets/payment/orange-money.png'),
  wave:         require('../../assets/payment/wave.png'),
  mtn_momo:     require('../../assets/payment/mtn-momo.png'),
};

export function PaymentIcon({ method, size, color }: { method: PaymentMethod; size: number; color: string }) {
  const logo = LOGOS[method];
  // Logos need more room than line icons to stay recognisable.
  if (logo) return <Image source={logo} style={{ width: size * 1.4, height: size * 1.4 }} resizeMode="contain" />;
  return <Ionicons name={PAYMENT_METHODS.find(m => m.id === method)!.icon} size={size} color={color} />;
}
