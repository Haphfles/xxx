/* Game loop: input, judging, cameras, HUD */
{
  const $ = id => document.getElementById(id), store = { get(k, d) { try { return JSON.parse(localStorage.getItem('swell:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('swell:' + k, JSON.stringify(v)); } catch { } } };
  const start = () => { const H = 1.5 + Math.random() * .9; return [H, lerp(.35, .90, Wave.ss(1, 5, H))]; };
  const opt = Object.assign({ sky: 'golden', stance: 'regular', cam: 0, gfx: 'auto' }, store.get('opt', {})); if (!['auto', 'light', 'sharp'].includes(opt.gfx)) opt.gfx = 'auto'; if (!SKIES[opt.sky]) opt.sky = 'golden';
  const params = new URLSearchParams(location.search), dbg = params.has('debug');
  let swell = new Swell(...start()), surfer = Object.assign(new Surfer(swell), { flow: true }), mode = 'load', time = 40, slow = 1, fade = 0, fadeTo = 1, onBlack = null, white = 0, drops = 0, best = store.get('best', {});
  swell.vary = true; { const [H, h] = start(); swell.set(H, h); surfer.reset(); }
  const cam = { p: [0, 3, -200], t: [0, 1, -220], f: [0, 0, -1], u: [0, 1, 0], fov: .9, yaw: 0, pitch: 0, dir: [1, 0, 0], shake: 0, init: false, tube: 0 }, CAMS = ['Chase', 'Drone', 'Water', 'Nose cam', 'Underwater'];
  const keys = {}, inp = { lean: 0, weight: 0, crouch: false, paddle: 0, pop: false }, touch = { x: 0, y: 0, on: false, btn: false, id: null }; let popEdge = false, usedPad = false;
  let session = { waves: 0, last: 0 }, swap = null, ride = null, doll = null, boardFree = null, hudT = 0, menuT = 0, stroke = 0;

  // ---------- input
  addEventListener('keydown', e => { if ($('help').open) return;
    if (e.metaKey || e.ctrlKey) return; const k = e.code; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k) && mode === 'play') e.preventDefault();
    if (!e.repeat) { if (k === 'Space') popEdge = true; if (mode === 'play') { if (k === 'KeyC') cycleCam(); if (k === 'KeyR') restart(); if (k === 'KeyB' && (surfer.mode === 'swim' || surfer.mode === 'wipe')) surfer.recall = true; if (k === 'Escape' || k === 'KeyP') menu(); if (k === 'KeyM') { Sound.on = !Sound.on; note(Sound.on ? 'Sound on' : 'Sound off'); } if (k === 'KeyH') document.body.classList.toggle('clean'); } else if (mode === 'menu' && k === 'Escape' && ride) resume(); }
    keys[k] = true;
  });
  addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  const cv = $('view'); let drag = null;
  cv.addEventListener('pointerdown', e => { if (mode !== 'play') return; if (e.pointerType === 'touch' && e.clientX < innerWidth * .5) { touch.id = e.pointerId; touch.ox = e.clientX; touch.oy = e.clientY; touch.on = true; $('stick').style.cssText = `left:${e.clientX - 56}px;top:${e.clientY - 56}px;display:block`; } else drag = [e.clientX, e.clientY, e.pointerId]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (touch.on && e.pointerId === touch.id) { touch.x = clamp((e.clientX - touch.ox) / 52, -1, 1); touch.y = clamp((e.clientY - touch.oy) / 52, -1, 1); $('nub').style.transform = `translate(${touch.x * 34}px,${touch.y * 34}px)`; } else if (drag && drag[2] === e.pointerId) { cam.yaw -= (e.clientX - drag[0]) * .005; cam.pitch = clamp(cam.pitch + (e.clientY - drag[1]) * .004, -.5, 1.1); cam.hold = 2; drag[0] = e.clientX; drag[1] = e.clientY; } });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { if (e.pointerId === touch.id) { touch.on = false; touch.x = touch.y = 0; touch.id = null; $('stick').style.display = 'none'; } else drag = null; });
  const pop = $('popb'); pop.addEventListener('pointerdown', e => { e.preventDefault(); touch.btn = true; popEdge = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) pop.addEventListener(n, () => touch.btn = false);
  const sup = $('supb'); sup.addEventListener('pointerdown', e => { e.preventDefault(); touch.sup = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) sup.addEventListener(n, () => touch.sup = false);
  addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
  let padA = false, padY = false, padS = false;
  function readInput() {
    let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), c = !!keys.Space; if (touch.on) { x = touch.x; y = -touch.y; } if (touch.btn) c = true;
    let gp = null; try { gp = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected); } catch { } if (gp) { const dz = v => Math.abs(v) < .14 ? 0 : (v - Math.sign(v) * .14) / .86; const gx = dz(gp.axes[0] || 0), gy = -dz(gp.axes[1] || 0); if (gx || gy || gp.buttons[0]?.pressed) usedPad = true; if (Math.abs(gx) > Math.abs(x)) x = gx; if (Math.abs(gy) > Math.abs(y)) y = gy; const a = gp.buttons[0]?.pressed; if (a) c = true; if (a && !padA) popEdge = true; padA = a; if (gp.buttons[3]?.pressed && !padY) cycleCam(); padY = gp.buttons[3]?.pressed; if (gp.buttons[9]?.pressed && !padS) mode === 'play' ? menu() : go(); padS = gp.buttons[9]?.pressed; const rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0); if (rx || ry) { cam.yaw -= rx * .045; cam.pitch = clamp(cam.pitch + ry * .03, -.5, 1.1); cam.hold = 1; } if (gp.buttons[7]?.value > .3) keys._slow = true; else keys._slow = false; }
    inp.sup = !!(keys.KeyF || touch.sup || gp?.buttons[2]?.pressed); inp.lean = x; inp.weight = y; inp.paddle = Math.max(0, y); inp.crouch = c; inp.pop = popEdge; popEdge = false;
  }

  // ---------- judging
  const newRide = () => ({ pts: 0, tricks: [], turn: 0, sgn: 0, maxY: 0, minY: 1, t: 0, top: 0, tube: 0, tubeT: 0, float: 0, last: {}, combo: 0, comboT: 0, sp: 0, n: 0 });
  function award(name, pts, detail) { const r = ride; r.last[name] = (r.last[name] || 0) + 1; pts *= [1, 1, .75, .55, .4][Math.min(4, r.last[name])] * (1 + .25 * Math.min(5, r.combo)); r.combo++; r.comboT = 4.5; if (r.combo > 1) detail = (detail ? detail + '  ' : '') + 'Combo ×' + r.combo; r.pts += pts; r.tricks.push([name, pts]); trick(name, detail); }
  const score = () => 10 * (1 - Math.exp(-ride.pts / 60));
  function judge(dt, h0) {
    const s = surfer, r = ride; if (s.mode === 'wipe') return; for (const e of s.events) if (e === 'land' && s.air > .32) { const spin = Math.abs(s.airSpin) * 57.3, hop = s.airTop - s.takeH < 1.1 && s.takeY < .5, half = Math.round(Math.max(0, spin - 20) / 180), m = []; let p = hop ? 2.5 : 9 + 10 * s.air;
      if (s.supT > .1) { m.push('Superman'); p += 16 + 20 * s.supT; } if (s.grbT > .1) { m.push('Method grab'); p += 6 + 10 * s.grbT; } if (s.flips) { m.push(s.flips > 1 ? 'Double kickflip' : 'Kickflip'); p += 9 * s.flips; } if (half) { m.push(half * 180 + (m.length ? '' : half > 1 ? ' spin' : ' air reverse')); p += 5 * half; }
      const k = m.length; award(k ? m.join(' + ') : hop ? 'Jump' : s.air > 1.1 ? 'Huge air' : 'Air', p * .5 * (1 + .3 * Math.max(0, k - 1)) * (.7 + .4 * (s.landQ || .5)), s.air.toFixed(1) + ' s'); }
    if (s.mode !== 'stand' || !s.caught) return; r.t += dt; r.top = Math.max(r.top, s.rel); r.pts += dt * .28 * (s.w ? 1 : 0); r.comboT -= dt; if (r.comboT < 0) r.combo = 0;
    const a = Math.atan2(V.dot(V.cross(h0, s.h), s.nT), V.dot(h0, s.h)), sg = Math.sign(a), fast = Math.abs(a) / dt > .75;
    if (fast && (sg === r.sgn || !r.sgn)) { r.sgn = sg; r.turn += Math.abs(a) * 57.3; r.maxY = Math.max(r.maxY, s.Y); r.minY = Math.min(r.minY, s.Y); r.sp += s.rel; r.n++; r.idle = 0; }
    else { r.idle = (r.idle || 0) + dt; if (r.idle > .12 || sg !== r.sgn) { if (r.turn > 58 && s.popT > 1) { const pw = r.sp / r.n / 10, k = Math.min(r.turn, 200) / 100; const f = r.maxY > .82 ? (r.turn > 135 ? ['Layback snap', 11] : ['Off the lip', 9]) : r.maxY > .52 ? (s.a > 5.5 ? (r.turn > 130 ? ['Roundhouse cutback', 10] : ['Cutback', 7]) : ['Snap', 7]) : ['Bottom turn', 2.6]; award(f[0], f[1] * k * pw, ''); } r.turn = 0; r.sgn = 0; r.maxY = 0; r.minY = 1; r.sp = 0; r.n = 0; } }
    if (s.inTube) { r.tube += dt; r.tubeT += dt; if (r.tube > .4) live(r.tube > 2 ? 'Deep in the tube' : 'In the tube', r.tube.toFixed(1) + ' s'); } else if (r.tube > 0) { r.gap = (r.gap || 0) + dt; if (r.gap > .35) { if (r.tube > .5) award('Tube ride', 8 + 11 * r.tube, r.tube.toFixed(1) + ' s'); r.tube = 0; r.gap = 0; } } else r.gap = 0;
    if (s.nose > .5) { r.nose = (r.nose || 0) + dt; r.noseMax = Math.max(r.noseMax || 0, s.nose); if (r.nose > .4) live(r.noseMax > .95 ? 'Hang ten' : 'Hang five', r.nose.toFixed(1) + ' s'); } else if (r.nose > 0) { if (r.nose > .5) award(r.noseMax > .95 ? 'Hang ten' : 'Hang five', 5 + 4 * Math.min(4, r.nose), r.nose.toFixed(1) + ' s'); r.nose = r.noseMax = 0; }
    if (s.w && s.a < .2 && s.a > -3.5 && s.q > -.75 && s.q < -.05 && s.Y > .6) r.float += dt; else { if (r.float > .55) award('Floater', 6 + 5 * r.float, ''); r.float = 0; }
  }

  // ---------- HUD
  let trickT = 0, noteT = 0; const trick = (n, d) => { $('trick').innerHTML = ''; const b = document.createElement('b'), i = document.createElement('span'); b.textContent = n; i.textContent = d || ''; $('trick').append(b, i); $('trick').classList.remove('on'); void $('trick').offsetWidth; $('trick').classList.add('on'); trickT = 2.2; }, live = (n, d) => { const e = $('trick'); if (e.dataset.l !== n) { trick(n, d); e.dataset.l = n; } else if (e.lastChild) e.lastChild.textContent = d; trickT = .8; }, note = t => { $('note').textContent = t; $('note').classList.add('on'); noteT = 2; };
  const hint = t => { if ($('hint').dataset.t !== t) { $('hint').dataset.t = t; $('hint').innerHTML = t; } $('hint').classList.toggle('on', !!t); };
  const K = (k, p, t) => document.body.classList.contains('touch') ? `<kbd>${t}</kbd>` : `<kbd>${usedPad ? p : k}</kbd>`;
  function hud(dt) {
    trickT -= dt; noteT -= dt; if (trickT < 0) { $('trick').classList.remove('on'); $('trick').dataset.l = ''; } if (noteT < 0) $('note').classList.remove('on'); const s = surfer; hudT -= dt; if (hudT > 0) return; hudT = .08; if (mode !== 'play') return;
    $('spd').textContent = Math.round((s.mode === 'prone' ? Math.hypot(s.v[0], s.v[2]) : s.rel) * 3.6); $('pts').textContent = (s.mode === 'stand' || s.mode === 'air' ? score() : session.last).toFixed(1); $('wav').textContent = session.waves; $('stats').classList.toggle('riding', (s.mode === 'stand' && s.caught) || s.mode === 'air');
    let h = '';
    if (s.mode === 'prone') { const eta = (s.P[2] - Wave.bend(s.x) - s.wave.zc - 1.3 * s.wave.H) / swell.c; h = s.canPop ? `${K('Space', 'A', 'Pop')} Pop up!` : eta > 2.4 ? `${s.wave.H.toFixed(1)} m wave in ${Math.ceil(eta)} s. Get ready to paddle` : s.Y > .06 || eta < 2.4 ? `${K('W', 'Stick up', 'Push up')} Paddle hard` : ''; }
    else if (s.mode === 'stand' && !s.caught) { if (s.popT > .8) h = `Too slow to float you. ${K('S', 'Stick down', 'Down')} Lie back down`; }
    else if (s.mode === 'swim') h = `${K('W', 'Stick up', 'Push up')} Swim to your board`;
    else if (s.mode === 'stand' && s.popT < 8 && store.get('rides2', 0) < 6) h = s.popT < 3.2 ? `${K('A', '←', 'Left')}${K('D', '→', 'Right')} Lean onto the rail to turn` : `Hold ${K('Space', 'A', 'Pop')} to bend your knees, let go to jump`;
    else if (s.mode === 'stand' && s.popT < 16 && store.get('rides2', 0) < 10) h = `In the air: ${K('S', 'Stick down', 'Down')} grab ${K('Space', 'A', 'Pop')} kickflip ${K('A', '←', 'Left')}${K('D', '→', 'Right')} spin. Special: ${K('F', 'X', 'Super')} Superman`;
    else if (s.mode === 'stand' && s.w && s.a > 9 && s.popT > 3) h = 'Too far out on the shoulder. Cut back to the curl'; else if (s.mode === 'stand' && s.w && s.a < -4) h = 'Behind the section. Weight forward and race it';
    hint(h);
  }

  // ---------- flow
  function fadeOut(cb) { fadeTo = 0; onBlack = cb; }
  function restart() { if (onBlack) return; fadeOut(() => { surfer.reset(); ride = newRide(); doll = boardFree = swap = null; st.stand = 0; cam.init = false; cam.yaw = cam.pitch = 0; white = 0; }); }
  // one unbroken session: a ride ends, its score shows while you settle back on the board, and the next set is already on its way
  function flow() {
    for (const e of surfer.events) {
      if (e === 'rideEnd') { endRide(false); cam.soft = 0; } else if (e === 'wipe') { endRide(true); }
      else if (e === 'swim') { swap = { S: st.last, t: 0, d: .9 }; doll = null; cam.sw = null; cam.soft = 0; }
      else if (e === 'board') { swap = { S: st.last, t: 0, d: 1.15, up: .3 }; boardFree = null; cam.soft = 0; Sound.splash(.2); }
      else if (e === 'caught') cam.soft = 0; else if (e === 'missed') note('It rolled under you. Another one is coming');
    }
  }
  function endRide(fell) {
    const s = surfer, r = ride; if (r.tube > .5 && !fell) award('Tube ride', 8 + 11 * r.tube, ''); let sc = Math.min(10, score() * (fell ? .82 : 1)); ride = newRide(); const why = fell ? s.wipe.why[0].toUpperCase() + s.wipe.why.slice(1) : '';
    if (r.t < .5) { if (fell) trick(why, ''); return; }
    session.waves++; session.last = sc; store.set('rides2', store.get('rides2', 0) + 1); const old = best.all || 0, top = sc > old; if (top) { best.all = +sc.toFixed(2); store.set('best', best); }
    trick(fell ? why : sc > 8 ? 'Wave of the day' : sc > 5.5 ? 'Great ride' : sc > 3 ? 'Solid wave' : 'Clean exit', `${sc.toFixed(1)} points, ${r.t.toFixed(0)} s${top && old ? '. Your best here' : ''}`); trickT = 3.6;
  }
  const cycleCam = () => { opt.cam = (opt.cam + 1) % CAMS.length; store.set('opt', opt); cam.init = false; cam.yaw = cam.pitch = 0; note(CAMS[opt.cam] + ' view'); };
  function menu() { mode = 'menu'; menuT = 0; document.body.dataset.mode = 'menu'; $('resume').hidden = !ride; hint(''); }
  function resume() { mode = 'play'; document.body.dataset.mode = 'play'; cam.init = false; cv.focus(); }
  function go() { if (onBlack) return; Sound.start(); fadeOut(() => { swell.set(...start()); surfer.reset(); ride = newRide(); doll = boardFree = swap = null; st.stand = 0; session = { waves: 0, last: 0 }; mode = 'play'; document.body.dataset.mode = 'play'; cam.init = false; cam.yaw = cam.pitch = 0; white = 0; cv.focus(); }); }
  $('go').onclick = go; $('resume').onclick = () => { Sound.start(); resume(); }; $('mbtn').onclick = menu; $('cbtn').onclick = () => { cycleCam(); cv.focus(); };
  let skyBusy = false; function build() {
    const paw = (x, y) => `<path d="M${x} ${y + 3.2}c-1.9 0-3 1.3-2.8 2.7.2 1.3 1.6 1.3 2.8 1.3s2.6 0 2.8-1.3c.2-1.4-.9-2.7-2.8-2.7z"/><path d="M${x - 3.2} ${y + 1.9}v.6M${x - 1.2} ${y}v.7M${x + 1.2} ${y}v.7M${x + 3.2} ${y + 1.9}v.6"/>`;
    const ICON = { golden: '<path d="M2.5 17.2c6-.3 13 .2 19-.1M7 17c.2-6.600 9.700-6.700 10 0M12 6.500V4M5.600 9.300 4 7.700M18.300 9.300l1.700-1.700"/>', midday: '<path d="M12.200 7.600c-5.800-.1-6 8.700-.3 8.900 6 .1 6.100-8.800.3-8.900zM12 4.400V2.300M12 21.700v-2.100M4.400 12H2.300M21.700 12h-2.100M6.600 6.600 5.100 5.100M18.900 18.900l-1.500-1.500M17.400 6.600l1.500-1.500M5.100 18.900l1.500-1.500"/>', sunset: '<path d="M2.500 14.200c6-.3 13 .2 19-.1M8 14c.3-5 7.800-5.100 8 0M5.500 17.500c4-.2 9 .1 13-.1M9 20.600c2-.1 4 .1 6 0"/>', storm: '<path d="M7 14.500c-5.200-.2-4.700-6.600-.2-6.500C7.900 3.200 15.300 3.300 16 8c5.700-.4 5.700 6.500.8 6.500M12.800 11.500 10 16h3.600L11 20.800"/>',
      regular: paw(8, 3) + paw(16, 13), goofy: paw(16, 3) + paw(8, 13), auto: '<path d="M4.300 17.500C.8 9.500 6.600 5 12 5c5.600 0 11.200 4.600 7.700 12.500M12 15.500l4-5.200M7 11.600l-.9-.5M12 8.700v-.9"/>', light: '<path d="M4 20.500C8 15 11 12 15.500 8.500M6.500 17c-1.300-6.500 4-13 13.500-13.300C20.300 11.500 15 17.800 6.500 17zM10.500 13l.2-3.700M13 10.800l3.600.2"/>', sharp: '<path d="M7 4.500h10.200L21.500 10 12 20.500 2.500 10zM2.700 10h18.600M9 10l3 10M15 10l-3 10M9 10l2.900-5.300L15 10"/>' };
    const grp = (id, o, key, cb) => { const say = () => $(id).previousElementSibling.lastElementChild.textContent = o[opt[key]]; $(id).replaceChildren(...Object.entries(o).map(([k, n]) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`; b.setAttribute('aria-label', n); b.title = n; b.setAttribute('aria-pressed', opt[key] === k); b.onclick = () => { opt[key] = k; store.set('opt', opt); say();[...$(id).children].forEach(c => c.setAttribute('aria-pressed', c === b)); cb && cb(k); }; return b; })); say(); };
    grp('oSky', Object.fromEntries(Object.entries(SKIES).map(([k, v]) => [k, v.name])), 'sky', k => fadeOut(() => { skyBusy = true; R.setSky(k); R.skyTile = 0; })); grp('oStance', { regular: 'Left paw first', goofy: 'Right paw first' }, 'stance'); grp('oGfx', { auto: 'Automatic', light: 'Lighter, faster', sharp: 'Sharpest' }, 'gfx', () => { if (opt.gfx === 'auto') store.set('mp', GFX.auto); budget(); });
    $('how').onclick = () => $('help').showModal(); $('help').onclick = e => { if (e.target === $('help') || e.target.closest('#shut')) $('help').close(); };
  }

  // ---------- surfer pose
  const st = { crouch: 0, lean: 0, twist: .7, weight: 0, back: 0, tube: 0, air: 0, grab: 0, time: 0, stand: 0, wallSide: 1, goofy: false, paddle: 0, roll: 0 }; const ap = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k));
  const tailS = []; let bones = null, board = null, bodyC = [0, 0, 0];
  function pose(dt) {
    const s = surfer, wantC = s.mode === 'air' ? (s.air < .17 ? -.10 : (s.tl ?? 1) < .30 ? .12 : .92) : clamp(.16 + s.crouch * .86 + Math.abs(s.lean) * .34 + (s.inTube ? .55 : 0) + (s.land || 0) * .8 + (s.mode === 'stand' && !s.caught ? .18 + .10 * Math.sin(time * 3.1) : 0) + clamp(s.gforce - 1.2, 0, 1) * .15, 0, 1); s.land = Math.max(0, (s.land || 0) - dt * 2.5);
    const D = st.dt = Math.min(dt, .033), airb = s.mode === 'air'; Body.spring(st, 'crouch', wantC, airb && s.air < .17 ? 24 : airb ? 13 : 15, airb ? .8 : .62, D); st.crouch = clamp(st.crouch, -.12, 1.08);
    // legs soak up chop: quick changes in load fold and stretch him around the pose he is holding
    st.gl = ap(st.gl ?? 1, s.gforce, 2, dt); if (s.mode === 'stand') st.crouch_v = clamp((st.crouch_v || 0) + clamp(s.gforce - st.gl, -1, 1) * 9 * D, -9, 9);
    Body.spring(st, 'lean', s.mode === 'stand' ? clamp(s.lean * .8 - s.turn * .12, -1.15, 1.15) : airb ? -clamp(s.lean, -1, 1) * .25 : 0, 10, .68, D); Body.spring(st, 'arms', airb ? (s.air < .28 ? 1 : (s.tl ?? 1) < .3 ? .75 : .38) : -.45 * (s.land || 0) - .22 * s.crouch, 13, .6, D); Body.spring(st, 'fold', airb && s.air > .2 && (s.tl ?? 1) > .3 ? .18 : .30 * (s.land || 0), 12, .7, D); Body.spring(st, 'tip', airb ? (s.air < .30 ? -.34 : (s.tl ?? 1) < .35 ? .10 : -.04) : 0, 11, .7, D); st.wobble = ap(st.wobble || 0, clamp((s.wob || 0) / 2 + (s.mode === 'stand' && !s.caught ? .9 : 0), 0, 1), 5, dt); st.twist = ap(st.twist, clamp(.75 + (opt.stance === 'goofy' ? 1 : -1) * s.turn * -.22, .1, 1.5), 7, dt); st.weight = ap(st.weight, s.weight, 7, dt); st.back = Math.max(0, -st.weight); st.tube = ap(st.tube, s.inTube ? 1 : 0, 6, dt); st.air = ap(st.air, s.mode === 'air' ? 1 : 0, 9, dt); st.grab = s.mode === 'air' ? s.grb || 0 : ap(st.grab, 0, 8, dt); st.nose = s.mode === 'stand' ? s.nose || 0 : ap(st.nose || 0, 0, 10, dt); st.time = time; st.goofy = opt.stance === 'goofy'; st.wallSide = s.h[0] > 0 ? 1 : -1; st.paddle = ap(st.paddle, s.mode === 'prone' || s.mode === 'swim' ? s.paddle : 0, 5, dt); stroke = s.stroke || 0; st.stroke = stroke; st.stand = s.mode === 'prone' ? ap(st.stand, 0, 4.5, dt) : s.mode === 'stand' ? clamp(s.popT / Body.POP, 0, 1) : 1;
    if (s.mode === 'swim') { // the board drifts loose while he swims after it
      const f = st.frame = { X: V.cross(s.n, s.h), Y: [0, 1, 0], Z: s.h, O: V.add(s.P, [0, 1, 0], -.02) }, b = boardFree || (boardFree = { ...board }), g = Wave.heightAt(swell.waves, b.O[0], b.O[2]), e = 1 - Math.exp(-dt * (s.recall ? 9 : 3)), y = V.norm([.05 * Math.sin(time * 1.7), 1, .06 * Math.sin(time * 1.3 + 1)]); f.X = V.norm(V.cross([0, 1, 0], s.h));
      b.O = [lerp(b.O[0], s.bd[0], e), lerp(b.O[1], g.y + .02 + .02 * Math.sin(time * 2.1), 1 - Math.exp(-dt * 9)), lerp(b.O[2], s.bd[1], e)]; b.Y = V.norm(V.mix(b.Y, y, e)); b.Z = V.norm(V.mix(b.Z, s.bh, e)); b.Z = V.norm(V.add(b.Z, b.Y, -V.dot(b.Z, b.Y))); b.X = V.cross(b.Y, b.Z); s.bh = V.norm([b.Z[0], 0, b.Z[2]]); board = b; st.stand = 0; set(eased(Body.xform(Body.swim(st), f.X, f.Y, f.Z, f.O), dt), b); return;
    }
    if (s.mode === 'wipe') {
      if (!doll) { doll = new Body.Ragdoll(st.last, V.mul(s.wipe.v, .8)); boardFree = { ...board, spin: (Math.random() - .5) * 9, t: 0, v: [s.wipe.v[0] * .7, 3, s.wipe.v[2] * .9] }; Sound.splash(1); R.burst = 1; }
      const wy = p => Wave.heightAt(swell.waves, p[0], p[2]).y - .12; const wv = wy(doll.p.P); for (let i = 0; i < 1 + (dt > .02 ? 1 : 0); i++) doll.step(p => Math.abs(p[0] - doll.p.P[0]) < .7 ? wv : wy(p), [s.v[0] * .5, 0, s.wipe.t < 1.4 ? swell.c * .6 : swell.c * .05]); const S = doll.pose(), b = boardFree; b.t += dt; b.v[1] -= 9.8 * dt; b.O = V.add(b.O, b.v, dt); const y = wy(b.O) + .16; if (b.O[1] < y) { b.O[1] = lerp(b.O[1], y, .3); b.v = [b.v[0] * .96, Math.max(b.v[1], 0), lerp(b.v[2], b.t < 1.4 ? swell.c * .7 : 0, .04)]; b.spin *= .97; } const q = b.spin * dt; b.Z = V.rot(b.Z, [.3, .9, .2], q); b.Y = V.norm(V.mix(V.rot(b.Y, [.3, .9, .2], q), [0, 1, 0], dt * .8)); b.Z = V.norm(V.add(b.Z, b.Y, -V.dot(b.Z, b.Y))); b.X = V.cross(b.Y, b.Z); board = b; st.last = S; s.bd = [b.O[0], b.O[2]]; s.bh = V.norm([b.Z[0], 0, b.Z[2] + .001]); s.swimAt = [S.P[0], S.P[2]]; set(S, b); return;
    }
    const gg = opt.stance === 'goofy' ? -1 : 1, su = s.mode === 'air' ? s.sup * s.sup * (3 - 2 * s.sup) : 0, fl = s.mode === 'air' ? s.flipA || 0 : 0, roll = st.lean * .62 - .5 * gg * st.grab, n = V.rot(s.n, s.h, roll), Z0 = V.norm(V.add(s.h, n, -V.dot(s.h, n))), X0 = V.cross(n, Z0), pit = .085 * st.weight - .05 * clamp(s.rel / 10, 0, 1) * (s.mode === 'stand' ? 1 : .3) + (st.tip || 0) * (1 - su), Z = V.rot(Z0, X0, pit), Y = V.rot(n, X0, pit), X = X0, O = V.add(V.add(s.P, s.n, .015 + .03 * Math.abs(st.lean) + (s.lift || 0) - (s.mode === 'stand' ? s.sink || 0 : 0)), Z, .62 * su);
    let up = V.norm(V.mix(s.n, [0, 1, 0], s.mode === 'air' ? .25 : .52)); up = V.rot(up, s.h, st.lean * .55); const uL = V.norm([V.dot(up, X), Math.max(.25, V.dot(up, Y)), V.dot(up, Z) * .55]); let S; const k = st.stand; if (k > .995) S = Body.stance(st, uL); else if (s.mode === 'stand') S = Body.popup(st, uL, s.popT); else { const e = k * k * (3 - 2 * k); S = e < .003 ? Body.prone(st) : Body.fix(Body.mixS(Body.prone(st), Body.stance(st, uL), e)); } if (su > 0) S = Body.fix(Body.mixS(S, Body.superman(st), su)); const tuck = fl ? Math.sin(fl / 2) : 0; if (tuck) S = Body.xform(S, [1, 0, 0], [0, 1, 0], [0, 0, 1], [0, .30 * tuck, 0]);
    const W = eased(Body.xform(S, X, Y, Z, O), dt); st.frame = { X, Y, Z, O }; board = fl ? { X: V.rot(X, Z, fl * gg), Y: V.rot(Y, Z, fl * gg), Z, O: V.add(O, V.sub(Y, V.rot(Y, Z, fl * gg)), .05) } : st.frame; set(W, board);
  }
  // body moves continuously between tumbling, swimming and lying on the board
  function eased(W, dt) { if (swap) { swap.t += dt; const u = Math.min(1, swap.t / swap.d), e = u * u * (3 - 2 * u); if (u < 1) { W = Body.fix(Body.mixS(swap.S, W, e)); if (swap.up) W = Body.xform(W, [1, 0, 0], [0, 1, 0], [0, 0, 1], [0, swap.up * Math.sin(u * Math.PI), 0]); } else swap = null; } st.last = W; return W; }
  function set(S, b) { const m = Body.toBones(S), paws = m.splice(13); m.push(M4.basis(b.X, b.Y, b.Z, b.O), M4.basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]), ...Body.tailBones(tailS, m[0], st.dt || .016, st), ...paws); bones = new Float32Array(24 * 16); m.forEach((q, i) => bones.set(q, i * 16)); bodyC = S.P; }

  // ---------- cameras
  function camera(dt, real) {
    const s = surfer, P = s.P, H = swell.H; cam.hold = Math.max(0, (cam.hold || 0) - real); if (!cam.hold && !drag) { cam.yaw *= Math.exp(-real * 2.2); cam.pitch *= Math.exp(-real * 2.2); }
    const c0 = opt.cam, wait = s.mode === 'prone' || s.mode === 'stand' && !s.caught; /* keep the incoming wave in view until he is riding it */ let want, look, fov = .92, k = 5.5, up = [0, 1, 0];
    if (mode === 'menu' || mode === 'load') { // slow film shots along the line-up
      menuT += real; const w = swell.waves.filter(w => w.zc > swell.zBreak + 10 && w.zc < -95).sort((a, b) => a.zc - b.zc)[0] || swell.waves[1], sh = Math.floor(menuT / 16) % 3, u = menuT % 16 / 16, R_ = Math.max(w.Rr, 0);
      const x = w.x0 + R_, z = w.zc + Wave.bend(x); if (sh === 0) { want = [x + 26 + 6 * u, 1.6 + H * .55, z + 9 + H * 2.2]; look = [x - 2, H * .55, z + H * .2]; fov = .70; } else if (sh === 1) { want = [x + 46 - 8 * u, 9 + H * 1.6, z - 34]; look = [x - 14, 2, z + 26]; fov = .85; } else { want = [x + 34, 1.3 + H * .3, z + 22 + H * 2]; look = [x + 1, H * .5, z]; fov = .5; }
      if (cam.shot !== sh || cam.w !== w.id) { cam.shot = sh; cam.w = w.id; cam.init = false; } k = 3;
    } else {
      const vx = wait ? 0 : s.v[0], line = V.norm([vx * 1.0 + s.dir * .01, 0, wait ? 1 : clamp(s.v[2], -2, 8) * .42]); if (s.mode !== 'wipe') cam.dir = V.norm(V.mix(cam.dir, line, 1 - Math.exp(-dt * (wait ? 3 : 1.9)))); let d = cam.dir; cam.tube = ap(cam.tube, s.barrel, 3, dt); const c = opt.cam;
      if (s.mode === 'swim' && c !== 1) { cam.sw = V.norm(V.mix(cam.sw || s.h, s.h, 1 - Math.exp(-dt * 1.2))); const b = V.rot(cam.sw, [0, 1, 0], cam.yaw + .35), m = V.mix(P, board.O, .4); want = [P[0] - b[0] * 5.2, P[1] + 1.9 + cam.pitch * 5, P[2] - b[2] * 5.2]; look = [m[0], P[1] + .35, m[2]]; k = 2.6; fov = .92; }
      else if (wait && c !== 1) { const a = 2.45 + cam.yaw, r = 6.2; want = [P[0] + Math.sin(a) * r * -s.dir, P[1] + 1.55 + cam.pitch * 5, P[2] - Math.cos(a) * r * .9]; look = [P[0] + s.dir * .8, P[1] + .75, P[2] - 3.2]; k = 4; fov = .95; }
      else if (c === 0) { const r = 5.6 + .45 * H; const b = V.rot(V.norm([d[0], 0, d[2] * .55]), [0, 1, 0], cam.yaw); want = [P[0] - b[0] * r, Math.max(P[1], .3 * H) + 1.25 + .22 * H + cam.pitch * 5, P[2] - b[2] * r * .35 + 3.0 + .72 * H]; const tb = cam.tube; look = V.add([P[0], P[1] + .85, P[2] - .5], [d[0], 0, 0], 2.6); fov = .98 + clamp(s.rel - 9, 0, 9) * .014; k = 7;
        cam.tT = s.inTube ? Math.max(0, cam.tT || 0) + dt : Math.min(0, cam.tT || 0) - dt; const bx = P[0] - s.dir * Math.min(2.3, .9 * (s.w ? s.w.H : 1) + .5), cv_ = s.w ? Wave.cavity(s.w, bx) : null; let nT = cam.inT; if (!nT && cam.tT > .2) nT = cv_ ? 1 : 2; else if (nT === 1 && !cv_) nT = 2; if (nT && (cam.tT < -.3 || s.mode !== 'stand')) nT = 0; if (nT !== cam.inT) { cam.inT = nT; cam.init = false; }
        if (cam.inT === 2) { want = [P[0] + s.dir * (4.6 + .5 * H), P[1] + .9 + .12 * H, P[2] + 1.9 + .5 * H]; look = [P[0] - s.dir * .6, P[1] + .75, P[2]]; fov = .85; k = 9; } // from the shoulder, looking back into the barrel
        else if (cam.inT) { want = [bx, cv_.y, cv_.z]; look = [P[0] + s.dir * 4, cv_.h * .40, cv_.z + s.w.H * .22]; fov = 1.2; k = 14; } }
      else if (c === 1) { const a = .55 + cam.yaw; want = [P[0] - s.dir * Math.sin(a) * 15, P[1] + 8.5 + H + cam.pitch * 10, P[2] - Math.cos(a) * (15 + 1.2 * H)]; look = [P[0] + s.dir * 5, P[1], P[2] + 7]; fov = .95; k = 3; }
      else if (c === 2) { const a = cam.yaw; want = [P[0] + s.dir * (9.5 * Math.cos(a)) , 1.1 + .25 * H + cam.pitch * 5, P[2] + 6.5 + 1.7 * H + Math.sin(a) * 5]; look = [P[0] - s.dir * .5, P[1] + .5, P[2] - .5]; fov = .62; k = 6; }
      else { const b = board; want = V.add(V.add(b.O, b.Z, 1.28), b.Y, .42 + cam.pitch * .4); look = V.add(V.add(b.O, b.Z, -.3), V.mix(b.Y, [0, 1, 0], .5), .80); fov = 1.42; k = 60; up = V.norm(V.mix(b.Y, [0, 1, 0], .6)); }
    }
    // going under: on purpose with the underwater view, or for a moment while he tumbles in a fall
    const dive = mode === 'play' && (c0 === 4 || c0 === 0 && s.mode === 'wipe' && s.wipe.t > .45), floor = (x, z) => { const d = z - Wave.shoreZ(x); return -4.3 * (1 - Math.exp(Math.min(0, d * .05) / 4.3)); }; if (dive !== !!cam.dive) { cam.dive = dive; cam.init = false; if (!dive) drops = .9; }
    if (dive) { const b = s.mode === 'wipe' ? bodyC : P, w = s.mode === 'wipe', ride_ = s.mode === 'stand' && s.caught, a = (w ? .8 + s.wipe.t * .30 : ride_ ? .55 * s.dir : .7 + time * .05) + cam.yaw, q = w ? 4 : ride_ ? 4 : 5; want = [b[0] + Math.sin(a) * q * (ride_ ? 1.5 : 1), 0, b[2] + Math.cos(a) * q]; want[1] = Math.min(-.5, Math.max(floor(want[0], want[2]) + 1.5, -1.9 + cam.pitch * 4)); look = [b[0], clamp(b[1], -1, w ? .1 : .8) - (ride_ || w ? .3 : .75), b[2]]; fov = 1.12; k = 6; up = [0, 1, 0]; }
    if (mode === 'play' && !dive && c0 !== 1 && (s.mode === 'swim' || wait)) { // circle around him to the new view instead of cutting through
      const ox = want[0] - P[0], oz = want[2] - P[2], az = Math.atan2(ox, oz), r = Math.hypot(ox, oz); if (cam.az == null || !cam.init) { const p = cam.init ? cam.p : want; cam.az = Math.atan2(p[0] - P[0], p[2] - P[2]); cam.rv = 0; }
      const d = Math.atan2(Math.sin(az - cam.az), Math.cos(az - cam.az)); cam.rv = ap(cam.rv, clamp(d * 1.8, -1.15, 1.15), 3, real); cam.az += cam.rv * real; want = [P[0] + Math.sin(cam.az) * r, want[1], P[2] + Math.cos(cam.az) * r]; const al = Math.max(0, Math.cos(d)) ** 2; look = [lerp(P[0], look[0], al), look[1], lerp(P[2], look[2], al)];
    } else cam.az = null;
    if (!cam.init) { cam.p = [...want]; cam.t = [...look]; cam.pv = null; cam.fov = fov; cam.u = up; cam.init = true; } // follow in the wave's moving frame so lag stays small
    const vf = mode === 'menu' ? [0, 0, swell.c * dt] : surfer.mode === 'wipe' ? [0, 0, 0] : V.mul(!wait ? s.v : [0, 0, s.v[2]], dt); const vv = [vf[0], 0, vf[2]]; cam.soft = Math.min(1, (cam.soft ?? 1) + real / 1.8); k *= .22 + .78 * cam.soft ** 2; const e = 1 - Math.exp(-real * k), e2 = 1 - Math.exp(-real * k * 1.5); cam.p = V.mix(V.add(cam.p, vv), want, e); cam.t = V.mix(V.add(cam.t, vv), look, e2); cam.fov = ap(cam.fov, innerWidth < innerHeight ? fov * 1.25 : fov, 3, real); cam.u = V.norm(V.mix(cam.u, up, e));
    const g = Wave.heightAt(swell.waves, cam.p[0], cam.p[2]), inTube = opt.cam === 0 && cam.inT === 1 || opt.cam === 3 || dive; if (!inTube) { const wp = mode === 'play' && s.mode === 'wipe' && opt.cam === 0, mn = g.y + (wp ? 2.6 : .55); if (cam.p[1] < mn) cam.p[1] = lerp(cam.p[1], mn, wp ? .12 : .35); if (g.w && g.y > cam.p[1] - .3) cam.p[1] = g.y + .3; if (wp) cam.p[1] = Math.max(cam.p[1], g.y + 1.1); } cam.p[1] = dive ? Math.min(cam.p[1], -.45) : Math.max(cam.p[1], .4);
    if (!dive && g.y > cam.p[1] - .75 && mode === 'play' && surfer.a < 1) drops = Math.min(.8, drops + real * .5);
    const lp = Coast.height(cam.p[0], cam.p[2] - Wave.shoreZ(cam.p[0])) + (dive ? .55 : 1.2); if (cam.p[1] < lp) cam.p[1] = lp;
    const near = s.w && mode === 'play' && s.mode !== 'prone' ? clamp(1 - Math.abs(s.a) / 5, 0, 1) : 0, sh = (near * .012 * Math.min(2, H / 2) + (white > .05 ? .05 : 0)); const f = V.norm(V.sub(cam.t, cam.p)); cam.f = V.norm(V.add(f, [Math.sin(time * 13.1) * sh * .5, Math.sin(time * 17.3 + 1) * sh * .5, Math.sin(time * 11.7 + 2) * sh * .5])); cam.under = Wave.under(swell.waves, cam.p[0], cam.p[1], cam.p[2]);
  }

  // ---------- frame
  let last = 0, acc = 0, ft = 16, slowN = 0, fastN = 0, boot = 0;
  function tick(dt, real) {
    readInput(); if (keys.ShiftLeft || keys.ShiftRight || keys._slow) slow = ap(slow, .28, 8, real); else slow = ap(slow, 1, 6, real); if (mode !== 'play') slow = 1; dt *= slow; time += dt;
    const h0 = [...surfer.h], sub = Math.max(1, Math.ceil(dt / (1 / 120))); if (mode === 'play') { const pop = inp.pop; for (let i = 0; i < sub; i++) { inp.pop = pop && i === 0; if (api.bot) api.bot(surfer, inp, swell); const hh = [...surfer.h]; surfer.step(dt / sub, inp); swell.near = surfer.caught ? null : surfer.wave; swell.step(dt / sub); judge(dt / sub, hh); if (surfer.events.includes('land')) { R.burst = Math.min(.8, surfer.air * .4); Sound.splash(.35); } flow(); } }
    else swell.step(dt); War.update(dt, cam.p || [0, 2, -100], mode === 'menu' && !ride); pose(dt); camera(dt, real); hud(real);
    if (surfer.mode === 'wipe' && mode === 'play') { const t = surfer.wipe.t; white = Math.max(white * Math.exp(-real * 2.4), t < .5 && opt.cam !== 1 ? .0 : 0); drops = Math.max(drops, t < .3 && opt.cam === 0 ? .9 : 0); } drops = Math.max(0, drops - real * .30); R.burst = Math.max(0, R.burst - dt * 5);
    fade = fadeTo >= fade ? Math.min(fadeTo, fade + real * 1.7) : Math.max(fadeTo, fade - real * 3.4); if (fade <= 0 && onBlack) { const f = onBlack; onBlack = null; f(); if (!skyBusy) fadeTo = 1; pose(.016); camera(.016, .016); }
    const s = surfer, o = board, playing = mode === 'play' && s.mode !== 'wipe', side = V.cross(s.h, s.n), sg = -Math.sign(s.turn || .01), tail = V.add(V.add(o.O, o.Z, -.62), o.X, -sg * .16), k = playing && s.mode === 'stand' ? s.spray : 0;
    // each hand breaks the surface in front of the shoulder and leaves a swirl behind it
    let hand = null, plop = 0; if (playing && (s.mode === 'prone' || s.mode === 'swim') && st.paddle > .15) for (const [x, ph] of [[1, 0], [-1, Math.PI]]) { const a = stroke + ph, y = Math.sin(a); if (y < -.12) { const f = st.frame, p = V.add(V.add(f.O, f.X, .28 * x), f.Z, .36 - .23 * Math.cos(a)); plop = Math.max(0, 1 - (-y - .12) * 2.2) * st.paddle; hand = { p: [s.x + p[0] - f.O[0], s.z + p[2] - f.O[2]], k: (.03 + .11 * plop) * st.paddle, P: [p[0], s.P[1] + .04, p[2]], front: Math.cos(a) < 0 }; } }
    // spray leaves the rail away from the turn
    const sv = V.add(V.add(V.mul(s.v, .45), side, -sg * (2.2 + 5.5 * k) * clamp(s.rel / 11, .3, 1.3)), s.n, 1.2 + 3.2 * k); const show = mode === 'play'; const tr = playing ? clamp((s.mode === 'prone' || s.mode === 'swim' ? .07 * st.paddle * clamp(s.rel / 1.6, 0, 1.4) / Math.max(.08, clamp(s.rel / 6, 0, 1)) : .20 + k * .9) * (s.mode === 'air' ? 0 : 1) * clamp(s.rel / 6, 0, 1), 0, 1) : 0;
    const w0 = swell.waves.slice().sort((a, b) => Math.abs(a.zc - cam.p[2]) - Math.abs(b.zc - cam.p[2]))[0], ds = show && s.w ? Math.max(0, s.A) : 40, fx = show ? s.P[0] : cam.t[0];
    Life.update(dt, s.mode === 'stand' ? tail : bodyC, !show ? 0 : s.mode === 'wipe' ? 150 * Math.exp(-s.wipe.t * .5) : s.mode === 'stand' ? 45 : s.mode === 'air' ? 0 : 5 + 22 * st.paddle, s.v);
    // put the nearest waves first so spray is spent where the camera looks
    Sound.update({ muted: mode === 'menu' && !ride, curl: show ? ds : 30, size: clamp(swell.H / 3, .5, 1.6), speed: s.rel, ride: playing && s.mode === 'stand' ? 1 : 0, spray: k, tube: cam.under ? 1 : show ? s.barrel : 0, air: s.mode === 'air' ? 1 : 0, paddle: st.paddle, pan: 0 });
    if (api.skip && (api.sk = (api.sk || 0) + 1) % 4) return;
    R.render({ swell, cam, under: cam.under, wet: s.mode !== 'stand' && s.mode !== 'air', time, dt: api.skip ? dt * 3 : dt, bones: show ? bones : null, bodyC, boardP: show ? o.O : [0, -99, 0], boardF: show ? o.Z : [0, 0, 1], boardU: show ? [s.mode === 'wipe' ? s.x : s.x, s.z] : [cam.t[0], cam.t[2] + 500], wake: { hand, push: playing && (s.mode === 'prone' || s.mode === 'swim') ? .0008 + .0013 * clamp(s.rel / 2.5, 0, 1) : playing && s.mode !== 'air' ? .0045 * clamp(s.rel / 8, .1, 1.3) * (1 + k) : 0, r: .20 + .30 * k, foam: tr, burst: R.burst > .02 ? R.burst : 0 }, spray: hand && plop > .1 ? { p: V.add(hand.P, st.frame.Z, .1), k: (hand.front ? .20 : .10) * plop, v: V.add(V.mul(st.frame.Z, hand.front ? .8 : -.9), [0, 1, 0], 1.1), f: V.mul(st.frame.Z, .25), burst: 0 } : { p: tail, k: clamp(k + (playing && s.mode === 'stand' ? .02 * clamp(s.rel / 10, 0, 1) : 0), 0, 1), v: sv, f: o.Z, burst: R.burst > .3 ? .5 * R.burst : 0 }, focus: show ? s.P : [cam.t[0], 0, cam.t[2]], tint: [.03, .23, .27], tube: show ? s.barrel : 0, fade, white, drops, exp: 1 + .35 * (show ? cam.tube : 0), skyTiles: skyBusy ? 14 : 1 });
    if (skyBusy && ++boot * 28 > 528 * 2 + 56) { skyBusy = false; boot = 0; fadeTo = 1; }
  }
  // graphics budget: megapixels drawn per frame. It only ever steps down by itself, so the picture never pumps
  const GFX = { auto: 1.7, light: .9, sharp: 4 }; let avg = 1 / 60, calm = 0;
  function budget() { R.mp = opt.gfx === 'auto' ? store.get('mp', params.get('q') === 'low' || /Mobi|Android/.test(navigator.userAgent) ? .9 : GFX.auto) : GFX[opt.gfx]; slowN = 0; calm = 0; }
  function frame(now) {
    requestAnimationFrame(frame); if (now - last < 13) return; // 60 a second is plenty: fast displays would double the work
    const gap = (now - last) / 1000, real = Math.min(.1, gap || .016); last = now; if (document.hidden || api.paused) { calm = 0; return; }
    avg += (Math.min(real, .05) - avg) * .08; const even = Math.abs(real - avg) < .006 ? avg : Math.min(real, .05); // steady steps, steady motion
    try { tick(even, even); } catch (e) { fail(e); throw e; }
    ft = ft * .95 + real * 1000 * .05; calm += real; if (skyBusy || mode === 'load' || gap > .25) { calm = 0; ft = Math.min(ft, 17); }
    if (opt.gfx === 'auto' && !api.fixed && calm > 3) { slowN = ft > 20 ? slowN + 1 : Math.max(0, slowN - 2); if (slowN > 60 && R.mp > .7) { R.mp = Math.max(.7, R.mp * .75); store.set('mp', +R.mp.toFixed(2)); slowN = 0; calm = 0; ft = 17; } }
  }
  function fail(e) { $('load').hidden = false; $('load').classList.add('err'); $('ltext').textContent = e.message || String(e); mode = 'dead'; }
  const api = window.SURF = { get surfer() { return surfer; }, get swell() { return swell; }, get ride() { return ride; }, R, cam, opt, inp, keys, go, menu, tick, bot: null, fixed: false, get mode() { return mode; }, get ft() { return ft; } };
  // test rider: paddles, pops and works the face the way a person would
  api.rider = (pol = 'trim') => (s, i, sw) => {
    i.lean = 0; i.weight = 0; i.crouch = false; i.paddle = s.wave.zc - sw.zBreak < -2.6 * sw.c ? 0 : 1; i.pop = s.canPop;
    if (s.mode !== 'stand') { s.ph = 0; return; } if (pol === 'carve' && s.popT > 1) { if (s.ph === 0) { if (s.Y < .22) s.ph = 1; } else if (s.Y > .72) s.ph = 0; i.lean = clamp((s.h[1] - (s.ph ? .45 : -.55)) * 1.6 * s.dir, -1, 1); } if (pol === 'tube' && s.popT > 1) i.weight = s.a > .5 ? -1 : s.a < -.7 ? .9 : 0;
  };
  api.until = (f, max = 60, dt = 1 / 60) => { api.paused = true; api.skip = true; let t = 0; while (t < max && !f(surfer)) { tick(dt, dt); t += dt; } api.skip = false; tick(dt, dt); gl.finish(); return { t: +t.toFixed(1), a: +surfer.a.toFixed(1), Y: +surfer.Y.toFixed(2), mode: surfer.mode, tube: surfer.inTube, tricks: ride && ride.tricks.map(x => x[0]).join(), wipe: surfer.wipe && surfer.wipe.why }; };
  (async () => {
    try {
      budget(); const q = params.get('q') || (/Mobi|Android/.test(navigator.userAgent) ? 'low' : 'high'); R.init(cv, q); let n = 0; for (const m of R.load()) { n++; $('ltext').textContent = m; $('lbar').style.width = Math.min(96, n * 2.9) + '%'; await new Promise(r => setTimeout(r, 0)); }
      build(); R.setSky(opt.sky); skyBusy = true; for (let i = 0; i < 2; i++) { while (!R.skyStep(8)) { gl.flush(); await new Promise(r => setTimeout(r, 0)); } } R.uAmb = R.uAmb || [1, 1, 1]; skyBusy = false; addEventListener('resize', () => R.resize());
      $('load').hidden = true; menu(); last = performance.now(); requestAnimationFrame(frame);
    } catch (e) { console.error(e); fail(e); }
  })();
}
