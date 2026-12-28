import { createClient } from '@supabase/supabase-js';
import { supabase } from '../../../services/supabase.js';
import { localBuild } from './device.js';

const nameKey = 'rayon74.benchmark.device';
export function rememberedName() {
  try { return localStorage.getItem(nameKey) ?? ''; } catch { return ''; }
}
export function rememberName(name, remember) {
  try {
    if (remember && name.trim()) localStorage.setItem(nameKey, name.trim());
    else localStorage.removeItem(nameKey);
    return true;
  } catch { return false; }
}

export function publicNumber(id) {
  return id.replaceAll('-', '').slice(0, 12).toUpperCase().match(/.{1,4}/g).join('-');
}

// Only opt in to a server after the owner, recipients and retention notice
// have been configured. In particular, a normal preview never calls Supabase.
const url = import.meta.env.VITE_BENCHMARK_URL;
const key = import.meta.env.VITE_BENCHMARK_PUBLISHABLE_KEY;
const contact = import.meta.env.VITE_BENCHMARK_CONTACT;
const recipients = import.meta.env.VITE_BENCHMARK_RECIPIENTS;
export const publication = contact && recipients ? { contact, recipients } : null;
export const ownerClient = localBuild && publication && url && key
  ? createClient(url, key, { auth: { storageKey: 'rayon74.report-auth', detectSessionInUrl: false } }) : null;
const service = publication && (localBuild ? ownerClient : supabase);
export const offline = !service;
export const localHistory = localBuild && offline;

async function remote(fn, params) {
  const { data, error } = await service.rpc('benchmark_' + fn, params);
  if (error) throw error;
  return data;
}

function database() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('rayon74.visit.benchmarks', 2);
    open.onupgradeneeded = e => {
      const store = e.oldVersion ? open.transaction.objectStore('reports') :
        open.result.createObjectStore('reports', { keyPath: 'id' });
      store.createIndex('savedAt', 'savedAt');
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(new Error('Historique indisponible.'));
  });
}
async function transaction(action) {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('reports', 'readwrite');
      const store = tx.objectStore('reports');
      const cutoff = new Date();
      cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 2);
      const expired = store.index('savedAt').getAllKeys(IDBKeyRange.upperBound(cutoff.toISOString()));
      let result;
      expired.onsuccess = () => {
        for (const id of expired.result) store.delete(id);
        const request = action(store);
        request.onsuccess = () => { result = request.result; };
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error ?? new Error('Écriture impossible.'));
    });
  } finally { db.close(); }
}

export async function canReadHistory() {
  return offline ? localHistory : Boolean(await remote('is_owner'));
}

export async function saveReport(report) {
  if (!offline) return remote('submit', { payload: report });
  if (!localHistory) return;
  await transaction(store => {
    const prior = store.getKey(report.id);
    prior.addEventListener('success', () => {
      if (!prior.result) store.add({ id: report.id, savedAt: new Date().toISOString(), report, alias: '', pinned: false });
    });
    return prior;
  });
}
export async function readHistory() {
  if (!offline) {
    const rows = [];
    let cursor = null;
    do {
      const page = await remote('history', { cursor_id: cursor });
      rows.push(...page);
      cursor = page.length === 20 ? page.at(-1).id : null;
    } while (cursor);
    return rows;
  }
  if (!localHistory) return [];
  return (await transaction(store => store.index('savedAt').getAll())).reverse();
}

export async function editRecord(id, changes) {
  if (!offline) return remote('edit', { run_id: id, changes });
  if (!localHistory) return;
  return transaction(store => {
    if (changes.remove) return store.delete(id);
    const request = store.get(id);
    request.addEventListener('success', () => {
      if (request.result) store.put({ ...request.result, ...changes });
    });
    return request;
  });
}
