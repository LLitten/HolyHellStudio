// Points the Play page at the newest Windows build in Lost Faith > Build on Drive.
// Run by .github/workflows/update-build.yml; it can also be run by hand:
//
//   GDRIVE_SA_KEY="$(cat key.json)" node scripts/update-build.mjs
//
// GDRIVE_SA_KEY is a JSON key for a service account that can read the Build folder.
// The newest upload wins (by upload date, not the version or date in the file name). macOS builds are skipped.
// A build that isn't shared as "Anyone with the link" is left alone and reported, since visitors couldn't download it.
// Writes `changed` and `unshared` to $GITHUB_OUTPUT when run in Actions.

import { createSign } from 'node:crypto';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const FOLDER = '1nWqjMt829JlNEMhNRGEwUN8CkJeH4gl6';
const SITE = 'src/site.ts';

const output = (name, value) => {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
};

async function accessToken() {
  if (!process.env.GDRIVE_SA_KEY) throw new Error('GDRIVE_SA_KEY is not set. Add the tasks-bot JSON key as a repo secret.');
  const key = JSON.parse(process.env.GDRIVE_SA_KEY);
  const now = Math.floor(Date.now() / 1000);
  const encode = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/drive.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 600,
  })}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
  });
  if (!res.ok) throw new Error(`Google sign-in failed: ${res.status} ${await res.text()}`);
  return (await res.json()).access_token;
}

async function newestBuild(token) {
  const params = new URLSearchParams({
    q: `'${FOLDER}' in parents and trashed = false`,
    orderBy: 'createdTime desc',
    fields: 'files(id, name, size, createdTime)',
    pageSize: '50',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Listing the Build folder failed: ${res.status} ${await res.text()}`);
  const { files } = await res.json();
  return files.find((f) => /\.zip$/i.test(f.name) && !/mac/i.test(f.name));
}

// Opens the public download link without signing in. Files that aren't shared send you to Google's sign-in page.
async function isPublic(id) {
  let url = `https://drive.google.com/uc?export=download&id=${id}`;
  for (let i = 0; i < 5; i++) {
    const res = await fetch(url, { redirect: 'manual' });
    await res.body?.cancel();
    const next = res.headers.get('location');
    if (res.status < 300 || res.status >= 400 || !next) return res.ok;
    if (new URL(next, url).hostname === 'accounts.google.com') return false;
    url = new URL(next, url).href;
  }
  return false;
}

const build = await newestBuild(await accessToken());
if (!build) {
  console.log('No Windows build found in the Build folder.');
  process.exit(0);
}

const site = readFileSync(SITE, 'utf8');
if (site.includes(`driveId: '${build.id}'`)) {
  console.log(`Already pointing at the newest build, ${build.name}.`);
  process.exit(0);
}

if (!(await isPublic(build.id))) {
  console.log(`The newest build, ${build.name}, isn't shared as "Anyone with the link". Leaving the Play page as it is.`);
  output('unshared', build.name);
  process.exit(0);
}

const fields = {
  version: build.name.match(/_v(\d+(?:\.\d+)+)/)?.[1] ?? '?',
  // The upload day in the team's time zone, as the Play page shows it.
  date: new Date(build.createdTime).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }),
  size: `${Math.round(Number(build.size) / 1e6)} MB`,
  driveId: build.id,
};
let next = site;
for (const [name, value] of Object.entries(fields)) {
  next = next.replace(new RegExp(`(\\n    ${name}: )'[^']*'`), `$1'${value}'`);
}
if (next === site) throw new Error(`Couldn't find the build settings in ${SITE}.`);
writeFileSync(SITE, next);

console.log(`Pointed the Play page at ${build.name} (v${fields.version}, ${fields.date}, ${fields.size}).`);
output('changed', 'true');
output('date', fields.date);
