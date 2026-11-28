import { createClient } from '@supabase/supabase-js';

// Configuration variables for Supabase connection (can be replaced with your credentials or Vercel env)
const DEFAULT_FALLBACK_URL = 'https://upfahloqsyfywqmuhphv.supabase.co';
const DEFAULT_FALLBACK_KEY = 'sb_publishable_92xqwQsQjNVuAOKcRJTFyw_gnMfXYHO';

const envObj = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : {};
const RAW_ENV_URL = envObj.VITE_SUPABASE_URL;
const RAW_ENV_KEY = envObj.VITE_SUPABASE_ANON_KEY || envObj.VITE_SUPABASE_PUBLIC_KEY;

function sanitizeEnvValue(val) {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/^["']+|["']+$/g, '').trim();
}

function normalizeSupabaseUrl(raw) {
  let cleaned = sanitizeEnvValue(raw);
  if (!cleaned) return DEFAULT_FALLBACK_URL;
  if (!/^https?:\/\//i.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }
  cleaned = cleaned.replace(/\/+$/, '').replace(/\/rest\/v1\/?$/i, '');
  return cleaned || DEFAULT_FALLBACK_URL;
}

const cleanUrl = normalizeSupabaseUrl(RAW_ENV_URL || DEFAULT_FALLBACK_URL);
const cleanKey = sanitizeEnvValue(RAW_ENV_KEY) || DEFAULT_FALLBACK_KEY;

let parsedHost = cleanUrl;
try {
  parsedHost = new URL(cleanUrl).host;
} catch (_) {}

export function getSupabaseDiagnostics() {
  return {
    supabaseUrl: cleanUrl,
    host: parsedHost,
    restBaseUrl: `${cleanUrl}/rest/v1`,
    usingEnvUrl: Boolean(sanitizeEnvValue(RAW_ENV_URL)),
    usingEnvKey: Boolean(sanitizeEnvValue(RAW_ENV_KEY)),
    keyPresent: Boolean(cleanKey && cleanKey.length > 10)
  };
}

function sanitizeLogUrl(input) {
  try {
    const raw = typeof input === 'string' ? input : (input instanceof URL ? input.toString() : input?.url || '');
    const u = new URL(raw);
    return `${u.origin}${u.pathname}`;
  } catch {
    return `${cleanUrl}/rest/v1`;
  }
}

const SUPABASE_TIMEOUT_MS = 12000;

const runSingleFetchWithTimeout = async (input, init = {}) => {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, SUPABASE_TIMEOUT_MS);

  const externalSignal = init?.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const cleanInit = { ...init, signal: controller.signal };
  const method = String(cleanInit.method || (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')).toUpperCase();
  if ((method === 'GET' || method === 'HEAD') && cleanInit.body === undefined) {
    delete cleanInit.body;
  }

  try {
    return await globalThis.fetch(input, cleanInit);
  } catch (err) {
    const endpoint = sanitizeLogUrl(input);
    if (timedOut) {
      console.warn('[Supabase Network] Request timeout:', { method, endpoint, timeoutMs: SUPABASE_TIMEOUT_MS });
      throw new Error(`Koneksi ke database Supabase (${parsedHost}) timeout setelah ${SUPABASE_TIMEOUT_MS / 1000} detik.`);
    }
    console.warn('[Supabase Network] Fetch failed before HTTP response:', {
      method,
      endpoint,
      errorName: err?.name || 'Error',
      errorMessage: err?.message || String(err)
    });
    throw err;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
};

export const supabase = createClient(cleanUrl, cleanKey, {
  global: {
    fetch: runSingleFetchWithTimeout
  },
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
});

export default supabase;

