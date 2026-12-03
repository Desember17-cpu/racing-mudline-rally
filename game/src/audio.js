// Mudline Rally — synthesised WebAudio: engine hum + skid hiss.
// No audio files, no network. Silent until the first key press.
(function (global) {
  'use strict';

  var ctx = null, engineOsc = null, engineGain = null, skidGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      var filt = ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 700;
      engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
      engineOsc.connect(filt); filt.connect(engineGain); engineGain.connect(ctx.destination);
      engineOsc.start();
      var buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      var noise = ctx.createBufferSource();
      noise.buffer = buf; noise.loop = true;
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900;
      skidGain = ctx.createGain(); skidGain.gain.value = 0.0;
      noise.connect(bp); bp.connect(skidGain); skidGain.connect(ctx.destination);
      noise.start();
      return true;
    } catch (err) { return false; }
  }

  function update(kmh, skidding, running) {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    var target = running ? 0.05 + Math.min(0.09, kmh / 2400) : 0.0;
    engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
    engineOsc.frequency.setTargetAtTime(55 + kmh * 0.9, ctx.currentTime, 0.1);
    skidGain.gain.setTargetAtTime(skidding ? 0.05 : 0.0, ctx.currentTime, 0.08);
  }

  global.MUDLINE_AUDIO = { update: update, ensure: ensure };
})(typeof window !== 'undefined' ? window : globalThis);
