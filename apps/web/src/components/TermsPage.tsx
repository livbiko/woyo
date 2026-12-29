import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { PageHero } from '@/components/PageHero';

interface Section { title: string; body: string }

export async function TermsPage({ namespace, otherHref }: { namespace: 'terms' | 'termsDrivers'; otherHref: string }) {
  const t = await getTranslations(namespace);
  const sections = t.raw('sections') as Section[];

  return (
    <>
      <PageHero title={t('title')} subtitle={t('subtitle')} />
      <section className="mx-auto max-w-2xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="space-y-10 text-gray-600">
          <p>{t('intro')}</p>
          {sections.map((s) => (
            <div key={s.title}>
              <h2 className="mb-2 text-lg font-semibold text-ink">{s.title}</h2>
              <p className="whitespace-pre-line">{s.body}</p>
            </div>
          ))}
          <div>
            <h2 className="mb-2 text-lg font-semibold text-ink">{t('contactTitle')}</h2>
            <p>{t('contactBody')}</p>
          </div>
          <p><Link href={otherHref} className="font-semibold text-red hover:underline">{t('other')}</Link></p>
        </div>
      </section>
    </>
  );
}
