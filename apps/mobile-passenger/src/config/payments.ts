export type PaymentMethod = 'cash' | 'wallet' | 'orange_money' | 'wave' | 'mtn_momo';

// Methods offered in the app. The server refuses a ride paid with an operator that
// is not set up, so do not offer it. Add a method here once its operator is live.
const AVAILABLE: PaymentMethod[] = ['cash', 'wallet'];

export const isAvailable = (method: PaymentMethod) => AVAILABLE.includes(method);

// Show the top-up form. Turn on when top-ups open.
export const TOP_UP_ENABLED = false;
