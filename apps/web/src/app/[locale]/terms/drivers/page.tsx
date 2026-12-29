import type { Metadata } from 'next';
import { TermsPage } from '@/components/TermsPage';

export const metadata: Metadata = { title: "Conditions pour les chauffeurs" };

export default function Page() {
  return <TermsPage namespace="termsDrivers" otherHref="/terms" />;
}
