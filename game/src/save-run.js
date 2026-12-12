// save-run.js — run persistence and the seeded random source.
// One job: a run survives a closed tab (localStorage, no network), and a
// seed makes every run's map, drafts and enemies reproducible to share.
(function () {
  'use strict';
  var QP = (window.QP = window.QP || {});
  var SAVE_KEY = 'quicksilver-porcelain-run-v1';
  var SETTINGS_KEY = 'quicksilver-porcelain-settings-v1';

  // Small fast deterministic RNG (mulberry32) seeded per run.
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randomSeed() {
    return Math.floor(Math.random() * 900000) + 100000;
  }

  function saveRun(run) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(run)); } catch (e) { /* private mode: play on */ }
  }

  function loadRun() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function clearRun() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* nothing to clear */ }
  }

  function saveSettings(settings) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
  }

  function loadSettings() {
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? JSON.parse(raw) : { muted: false };
    } catch (e) { return { muted: false }; }
  }

  QP.makeRng = makeRng;
  QP.randomSeed = randomSeed;
  QP.saveRun = saveRun;
  QP.loadRun = loadRun;
  QP.clearRun = clearRun;
  QP.saveSettings = saveSettings;
  QP.loadSettings = loadSettings;
})();
