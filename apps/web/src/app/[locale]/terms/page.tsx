import type { Metadata } from 'next';
import { TermsPage } from '@/components/TermsPage';

export const metadata: Metadata = { title: "Conditions d'utilisation" };

export default function Page() {
  return <TermsPage namespace="terms" otherHref="/terms/drivers" />;
}
