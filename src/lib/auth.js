// Google-only account helpers for Tomo. Tomo uses Supabase Auth with the
// Google provider. There is no email/password form sign-in.

import { syncConfigured } from './sync.js';

let clientPromise = null;
async function getClient() {
  if (!syncConfigured) throw new Error('Supabase is not configured.');
  if (!clientPromise) {
    clientPromise = (await import('@supabase/supabase-js')).createClient(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY
    );
  }
  return clientPromise;
}

export async function getSession() {
  if (!syncConfigured) return null;
  const client = await getClient();
  const { data } = await client.auth.getSession();
  return data.session || null;
}

export function onAuthStateChange(callback) {
  if (!syncConfigured) return { data: { subscription: { unsubscribe() {} } } };
  // Lazy subscription: create the client first.
  let subscription = null;
  const promise = getClient().then((client) => {
    const result = client.auth.onAuthStateChange(callback);
    subscription = result.data.subscription;
    return result;
  });
  return {
    data: {
      subscription: {
        unsubscribe() {
          if (subscription) subscription.unsubscribe();
          else promise.then((result) => result.data.subscription.unsubscribe());
        },
      },
    },
  };
}

export async function signInWithGoogle() {
  const client = await getClient();
  const redirectTo = `${window.location.origin}/app`;
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  });
  if (error) throw error;
}

export async function signOut() {
  if (!syncConfigured) return;
  const client = await getClient();
  await client.auth.signOut();
}

export async function getProfile(userId) {
  if (!syncConfigured || !userId) return null;
  const client = await getClient();
  const { data } = await client
    .from('tomo_profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  return data || null;
}

export async function upsertProfile(userId, fields) {
  if (!syncConfigured || !userId) return null;
  const client = await getClient();
  const { data, error } = await client
    .from('tomo_profiles')
    .upsert({ id: userId, ...fields, updated_at: new Date().toISOString() })
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}