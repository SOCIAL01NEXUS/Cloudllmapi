import { supabase, unwrap } from './supabase.js';
import { initShell, $, $$, esc, toast, friendlyError, setBusy } from './ui.js';
import { watchChat } from './chatstate.js';

let me, isAdmin, open = false, last = '';

async function load() {
  if (!open && !isAdmin) return;
  try {
    const rows = unwrap(await supabase.from('chat_messages').select('*')
      .order('created_at', { ascending: false }).limit(100)).reverse();
    const key = rows.map((m) => m.id).join();
    if (key === last) return;
    last = key;
    const box = $('#chat');
    box.innerHTML = rows.map((m) => `<div class="bubble ${m.user_id === me ? 'user' : 'assistant'}">
      <strong>@${esc(m.sender_name)}</strong> ${m.is_admin ? '<span class="badge badge-amber">Admin</span>' : ''}<br>
      <span style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(m.body)}</span>
      ${isAdmin ? `<div class="b-meta"><button class="b-del" type="button" data-del="${m.id}">Delete</button></div>` : ''}</div>`).join('')
      || '<p class="muted">No messages yet. Ask the first doubt.</p>';
    box.scrollTop = box.scrollHeight;
    $$('[data-del]', box).forEach((b) => b.addEventListener('click', async () => {
      try { unwrap(await supabase.from('chat_messages').delete().eq('id', b.dataset.del)); load(); }
      catch (err) { toast(friendlyError(err), 'error'); }
    }));
  } catch (err) { toast(friendlyError(err), 'error'); }
}

async function send(e) {
  e.preventDefault();
  const input = $('#msg');
  const body = input.value.trim();
  if (!body) return;
  const btn = $('#send-btn');
  setBusy(btn, true, 'Sending…');
  try { unwrap(await supabase.from('chat_messages').insert({ body })); input.value = ''; await load(); }
  catch (err) { toast(friendlyError(err), 'error'); }
  setBusy(btn, false);
}

async function main() {
  const ctx = await initShell();
  if (!ctx) return;
  me = ctx.user.id;
  isAdmin = ctx.profile?.role === 'admin';
  $('#chat-form').addEventListener('submit', send);
  watchChat((on) => {
    open = on;
    $('#chat-card').hidden = !(on || isAdmin);
    $('#chat-off').hidden = on || isAdmin;
    $('#admin-note').hidden = on;
    if (!on && !isAdmin) { $('#chat').innerHTML = ''; last = ''; }
    load();
  });
  supabase.channel('chat-messages')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, load)
    .subscribe();
  setInterval(load, 10000);
}
main();
