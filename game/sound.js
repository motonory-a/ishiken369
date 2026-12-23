/* 効果音はその場で作る。曲と部員の声は snd/ から流す */
const Snd = (() => {
  let ac, out, music, effects, speech, on = true, tune = 1;
  let levels = { music: 100, effects: 100, speech: 100, focus: false };
  function applyLevels() {
    if (!ac) return;
    music.gain.value = levels.focus ? 0 : .62 * levels.music / 100;
    effects.gain.value = levels.effects / 100;
    speech.gain.value = levels.speech / 100;
  }
  const mtof = m => tune * 440 * Math.pow(2, (m - 69) / 12);
  function init() {
    unlock();
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
      out = ac.createGain(); out.gain.value = on ? 0.55 : 0; out.connect(comp);
      music = ac.createGain(); music.connect(out);
      effects = ac.createGain(); effects.connect(out);
      speech = ac.createGain(); speech.connect(out);
      applyLevels();
      const n = ac.sampleRate; noise = ac.createBuffer(1, n, n); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  let noise;
  function tone(f, t, len, vol, type, to, dst) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(dst || effects); o.start(t); o.stop(t + len + 0.02);
  }
  function hiss(t, len, vol, f, q, type) {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type || 'bandpass'; b.frequency.value = f; b.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b); b.connect(g); g.connect(effects); s.start(t, Math.random() * 0.8, len + 0.02);
  }
  const PENTA = [0, 2, 4, 7, 9]; let lastGem = 0;
  const fx = {
    dig: t => { hiss(t, 0.07, 0.35, 500 + Math.random() * 300, 1.2); tone(120, t, 0.06, 0.25, 'triangle', 70); },
    crack: t => { hiss(t, 0.05, 0.4, 1800, 2); tone(230, t, 0.05, 0.2, 'square', 150); },
    clink: t => { tone(1900, t, 0.09, 0.12, 'square', 1500); tone(2600, t, 0.12, 0.08, 'sine'); },
    gem: (t, i) => { if (t - lastGem < 0.022) t = lastGem + 0.022; if (t > ac.currentTime + 0.4) return; lastGem = t; const k = Math.min(i, 34), m = 72 + PENTA[k % 5] + 12 * Math.floor(k / 12); tone(mtof(m), t, 0.22, 0.2, 'sine'); tone(mtof(m + 12), t, 0.12, 0.09, 'triangle'); },
    blast: t => { hiss(t, 0.5, 0.9, 260, 0.6, 'lowpass'); tone(110, t, 0.4, 0.8, 'sine', 32); },
    fuse: t => hiss(t, 0.24, 0.12, 5200, 3),
    oil: t => { [76, 81, 88].forEach((m, i) => tone(mtof(m), t + i * 0.05, 0.2, 0.18, 'triangle')); },
    hurt: t => { tone(220, t, 0.3, 0.5, 'sawtooth', 60); hiss(t, 0.2, 0.5, 700, 0.7); },
    ready: t => { [84, 88, 91, 96].forEach((m, i) => tone(mtof(m), t + i * 0.06, 0.3, 0.14, 'sine')); },
    skill: t => { tone(200, t, 0.5, 0.35, 'sawtooth', 1400); hiss(t, 0.5, 0.4, 3000, 0.6); tone(70, t + 0.12, 0.5, 0.7, 'sine', 35); },
    fever: t => { for (let i = 0; i < 9; i++) tone(mtof(72 + PENTA[i % 5] + 12 * Math.floor(i / 5)), t + i * 0.045, 0.3, 0.16, 'square'); },
    girl: t => { [67, 72, 76, 79, 84, 88].forEach((m, i) => { tone(mtof(m), t + i * 0.07, 0.6, 0.18, 'triangle'); tone(mtof(m + 12), t + i * 0.07, 0.4, 0.06, 'sine'); }); },
    layer: t => { [60, 67, 72].forEach(m => tone(mtof(m), t, 1.2, 0.13, 'triangle')); },
    land: t => tone(90, t, 0.12, 0.5, 'sine', 45),
    over: t => { [72, 69, 65, 60].forEach((m, i) => tone(mtof(m), t + i * 0.17, 0.5, 0.18, 'triangle')); },
    clear: t => { [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.11, 1.4, 0.16, 'triangle')); },
    tap: t => tone(900, t, 0.05, 0.12, 'sine', 1200),
  };
  // 曲は1曲を3つに分けてある(a=リズム b=メロディ c=きらきら)。同時に鳴らし、場面に合わせて重ねる
  const LEN = 51.891875, MIX = [[.45, .5, 1], [1, 1, .15], [1, 1.05, 1]]; let bufs = null, src = null, want = -1, rate = 1, duck = null;
  function track(i) {
    want = i; if (!ac) return; if (src) { mix(); return; } if (i < 0 || bufs) return;
    bufs = Promise.all(['a', 'b', 'c'].map(k => file(`snd/${k}.mp3`))).then(bs => {
      const t = ac.currentTime + .06; duck = ac.createGain(); duck.connect(music);
      src = bs.map(b => { const g = ac.createGain(), s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .2; s.loopEnd = .2 + LEN; s.playbackRate.value = rate; g.gain.value = 0; s.connect(g); g.connect(duck); s.start(t, .3); return { s, g }; }); mix();
    }).catch(() => { bufs = null; });
  }
  const file = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, ng) => ac.decodeAudioData(b, ok, ng)));
  function mix() { const m = MIX[want] || [0, 0, 0]; src.forEach((x, i) => x.g.gain.setTargetAtTime(m[i], ac.currentTime, .12)); }
  // 部員の声。snd/v0〜v11 に、7つのセリフが3.2秒ごとに入っている。前の声は消してから次を出す。声の間だけ曲を少し下げる
  const vs = {}; let vsrc = null, vid = 0;
  const vload = k => vs[k] || (vs[k] = file(`snd/v${k}.mp3`).catch(() => { delete vs[k]; return null; }));
  function voice(key) {
    const [k, j] = key.split('_');
    if (!ac || !on || ac.state !== 'running') return; const id = ++vid;
    vload(k).then(b => {
      if (!b || id !== vid || !on) return; const t = ac.currentTime, g = ac.createGain(), s = ac.createBufferSource();
      if (vsrc) { vsrc.g.gain.setTargetAtTime(0, t, .02); vsrc.s.stop(t + .12); }
      s.buffer = b; g.gain.value = 1.5; s.connect(g); g.connect(speech); s.start(t, j * 3.2 + .03, 3); vsrc = { s, g }; api.said++;
      if (duck && levels.speech) { duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(.5, t, .03); duck.gain.setTargetAtTime(1, t + (j > 4 ? 1.1 : 1.9), .15); }
    });
  }
  // iPhoneのマナーモードでも鳴るように、「音楽の再生」としてあつかってもらう
  let mute = null;
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    if (mute) { if (mute.paused && on) mute.play().catch(() => {}); return; }
    const n = 8000, v = new DataView(new ArrayBuffer(44 + n)), w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
    mute = new Audio(URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' }))); mute.loop = true; mute.setAttribute('playsinline', ''); if (on) mute.play().catch(() => {});
  }
  const api = {
    said: 0, voice, vload: k => { if (ac) vload(k.split('_')[0]); }, init, get on() { return on; },
    configure(values) { levels = { ...values }; applyLevels(); },
    set(v) { on = v; if (out) out.gain.value = v ? 0.55 : 0; },
    play(k, a) { if (!ac || !on || ac.state !== 'running') return; try { fx[k](ac.currentTime + 0.002, a); } catch (e) {} },
    track, unlock, speed(r) { rate = tune = r; if (src) src.forEach(x => x.s.playbackRate.setValueAtTime(r, ac.currentTime)); },
    sleep(v) { if (!ac) return; if (v) { ac.suspend().catch(() => {}); if (mute) mute.pause(); } else { ac.resume().catch(() => {}); unlock(); } },
    get info() { return { state: ac && ac.state, want, rate, playing: !!src }; },
  };
  return api;
})();
