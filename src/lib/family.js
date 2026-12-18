// Family kitchen sharing helpers. A signed-in user can create or join a family
// with an invite code. Family members share one pantry and one family chat.

import { syncConfigured } from './sync.js';

async function getClient() {
  if (!syncConfigured) throw new Error('Supabase is not configured.');
  const mod = await import('@supabase/supabase-js');
  return mod.createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_ANON_KEY
  );
}

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function createFamily(userId, name) {
  const client = await getClient();
  const code = makeCode();
  const { data: family, error } = await client
    .from('tomo_families')
    .insert({ name: name || 'My family', invite_code: code, created_by: userId })
    .select()
    .single();
  if (error) throw error;
  await client.from('tomo_family_members').insert({
    family_id: family.id,
    user_id: userId,
  });
  await client.from('tomo_profiles').upsert({
    id: userId,
    family_id: family.id,
    updated_at: new Date().toISOString(),
  });
  await client.from('tomo_family_state').upsert({
    family_id: family.id,
    pantry: [],
    updated_at: new Date().toISOString(),
    updated_by: userId,
  });
  return { id: family.id, code: family.invite_code };
}

export async function joinFamily(userId, code) {
  const client = await getClient();
  const { data: family, error } = await client
    .from('tomo_families')
    .select('*')
    .eq('invite_code', code.trim().toUpperCase())
    .maybeSingle();
  if (error || !family) throw new Error('Family code not found.');
  await client.from('tomo_family_members').upsert({
    family_id: family.id,
    user_id: userId,
  });
  await client.from('tomo_profiles').upsert({
    id: userId,
    family_id: family.id,
    updated_at: new Date().toISOString(),
  });
  return { id: family.id, code: family.invite_code };
}

export async function leaveFamily(userId) {
  if (!userId) return;
  const client = await getClient();
  const profile = await (async () => {
    const { data } = await client
      .from('tomo_profiles')
      .select('family_id')
      .eq('id', userId)
      .maybeSingle();
    return data;
  })();
  if (profile?.family_id) {
    await client
      .from('tomo_family_members')
      .delete()
      .eq('family_id', profile.family_id)
      .eq('user_id', userId);
  }
  await client
    .from('tomo_profiles')
    .update({ family_id: null, updated_at: new Date().toISOString() })
    .eq('id', userId);
}

export async function loadFamilyState(familyId) {
  if (!familyId) return null;
  const client = await getClient();
  const { data } = await client
    .from('tomo_family_state')
    .select('pantry')
    .eq('family_id', familyId)
    .maybeSingle();
  return data?.pantry || [];
}

export async function saveFamilyState(familyId, pantry, userId) {
  if (!familyId) return;
  const client = await getClient();
  await client.from('tomo_family_state').upsert({
    family_id: familyId,
    pantry,
    updated_at: new Date().toISOString(),
    updated_by: userId || null,
  });
}

export async function loadFamilyMessages(familyId) {
  if (!familyId) return [];
  const client = await getClient();
  const { data } = await client
    .from('tomo_family_messages')
    .select('*')
    .eq('family_id', familyId)
    .order('created_at', { ascending: true })
    .limit(100);
  return data || [];
}

export async function sendFamilyMessage(familyId, userId, displayName, text) {
  if (!familyId || !text.trim()) return;
  const client = await getClient();
  await client.from('tomo_family_messages').insert({
    id: crypto.randomUUID(),
    family_id: familyId,
    user_id: userId,
    display_name: displayName || 'Family member',
    role: 'user',
    text: text.trim(),
    created_at: new Date().toISOString(),
  });
}