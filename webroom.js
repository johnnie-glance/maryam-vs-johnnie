/* Live room for the web version, no accounts. Two devices with the same game code link up directly (WebRTC, through PeerJS).
   Whichever device claims the code first answers, the other calls it. If either drops, both keep trying. Same calls as the Claude room. */
const WebRoom = (() => {
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', KEY = 'mvj-code', clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const store = { get: () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set: v => { try { localStorage.setItem(KEY, v); } catch {} } };
  const made = () => [...crypto.getRandomValues(new Uint8Array(6))].map(n => ABC[n % ABC.length]).join('');
  const linked = clean((location.hash.match(/^#join-(.+)/) || [])[1]);
  let code = linked.length == 6 ? linked : clean(store.get()); if (code.length != 6) code = made(); store.set(code);
  const me = Math.random().toString(36).slice(2), mine = {}, others = new Map(), onP = [], onC = [];
  let peer = null, up = false, was = false, go = 0, timer = 0, hidAt = 0;
  const box = document.createElement('div'); box.id = 'code';
  const open = () => [...others.values()].some(o => o.c.open), connected = () => up || open();
  const fire = () => { box.hidden = open(); const c = connected(); if (c != was) { was = c; onC.forEach(f => f(c)); } onP.forEach(f => f()); };
  const send = c => { if (c.open) try { c.send({ id: me, p: mine }); } catch {} };
  const drop = id => { const o = others.get(id); if (!o) return; others.delete(id); try { o.c.close(); } catch {} fire(); };
  function wire(c) {
    c.on('open', () => send(c));
    c.on('data', m => {
      if (!m || typeof m.id != 'string' || m.id == me) return; const old = others.get(m.id); if (old && old.c != c) try { old.c.close(); } catch {}
      if (!old && others.size > 3) return c.close();
      const o = { c, seen: Date.now(), at: old?.at || Date.now(), presence: old?.presence || {} }; others.set(m.id, o);
      if (m.p && typeof m.p == 'object' && JSON.stringify(m.p).length < 6000) { o.presence = m.p; o.at = Date.now(); if (!old || old.c != c) send(c); fire(); }
    });
    c.on('close', () => { for (const [id, o] of others) if (o.c == c) drop(id); });
    c.on('error', () => {});
  }
  function again(ms) { clearTimeout(timer); timer = setTimeout(start, ms ?? 700 + Math.random() * 1500); }
  function start() { // claim the code, or call whoever has it
    clearTimeout(timer); const n = ++go, name = 'maryam-vs-johnnie-' + code; up = false; try { peer?.destroy(); } catch {} others.clear(); fire();
    const live = f => (...a) => { if (n == go) f(...a); }, opt = { debug: 0, ...window.WEBROOM_BROKER };
    const claim = peer = new Peer(name, opt); again(12000);
    claim.on('open', live(() => { clearTimeout(timer); up = true; fire(); }));
    claim.on('connection', live(wire));
    claim.on('disconnected', live(() => { up = false; fire(); if (!open()) again(); }));
    claim.on('error', live(e => {
      if (e.type != 'unavailable-id') { if (!open() && !up) again(2500); return; }
      try { claim.destroy(); } catch {} const call = peer = new Peer(opt); again(9000);
      call.on('open', live(() => { const c = call.connect(name, { reliable: true }); wire(c); c.on('open', live(() => { clearTimeout(timer); fire(); })); c.on('close', live(() => again())); }));
      call.on('error', live(() => { if (!open()) again(); }));
    }));
  }
  setInterval(() => { // a quiet line means the other device has gone
    if (!go) return; const t = Date.now(); let lost = false;
    for (const [id, o] of [...others]) { try { if (o.c.open) o.c.send({ id: me }); } catch {} if (t - o.seen > 8000) { drop(id); lost = true; } }
    if (lost && !up) again(); 
  }, 2000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hidAt = Date.now(); else if (go && hidAt && Date.now() - hidAt > 6000) setTimeout(() => { const t = Date.now(); if (![...others.values()].some(o => t - o.seen < 3000)) start(); }, 3000); });

  // the code, the link and the box for typing a code, under the usual lobby
  const link = () => location.href.split('#')[0] + '#join-' + code;
  const draw = msg => { box.innerHTML = `<p>Game code <b>${code}</b></p><p>${msg || 'Both devices need the same code. The link fills it in for you.'}</p><div class="row"><button class="go" id="cshare">Send the link</button><form class="row"><input id="cin" aria-label="Type the other device's code" placeholder="Code" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false"><button>Join</button></form></div>`; };
  draw(); document.getElementById('lobby').append(box);
  box.onclick = async e => { if (e.target.id != 'cshare') return; const url = link();
    if (navigator.share) try { return await navigator.share({ title: document.title, url }); } catch (x) { if (x.name == 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); draw('Link copied. Paste it into a message.'); } catch { draw(url); } };
  box.onsubmit = e => { e.preventDefault(); const c = clean(document.getElementById('cin').value); if (c.length != 6) return draw('A code has six letters or numbers.'); if (c == code) return draw('That is the code you are already on.'); code = c; store.set(c); history.replaceState(null, '', location.pathname + location.search); draw('Code changed.'); start(); };
  return {
    invited: linked.length == 6, get code() { return code; },
    open: async () => { if (!go) start(); return {
      connected, onConnection: f => { onC.push(f); setTimeout(() => f(connected()), 0); }, onPeers: f => { onP.push(f); setTimeout(f, 0); },
      peers: () => [{ peer: me, sameTab: true, presence: mine, updatedAt: Date.now() }, ...[...others].map(([id, o]) => ({ peer: id, sameTab: false, presence: o.presence, updatedAt: o.at }))],
      presence: async patch => { for (const k in patch) patch[k] === null ? delete mine[k] : mine[k] = JSON.parse(JSON.stringify(patch[k])); others.forEach(o => send(o.c)); setTimeout(fire, 0); } }; },
  };
})();
