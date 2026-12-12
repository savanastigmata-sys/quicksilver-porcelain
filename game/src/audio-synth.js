// audio-synth.js — every sound is synthesized live with WebAudio.
// One job: porcelain clinks, silver pours and kiln thuds with zero files.
// The context is created on the first user gesture, as browsers require.
(function () {
  'use strict';
  var QP = (window.QP = window.QP || {});
  var ctx = null;
  var muted = false;

  function ensureContext() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    var ac = ensureContext();
    if (!ac) return;
    var osc = ac.createOscillator();
    var amp = ac.createGain();
    var t = ac.currentTime;
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain || 0.08, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, gain, filterFreq) {
    if (muted) return;
    var ac = ensureContext();
    if (!ac) return;
    var len = Math.floor(ac.sampleRate * dur);
    var buffer = ac.createBuffer(1, len, ac.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ac.createBufferSource();
    src.buffer = buffer;
    var filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 2400;
    var amp = ac.createGain();
    amp.gain.value = gain || 0.12;
    src.connect(filter).connect(amp).connect(ac.destination);
    src.start();
  }

  var SOUNDS = {
    cardPlay: function () { tone(880, 0.09, 'triangle', 0.05, 1320); noiseBurst(0.05, 0.04, 3600); },
    cardDraw: function () { noiseBurst(0.07, 0.05, 1800); },
    hit: function () { noiseBurst(0.12, 0.14, 900); tone(160, 0.14, 'sine', 0.10, 70); },
    crack: function () { noiseBurst(0.08, 0.12, 4200); tone(2100, 0.06, 'triangle', 0.04, 1500); },
    shatter: function () {
      noiseBurst(0.35, 0.20, 3200); noiseBurst(0.22, 0.12, 5200);
      tone(2600, 0.3, 'triangle', 0.06, 900); tone(140, 0.3, 'sine', 0.12, 60);
    },
    gild: function () { tone(660, 0.25, 'sine', 0.07, 990); tone(990, 0.3, 'sine', 0.05, 1480); },
    block: function () { tone(320, 0.12, 'triangle', 0.08, 240); noiseBurst(0.06, 0.05, 1200); },
    hurt: function () { tone(220, 0.2, 'sawtooth', 0.05, 110); noiseBurst(0.15, 0.10, 700); },
    enemyDown: function () { noiseBurst(0.4, 0.16, 2600); tone(520, 0.4, 'triangle', 0.06, 130); },
    victory: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.35, 'triangle', 0.08); }, i * 110); }); },
    defeat: function () { [392, 330, 262, 196].forEach(function (f, i) { setTimeout(function () { tone(f, 0.4, 'sine', 0.08); }, i * 160); }); },
    coin: function () { tone(1568, 0.08, 'square', 0.03); setTimeout(function () { tone(2093, 0.16, 'square', 0.03); }, 60); },
    click: function () { tone(740, 0.05, 'triangle', 0.04); },
    endTurn: function () { tone(440, 0.12, 'triangle', 0.06, 330); },
  };

  QP.playSound = function (name) {
    try { if (SOUNDS[name]) SOUNDS[name](); } catch (e) { /* audio must never break the duel */ }
  };
  QP.setMuted = function (value) { muted = !!value; };
  QP.isMuted = function () { return muted; };
  QP.unlockAudio = function () { ensureContext(); };
})();
