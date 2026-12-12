// render-arena.js — the stage and the figures on it.
// One job: hand-drawn inline SVG art (porcelain ivory, cobalt-indigo,
// crimson wax, liquid silver) for the duelist and every enemy, plus the
// arena backdrop. No image files, no network: the art is code.
(function () {
  'use strict';
  var QP = (window.QP = window.QP || {});

  function crackLines(seed, color) {
    // Deterministic fracture web whose density grows with Crack stacks.
    var paths = [
      'M60 18 L54 44 L66 62 L58 92', 'M54 44 L34 56 L22 84', 'M66 62 L88 74 L96 100',
      'M58 92 L44 118 L52 142', 'M34 56 L14 52', 'M88 74 L108 66',
      'M52 142 L38 164', 'M66 62 L70 96 L84 122', 'M44 118 L24 130',
    ];
    var shown = paths.slice(0, Math.min(paths.length, seed));
    return '<g stroke="' + (color || '#c8102e') + '" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.95">'
      + shown.map(function (d) { return '<path d="' + d + '"/>'; }).join('') + '</g>';
  }

  function heroSvg(crackMood) {
    return '<svg viewBox="0 0 140 190" class="figure-svg" aria-label="The Porcelain Duelist">'
      + '<defs><linearGradient id="silverBlade" x1="0" y1="0" x2="1" y2="1">'
      + '<stop offset="0" stop-color="#f4f7fb"/><stop offset=".5" stop-color="#9fb4c8"/><stop offset="1" stop-color="#e8eef5"/></linearGradient>'
      + '<linearGradient id="ivoryBody" x1="0" y1="0" x2="0" y2="1">'
      + '<stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#e3d5bd"/></linearGradient></defs>'
      // cobalt cloak sweep, wide enough to read as a duelist's mantle
      + '<path d="M44 72 Q2 118 8 184 L66 184 Q50 128 54 90 Z" fill="#1d2a6b"/>'
      + '<path d="M44 72 Q14 118 20 178 L46 178 Q40 124 48 92 Z" fill="#2b3f9e"/>'
      + '<path d="M20 178 Q34 150 30 120" stroke="#c9a227" stroke-width="3" fill="none"/>'
      // porcelain body, duelist coat
      + '<path d="M52 70 L88 70 L96 150 L84 182 L60 182 L46 150 Z" fill="url(#ivoryBody)" stroke="#8a7a5c" stroke-width="2"/>'
      + '<path d="M70 70 L70 182" stroke="#b39b6d" stroke-width="2"/>'
      + '<circle cx="70" cy="92" r="4" fill="#c8102e"/><circle cx="70" cy="112" r="4" fill="#c8102e"/><circle cx="70" cy="132" r="4" fill="#c8102e"/>'
      // sash of liquid silver
      + '<path d="M48 128 Q70 140 94 126 L96 140 Q70 154 46 142 Z" fill="url(#silverBlade)"/>'
      // head: cracked porcelain mask
      + '<ellipse cx="70" cy="42" rx="24" ry="30" fill="url(#ivoryBody)" stroke="#8a7a5c" stroke-width="2"/>'
      + '<path d="M70 12 Q96 20 94 44 Q92 24 70 20 Q48 24 46 44 Q44 20 70 12Z" fill="#1d2a6b"/>'
      + '<ellipse cx="60" cy="42" rx="4.5" ry="6" fill="#14204d"/><ellipse cx="80" cy="42" rx="4.5" ry="6" fill="#14204d"/>'
      + '<path d="M60 60 Q70 65 80 60" stroke="#c8102e" stroke-width="3" fill="none" stroke-linecap="round"/>'
      + '<path d="M84 18 L78 34 L86 46" stroke="#c8102e" stroke-width="2.2" fill="none"/>'
      + '<path d="M52 26 L58 40" stroke="#c8102e" stroke-width="1.8" fill="none"/>'
      // rapier arm raised
      + '<path d="M88 78 Q112 62 118 40" stroke="#e3d5bd" stroke-width="11" fill="none" stroke-linecap="round"/>'
      + '<path d="M118 40 L136 4" stroke="url(#silverBlade)" stroke-width="4" stroke-linecap="round"/>'
      + '<circle cx="118" cy="40" r="7" fill="none" stroke="#c9a227" stroke-width="3"/>'
      + '<path d="M52 80 Q34 96 36 118" stroke="#e3d5bd" stroke-width="11" fill="none" stroke-linecap="round"/>'
      + (crackMood ? crackLines(3, '#7a6a4d') : '')
      + '</svg>';
  }

  var ENEMY_ART = {
    sentinel: function () {
      return '<circle cx="70" cy="86" r="62" fill="none" stroke="#c9a227" stroke-width="5"/>'
        + '<circle cx="70" cy="86" r="46" fill="none" stroke="#9fb4c8" stroke-width="4" stroke-dasharray="10 7"/>'
        + '<circle cx="70" cy="86" r="30" fill="#fffaf0" stroke="#8a7a5c" stroke-width="2"/>'
        + '<ellipse cx="70" cy="86" rx="13" ry="17" fill="#14204d"/><circle cx="70" cy="86" r="5" fill="#c8102e"/>'
        + '<path d="M70 24 L70 148 M8 86 L132 86" stroke="#c9a227" stroke-width="3"/>'
        + '<circle cx="70" cy="24" r="7" fill="#c8102e"/><circle cx="132" cy="86" r="6" fill="#2b3f9e"/><circle cx="8" cy="86" r="6" fill="#2b3f9e"/>'
        + '<path d="M52 146 L44 182 M88 146 L96 182" stroke="#8a7a5c" stroke-width="7" stroke-linecap="round"/>';
    },
    cantor: function () {
      return '<path d="M46 182 L52 92 Q70 78 88 92 L94 182 Z" fill="#7a0e24"/>'
        + '<path d="M52 92 Q70 78 88 92 L90 120 Q70 108 50 120 Z" fill="#c8102e"/>'
        + '<ellipse cx="70" cy="56" rx="22" ry="28" fill="#fffaf0" stroke="#8a7a5c" stroke-width="2"/>'
        + '<ellipse cx="70" cy="66" rx="8" ry="11" fill="#14204d"/>'
        + '<ellipse cx="60" cy="46" rx="4" ry="6" fill="#14204d"/><ellipse cx="80" cy="46" rx="4" ry="6" fill="#14204d"/>'
        + '<path d="M48 34 Q70 14 92 34 L88 22 Q70 8 52 22 Z" fill="#c9a227"/>'
        + '<circle cx="70" cy="126" r="12" fill="#c8102e" stroke="#7a0e24" stroke-width="3"/>'
        + '<path d="M64 126 L70 118 L76 126 L70 134 Z" fill="#fffaf0"/>'
        + '<path d="M50 104 Q28 118 26 142 M90 104 Q112 118 114 142" stroke="#e3d5bd" stroke-width="10" fill="none" stroke-linecap="round"/>';
    },
    hound: function () {
      return '<path d="M24 118 Q30 84 74 80 L108 88 L122 116 L104 128 L96 160 L82 160 L78 132 L48 132 L42 160 L28 160 L30 128 Z" fill="#2440a8" stroke="#14204d" stroke-width="2"/>'
        + '<path d="M96 84 L132 70 L138 92 L112 104 Z" fill="#2b3f9e" stroke="#14204d" stroke-width="2"/>'
        + '<path d="M104 66 L96 44 L116 58 Z M124 66 L128 42 L138 62 Z" fill="#1d2a6b"/>'
        + '<circle cx="122" cy="84" r="5" fill="#ffd75e"/>'
        + '<path d="M126 98 L132 108 L122 106 M114 102 L118 112 L110 108" fill="#fffaf0"/>'
        + '<path d="M26 100 Q6 88 8 62" stroke="#2440a8" stroke-width="9" fill="none" stroke-linecap="round"/>'
        + '<path d="M40 96 Q70 86 100 94" stroke="#e8eef5" stroke-width="4" fill="none" opacity=".7"/>';
    },
    moth: function () {
      return '<ellipse cx="34" cy="76" rx="32" ry="46" fill="#9fb4c8" opacity=".9" transform="rotate(-24 34 76)"/>'
        + '<ellipse cx="106" cy="76" rx="32" ry="46" fill="#c7d5e4" opacity=".9" transform="rotate(24 106 76)"/>'
        + '<circle cx="30" cy="66" r="11" fill="#2b3f9e"/><circle cx="110" cy="66" r="11" fill="#2b3f9e"/>'
        + '<circle cx="30" cy="66" r="5" fill="#c8102e"/><circle cx="110" cy="66" r="5" fill="#c8102e"/>'
        + '<path d="M62 60 Q70 52 78 60 L82 150 Q70 164 58 150 Z" fill="#fffaf0" stroke="#8a7a5c" stroke-width="2"/>'
        + '<ellipse cx="70" cy="46" rx="15" ry="18" fill="#fffaf0" stroke="#8a7a5c" stroke-width="2"/>'
        + '<ellipse cx="64" cy="46" rx="3.5" ry="5" fill="#14204d"/><ellipse cx="76" cy="46" rx="3.5" ry="5" fill="#14204d"/>'
        + '<path d="M62 30 Q48 10 36 8 M78 30 Q92 10 104 8" stroke="#c9a227" stroke-width="3" fill="none"/>';
    },
    warden: function () {
      return '<path d="M34 182 L40 96 Q70 80 100 96 L106 182 Z" fill="#3a2c1c"/>'
        + '<path d="M46 182 L50 110 Q70 100 90 110 L94 182 Z" fill="#ff7a2f"/>'
        + '<path d="M56 182 L60 128 Q70 120 80 128 L84 182 Z" fill="#ffd75e"/>'
        + '<ellipse cx="70" cy="62" rx="26" ry="30" fill="#e3d5bd" stroke="#8a7a5c" stroke-width="2"/>'
        + '<path d="M44 52 Q70 30 96 52 L96 40 Q70 18 44 40 Z" fill="#14204d"/>'
        + '<ellipse cx="59" cy="62" rx="4.5" ry="6" fill="#c8102e"/><ellipse cx="81" cy="62" rx="4.5" ry="6" fill="#c8102e"/>'
        + '<path d="M56 82 Q70 76 84 82" stroke="#7a0e24" stroke-width="4" fill="none"/>'
        + '<path d="M38 110 Q14 124 16 152 M102 110 Q126 124 124 152" stroke="#e3d5bd" stroke-width="12" fill="none" stroke-linecap="round"/>'
        + '<circle cx="16" cy="156" r="9" fill="#ff7a2f"/><circle cx="124" cy="156" r="9" fill="#ff7a2f"/>';
    },
    eel: function () {
      return '<path d="M26 168 Q20 110 58 96 Q104 80 96 44 Q92 20 116 14" fill="none" stroke="#9fb4c8" stroke-width="24" stroke-linecap="round"/>'
        + '<path d="M26 168 Q20 110 58 96 Q104 80 96 44" fill="none" stroke="#e8eef5" stroke-width="9" stroke-linecap="round" opacity=".8"/>'
        + '<ellipse cx="118" cy="16" rx="17" ry="13" fill="#c7d5e4" transform="rotate(-18 118 16)"/>'
        + '<circle cx="124" cy="12" r="4" fill="#c8102e"/>'
        + '<path d="M130 22 L138 30 L128 30 M120 26 L126 34 L117 32" fill="#fffaf0"/>'
        + '<path d="M52 104 Q34 118 38 140 M84 70 Q104 78 102 98" stroke="#2b3f9e" stroke-width="7" fill="none" stroke-linecap="round"/>';
    },
    bell: function () {
      return '<path d="M70 22 Q104 34 106 92 L114 140 L26 140 L34 92 Q36 34 70 22Z" fill="#c9a227" stroke="#8a6d14" stroke-width="3"/>'
        + '<path d="M70 22 Q88 32 92 92 L96 140 L70 140Z" fill="#e3b93c"/>'
        + '<rect x="22" y="140" width="96" height="14" rx="6" fill="#8a6d14"/>'
        + '<circle cx="70" cy="168" r="13" fill="#7a0e24"/>'
        + '<ellipse cx="56" cy="88" rx="6" ry="9" fill="#14204d"/><ellipse cx="84" cy="88" rx="6" ry="9" fill="#14204d"/>'
        + '<path d="M52 118 Q70 108 88 118" stroke="#14204d" stroke-width="4" fill="none"/>'
        + '<path d="M40 44 L52 70 L44 96" stroke="#7a5c10" stroke-width="3" fill="none"/>';
    },
    knight: function () {
      return '<path d="M46 182 L50 96 L90 96 L94 182 L78 182 L72 140 L66 182 Z" fill="#e3d5bd" stroke="#8a7a5c" stroke-width="2"/>'
        + '<path d="M44 98 Q44 66 70 62 Q96 66 96 98 Q70 110 44 98Z" fill="#fffaf0" stroke="#8a7a5c" stroke-width="2"/>'
        + '<ellipse cx="70" cy="40" rx="21" ry="26" fill="#fffaf0" stroke="#8a7a5c" stroke-width="2"/>'
        + '<path d="M70 14 Q96 26 92 52 L84 30 Q70 22 56 30 L48 52 Q44 26 70 14Z" fill="#2b3f9e"/>'
        + '<rect x="56" y="38" width="28" height="6" rx="3" fill="#14204d"/>'
        + '<path d="M92 84 L126 60 L132 70 L100 100Z" fill="#9fb4c8"/>'
        + '<path d="M30 84 Q14 110 24 148 L48 160 Q56 118 46 92Z" fill="#1d2a6b" stroke="#c9a227" stroke-width="3"/>'
        + '<circle cx="36" cy="120" r="9" fill="#c8102e"/>';
    },
    king: function () {
      return '<path d="M30 182 L38 96 Q70 78 102 96 L110 182 Z" fill="#d8c9a8" stroke="#8a7a5c" stroke-width="2"/>'
        + '<path d="M38 96 Q70 78 102 96 L104 124 Q70 108 36 124Z" fill="#7a0e24"/>'
        + '<ellipse cx="70" cy="54" rx="27" ry="32" fill="#e8dcc0" stroke="#8a7a5c" stroke-width="2"/>'
        + '<path d="M42 34 L50 8 L62 28 L70 4 L78 28 L90 8 L98 34 Q70 24 42 34Z" fill="#c9a227" stroke="#8a6d14" stroke-width="2"/>'
        + '<ellipse cx="58" cy="54" rx="5" ry="7" fill="#c8102e"/><ellipse cx="82" cy="54" rx="5" ry="7" fill="#c8102e"/>'
        + '<path d="M54 76 Q70 68 86 76" stroke="#7a0e24" stroke-width="4" fill="none"/>'
        + '<circle cx="70" cy="128" r="15" fill="#c8102e" stroke="#7a0e24" stroke-width="3"/>'
        + '<path d="M36 112 Q10 128 14 160 M104 112 Q130 128 126 160" stroke="#d8c9a8" stroke-width="13" fill="none" stroke-linecap="round"/>'
        + '<path d="M126 160 L134 96" stroke="#c9a227" stroke-width="6" stroke-linecap="round"/><circle cx="135" cy="90" r="9" fill="#c8102e"/>';
    },
  };

  function enemySvg(enemy) {
    var art = ENEMY_ART[enemy.art] ? ENEMY_ART[enemy.art]() : ENEMY_ART.sentinel();
    var cracks = enemy.crack > 0 ? crackLines(Math.min(9, enemy.crack + 1)) : '';
    return '<svg viewBox="0 0 140 190" class="figure-svg" aria-label="' + enemy.name + '">' + art + cracks + '</svg>';
  }

  function arenaBackdropSvg() {
    return '<svg class="arena-backdrop" viewBox="0 0 1280 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
      + '<defs><radialGradient id="kilnGlow" cx=".5" cy=".72" r=".75">'
      + '<stop offset="0" stop-color="#3b4fae"/><stop offset=".55" stop-color="#1d2a6b"/><stop offset="1" stop-color="#0b1233"/></radialGradient></defs>'
      + '<rect width="1280" height="560" fill="url(#kilnGlow)"/>'
      + '<g fill="none" stroke="#c9a227" opacity=".34">'
      + '<circle cx="640" cy="300" r="238" stroke-width="3"/><circle cx="640" cy="300" r="196" stroke-width="2" stroke-dasharray="14 10"/>'
      + '<circle cx="640" cy="300" r="150" stroke-width="1.6"/><circle cx="640" cy="300" r="292" stroke-width="1.4" stroke-dasharray="4 12"/></g>'
      + '<g stroke="#8fa8d8" opacity=".22"><path d="M640 8 L640 552 M348 300 L932 300 M434 94 L846 506 M846 94 L434 506"/></g>'
      + '<g fill="#e8eef5" opacity=".8">'
      + '<circle cx="180" cy="80" r="2.4"/><circle cx="340" cy="140" r="1.8"/><circle cx="980" cy="96" r="2.4"/>'
      + '<circle cx="1120" cy="180" r="1.8"/><circle cx="760" cy="60" r="2"/><circle cx="520" cy="96" r="1.6"/>'
      + '<circle cx="120" cy="240" r="1.8"/><circle cx="1180" cy="320" r="2.2"/></g>'
      + '<ellipse cx="640" cy="512" rx="560" ry="52" fill="#0a0f2c" opacity=".72"/>'
      + '<ellipse cx="300" cy="500" rx="190" ry="30" fill="#2b3f9e" opacity=".5"/>'
      + '<ellipse cx="960" cy="500" rx="300" ry="34" fill="#2b3f9e" opacity=".45"/>'
      + '</svg>';
  }

  QP.heroSvg = heroSvg;
  QP.enemySvg = enemySvg;
  QP.arenaBackdropSvg = arenaBackdropSvg;
})();
