import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Mail, MessageCircle, UserX } from 'lucide-react';
import { PageHero } from '@/components/PageHero';
import { SUPPORT_EMAIL } from '@/lib/contact';

export const metadata: Metadata = { title: 'Assistance' };

export default async function SupportPage() {
  const t = await getTranslations('support');

  return (
    <>
      <PageHero title={t('title')} subtitle={t('subtitle')} />
      <section className="mx-auto max-w-4xl space-y-8 px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex gap-5 rounded-2xl border border-gray-100 p-6">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red text-white">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <h2 className="mb-1 font-semibold text-ink">{t('emailTitle')}</h2>
            <p className="text-sm text-gray-600">{t('emailBody')}</p>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="mt-2 inline-block font-semibold text-red hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
          </div>
        </div>

        <div className="flex gap-5 rounded-2xl border border-gray-100 p-6">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red text-white">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="mb-1 font-semibold text-ink">{t('appTitle')}</h2>
            <p className="text-sm text-gray-600">{t('appBody')}</p>
          </div>
        </div>

        <div className="flex gap-5 rounded-2xl border border-gray-100 p-6">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red text-white">
            <UserX className="h-5 w-5" />
          </div>
          <div>
            <h2 className="mb-1 font-semibold text-ink">{t('deleteTitle')}</h2>
            <p className="text-sm text-gray-600">{t('deleteBody')}</p>
            {/* Static page outside the locale router, so a plain anchor. */}
            <a
              href="/delete-account"
              className="mt-2 inline-block font-semibold text-red hover:underline"
            >
              {t('deleteLink')}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
