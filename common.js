/* Shared by the TV page and the phone page. */
(function () {
  'use strict';
  var F = window.Game = {};

  // Change this to rename the game everywhere.
  F.TITLE = 'FRIEND MONOPOLY';
  // The mark: a title deed with a house on it. One copy of the drawing per screen (see the pages).
  F.MARK = '<svg viewBox="0 0 100 112" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(-6 50 56)"><rect x="13" y="7" width="74" height="98" rx="7" fill="#03120c"/><rect x="18" y="12" width="64" height="88" rx="3" fill="#fffdf6"/><rect x="22" y="16" width="56" height="21" fill="#e8352b" stroke="#03120c" stroke-width="3"/><path d="M50 43 L73 62 V63 H27 V62 Z" fill="#1a8f45" stroke="#03120c" stroke-width="3" stroke-linejoin="round"/><rect x="33" y="63" width="34" height="24" fill="#2fbd5e" stroke="#03120c" stroke-width="3"/><rect x="45" y="71" width="10" height="16" fill="#ffcc33" stroke="#03120c" stroke-width="2.5"/><path d="M31 94 H69" stroke="#03120c" stroke-width="3" stroke-linecap="round"/></g></svg>';
  F.WORDS = '<span class="words">FRIEND<i>MONOPOLY</i></span>';
  // Shown small on the start screens. Goes up with every change; CHANGELOG.md says what each one was.
  F.VERSION = '1.13';

  F.$ = function (sel, root) { return (root || document).querySelector(sel); };
  F.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  F.money = function (n) { n = Number(n) || 0; return (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US'); };
  F.plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
  F.clock = function (ms) {
    var s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60), h = Math.floor(m / 60);
    s = s % 60; m = m % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;
  };

  // Each player keeps a color for the whole game.
  F.COLORS = [['#ff5a4e', '#c4231a'], ['#ffd23f', '#d69a00'], ['#3d8bff', '#1a4fc4'], ['#3fd47a', '#1b9450'], ['#b26bff', '#7a2fd6'], ['#ff9a3d', '#d0610c'], ['#ff6fb5', '#cc2f7f'], ['#2fd6d0', '#11908b']];

  F.store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* private mode */ } }
  };

  /* ---- live connection with automatic reconnect ---- */
  F.connect = function (opts) {
    var ws = null, timer = null, tries = 0, stopped = false;
    var myBuild = document.documentElement.getAttribute('data-build');
    function freshCheck() {
      if (!myBuild || !window.fetch) return;
      fetch('/version', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (v) {
        if (!/^[0-9a-f]{12}$/.test(v) || v === myBuild) return;
        var last = Number(F.store.get('mon.reloadAt', 0));
        if (Date.now() - last < 30000) return;
        F.store.set('mon.reloadAt', Date.now());
        try { sessionStorage.setItem('mon.auto', '1'); } catch (e) { /* private mode */ }
        location.reload();
      }).catch(function () { /* offline: try again next time */ });
    }
    function open() {
      timer = null;
      if (stopped) return;
      try {
        ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
      } catch (e) { return retry(); }
      var mine = ws;
      mine.onopen = function () {
        tries = 0;
        freshCheck();
        if (opts.onStatus) opts.onStatus(true);
        var h = opts.hello && opts.hello();
        if (h) mine.send(JSON.stringify(h));
      };
      mine.onmessage = function (e) {
        var m; try { m = JSON.parse(e.data); } catch (err) { return; }
        opts.onMessage(m);
      };
      mine.onclose = function () {
        if (ws !== mine) return;
        if (opts.onStatus) opts.onStatus(false);
        retry();
      };
      mine.onerror = function () { try { mine.close(); } catch (e) { /* ignore */ } };
    }
    function retry() {
      if (stopped || timer) return;
      timer = setTimeout(open, Math.min(4000, 300 + 500 * tries++));
    }
    var api = {
      send: function (m) {
        if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; }
        return false;
      },
      stop: function () { stopped = true; if (timer) clearTimeout(timer); try { ws.close(); } catch (e) { /* ignore */ } }
    };
    open();
    setInterval(function () { api.send({ t: 'ping' }); }, 20000);
    setInterval(function () { try { fetch('/health').catch(function () {}); freshCheck(); } catch (e) { /* ignore */ } }, 4 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !stopped && (!ws || ws.readyState > 1)) {
        if (timer) { clearTimeout(timer); timer = null; }
        tries = 0; open();
      }
    });
    return api;
  };

  /* ---- keep the screen awake while the game is open ---- */
  F.stayAwake = function () {
    var lock = null;
    function ask() {
      if (!navigator.wakeLock || document.hidden) return;
      try { navigator.wakeLock.request('screen').then(function (l) { lock = l; }).catch(function () {}); } catch (e) { /* not allowed here */ }
    }
    ask();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) ask(); });
    document.addEventListener('click', function () { if (!lock) ask(); }, { passive: true });
  };

  /* ---- shrink text until it fits ---- */
  F.fit = function (el, min) {
    el.style.fontSize = '';
    var size = parseFloat(getComputedStyle(el).fontSize);
    var floor = min || size * 0.45;
    var guard = 0;
    while (el.scrollWidth > el.clientWidth + 1 && size > floor && guard++ < 60) {
      size -= Math.max(1, size * 0.05);
      el.style.fontSize = size + 'px';
    }
  };

  /* ---- motion helpers ---- */
  var calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  F.motionOK = function () { return !(calm && calm.matches); };
  F.anim = function (el, frames, opts) {
    if (!el || !el.animate || !F.motionOK()) return null;
    try { return el.animate(frames, opts); } catch (e) { return null; }
  };
  F.bump = function (el, scale) {
    return F.anim(el, [{ transform: 'scale(1)' }, { transform: 'scale(' + (scale || 1.2) + ')', offset: 0.4 }, { transform: 'scale(1)' }],
      { duration: 380, easing: 'cubic-bezier(.3, 1.3, .5, 1)' });
  };
  F.shake = function (el) {
    return F.anim(el, [0, -6, 12, -18, 18, -14, 12, -8, 4, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)' }; }), { duration: 480, easing: 'ease-out' });
  };

  /* ---- redraw a block of HTML without throwing away what is already on screen ----
     data-key="..." (or an id) marks an element as "the same one" between redraws.
     data-live means "leave my contents alone": a script is animating them. */
  function keyOf(n) { return n.nodeType === 1 ? (n.getAttribute('data-key') || n.id || null) : null; }
  function morphKids(from, to) {
    var want = {}, cur = from.firstChild, next = to.firstChild, n, k, hit, c, clear;
    function id(x) { var kk = keyOf(x); return kk ? x.nodeName + '|' + kk : null; }
    function drop(x) { if (x === cur) cur = cur.nextSibling; from.removeChild(x); }
    for (n = to.firstChild; n; n = n.nextSibling) if (id(n)) want[id(n)] = 1;
    while (next) {
      n = next; next = next.nextSibling;
      while (cur && id(cur) && !want[id(cur)]) drop(cur);
      k = id(n); hit = null;
      for (c = cur; c; c = c.nextSibling) if (k ? id(c) === k : (!id(c) && c.nodeName === n.nodeName)) { hit = c; break; }
      if (hit && hit !== cur) {
        clear = true;
        for (c = cur; c !== hit; c = c.nextSibling) if (id(c) && want[id(c)]) { clear = false; break; }
        if (clear) while (cur !== hit) drop(cur);
      }
      if (hit) {
        if (hit === cur) cur = cur.nextSibling; else from.insertBefore(hit, cur);
        morphNode(hit, n);
      } else from.insertBefore(n, cur);
    }
    while (cur) drop(cur);
  }
  function morphNode(a, b) {
    if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    var i, at, name;
    for (i = a.attributes.length - 1; i >= 0; i--) {
      name = a.attributes[i].name;
      if (!b.hasAttribute(name) && name.indexOf('data-fx-') !== 0) a.removeAttribute(name);
    }
    for (i = 0; i < b.attributes.length; i++) {
      at = b.attributes[i];
      if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
    }
    if (a.nodeName === 'INPUT' || a.nodeName === 'TEXTAREA' || a.nodeName === 'SELECT') {
      if (document.activeElement !== a) { var v = b.getAttribute('value') || ''; if (a.value !== v) a.value = v; }
      return;
    }
    if (a.hasAttribute('data-live')) return;
    morphKids(a, b);
  }
  F.morph = function (root, html) {
    var t = document.createElement('template');
    t.innerHTML = html;
    morphKids(root, t.content);
  };

  /* ---- count a number up or down ---- */
  F.countTo = function (el, to, ms, fmt) {
    fmt = fmt || F.money;
    var from = el._n == null ? to : el._n;
    el._n = to;
    if (el._raf) cancelAnimationFrame(el._raf);
    if (from === to || !ms || !F.motionOK()) { el.textContent = fmt(to); return; }
    var t0 = performance.now();
    (function step(now) {
      var k = Math.min(1, (now - t0) / ms);
      el.textContent = fmt(Math.round(from + (to - from) * k));
      if (k < 1) el._raf = requestAnimationFrame(step);
    })(t0);
  };

  /* Buttons stay pressed for a beat even on a quick tap, so every tap is felt. */
  F.pressFx = function () {
    var held = null, t0 = 0;
    function release() {
      var b = held; held = null;
      if (b) setTimeout(function () { b.removeAttribute('data-fx-press'); }, Math.max(0, 110 - (performance.now() - t0)));
    }
    document.addEventListener('pointerdown', function (e) {
      var b = e.target.closest ? e.target.closest('button, a.tvbtn, a.link') : null;
      if (!b || b.disabled) return;
      if (held && held !== b) held.removeAttribute('data-fx-press');
      held = b; t0 = performance.now();
      b.setAttribute('data-fx-press', '');
    }, { passive: true });
    ['pointerup', 'pointercancel', 'blur'].forEach(function (ev) { addEventListener(ev, release, { passive: true }); });
    document.addEventListener('touchstart', function () {}, { passive: true });
  };


  /* ---- pieces: an emoji, or a photo the player picked ---- */
  F.pieceHtml = function (p, inline) {
    if (!p) return '';
    if (p.photo) return '<img class="' + (inline ? 'pc-in' : 'pc') + '" src="' + F.esc(p.photo) + '" alt="">';
    return F.esc(p.piece || '');
  };
  // Turns a picked photo into a small square JPEG (centered crop), ready to send.
  F.shrinkPhoto = function (file, size) {
    size = size || 160;
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || 'image/')) return reject(new Error('not an image'));
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth, h = img.naturalHeight, side = Math.min(w, h);
          var c = document.createElement('canvas'); c.width = size; c.height = size;
          var x = c.getContext('2d');
          x.fillStyle = '#fff'; x.fillRect(0, 0, size, size);
          x.imageSmoothingQuality = 'high';
          x.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
          URL.revokeObjectURL(url);
          var q = 0.85, out = c.toDataURL('image/jpeg', q);
          while (out.length > 55000 && q > 0.4) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
          resolve(out);
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('could not read')); };
      img.src = url;
    });
  };

  /* ---- the recap: what everyone was worth, turn by turn ----
     Lines in the players' own colors, each ending at its name. Drawn at w × h; k scales strokes and text. */
  F.worthChart = function (s, w, h, k) {
    var pts = s.game.worth || [], ids = s.game.order.filter(function (id) { return s.players.some(function (p) { return p.id === id; }); });
    if (pts.length < 2) return '';
    var L = 50 * k, R = 104 * k, T = 12 * k, B = 24 * k, max = 1;
    pts.forEach(function (p) { ids.forEach(function (id) { max = Math.max(max, p.by[id] || 0); }); });
    var step = [250, 500, 1000, 2000, 5000, 10000, 20000, 50000].filter(function (v) { return max / v <= 4; })[0] || 100000;
    var top = Math.ceil(max / step) * step, t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    var X = function (t) { return L + (w - L - R) * (t1 > t0 ? (t - t0) / (t1 - t0) : 1); }, Y = function (v) { return h - B - (h - T - B) * v / top; };
    var o = '<svg class="worth" viewBox="0 0 ' + w + ' ' + h + '" data-l="' + L + '" data-r="' + (w - R) + '" role="img" aria-label="Net worth by turn" font-family="Outfit, sans-serif" font-size="' + 12 * k + '" font-weight="600">';
    for (var v = 0; v <= top; v += step) o += '<path d="M' + L + ' ' + Y(v) + ' H' + (w - R) + '" stroke="#ffffff" stroke-opacity="' + (v ? .13 : .4) + '" stroke-width="' + k + '"/><text x="' + (L - 8 * k) + '" y="' + (Y(v) + 4 * k) + '" text-anchor="end" fill="#a9d3bd">' + F.money(v) + '</text>';
    o += '<text x="' + L + '" y="' + (h - 4 * k) + '" fill="#a9d3bd">Turn ' + t0 + '</text><text x="' + (w - R) + '" y="' + (h - 4 * k) + '" text-anchor="end" fill="#a9d3bd">Turn ' + t1 + '</text>';
    var ends = ids.map(function (id) {
      var i = s.players.findIndex(function (p) { return p.id === id; }), p = s.players[i], c = F.COLORS[(p.color != null ? p.color : i) % F.COLORS.length][0], last = pts[pts.length - 1].by[id] || 0;
      o += '<path d="M' + pts.map(function (q) { return X(q.t).toFixed(1) + ' ' + Y(q.by[id] || 0).toFixed(1); }).join('L') + '" fill="none" stroke="' + c + '" stroke-width="' + 2.5 * k + '" stroke-linejoin="round"/><circle cx="' + X(t1) + '" cy="' + Y(last) + '" r="' + 5 * k + '" fill="' + c + '" stroke="#0f3d2a" stroke-width="' + 2 * k + '"/>';
      return { y: Y(last), at: Y(last), p: p };
    }).sort(function (a, b) { return a.y - b.y; });
    // Names that would sit on top of each other are nudged apart, then back up off the bottom.
    var gap = 15 * k, i;
    for (i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + gap);
    for (i = ends.length - 1; i >= 0; i--) ends[i].y = Math.min(ends[i].y, i === ends.length - 1 ? h - B : ends[i + 1].y - gap);
    ends.forEach(function (e) { o += '<text x="' + (w - R + 11 * k) + '" y="' + (e.y + 4 * k) + '" fill="#fff" font-weight="700">' + (e.p.photo ? '' : F.esc(e.p.piece) + ' ') + F.esc(e.p.name.length > 9 ? e.p.name.slice(0, 8) + '…' : e.p.name) + '</text>'; });
    return o + '<path class="at" d="" stroke="#fff" stroke-width="' + k + '" stroke-dasharray="' + 3 * k + ' ' + 3 * k + '"/></svg>';
  };

  /* ---- dialogs styled like the game (instead of the browser's own) ----
     F.dialog({ title, text, buttons: [{ label, kind, value }], input: { placeholder, value, maxlength } })
     resolves with the button's value (and, with an input, { value, text }). */
  F.dialog = function (o) {
    return new Promise(function (resolve) {
      var back = document.createElement('div');
      back.className = 'dlg-back';
      var h = '<div class="dlg" role="dialog">' + (o.title ? '<h2>' + F.esc(o.title) + '</h2>' : '') + (o.text ? '<p>' + F.esc(o.text) + '</p>' : '');
      if (o.input) h += '<input class="dlg-in" maxlength="' + (o.input.maxlength || 40) + '" placeholder="' + F.esc(o.input.placeholder || '') + '" value="' + F.esc(o.input.value || '') + '">';
      h += '<div class="dlg-row">' + (o.buttons || [{ label: 'OK', kind: 'pri', value: true }]).map(function (b, i) { return '<button class="dlg-btn ' + (b.kind || '') + '" data-i="' + i + '">' + F.esc(b.label) + '</button>'; }).join('') + '</div></div>';
      back.innerHTML = h;
      document.body.appendChild(back);
      var inp = back.querySelector('.dlg-in');
      function done(v) { back.classList.add('out'); setTimeout(function () { back.remove(); }, 180); resolve(v); }
      back.addEventListener('click', function (e) {
        var b = e.target.closest('.dlg-btn');
        if (b) { var bt = (o.buttons || [{ value: true }])[Number(b.getAttribute('data-i'))]; done(inp ? { value: bt.value, text: inp.value } : bt.value); }
        else if (e.target === back && !o.input) done(o.cancel === undefined ? false : o.cancel);
      });
      if (inp) { setTimeout(function () { inp.focus(); inp.select(); }, 60); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var pri = (o.buttons || []).findIndex(function (b) { return b.kind === 'pri'; }); done({ value: pri >= 0 ? o.buttons[pri].value : true, text: inp.value }); } }); }
      addEventListener('keydown', function esc(e) { if (e.key === 'Escape' && back.parentNode) { done(o.cancel === undefined ? false : o.cancel); removeEventListener('keydown', esc); } });
    });
  };
  F.confirm = function (title, text, okLabel, danger) {
    return F.dialog({ title: title, text: text, buttons: [{ label: okLabel || 'OK', kind: danger ? 'red' : 'pri', value: true }, { label: 'Cancel', kind: 'ghost', value: false }] });
  };

  /* ---- sound effects, synthesized so there are no audio files to load ---- */
  F.sfx = (function () {
    var ctx = null, muted = false, master = null;
    function ac() {
      if (!ctx) {
        var C = window.AudioContext || window.webkitAudioContext;
        if (C) { ctx = new C(); master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination); }
      }
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function tone(o) {
      var c = ac(); if (!c || muted) return;
      var t = c.currentTime + (o.t || 0), d = o.d || 0.3;
      var osc = c.createOscillator(), g = c.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f, t);
      if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + d);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(o.g || 0.3, t + 0.012);
      if (o.hold) g.gain.setValueAtTime(o.g || 0.3, t + d - 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + d + 0.05);
    }
    function noise(t, d, g, freq) {
      var c = ac(); if (!c || muted) return;
      var n = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, n, c.sampleRate), data = buf.getChannelData(0);
      for (var i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var src = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
      src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq || 2500; f.Q.value = 1.2;
      gn.gain.value = g;
      src.connect(f); f.connect(gn); gn.connect(master);
      src.start(c.currentTime + (t || 0));
    }
    function bell(f, t, g) {
      tone({ f: f, t: t, d: 1.0, g: g }); tone({ f: f * 2, t: t, d: 0.6, g: g * 0.35 }); tone({ f: f * 3.01, t: t, d: 0.3, g: g * 0.15 });
    }
    return {
      unlock: ac,
      ctx: ac,
      mute: function (v) { muted = v; if (master) master.gain.setTargetAtTime(v ? 0 : 1, ctx.currentTime, 0.03); },
      isMuted: function () { return muted; },
      hop: function () { noise(0, 0.03, 0.35, 1800); tone({ f: 700, type: 'triangle', d: 0.04, g: 0.08 }); },   // the token hops a space
      dice: function () { for (var i = 0; i < 6; i++) noise(i * 0.07, 0.04, 0.5, 900 + i * 300); tone({ f: 420, type: 'square', t: 0.42, d: 0.06, g: 0.08 }); },
      cash: function () { tone({ f: 1318, type: 'triangle', d: 0.09, g: 0.16 }); tone({ f: 1760, type: 'triangle', t: 0.07, d: 0.16, g: 0.14 }); bell(2637, 0.14, 0.1); },
      pay: function () { tone({ f: 523, type: 'triangle', d: 0.12, g: 0.14 }); tone({ f: 392, type: 'triangle', t: 0.12, d: 0.26, g: 0.14 }); },
      buy: function () { [523, 659, 784].forEach(function (f, i) { tone({ f: f, type: 'triangle', t: i * 0.08, d: 0.18, g: 0.18 }); }); bell(1568, 0.26, 0.14); },
      build: function () { noise(0, 0.05, 0.6, 1400); tone({ f: 220, type: 'square', t: 0.05, d: 0.08, g: 0.08 }); noise(0.14, 0.05, 0.6, 1600); },
      card: function () { noise(0, 0.12, 0.3, 4000); tone({ f: 880, type: 'sine', t: 0.1, d: 0.3, g: 0.08 }); },
      jail: function () {
        [196, 185, 175, 165].forEach(function (f, i) { tone({ f: f, type: 'sawtooth', t: i * 0.2, d: i === 3 ? 0.9 : 0.22, g: 0.16 }); });
        noise(0.85, 0.08, 0.5, 600);
      },
      free: function () { [392, 523, 659, 784].forEach(function (f, i) { tone({ f: f, type: 'triangle', t: i * 0.08, d: 0.16, g: 0.16 }); }); },
      gavel: function () { noise(0, 0.05, 0.9, 700); tone({ f: 140, type: 'square', d: 0.07, g: 0.14 }); },
      bid: function () { tone({ f: 988, type: 'square', d: 0.05, g: 0.07 }); tone({ f: 1319, type: 'square', t: 0.05, d: 0.08, g: 0.07 }); },
      broke: function () {
        [392, 370, 349, 311].forEach(function (f, i) { tone({ f: f, type: 'sawtooth', t: i * 0.22, d: i === 3 ? 0.8 : 0.24, g: 0.16 }); });
        tone({ f: 120, f2: 50, type: 'triangle', t: 0.66, d: 0.9, g: 0.3 });
      },
      tick: function () { tone({ f: 1000, type: 'square', d: 0.04, g: 0.09 }); },
      join: function () { tone({ f: 660, d: 0.09, g: 0.14 }); tone({ f: 990, t: 0.08, d: 0.2, g: 0.14 }); },
      turn: function () { tone({ f: 880, type: 'sine', d: 0.1, g: 0.1 }); tone({ f: 1108, type: 'sine', t: 0.1, d: 0.22, g: 0.1 }); },
      trade: function () { [659, 784, 659, 784].forEach(function (f, i) { tone({ f: f, type: 'triangle', t: i * 0.09, d: 0.12, g: 0.12 }); }); },
      go: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone({ f: f, type: 'triangle', t: i * 0.07, d: 0.14, g: 0.14 }); }); },
      win: function () {
        [523, 523, 523, 659, 784, 659, 784, 1047].forEach(function (f, i) { tone({ f: f, type: 'triangle', t: i * 0.15, d: i === 7 ? 1.2 : 0.22, g: 0.26 }); });
        [262, 330, 392].forEach(function (f) { tone({ f: f, type: 'sawtooth', t: 1.05, d: 1.2, g: 0.07 }); });
      },
      horn: function () { tone({ f: 330, type: 'sawtooth', d: 0.6, g: 0.18, hold: true }); tone({ f: 415, type: 'sawtooth', d: 0.6, g: 0.14, hold: true }); tone({ f: 494, type: 'sawtooth', t: 0.02, d: 0.58, g: 0.12, hold: true }); },
      whoosh: function () { tone({ f: 220, f2: 880, type: 'sine', d: 0.45, g: 0.08 }); },
      chaching: function () { noise(0, 0.05, 0.5, 5000); bell(2093, 0.05, 0.22); bell(2637, 0.12, 0.2); tone({ f: 1047, type: 'triangle', t: 0.18, d: 0.5, g: 0.12 }); },   // passing GO
      coins: function () { for (var i = 0; i < 5; i++) bell(2500 + Math.random() * 1500, i * 0.06, 0.07); },
      sting: function () { tone({ f: 110, type: 'sawtooth', d: 0.9, g: 0.28, hold: true }); tone({ f: 116, type: 'sawtooth', d: 0.9, g: 0.2, hold: true }); tone({ f: 1760, f2: 220, type: 'square', d: 0.35, g: 0.08 }); },   // a big rent
      hammer: function () { noise(0, 0.04, 0.9, 1200); tone({ f: 180, type: 'square', d: 0.06, g: 0.12 }); noise(0.16, 0.04, 0.9, 1400); tone({ f: 200, type: 'square', t: 0.16, d: 0.06, g: 0.12 }); },
      fanfare: function () {
        [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone({ f: f, type: 'triangle', t: i * 0.09, d: i === 4 ? 1.0 : 0.16, g: 0.24 }); });
        [262, 330, 392, 523].forEach(function (f) { tone({ f: f, type: 'sawtooth', t: 0.36, d: 1.0, g: 0.05 }); });
      },
      doubles: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone({ f: f, type: 'square', t: i * 0.06, d: 0.12, g: 0.09 }); }); },
      clang: function () { tone({ f: 420, type: 'square', d: 0.9, g: 0.16 }); tone({ f: 633, type: 'square', d: 0.6, g: 0.1 }); noise(0, 0.12, 0.9, 900); tone({ f: 70, type: 'triangle', d: 0.5, g: 0.3 }); },   // the cell door
      crash: function () { noise(0, 0.5, 1.2, 400); noise(0.1, 0.4, 0.8, 250); tone({ f: 80, f2: 30, type: 'triangle', d: 1.2, g: 0.4 }); },
      countdown: function () { tone({ f: 880, type: 'square', d: 0.07, g: 0.1 }); },
      going: function () { noise(0, 0.05, 0.7, 700); tone({ f: 160, type: 'square', d: 0.08, g: 0.12 }); },
      ping: function () { tone({ f: 1760, type: 'sine', d: 0.1, g: 0.14 }); tone({ f: 2349, type: 'sine', t: 0.1, d: 0.25, g: 0.12 }); },
      shake: function () { for (var i = 0; i < 4; i++) noise(i * 0.09, 0.05, 0.4, 1500 + i * 200); }
    };
  })();

  /* ---- the board's geometry ----
     A square of `size` pixels. Corners are `c` wide, the nine spaces between them `w` wide.
     Space 0 (GO) is bottom right; the board runs counter-clockwise from there, the way the real one does. */
  F.cells = function (size) {
    var c = Math.round(size * 0.138), w = (size - 2 * c) / 9, out = [];
    for (var i = 0; i < 40; i++) {
      var r;
      if (i === 0) r = { x: size - c, y: size - c, w: c, h: c, side: 'corner', dir: 'bottom' };
      else if (i < 10) r = { x: size - c - i * w, y: size - c, w: w, h: c, side: 'bottom' };
      else if (i === 10) r = { x: 0, y: size - c, w: c, h: c, side: 'corner', dir: 'left' };
      else if (i < 20) r = { x: 0, y: size - c - (i - 10) * w, w: c, h: w, side: 'left' };
      else if (i === 20) r = { x: 0, y: 0, w: c, h: c, side: 'corner', dir: 'top' };
      else if (i < 30) r = { x: c + (i - 21) * w, y: 0, w: w, h: c, side: 'top' };
      else if (i === 30) r = { x: size - c, y: 0, w: c, h: c, side: 'corner', dir: 'right' };
      else r = { x: size - c, y: c + (i - 31) * w, w: c, h: w, side: 'right' };
      r.i = i; r.cx = r.x + r.w / 2; r.cy = r.y + r.h / 2;
      out.push(r);
    }
    return { cells: out, corner: c, w: w, size: size };
  };

  // The HTML for one space, used by the TV board and the phone's small board.
  F.spaceHtml = function (sp, cell, names, opts) {
    var B = window.Boards, G = B.GROUPS, name = names ? names[sp.i] : sp.name, esc = F.esc;
    var h = '<div class="sp ' + sp.t + ' ' + cell.side + (cell.dir ? ' ' + cell.dir : '') + '" data-i="' + sp.i + '" style="left:' + cell.x + 'px;top:' + cell.y + 'px;width:' + cell.w + 'px;height:' + cell.h + 'px">';
    if (sp.t === 'prop') h += '<i class="band" style="background:' + G[sp.g].color + '"></i>';
    var icon = { go: '→', chest: '▣', chance: '?', tax: '◆', rail: '▬', util: '✦', jail: '▦', parking: 'P', gotojail: '✋' }[sp.t] || '';
    if (sp.t !== 'prop') h += '<i class="ic ' + sp.t + '">' + icon + '</i>';
    h += '<b class="nm' + (String(name).split(' ').some(function (w) { return w.length >= 9; }) ? ' long' : '') + '">' + esc(name) + '</b>';
    if (sp.price) h += '<em class="pr">' + F.money(sp.price) + '</em>';
    else if (sp.t === 'tax') h += '<em class="pr">PAY ' + F.money(sp.amount) + '</em>';
    if (opts && opts.owners) h += '<span class="own" data-live></span>';
    return h + '</div>';
  };

  // A property card's rent table, for the phone.
  F.rentRows = function (sp, rails) {
    var G = window.Boards.GROUPS;
    if (sp.t === 'rail') return [['1 owned', '$25'], ['2 owned', '$50'], ['3 owned', '$100'], ['4 owned', '$200']];
    if (sp.t === 'util') return [['1 owned', '4 × dice'], ['2 owned', '10 × dice']];
    var r = sp.rent;
    return [['Rent', F.money(r[0])], ['With the whole ' + G[sp.g].name.toLowerCase() + ' set', F.money(r[0] * 2)], ['1 house', F.money(r[1])], ['2 houses', F.money(r[2])], ['3 houses', F.money(r[3])], ['4 houses', F.money(r[4])], ['Hotel', F.money(r[5])]];
  };
})();

/* ---- Game Night: back to the hub ----
   The same block is at the end of common.js in every game on Game Night, so the way back looks
   and works the same everywhere. On a phone the house button sits in the game's own top bar
   when there is one (GN.dock), otherwise in a corner. On the TV it is a small "Game Night" tab at
   the top that fades out until someone moves the mouse. If this page is in a room, it asks first.
   The only line that differs between games is GN below. */
(function () {
  'use strict';
  var HUB = 'https://friendgamenight.onrender.com/';
  var GN = { phone: 'top-left', tv: 'top-center', dock: '.view.on .bar-l', before: '', cls: '' };
  // phone/tv: top-left, top-center, top-right, bottom-left… for the loose button.
  // dock: selectors (comma = try in order) for a bar on the phone page to sit in; before: put it
  // in front of this child (else first); cls: the game's own small round button class.
  if (window.__gnHome) return;
  window.__gnHome = true;

  // Know whether this page is in a room: any live connection means leaving needs a yes.
  var socks = [];
  var Native = window.WebSocket;
  if (Native) {
    var Wrapped = function (url, protocols) {
      var s = protocols === undefined ? new Native(url) : new Native(url, protocols);
      socks.push(s);
      return s;
    };
    Wrapped.prototype = Native.prototype;
    ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(function (k) { Wrapped[k] = Native[k]; });
    window.WebSocket = Wrapped;
  }
  function inRoom() {
    socks = socks.filter(function (s) { return s.readyState === 0 || s.readyState === 1; });
    return socks.length > 0;
  }

  function start() {
    if (!document.body || document.getElementById('gn-home')) return;
    var tv = /^\/tv(\.html)?\/?$/.test(location.pathname);
    var pos = (tv ? GN.tv : GN.phone) || 'top-left';
    var v = pos.split('-');
    var side = v[1] === 'center' ? 'left:50%;margin-left:-58px' : v[1] + ':calc(10px + env(safe-area-inset-' + v[1] + ',0px))';

    var css = document.createElement('style');
    css.textContent =
      '#gn-home{position:fixed;' + v[0] + ':calc(10px + env(safe-area-inset-' + v[0] + ',0px));' + side + ';' +
      'z-index:45;display:flex;align-items:center;gap:7px;height:36px;min-width:36px;padding:0 9px;box-sizing:border-box;margin:0;' +
      'border:1px solid rgba(255,255,255,.28);border-radius:999px;background:rgba(7,11,36,.62);color:#fff;cursor:pointer;' +
      'font:700 13px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:.01em;-webkit-tap-highlight-color:transparent;' +
      'backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 2px 10px rgba(0,0,0,.3);opacity:.8;transition:opacity .35s,transform .15s}' +
      '#gn-home:hover,#gn-home:focus-visible{opacity:1}#gn-home:active{transform:scale(.94)}' +
      '#gn-home:focus-visible{outline:2px solid #F7C948;outline-offset:2px}' +
      '#gn-home svg{width:18px;height:18px;flex:none;display:block}' +
      '#gn-home span{display:none;white-space:nowrap}' +
      '#gn-home.gn-tv{height:40px;padding:0 14px 0 11px;font-size:15px}#gn-home.gn-tv span{display:inline}' +
      '#gn-home.gn-tv.gn-rest{opacity:0;pointer-events:none}#gn-home.gn-off{display:none}' +
      '#gn-dock{flex:none;cursor:pointer;-webkit-tap-highlight-color:transparent;padding:0;vertical-align:middle}' +
      '#gn-dock.gn-plain{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;margin:0 8px 0 0;border-radius:50%;' +
      'border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:inherit}' +
      '#gn-dock svg{width:1.15em;height:1.15em;display:block;margin:auto}#gn-dock.gn-plain svg{width:17px;height:17px}' +
      '#gn-dock:focus-visible{outline:2px solid #F7C948;outline-offset:2px}' +
      '#gn-sheet{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;' +
      'background:rgba(4,6,20,.72);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);animation:gnIn .18s ease-out;' +
      'font:16px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
      '#gn-sheet .gn-box{width:100%;max-width:340px;background:#0E1542;color:#fff;border:2px solid #2B3784;border-radius:18px;padding:22px 20px 18px;' +
      'text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.55)}' +
      '#gn-sheet h2{margin:0 0 8px;font-size:20px;font-weight:800;color:#fff;letter-spacing:0;text-transform:none}' +
      '#gn-sheet p{margin:0 0 18px;font-size:15px;color:#C9CFF2}' +
      '#gn-sheet button{display:block;width:100%;margin:0 0 10px;padding:13px 16px;border-radius:12px;font-family:inherit;font-size:16px;font-weight:800;line-height:1.2;cursor:pointer;' +
      'letter-spacing:0;text-transform:none;-webkit-tap-highlight-color:transparent}' +
      '#gn-sheet .gn-go{background:#F7C948;color:#070B24;border:0;box-shadow:0 3px 0 #B8901E}' +
      '#gn-sheet .gn-stay{background:transparent;color:#fff;border:1px solid #2B3784;margin:0}' +
      '#gn-sheet button:focus-visible{outline:2px solid #fff;outline-offset:2px}' +
      '@keyframes gnIn{from{opacity:0}to{opacity:1}}' +
      '@media print{#gn-home,#gn-sheet{display:none}}';
    document.head.appendChild(css);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'gn-home';
    if (tv) btn.className = 'gn-tv';
    btn.setAttribute('aria-label', 'Back to Game Night');
    btn.title = 'Back to Game Night to switch games';
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 9.6V20h4.8v-5.6h3.4V20h4.8V9.6"/></svg><span>Game Night</span>';
    document.body.appendChild(btn);

    // On the TV the button rests out of sight and comes back when the mouse moves.
    if (tv) {
      var rest = null;
      var wake = function () {
        btn.classList.remove('gn-rest');
        clearTimeout(rest);
        rest = setTimeout(function () { if (document.activeElement !== btn) btn.classList.add('gn-rest'); }, 4000);
      };
      ['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach(function (e) { window.addEventListener(e, wake, { passive: true }); });
      btn.addEventListener('blur', wake);
      wake();
      clearTimeout(rest);
      rest = setTimeout(function () { btn.classList.add('gn-rest'); }, 8000);
    }

    // Phone: sit in the game's own top bar while one is on screen. Games redraw their bars, so
    // keep putting it back; the loose corner button shows only when there is no bar to sit in.
    var HOUSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 9.6V20h4.8v-5.6h3.4V20h4.8V9.6"/></svg>';
    if (!tv && GN.dock) {
      var dock = document.createElement('button');
      dock.type = 'button';
      dock.id = 'gn-dock';
      dock.className = GN.cls || 'gn-plain';
      dock.setAttribute('aria-label', 'Back to Game Night');
      dock.title = 'Back to Game Night to switch games';
      dock.innerHTML = HOUSE;
      dock.addEventListener('click', press);
      var seen = function (el) { return !!(el && el.offsetParent !== null); };
      var place = function () {
        var sels = GN.dock.split(','), host = null, i, list, j;
        for (i = 0; i < sels.length && !host; i++) {
          list = document.querySelectorAll(sels[i]);
          for (j = 0; j < list.length; j++) if (seen(list[j])) { host = list[j]; break; }
        }
        if (host) {
          var ref = GN.before ? host.querySelector(':scope > ' + GN.before) : host.firstChild;
          if (dock.parentNode !== host || (ref && dock.nextSibling !== ref && ref !== dock)) host.insertBefore(dock, ref || null);
        } else if (dock.parentNode) dock.parentNode.removeChild(dock);
        var on = seen(dock);
        if (btn.classList.contains('gn-off') !== on) btn.classList.toggle('gn-off', on);
      };
      new MutationObserver(place).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
      place();
    }

    function go() {
      try { window.location.replace(HUB); } catch (e) { window.location.href = HUB; }
    }

    function ask() {
      if (document.getElementById('gn-sheet')) return;
      var back = document.activeElement;
      var wrap = document.createElement('div');
      wrap.id = 'gn-sheet';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      wrap.setAttribute('aria-labelledby', 'gn-head');
      wrap.innerHTML = '<div class="gn-box"><h2 id="gn-head">Switch games?</h2><p>' +
        (tv ? 'This screen goes back to Game Night. Anyone still playing loses the big screen for this game.'
            : 'This phone leaves the game and goes back to Game Night. Everyone else keeps playing.') +
        '</p><button type="button" class="gn-go">Back to Game Night</button><button type="button" class="gn-stay">Stay in this game</button></div>';
      function close() {
        document.removeEventListener('keydown', key, true);
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        if (back && back.focus) try { back.focus(); } catch (e) { /* gone */ }
      }
      function key(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
        else if (e.key === 'Tab') {
          var b = wrap.querySelectorAll('button'), first = b[0], last = b[b.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
        e.stopPropagation();
      }
      wrap.querySelector('.gn-go').onclick = go;
      wrap.querySelector('.gn-stay').onclick = close;
      wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
      ['pointerdown', 'touchstart', 'mousedown', 'keyup', 'keypress'].forEach(function (t) {
        wrap.addEventListener(t, function (e) { e.stopPropagation(); });
      });
      document.addEventListener('keydown', key, true);
      document.body.appendChild(wrap);
      wrap.querySelector('.gn-stay').focus();
    }

    function press(e) {
      e.preventDefault();
      e.stopPropagation();
      if (inRoom()) ask(); else go();
    }
    btn.addEventListener('click', press);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

/* ---- Game Night profiles (same block in every game; master copy in the Game-Night repo, profiles/gnp-block.js) ----
   Lets a phone play as a Game Night profile so the game's result is saved to that person's stats.
   - The hub hands the profile over in the address (#gnp=...); it is kept on this phone.
   - Guest is the default. A switch appears wherever the page has <div class="gnp-slot"></div>
     (the join screen). The choice is remembered on this phone.
   - The page adds GNP.token() to its join messages; '' means guest.
   - An input with data-gnp-name gets the profile's name when the player picks their profile. */
(function () {
  'use strict';
  if (window.GNP) return;
  var HUB = 'https://friendgamenight.onrender.com';
  var KEY = 'gn-profile', USE = 'gn-profile-use';
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  function read() {
    try {
      var p = JSON.parse(get(KEY) || 'null');
      return p && /^[0-9a-f]{32,64}$/.test(p.token || '') ? { token: p.token, name: String(p.name || '').slice(0, 16), emoji: String(p.emoji || '🙂').slice(0, 8) } : null;
    } catch (e) { return null; }
  }
  // The hub sends #gnp=<base64 of {"token","name","emoji"}> (or #gnp=out to sign out here).
  (function fromHash() {
    var m = /(?:^#|&)gnp=([^&]*)/.exec(location.hash || '');
    if (!m) return;
    if (m[1] === 'out') { put(KEY, null); put(USE, null); }
    else {
      try {
        var b = m[1].replace(/-/g, '+').replace(/_/g, '/');
        var p = JSON.parse(decodeURIComponent(escape(atob(b))));
        if (p && /^[0-9a-f]{32,64}$/.test(p.token || '')) {
          put(KEY, JSON.stringify({ token: p.token, name: p.name, emoji: p.emoji }));
          if (p.use) put(USE, '1');   // came back from signing in on the hub to play as themselves
        }
      } catch (e) { /* bad link: ignore */ }
    }
    var rest = (location.hash || '').replace(/^#/, '').split('&').filter(function (s) { return !/^gnp=/.test(s); }).join('&');
    try { history.replaceState(history.state, '', location.pathname + location.search + (rest ? '#' + rest : '')); } catch (e) { /* old browser */ }
  })();

  var GNP = window.GNP = {
    profile: read,
    using: function () { return !!read() && get(USE) === '1'; },
    token: function () { var p = read(); return p && get(USE) === '1' ? p.token : ''; },
    use: function (on) { put(USE, on ? '1' : '0'); paint(); },
    signInLink: function () { return HUB + '/#profile=' + encodeURIComponent(location.origin + location.pathname + location.search); }
  };

  var css = '.gnp{margin:12px auto 4px;max-width:340px;text-align:center;font:inherit;font-size:14px;line-height:1.3}' +
    '.gnp-seg{display:flex;gap:0;border-radius:999px;padding:3px;background:rgba(127,127,127,.18);border:1px solid rgba(127,127,127,.35)}' +
    '.gnp-seg button{flex:1;min-width:0;border:0;border-radius:999px;padding:9px 10px;background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.75}' +
    '.gnp-seg button[aria-pressed="true"]{background:rgba(255,255,255,.92);color:#111;opacity:1;box-shadow:0 1px 3px rgba(0,0,0,.25)}' +
    '.gnp-note{margin-top:6px;opacity:.7;font-size:12.5px}.gnp a{color:inherit;opacity:.8;text-decoration:underline;text-underline-offset:2px}';
  function addCss() {
    if (document.getElementById('gnp-css')) return;
    var s = document.createElement('style'); s.id = 'gnp-css'; s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function fill(slot) {
    var p = read(), using = GNP.using(), html;
    if (!p) {
      html = '<div class="gnp-note"><a href="' + esc(GNP.signInLink()) + '">Track your stats with a Game Night profile</a></div>';
    } else {
      html = '<div class="gnp-seg" role="group" aria-label="Play as">' +
        '<button type="button" data-gnp="0" aria-pressed="' + !using + '">Guest</button>' +
        '<button type="button" data-gnp="1" aria-pressed="' + using + '">' + esc(p.emoji + ' ' + p.name) + '</button></div>' +
        '<div class="gnp-note">' + (using ? 'This game will be saved to your stats.' : 'Guest games aren\u2019t saved. Pick your profile to save stats.') + '</div>';
    }
    var key = (p ? p.token.slice(0, 6) + using : 'none');
    if (slot.getAttribute('data-gnp-key') === key) return;
    slot.setAttribute('data-gnp-key', key);
    if (slot.classList) slot.classList.add('gnp');
    slot.innerHTML = html;
    var bs = slot.querySelectorAll('button[data-gnp]');
    for (var i = 0; i < bs.length; i++) bs[i].onclick = function (e) {
      e.preventDefault();
      var on = this.getAttribute('data-gnp') === '1', prof = read();
      GNP.use(on);
      var ins = document.querySelectorAll('input[data-gnp-name]'), input = ins[ins.length - 1];
      if (input && prof) {
        if (on && (!input.value || input.value === input.getAttribute('data-gnp-was'))) { input.value = prof.name.slice(0, input.maxLength > 0 ? input.maxLength : 16); input.setAttribute('data-gnp-was', input.value); try { input.dispatchEvent(new Event('input', { bubbles: true })); } catch (e2) { /* old browser */ } }
      }
    };
  }
  function paint() {
    var slots = document.querySelectorAll('.gnp-slot');
    if (!slots.length) return;
    addCss();
    for (var i = 0; i < slots.length; i++) fill(slots[i]);
  }
  GNP.paint = paint;
  function start() {
    paint();
    if (window.MutationObserver) new MutationObserver(function () { paint(); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === USE) { var s = document.querySelectorAll('.gnp-slot'); for (var i = 0; i < s.length; i++) s[i].removeAttribute('data-gnp-key'); paint(); } });
})();
