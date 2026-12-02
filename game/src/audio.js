// Sound, synthesized live with WebAudio — no audio files, no licences.
// A low engine hum that rises with speed, plus a soft skid hiss on the handbrake.
export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let skidGain = null;
  let started = false;

  function start() {
    if (started) return;
    started = true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 55;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      engine.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();

      // Skid: looped white noise through a band-pass, gain driven by handbrake.
      const len = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0.0;
      noise.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      noise.start();
    } catch {
      ctx = null;
    }
  }

  function update(speed, handbrake, racing) {
    if (!ctx || !engine) return;
    const target = racing ? 0.05 : 0.0;
    engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
    engine.frequency.setTargetAtTime(55 + speed * 2.2, ctx.currentTime, 0.1);
    skidGain.gain.setTargetAtTime(handbrake ? 0.05 : 0.0, ctx.currentTime, 0.08);
  }

  return { start, update };
}
