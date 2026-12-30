'use client';

import { FormEvent, ReactNode, SelectHTMLAttributes, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PageHero } from '@/components/PageHero';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { COMMUNES, OTHER, readApplication, VEHICLES, VehicleType } from '@/lib/driverApplication';

// Opens in a new tab so that what the driver already typed is not lost.
function LegalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} target="_blank" className="font-medium text-red underline">
      {children}
    </Link>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-gray-700">
        {label}
        {required && ' *'}
      </span>
      {children}
    </label>
  );
}

function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-900 transition-shadow focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red"
      {...props}
    />
  );
}

const EMPTY = {
  firstName: '', lastName: '', phone: '', email: '', commune: '', otherCommune: '', vehicleType: '', vehicleModel: '',
  consent: false,
};

export default function DriverRegisterPage() {
  const t = useTranslations('register');
  const [form, setForm] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const field = (name: Exclude<keyof typeof EMPTY, 'consent'>) => ({
    name,
    value: form[name],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [name]: e.target.value }),
  });
  const showError = (code: unknown) =>
    setError(typeof code === 'string' && t.has(`errors.${code}`) ? t(`errors.${code}`) : t('errors.failed'));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    const { otherCommune, ...rest } = form;
    const body = { ...rest, commune: form.commune === OTHER ? otherCommune : form.commune };
    const checked = readApplication(body);
    if ('error' in checked) return showError(checked.error);

    setSubmitting(true);
    try {
      const res = await fetch('/api/driver-registration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) return showError((await res.json().catch(() => null))?.error);
      setSuccess(true);
      setForm(EMPTY);
    } catch {
      showError('failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHero title={t('title')} subtitle={t('subtitle')} />

      <section className="mx-auto max-w-xl px-4 py-16 sm:px-6 lg:px-8">
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-ink">{t('formTitle')}</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('firstName')} required>
              <Input {...field('firstName')} required maxLength={64} autoComplete="given-name" placeholder={t('firstNamePlaceholder')} />
            </Field>
            <Field label={t('lastName')} required>
              <Input {...field('lastName')} required maxLength={64} autoComplete="family-name" placeholder={t('lastNamePlaceholder')} />
            </Field>
          </div>

          <Field label={t('phone')} required>
            <span className="flex items-center gap-2">
              <span className="shrink-0 text-sm text-gray-700">🇨🇮 +225</span>
              <Input {...field('phone')} type="tel" required autoComplete="tel-national" placeholder="07 12 34 56 78" />
            </span>
          </Field>

          <Field label={t('email')}>
            <Input {...field('email')} type="email" maxLength={254} autoComplete="email" placeholder={t('emailPlaceholder')} />
          </Field>

          <Field label={t('commune')} required>
            <Select {...field('commune')} required>
              <option value="">{t('communePlaceholder')}</option>
              {COMMUNES.map((name) => <option key={name} value={name}>{name}</option>)}
              <option value={OTHER}>{t('communeOther')}</option>
            </Select>
          </Field>
          {form.commune === OTHER && (
            <Field label={t('otherCommune')} required>
              <Input {...field('otherCommune')} required maxLength={64} autoComplete="address-level2" />
            </Field>
          )}

          <Field label={t('vehicleType')} required>
            <Select {...field('vehicleType')} required>
              <option value="">{t('vehicleTypePlaceholder')}</option>
              {(Object.keys(VEHICLES) as VehicleType[]).map((type) => (
                <option key={type} value={type}>{t(`vehicles.${type}`)}</option>
              ))}
            </Select>
          </Field>

          <Field label={t('vehicleModel')}>
            <Input {...field('vehicleModel')} maxLength={100} placeholder={t('vehicleModelPlaceholder')} />
          </Field>

          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              required
              checked={form.consent}
              onChange={(e) => setForm({ ...form, consent: e.target.checked })}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-red focus:ring-red"
            />
            <span>
              {t.rich('consent', {
                terms: (chunks) => <LegalLink href="/terms/drivers">{chunks}</LegalLink>,
                privacy: (chunks) => <LegalLink href="/privacy">{chunks}</LegalLink>,
              })}
            </span>
          </label>

          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? t('submitting') : t('submit')}
          </Button>

          {error && <p role="alert" className="text-sm text-red">{error}</p>}
          {success && <p role="status" className="rounded-xl bg-green-50 p-4 text-sm font-medium text-green-800">🎉 {t('success')}</p>}
        </form>
      </section>
    </>
  );
}
