// Optional cloud backup through Supabase. Runs only when both env values are
// set and the browser is online. Local IndexedDB is always the first copy.
// The Supabase client is loaded on first sync, not on page load.

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const syncConfigured = Boolean(url && anonKey);

let clientPromise = null;
function getClient() {
  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js')
      .then(({ createClient }) => createClient(url, anonKey))
      .catch((error) => {
        clientPromise = null;
        throw error;
      });
  }
  return clientPromise;
}

function rowOf(message, deviceId, userId = null) {
  return {
    id: message.id,
    device_id: deviceId,
    user_id: userId,
    thread_id: message.threadId || 'main',
    role: message.role,
    text: message.text ?? null,
    paragraphs: message.paragraphs ?? null,
    plain: message.plain ?? null,
    suggestions: message.suggestions ?? null,
    source: message.source ?? null,
    created_at: message.createdAt,
    synced: true,
  };
}

export async function pushMessages(deviceId, messages, userId = null) {
  if (!syncConfigured || messages.length === 0) return;
  const client = await getClient();
  const { error } = await client
    .from('tomo_messages')
    .upsert(messages.map((message) => rowOf(message, deviceId, userId)));
  if (error) throw error;
}

export async function pullMessages(deviceId, clearedAt, userId = null) {
  if (!syncConfigured) return [];
  const client = await getClient();
  let query = client
    .from('tomo_messages')
    .select('*')
    .order('created_at', { ascending: true })
    .limit(200);
  if (userId) query = query.eq('user_id', userId);
  else query = query.eq('device_id', deviceId).is('user_id', null);
  if (clearedAt) query = query.gt('created_at', clearedAt);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.id,
    role: row.role,
    text: row.text ?? undefined,
    paragraphs: row.paragraphs ?? [],
    plain: row.plain ?? [],
    suggestions: row.suggestions ?? [],
    source: row.source ?? 'rag',
    threadId: row.thread_id || 'main',
    createdAt: row.created_at,
    synced: true,
  }));
}

export async function pushThreads(deviceId, threads) {
  if (!syncConfigured || threads.length === 0) return;
  const client = await getClient();
  const { error } = await client.from('tomo_threads').upsert(
    threads.map((thread) => ({
      id: thread.id,
      device_id: deviceId,
      title: thread.title || 'New chat',
      created_at: thread.createdAt || new Date().toISOString(),
      updated_at: thread.updatedAt || new Date().toISOString(),
    }))
  );
  if (error) throw error;
}

export async function pullThreads(deviceId) {
  if (!syncConfigured) return [];
  const client = await getClient();
  const { data, error } = await client
    .from('tomo_threads')
    .select('*')
    .eq('device_id', deviceId)
    .order('updated_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.id,
    title: row.title || 'New chat',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function deleteRemoteThread(deviceId, threadId) {
  if (!syncConfigured) return;
  const client = await getClient();
  await client
    .from('tomo_threads')
    .delete()
    .eq('device_id', deviceId)
    .eq('id', threadId);
}

export async function pushState(deviceId, state) {
  if (!syncConfigured) return;
  const client = await getClient();
  const { error } = await client.from('tomo_state').upsert({
    device_id: deviceId,
    pantry: state.pantry,
    prefs: state.prefs,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}
