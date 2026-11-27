import { createClient } from '@supabase/supabase-js';

// Configuration variables for Supabase connection (can be replaced with your credentials or Vercel env)
const RAW_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) || "https://upfahloqsyfywqmuhphv.supabase.co/rest/v1/";
const RAW_KEY = (typeof import.meta !== 'undefined' && (import.meta.env?.VITE_SUPABASE_ANON_KEY || import.meta.env?.VITE_SUPABASE_PUBLIC_KEY)) || "sb_publishable_92xqwQsQjNVuAOKcRJTFyw_gnMfXYHO";

// Normalize URL: trim whitespace, strip trailing slashes, and strip /rest/v1 if included
const cleanUrl = (RAW_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1\/?$/, '');
const cleanKey = (RAW_KEY || '').trim();

const SUPABASE_TIMEOUT_MS = 15000;

const isTransientNetworkError = (err) => {
  const msg = String(err?.message || err || '');
  return /load failed|failed to fetch|networkerror|network request failed/i.test(msg);
};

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
    if (timedOut) {
      throw new Error('Koneksi ke database Supabase timeout (lebih dari 15 detik). Silakan periksa internet Anda dan coba lagi.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
};

const fetchWithTimeout = async (input, init = {}) => {
  const method = String(init?.method || (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')).toUpperCase();
  try {
    return await runSingleFetchWithTimeout(input, init);
  } catch (err) {
    // Retry once for idempotent GET/HEAD requests if browser hit a transient network/socket drop (e.g. Safari "Load failed")
    if ((method === 'GET' || method === 'HEAD') && !init?.signal?.aborted && isTransientNetworkError(err)) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      return await runSingleFetchWithTimeout(input, init);
    }
    throw err;
  }
};

export const supabase = createClient(cleanUrl, cleanKey, {
  global: {
    fetch: fetchWithTimeout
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

