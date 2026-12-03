// audio.js — synthetic engine + skid sounds, WebAudio only, no audio files.
// Starts on the first user gesture; silent until then (autoplay policy).
(function (global) {
  "use strict";
  var ctx = null, engineOsc = null, engineGain = null, skidSrc = null, skidGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = "sawtooth";
      engineOsc.frequency.value = 60;
      var lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;
      engineOsc.connect(lp); lp.connect(engineGain); engineGain.connect(ctx.destination);
      engineOsc.start();
      // Skid: looped filtered noise.
      var len = ctx.sampleRate;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = buf; skidSrc.loop = true;
      var bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.frequency.value = 900; bp.Q.value = 1.2;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0.0;
      skidSrc.connect(bp); bp.connect(skidGain); skidGain.connect(ctx.destination);
      skidSrc.start();
      return true;
    } catch (e) { return false; }
  }
  function resume() { if (ensure() && ctx.state === "suspended") ctx.resume(); }
  function setEngine(speedKmh, racing) {
    if (!ctx || !engineGain) return;
    var target = racing ? 0.05 + Math.min(0.10, speedKmh / 2400) : 0.0;
    engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    engineOsc.frequency.setTargetAtTime(55 + speedKmh * 0.9, ctx.currentTime, 0.08);
  }
  function setSkid(amount) {
    if (!ctx || !skidGain) return;
    skidGain.gain.setTargetAtTime(Math.max(0, Math.min(0.12, amount)), ctx.currentTime, 0.05);
  }
  function beep(freq, dur) {
    if (!ensure()) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "square"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  }
  global.MudAudio = { resume: resume, setEngine: setEngine, setSkid: setSkid, beep: beep };
})(window);
