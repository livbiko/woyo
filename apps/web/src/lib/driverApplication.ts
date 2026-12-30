// The driver application form. It asks for the same details, with the same
// rules, as the one on tekeche.com/chauffeur.html.
export const COMMUNES = [
  'Cocody', 'Plateau', 'Marcory', 'Adjamé', 'Yopougon', 'Treichville',
  'Abobo', 'Attécoubé', 'Koumassi', 'Port-Bouët',
] as const;
export const OTHER = 'Autre';

export const VEHICLES = {
  standard: 'Voiture standard',
  comfort: 'Berline premium (Comfort)',
  xl: 'Minivan 7 places (XL)',
  moto: 'Moto',
} as const;
export type VehicleType = keyof typeof VEHICLES;

export interface DriverApplication {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  commune: string;
  vehicleType: VehicleType;
  vehicleModel?: string;
  vehiclePlate: string;
  driversLicenseExpiry: string; // YYYY-MM-DD
}

export type FieldError =
  | 'firstName' | 'lastName' | 'phone' | 'email' | 'commune' | 'vehicleType' | 'vehicleModel' | 'vehiclePlate'
  | 'driversLicenseExpiry' | 'consent';

// A local number (10 digits) or one with +225.
export const toE164 = (value: unknown) =>
  `+225${String(value ?? '').replace(/\D/g, '').replace(/^(00)?225(?=\d{10}$)/, '')}`;

const text = (value: unknown, max: number) => {
  const s = typeof value === 'string' ? value.trim() : '';
  return s.length >= 1 && s.length <= max && !/[<>]/.test(s) ? s : null;
};
const isEmpty = (value: unknown) => value === undefined || value === null || value === '';

export function readApplication(body: unknown): { data: DriverApplication } | { error: FieldError } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;

  const firstName = text(b.firstName, 64);
  if (!firstName) return { error: 'firstName' };
  const lastName = text(b.lastName, 64);
  if (!lastName) return { error: 'lastName' };
  const phone = toE164(b.phone);
  if (!/^\+225\d{10}$/.test(phone)) return { error: 'phone' };
  const email = isEmpty(b.email) ? undefined : text(b.email, 254);
  if (email === null || (email && !/^[^\s@<>",;:]+@[^\s@<>",;:]+\.[^\s@<>",;:]+$/.test(email))) return { error: 'email' };
  const commune = text(b.commune, 64);
  if (!commune) return { error: 'commune' };
  if (typeof b.vehicleType !== 'string' || !Object.hasOwn(VEHICLES, b.vehicleType)) return { error: 'vehicleType' };
  const vehicleModel = isEmpty(b.vehicleModel) ? undefined : text(b.vehicleModel, 100);
  if (vehicleModel === null) return { error: 'vehicleModel' };
  const vehiclePlate = text(b.vehiclePlate, 20)?.toUpperCase();
  if (!vehiclePlate) return { error: 'vehiclePlate' };
  const driversLicenseExpiry = text(b.driversLicenseExpiry, 10);
  if (!driversLicenseExpiry || !(new Date(driversLicenseExpiry) > new Date())) return { error: 'driversLicenseExpiry' };
  if (b.consent !== true) return { error: 'consent' };

  return {
    data: {
      firstName, lastName, phone, email, commune, vehicleType: b.vehicleType as VehicleType, vehicleModel, vehiclePlate, driversLicenseExpiry,
    },
  };
}
