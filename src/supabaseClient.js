import { createClient } from '@supabase/supabase-js';

// Configuration variables for Supabase connection (can be replaced with your credentials or Vercel env)
const RAW_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) || "https://upfahloqsyfywqmuhphv.supabase.co/rest/v1/";
const RAW_KEY = (typeof import.meta !== 'undefined' && (import.meta.env?.VITE_SUPABASE_ANON_KEY || import.meta.env?.VITE_SUPABASE_PUBLIC_KEY)) || "sb_publishable_92xqwQsQjNVuAOKcRJTFyw_gnMfXYHO";

// Normalize URL: trim whitespace, strip trailing slashes, and strip /rest/v1 if included
const cleanUrl = (RAW_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1\/?$/, '');
const cleanKey = (RAW_KEY || '').trim();

const SUPABASE_TIMEOUT_MS = 15000;

const fetchWithTimeout = async (input, init = {}) => {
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

  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal
    });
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

