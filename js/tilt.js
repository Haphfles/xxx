/* Tilt steering: turns the way the phone is held into one number, -1 (left edge down) to 1 (right edge down) */
{
  const D = Math.PI / 180, DOE = window.DeviceOrientationEvent, DME = window.DeviceMotionEvent; let zero = null, seen = 0, perms = null, state = 'open';
  // on claude.ai the page has to ask the site first; anywhere else this stays null and the browser decides alone
  const ready = (async () => { try { perms = await window.claude?.use?.('permissions') || null; if (perms) state = await perms.state('motion'); } catch { } })();
  function read(e) {
    if (e.beta == null || e.gamma == null) return; seen = performance.now(); const b = e.beta * D, g = e.gamma * D, a = (screen.orientation?.angle ?? window.orientation ?? 0) * D;
    const x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), sx = x * Math.cos(a) - y * Math.sin(a); // which way is up, seen on the screen
    const roll = Math.asin(clamp(-sx, -1, 1)); if (zero == null) zero = clamp(roll, -.3, .3); Tilt.roll = roll - zero;
  }
  const Tilt = window.Tilt = {
    on: false, roll: 0, ready,
    // false where it can never work, so it is not offered
    get able() { return !!DOE && window.isSecureContext && state !== 'unavailable'; },
    // call from a tap. Gives 'on', 'no' (refused) or 'none' (this phone or browser says nothing)
    async start() {
      try {
        if (window.claude && !perms) await Promise.race([ready, new Promise(r => setTimeout(r, 3000))]);
        if (perms && state !== 'granted') { await perms.request(['motion']); state = await perms.state('motion'); if (state === 'unavailable') return 'none'; if (state === 'denied') return 'no'; }
        for (const E of [DOE, DME]) if (E?.requestPermission && await E.requestPermission() !== 'granted') return 'no';
      } catch { return 'no'; }
      zero = null; seen = 0; removeEventListener('deviceorientation', read); addEventListener('deviceorientation', read); for (let i = 0; i < 15 && !seen; i++) await new Promise(r => setTimeout(r, 100));
      if (!seen) { this.stop(); return 'none'; } this.on = true; return 'on';
    },
    stop() { removeEventListener('deviceorientation', read); this.on = false; this.roll = 0; },
    level() { zero = null; }, // however it is held now counts as straight
    get x() { if (!this.on || performance.now() - seen > 1500) return 0; const r = this.roll, a = Math.abs(r); return a < .07 ? 0 : Math.sign(r) * Math.min(1, (a - .07) / .4); }
  };
}
