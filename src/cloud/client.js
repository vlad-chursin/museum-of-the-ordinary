import { createClient } from '@supabase/supabase-js';
const projectUrl = import.meta.env.VITE_SUPABASE_URL;
const publicKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const cloudConfigured = Boolean(projectUrl && publicKey);
// Never accept a server/secret key in the browser.
if (publicKey?.startsWith('sb_secret_')) throw new Error('Для браузера нужен Publishable key, не secret key.');
export const supabase = cloudConfigured ? createClient(projectUrl, publicKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
}) : null;
export const authRedirect = () => new URL(import.meta.env.BASE_URL, window.location.origin).href;

// Public provider availability; no admin API or secret key is used.
export async function googleProviderEnabled() {
  if (!cloudConfigured) return false;
  const response = await fetch(projectUrl + '/auth/v1/settings', {
    headers: { apikey: publicKey }, signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Не удалось проверить доступность входа.');
  const settings = await response.json();
  return settings.external?.google === true;
}
