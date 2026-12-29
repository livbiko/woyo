// Says whether the App Store Connect key can sign and upload the app, before the
// long build. Prints no private data: the logs of this repository are public.
const crypto = require('crypto');
const fs = require('fs');

const { ASC_KEY_PATH, ASC_KEY_ID, ASC_ISSUER_ID, BUNDLE_ID } = process.env;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const unsigned = `${b64({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' })}.${b64({ iss: ASC_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
const signature = crypto.sign('sha256', Buffer.from(unsigned), { key: fs.readFileSync(ASC_KEY_PATH, 'utf8'), dsaEncoding: 'ieee-p1363' });
const get = (path) => fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, { headers: { Authorization: `Bearer ${unsigned}.${signature.toString('base64url')}` } });

(async () => {
  let ok = true;
  for (const [what, path] of [
    ['app', `apps?filter[bundleId]=${BUNDLE_ID}&fields[apps]=bundleId`],
    ['bundle identifier', `bundleIds?filter[identifier]=${BUNDLE_ID}&fields[bundleIds]=identifier`],
    ['certificates', 'certificates?limit=1&fields[certificates]=certificateType'],
  ]) {
    const r = await get(path);
    const body = await r.json().catch(() => ({}));
    const found = r.ok && (what === 'certificates' || (body.data ?? []).some((d) => [d.attributes.bundleId, d.attributes.identifier].includes(BUNDLE_ID)));
    console.log(`${what}: ${r.status}${r.ok ? (found ? ' ok' : ' not found') : ` ${body.errors?.[0]?.code ?? ''}`}`);
    ok &&= found;
  }
  if (!ok) { console.log('::error::The App Store Connect key cannot be used to sign and upload this app'); process.exit(1); }
})();
