// Kurze Klänge (WebAudio) und Sprachausgabe (deutsche Stimme des Geräts).
const Sound = (() => {
  let ac, on = true, voiceOn = true, voice;
  const WAVE = { buch: 'triangle', pixel: 'square', bauhaus: 'sine', neon: 'sawtooth' };

  function unlock() { // muss aus einer Berührung heraus laufen
    try {
      ac ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state !== 'running') ac.resume();
    } catch { /* ohne Ton weiterspielen */ }
  }
  function tone(f, at, len, vol = 0.16, to = f) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(), wave = WAVE[Art.style];
    o.type = wave;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    const v = vol * (wave === 'square' || wave === 'sawtooth' ? 0.4 : 1);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.02);
  }
  const FX = {
    pick: () => tone(420, 0, 0.06, 0.08, 520),
    right: () => { tone(620, 0, 0.1); tone(930, 0.07, 0.16); },
    bonus: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.16)),
    wrong: () => { tone(200, 0, 0.16, 0.2, 130); tone(150, 0.12, 0.22, 0.2, 90); },
    late: () => tone(330, 0, 0.12, 0.1, 250),
    swap: () => { tone(300, 0, 0.07, 0.08, 480); tone(480, 0.06, 0.07, 0.08, 300); },
    tick: () => tone(440, 0, 0.1),
    go: () => tone(880, 0, 0.3),
    miss: () => [392, 330, 262].forEach((f, i) => tone(f, i * 0.12, 0.18)),
    end: () => [523, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.28)),
  };
  function play(name) { if (on && ac && ac.state === 'running') try { FX[name](); } catch { /* egal */ } }

  const synth = window.speechSynthesis;
  function findVoice() { if (synth) voice = synth.getVoices().filter(v => /^de/i.test(v.lang)).sort((a, b) => b.localService - a.localService)[0]; }
  if (synth) { findVoice(); synth.addEventListener?.('voiceschanged', findVoice); }

  let next;
  // Während jemand spricht, wird nur der jeweils neueste Satz vorgemerkt.
  function say(text, size = 1) {
    if (!voiceOn || !synth || !window.SpeechSynthesisUtterance) return;
    if (synth.speaking || synth.pending) { next = [text, size]; return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE'; if (voice) u.voice = voice;
    u.pitch = [1.8, 1.1, 0.5][size]; u.rate = [1.35, 1.25, 1.2][size];
    u.onend = u.onerror = () => { if (next) { const n = next; next = null; say(...n); } };
    synth.speak(u);
  }
  function hush() { next = null; try { synth?.cancel(); } catch { /* egal */ } }

  return { unlock, play, say, hush, set(o) { on = o.sound; voiceOn = o.voice; if (!voiceOn) hush(); } };
})();
