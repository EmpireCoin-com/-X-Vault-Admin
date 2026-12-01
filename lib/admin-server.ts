import 'server-only';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

let cached: SupabaseClient | null = null;
export function adminDb() {
  const url = process.env.XVAULT_SUPABASE_URL;
  const key = process.env.XVAULT_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Missing server Supabase environment variables.');
  if (!cached) cached = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return cached;
}

export async function requireAdmin(request: Request) {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) throw new Error('Please sign in again.');
  const db = adminDb();
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user?.email) throw new Error('Your session is invalid or expired.');
  const allowed = (process.env.XVAULT_ADMIN_EMAILS || '').split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
  if (!allowed.includes(data.user.email.toLowerCase())) throw new Error('This account is not on the administrator allowlist.');
  return { db, email: data.user.email };
}
