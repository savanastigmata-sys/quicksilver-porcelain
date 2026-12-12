// enemy-intents.js — the porcelain court: who you fight and what they telegraph.
// One job: enemy definitions and intent choice. Intents are honest: the icon
// and number above an enemy's head are exactly what happens on its turn, so
// every turn is a planning puzzle (block the big hit? race the buffer?).
(function () {
  'use strict';
  var QP = (window.QP = window.QP || {});

  // pattern: weighted moves. kind: attack | block | buff | debuff | summon-crack
  // 'buff' raises its own attack (Strength), 'debuff' applies Weak to you
  // (your attacks deal 25% less) or steals Mercury, shown in the tooltip.
  var ENEMIES = {
    astrolabe_sentinel: { name: 'Astrolabe Sentinel', hp: 42, art: 'sentinel', tier: 1,
      blurb: 'Rings within rings, watching for a flaw in your stance.',
      pattern: [ { kind: 'attack', value: 9, w: 3 }, { kind: 'block', value: 10, w: 2 }, { kind: 'buff', value: 2, w: 1 } ] },
    wax_cantor: { name: 'Wax Cantor', hp: 34, art: 'cantor', tier: 1,
      blurb: 'Sings seals shut. Its hymn makes your blade feel heavy.',
      pattern: [ { kind: 'debuff', value: 1, w: 2 }, { kind: 'attack', value: 7, w: 3 }, { kind: 'block', value: 8, w: 1 } ] },
    cobalt_hound: { name: 'Cobalt Hound', hp: 38, art: 'hound', tier: 1,
      blurb: 'Glazed blue, fired hard, and always lunging.',
      pattern: [ { kind: 'attack', value: 6, hits: 2, w: 3 }, { kind: 'attack', value: 11, w: 2 } ] },
    mirror_moth: { name: 'Mirror Moth', hp: 30, art: 'moth', tier: 1,
      blurb: 'Wings of silvered glass. It drinks the light off your cards.',
      pattern: [ { kind: 'attack', value: 8, w: 3 }, { kind: 'debuff', value: 1, steal: true, w: 2 } ] },
    kiln_warden: { name: 'Kiln Warden', hp: 58, art: 'warden', tier: 2,
      blurb: 'Tends the great kiln. Everything it touches comes out harder.',
      pattern: [ { kind: 'attack', value: 13, w: 3 }, { kind: 'block', value: 14, w: 2 }, { kind: 'buff', value: 3, w: 1 } ] },
    silver_eel: { name: 'Silver Eel', hp: 46, art: 'eel', tier: 2,
      blurb: 'Liquid metal with opinions. Slippery, then suddenly teeth.',
      pattern: [ { kind: 'attack', value: 5, hits: 3, w: 2 }, { kind: 'attack', value: 14, w: 2 }, { kind: 'block', value: 9, w: 1 } ] },
    bell_revenant: { name: 'Bell Revenant', hp: 52, art: 'bell', tier: 2,
      blurb: 'A cracked bell that tolls for duelists. Each toll, heavier.',
      pattern: [ { kind: 'attack', value: 10, w: 2 }, { kind: 'buff', value: 2, w: 2 }, { kind: 'debuff', value: 2, w: 1 } ] },
    errant_knight: { name: 'Errant Porcelain Knight', hp: 64, art: 'knight', tier: 2,
      blurb: 'It once guarded the kiln door. Now it guards the way up.',
      pattern: [ { kind: 'attack', value: 15, w: 3 }, { kind: 'block', value: 16, w: 2 }, { kind: 'attack', value: 8, hits: 2, w: 1 } ] },
    unfired_king: { name: 'THE UNFIRED KING', hp: 150, art: 'king', tier: 3, boss: true,
      blurb: 'Clay that refused the kiln and crowned itself instead. Crack him, gild him, finish him.',
      pattern: [ { kind: 'attack', value: 16, w: 3 }, { kind: 'attack', value: 9, hits: 2, w: 2 },
                 { kind: 'block', value: 20, w: 1 }, { kind: 'buff', value: 3, w: 1 }, { kind: 'debuff', value: 2, w: 1 } ] },
  };

  var INTENT_ICON = { attack: '⚔', block: '🛡', buff: '⬆', debuff: '⬇' };

  function intentLabel(intent) {
    if (!intent) return '';
    if (intent.kind === 'attack') return '⚔ ' + intent.value + (intent.hits ? '×' + intent.hits : '');
    if (intent.kind === 'block') return '🛡 BLOCK ' + intent.value;
    if (intent.kind === 'buff') return '⬆ BUFF +' + intent.value + ' STR';
    if (intent.steal) return '⬇ STEAL 1 ☿';
    return '⬇ WEAK ' + intent.value;
  }

  function intentTooltip(enemy) {
    var i = enemy.intent;
    if (!i) return enemy.name;
    if (i.kind === 'attack') return enemy.name + ' will attack for ' + i.value + (i.hits ? ' ×' + i.hits + ' hits' : '') + (enemy.strength ? ' (+' + enemy.strength + ' Strength)' : '') + '.';
    if (i.kind === 'block') return enemy.name + ' will gain ' + i.value + ' Block.';
    if (i.kind === 'buff') return enemy.name + ' will gain +' + i.value + ' Strength (its attacks hit harder).';
    if (i.steal) return enemy.name + ' will steal 1 Mercury from your next turn.';
    return enemy.name + ' will apply ' + i.value + ' Weak to you (your attacks deal 25% less).';
  }

  // Weighted pick that avoids repeating the same move three times running,
  // and never opens a fight with a pure buff on turn one.
  function chooseIntent(enemy, rng, turn) {
    var def = ENEMIES[enemy.id];
    var pool = def.pattern.filter(function (move) {
      if (turn === 1 && move.kind === 'buff') return false;
      return true;
    });
    var total = pool.reduce(function (s, m) { return s + m.w; }, 0);
    var roll = rng() * total;
    var picked = pool[0];
    for (var i = 0; i < pool.length; i++) {
      roll -= pool[i].w;
      if (roll <= 0) { picked = pool[i]; break; }
    }
    if (enemy.lastKind === picked.kind && enemy.sameKindStreak >= 2 && pool.length > 1) {
      var others = pool.filter(function (m) { return m.kind !== picked.kind; });
      picked = others[Math.floor(rng() * others.length)];
    }
    enemy.sameKindStreak = enemy.lastKind === picked.kind ? (enemy.sameKindStreak || 0) + 1 : 1;
    enemy.lastKind = picked.kind;
    var intent = { kind: picked.kind, value: picked.value, hits: picked.hits || 0, steal: !!picked.steal };
    if (intent.kind === 'attack') intent.value += enemy.strength || 0;
    return intent;
  }

  function spawnEnemy(id, rng, hpScale) {
    var def = ENEMIES[id];
    var hp = Math.round(def.hp * (hpScale || 1) * (0.92 + rng() * 0.16));
    return {
      id: id, name: def.name, art: def.art, boss: !!def.boss, blurb: def.blurb,
      hp: hp, maxHp: hp, block: 0, crack: 0, weak: 0, strength: 0,
      intent: null, lastKind: null, sameKindStreak: 0, flash: 0,
    };
  }

  // Encounter tables by depth: pairs early, dangerous mixes later, boss last.
  function encounterForDepth(depth, rng, elite) {
    function pick(list) { return list[Math.floor(rng() * list.length)]; }
    if (elite) {
      return depth < 4
        ? [pick(['kiln_warden', 'errant_knight']), pick(['wax_cantor', 'mirror_moth'])]
        : [pick(['errant_knight', 'bell_revenant']), pick(['silver_eel', 'cobalt_hound']), pick(['wax_cantor', 'mirror_moth'])];
    }
    if (depth <= 1) return [pick(['astrolabe_sentinel', 'cobalt_hound']), pick(['wax_cantor', 'mirror_moth'])];
    if (depth <= 3) return [pick(['cobalt_hound', 'astrolabe_sentinel', 'silver_eel']), pick(['mirror_moth', 'wax_cantor', 'bell_revenant'])];
    if (depth <= 5) return [pick(['kiln_warden', 'silver_eel', 'errant_knight']), pick(['bell_revenant', 'cobalt_hound']), pick(['wax_cantor', 'mirror_moth'])];
    return [pick(['errant_knight', 'kiln_warden']), pick(['silver_eel', 'bell_revenant']), pick(['astrolabe_sentinel', 'cobalt_hound'])];
  }

  QP.ENEMIES = ENEMIES;
  QP.INTENT_ICON = INTENT_ICON;
  QP.intentLabel = intentLabel;
  QP.intentTooltip = intentTooltip;
  QP.chooseIntent = chooseIntent;
  QP.spawnEnemy = spawnEnemy;
  QP.encounterForDepth = encounterForDepth;
})();
