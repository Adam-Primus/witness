(() => {
const D = window.CASE, $ = s => document.querySelector(s), enc = new TextEncoder();
const norm = s => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const bits = async (secret, tag) => {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name:'PBKDF2', hash:'SHA-256', salt:enc.encode(D.salt + tag), iterations:D.iter }, base, 256);
};
const hex = async (s, t) => [...new Uint8Array(await bits(s, t))].map(b => b.toString(16).padStart(2,'0')).join('');
const open = async (blob, secret, tag) => {
  const raw = Uint8Array.from(atob(blob), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', await bits(secret, tag), 'AES-GCM', false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name:'AES-GCM', iv:raw.slice(0,12) }, key, raw.slice(12)));
};
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n };

// Re-download unlock.js so a freshly pushed key appears without clearing the browser cache
const refreshKeys = () => new Promise(done => {
  const s = el('script', { src:'unlock.js?t=' + Date.now() });
  s.onload = s.onerror = () => { s.remove(); done() };
  document.body.append(s);
});

async function showHint(i, box) {
  await refreshKeys();
  const key = (window.KEYS[i] || '').trim();
  if (!key) { box.textContent = `Hint ${i+1} is locked. Ask for it to Adam, complete a dare, then press the button again in a few minutes.`; return }
  try { box.textContent = await open(D.hints[i], key, 'hint' + i) }
  catch { box.textContent = 'That key did not fit. Tell Adam.' }
}

let pass = '';
$('#gate').onsubmit = async e => {
  e.preventDefault();
  pass = norm($('#gateInput').value);
  let list;
  try { list = JSON.parse(await open(D.witnesses, pass, 'gate')) }
  catch { $('#gate .msg').textContent = 'Not the right answer. Try again.'; return }
  $('#gate').hidden = true; $('#case').hidden = false;
  new Image().src = 'https://ntfy.sh/case3112-jsb3jd83bd72b/publish?message=' + encodeURIComponent('She passed the gate') + '&t=' + Date.now();
  $('#levels').replaceChildren(...list.map((w, i) => {
    const hint = el('p', { className:'hint', role:'status' });
    const li = el('li', {}, el('h2', { textContent:`Witness ${i+1}: ${w.title}` }), el('p', { textContent:w.text }));
    if (w.clue) li.append(el('div', { className:'clue', textContent:w.clue }));
    li.append(el('button', { type:'button', textContent:'Hint', onclick:() => showHint(i, hint) }), hint);
    return li;
  }));
  if (D.masterLink) $('#master').append(el('a', { href:D.masterLink, textContent:'Go to the master page', className:'go' }));
};
})();
