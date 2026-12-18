import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { initialPlans } from '../src/features/herbs/data/plans.js';
import { createSharedPlanStore } from '../src/features/herbs/data/sharedPlanStore.js';
import { loginEmail } from '../src/services/login.js';
import { checked, localSettings, sessionlessClient } from './localSupabase.js';

const { url, key, secretKey } = localSettings(process.argv[2]);
const admin = sessionlessClient(url, secretKey);
const credentialFile = 'supabase/demo-accounts.local';

const existing = existsSync(credentialFile) ? JSON.parse(readFileSync(credentialFile, 'utf8')) : [];
const accounts = ['manager', 'employee', 'super_manager'].map((role) =>
  existing.find((account) => account.role === role) ?? {
    role,
    username: role,
    email: loginEmail(role),
    password: randomBytes(18).toString('base64url'),
  });
const added = accounts.filter((account) => !existing.includes(account));
if (added.length) {
  writeFileSync(credentialFile, JSON.stringify([...existing, ...added], null, 2) + '\n', {
    flag: existsSync(credentialFile) ? 'w' : 'wx', mode: 0o600,
  });
}

const manager = sessionlessClient(url, key);

for (const { role, email, password } of accounts) {
  const client = role === 'manager' ? manager : sessionlessClient(url, key);
  let { data, error } = await client.auth.signInWithPassword({ email, password });

  if (error?.code === 'invalid_credentials') {
    checked(await admin.auth.admin.createUser({ email, password, email_confirm: true }));
    ({ data, error } = await client.auth.signInWithPassword({ email, password }));
  }

  const { user } = checked({ data, error });
  checked(await admin.from('rayon_members').upsert({ user_id: user.id, role }));
}

const store = createSharedPlanStore(manager);
const state = await store.load(true);

if (!state.templates.length && !state.published) {
  const { templates } = initialPlans(new Date().toISOString());
  let first;
  for (const model of templates) {
    const saved = await store.saveTemplate(model);
    first ??= saved;
  }
  await store.applyTemplate(first);
}

writeFileSync('.env.shared.local', `VITE_SUPABASE_URL=${url}\nVITE_SUPABASE_PUBLISHABLE_KEY=${key}\n`, { mode: 0o600 });
console.log('Local accounts are ready in supabase/demo-accounts.local.');
console.log('Run npm run dev:shared and open http://localhost:5174/.');
