import { NextRequest, NextResponse } from 'next/server';
import { readApplication, VEHICLES } from '@/lib/driverApplication';

// Contact details only. The driver's documents are asked for later, in the
// Woyo Chauffeur app.

// Counted per phone number and in total, not per internet address: a mobile
// operator shares one address between many customers. In memory, so each copy
// of the website counts alone and a restart starts again from zero.
const HOUR = 60 * 60 * 1000;
const PER_PHONE_AND_HOUR = 3;
const TOTAL_PER_HOUR = 100;
const counters = new Map<string, { count: number; resetAt: number }>();

const isFull = (name: string, max: number) => (counters.get(name)?.count ?? 0) >= max;

function count(name: string) {
  const counter = counters.get(name) ?? { count: 0, resetAt: Date.now() + HOUR };
  counter.count += 1;
  counters.set(name, counter);
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }

  const result = readApplication(body);
  if ('error' in result) return NextResponse.json({ error: result.error }, { status: 400 });
  const a = result.data;

  const apiKey = process.env.BREVO_API_KEY;
  const notifyEmail = process.env.DRIVER_NOTIFICATION_EMAIL;
  const fromEmail = process.env.NOTIFICATION_FROM_EMAIL;
  if (!apiKey || !notifyEmail || !fromEmail) {
    console.error('driver-registration: missing BREVO_API_KEY / DRIVER_NOTIFICATION_EMAIL / NOTIFICATION_FROM_EMAIL');
    return NextResponse.json({ error: 'failed' }, { status: 503 });
  }

  const now = Date.now();
  for (const [key, counter] of counters) if (counter.resetAt <= now) counters.delete(key);
  if (isFull(a.phone, PER_PHONE_AND_HOUR)) return NextResponse.json({ error: 'tooMany' }, { status: 429 });
  if (isFull('total', TOTAL_PER_HOUR)) return NextResponse.json({ error: 'busy' }, { status: 429 });
  // Refused applications are not counted: repeating one number cannot use up the total.
  count(a.phone);
  count('total');

  const name = `${a.firstName} ${a.lastName}`;
  const rows = [
    ['Nom', name],
    ['Téléphone', a.phone],
    ['Email', a.email || '—'],
    ['Commune', a.commune],
    ['Véhicule', VEHICLES[a.vehicleType]],
    ['Modèle', a.vehicleModel || '—'],
    ['Conditions et confidentialité', 'Acceptées'],
    ['Reçue le', new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Abidjan' })],
  ];

  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: fromEmail, name: 'Woyo Candidatures' },
        to: [{ email: notifyEmail }],
        replyTo: a.email ? { email: a.email, name } : undefined,
        subject: `Nouvelle candidature chauffeur : ${name}`,
        htmlContent: `<h2>Nouvelle candidature chauffeur Woyo</h2><table cellpadding="6">${rows
          .map(([label, value]) => `<tr><td><b>${label}</b></td><td>${escapeHtml(value)}</td></tr>`)
          .join('')}</table>`,
      }),
    });
    if (!res.ok) {
      console.error('driver-registration: Brevo send failed', res.status, await res.text().catch(() => ''));
      return NextResponse.json({ error: 'failed' }, { status: 502 });
    }
  } catch (err) {
    console.error('driver-registration: Brevo request threw', err);
    return NextResponse.json({ error: 'failed' }, { status: 502 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
