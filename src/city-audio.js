// Continuous sound follows the simulation, so it does not need downloaded loops.
export function makeCityAudio(button) {
  let graph, muted = false;
  try { muted = localStorage.getItem("fjall-city-muted") === "true"; } catch {}

  function updateButton() {
    button.textContent = muted ? "Sound off" : "Sound on";
    button.setAttribute("aria-pressed", String(!muted));
  }

  function unlock() {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (muted || !Audio) return;
    try {
      if (!graph) {
        const context = new Audio();
        const master = context.createGain();
        const limit = context.createDynamicsCompressor();
        master.gain.value = .65;
        master.connect(limit).connect(context.destination);

        const engine = context.createGain();
        const lowPass = context.createBiquadFilter();
        lowPass.type = "lowpass";
        engine.gain.value = 0;
        engine.connect(lowPass).connect(master);
        const motor = context.createOscillator();
        const harmonic = context.createOscillator();
        motor.type = "triangle";
        harmonic.type = "sawtooth";
        const mix = context.createGain();
        mix.gain.value = .19;
        motor.connect(engine);
        harmonic.connect(mix).connect(engine);
        motor.start();
        harmonic.start();

        const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        const samples = buffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        const noise = context.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;
        const texture = context.createBiquadFilter();
        texture.type = "bandpass";
        texture.Q.value = .76;
        const wash = context.createGain();
        wash.gain.value = 0;
        noise.connect(texture).connect(wash).connect(master);
        noise.start();

        graph = { context, master, engine, lowPass, motor, harmonic, texture, wash };
      }
      if (!document.hidden && graph.context.state !== "running") graph.context.resume().catch(() => {});
    } catch {}
  }

  function frame(kind, speed = 0, load = 0, slip = 0, rough = false) {
    if (!graph) return;
    const { context, engine, lowPass, motor, harmonic, texture, wash } = graph;
    const now = context.currentTime;
    const ferry = kind === "ferry";
    const moving = Math.abs(speed);
    const revs = ferry ? 32 + moving * 1.5 + load * 8
      : (kind === "touring" ? 48 : 55) + moving * 4.7 + load * 13;
    motor.frequency.setTargetAtTime(revs, now, .095);
    harmonic.frequency.setTargetAtTime(revs * (ferry ? 2 : 2.02), now, .095);
    lowPass.frequency.setTargetAtTime(ferry ? 210 + moving * 12 : 380 + moving * 19, now, .12);
    engine.gain.setTargetAtTime(kind ? .038 + load * .075 + moving * .0012 : 0, now, .085);
    texture.frequency.setTargetAtTime(ferry ? 480 : (rough ? 330 : 490) + slip * (rough ? 990 : 1950), now, .12);
    wash.gain.setTargetAtTime(kind ? (ferry ? moving * .006 : moving * (rough ? .005 : .0018) + slip * .12) : 0, now, .095);
  }

  function cue(kind, { volume = 1, pan = 0 } = {}) {
    if (muted || graph?.context.state !== "running") return;
    const { context, master } = graph;
    const now = context.currentTime;
    const ferry = kind === "ferry", touring = kind === "touring";
    const bump = kind === "bump" || kind === "trunk" || kind === "crash";
    const mix = context.createStereoPanner();
    mix.pan.value = Math.max(-1, Math.min(1, pan));
    mix.connect(master);
    const length = ferry ? .87 : kind === "crash" ? .32 : kind === "driver-honk" ? .46 : bump ? .14 : .23;
    const impactTones = kind === "crash" ? [72,193,437] : kind === "trunk" ? [97,249] : [78,113];
    const tones = ferry ? [127,173,255] : bump ? impactTones : kind==="driver-honk" ? [307,386,612] : touring ? [353,437] : [435,526];
    for (const [index, frequency] of tones.entries()) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = index ? "sine" : "triangle";
      oscillator.frequency.setValueAtTime(frequency, now);
      if (bump) oscillator.frequency.exponentialRampToValueAtTime(frequency * .55, now + length);
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(.0002, volume * (index ? .053 : .11)), now + (ferry ? .09 : .024));
      gain.gain.exponentialRampToValueAtTime(.0001, now + length);
      oscillator.connect(gain).connect(mix);
      oscillator.start(now);
      oscillator.stop(now + length);
      if (index === 0) oscillator.addEventListener("ended", () => mix.disconnect(), { once: true });
    }
  }

  function toggle() {
    muted = !muted;
    try { localStorage.setItem("fjall-city-muted", String(muted)); } catch {}
    if (!muted) unlock();
    if (graph) graph.master.gain.setTargetAtTime(muted ? 0 : .65, graph.context.currentTime, .035);
    updateButton();
  }

  button.addEventListener("click", toggle);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) graph?.context.suspend().catch(() => {});
    else if (graph && !muted) unlock();
  });
  document.addEventListener("pointerdown", unlock, { once: true });
  document.addEventListener("keydown", unlock, { once: true });
  updateButton();
  return { unlock, frame, cue, toggle };
}
