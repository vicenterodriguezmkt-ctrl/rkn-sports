import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
});

export async function rpc(fn, args = {}) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw error;
  return data;
}

export async function q(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function subirImagen(file, carpeta) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ruta = `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from('rkn-images').upload(ruta, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  return sb.storage.from('rkn-images').getPublicUrl(ruta).data.publicUrl;
}
