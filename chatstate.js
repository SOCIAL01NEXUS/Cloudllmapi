// Shared helper: is the doubt chat ON? Calls back now and on every change.
import { supabase } from './supabase.js';

export async function getChatEnabled() {
  const { data, error } = await supabase.from('app_settings').select('chat_enabled').eq('id', 1).maybeSingle();
  if (error) throw error;
  return !!data?.chat_enabled;
}

let n = 0;
export function watchChat(cb) {
  const check = () => getChatEnabled().then(cb).catch(() => {});
  check();
  supabase.channel(`chat-state-${++n}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, check)
    .subscribe();
  setInterval(check, 20000); // backup if realtime drops
}
