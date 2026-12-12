// cards-data.js — the card library of Quicksilver & Porcelain.
// One job: every card's numbers and words. Combat rules live in combat-engine.js.
//
// The combo heart of the game:
//   CRACK   — fractures stacked on an enemy. Attacks bite +1 per Crack.
//             At 5 Crack the porcelain SHATTERS: 12 damage, and shards
//             fly sideways, giving every other enemy +2 Crack (chain!).
//   GILD    — pour liquid silver into the fractures: convert Crack into
//             heavy damage and fresh Mercury energy.
//   AMALGAMATE — drag every enemy's Crack onto one victim, then strike.
// So a plan reads: crack them wide, then either shatter the chain or
// gild one deep fracture for damage + energy to keep the turn going.
(function () {
  'use strict';
  var QP = (window.QP = window.QP || {});

  // Fields: cost (Mercury), kind, target ('enemy' | 'self' | 'all'),
  // dmg/hits, block, crack, draw, energy, heal, weak, gild, amalgamate,
  // retainBlock, exhaust, rarity, glyph (card art mark), text, up (upgrade deltas).
  var CARDS = {
    hairline:    { name: 'Hairline Cut', cost: 1, kind: 'Attack', target: 'enemy', dmg: 6, crack: 2, rarity: 'starter', glyph: '╱',
                   text: 'Deal 6. Apply 2 Crack.', up: { dmg: 3, crack: 1 } },
    porcelain_guard: { name: 'Porcelain Guard', cost: 1, kind: 'Skill', target: 'self', block: 8, rarity: 'starter', glyph: '◍',
                   text: 'Gain 8 Block.', up: { block: 4 } },
    silver_thread: { name: 'Silver Thread', cost: 0, kind: 'Skill', target: 'enemy', crack: 1, draw: 1, rarity: 'starter', glyph: '∿',
                   text: 'Apply 1 Crack. Draw 1.', up: { crack: 1 } },
    kiln_breath: { name: 'Kiln Breath', cost: 1, kind: 'Skill', target: 'self', block: 5, energy: 1, rarity: 'starter', glyph: '♨',
                   text: 'Gain 5 Block and 1 Mercury.', up: { block: 3 } },

    spiderweb:   { name: 'Spiderweb Fracture', cost: 1, kind: 'Attack', target: 'all', dmg: 3, crack: 2, rarity: 'common', glyph: '✳',
                   text: 'Deal 3 to ALL enemies. Apply 2 Crack to each.', up: { dmg: 2, crack: 1 } },
    gild_the_crack: { name: 'Gild the Crack', cost: 1, kind: 'Skill', target: 'enemy', gild: 4, rarity: 'common', glyph: '✦',
                   text: 'GILD: convert all Crack on an enemy into 4 damage each. Gain 1 Mercury per 3 converted.', up: { gild: 2 } },
    rapier_waltz: { name: 'Rapier Waltz', cost: 2, kind: 'Attack', target: 'enemy', dmg: 5, hits: 3, rarity: 'common', glyph: '♩',
                   text: 'Deal 5 three times. Each hit bites deeper into Crack.', up: { dmg: 2 } },
    wax_seal:    { name: 'Crimson Wax Seal', cost: 1, kind: 'Skill', target: 'enemy', weak: 2, crack: 2, rarity: 'common', glyph: '⬤',
                   text: 'Apply 2 Crack and 2 Weak (attacks deal 25% less).', up: { weak: 1, crack: 1 } },
    mirror_step: { name: 'Mirror Step', cost: 1, kind: 'Skill', target: 'self', block: 6, draw: 2, rarity: 'common', glyph: '◐',
                   text: 'Gain 6 Block. Draw 2.', up: { block: 3 } },
    chisel_tap:  { name: 'Chisel Tap', cost: 0, kind: 'Attack', target: 'enemy', dmg: 4, crack: 1, rarity: 'common', glyph: '†',
                   text: 'Deal 4. Apply 1 Crack.', up: { dmg: 3 } },
    glaze_wall:  { name: 'Glaze Wall', cost: 2, kind: 'Skill', target: 'self', block: 16, rarity: 'common', glyph: '▦',
                   text: 'Gain 16 Block.', up: { block: 6 } },
    mercury_draught: { name: 'Mercury Draught', cost: 0, kind: 'Skill', target: 'self', energy: 2, exhaust: true, rarity: 'common', glyph: '☿',
                   text: 'Gain 2 Mercury. Exhaust.', up: { energy: 1 } },
    teacup_storm: { name: 'Teacup Storm', cost: 1, kind: 'Attack', target: 'all', dmg: 7, rarity: 'common', glyph: '☕',
                   text: 'Deal 7 to ALL enemies.', up: { dmg: 4 } },
    fault_line:  { name: 'Fault Line', cost: 2, kind: 'Attack', target: 'enemy', dmg: 10, crack: 4, rarity: 'uncommon', glyph: '⌁',
                   text: 'Deal 10. Apply 4 Crack — one breath from shattering.', up: { dmg: 4, crack: 1 } },
    amalgamate:  { name: 'Amalgamate', cost: 1, kind: 'Skill', target: 'enemy', amalgamate: 3, rarity: 'uncommon', glyph: '⬢',
                   text: 'Drag ALL Crack from every enemy onto one. Deal 3 per Crack moved.', up: { amalgamate: 2 } },
    silver_vein: { name: 'Silver Vein', cost: 1, kind: 'Power', target: 'self', power: 'vein', rarity: 'uncommon', glyph: '≋',
                   text: 'POWER: Whenever you Gild, draw 1 and gain 4 Block.', up: { block: 0 } },
    kiln_heart:  { name: 'Kiln Heart', cost: 2, kind: 'Power', target: 'self', power: 'kiln', rarity: 'uncommon', glyph: '♥',
                   text: 'POWER: At the start of your turn, gain 1 Mercury.', up: { cost: -1 } },
    unbroken_stance: { name: 'Unbroken Stance', cost: 1, kind: 'Skill', target: 'self', block: 7, retainBlock: true, rarity: 'uncommon', glyph: '♜',
                   text: 'Gain 7 Block. Your Block does not fade next turn.', up: { block: 4 } },
    shatterpoint: { name: 'Shatterpoint', cost: 2, kind: 'Attack', target: 'enemy', dmg: 8, shatterNow: true, rarity: 'uncommon', glyph: '✸',
                   text: 'Deal 8. If the enemy has Crack, it SHATTERS now.', up: { dmg: 5 } },
    duelist_oath: { name: "Duelist's Oath", cost: 1, kind: 'Skill', target: 'self', draw: 3, rarity: 'uncommon', glyph: '✒',
                   text: 'Draw 3 cards.', up: { cost: 0 } },
    porcelain_rain: { name: 'Porcelain Rain', cost: 2, kind: 'Attack', target: 'all', dmg: 5, crack: 3, rarity: 'rare', glyph: '☂',
                   text: 'Deal 5 to ALL enemies. Apply 3 Crack to each.', up: { dmg: 3, crack: 1 } },
    gilded_catastrophe: { name: 'Gilded Catastrophe', cost: 2, kind: 'Skill', target: 'all', gild: 5, rarity: 'rare', glyph: '♛',
                   text: 'GILD every enemy: convert all their Crack into 5 damage each.', up: { gild: 2 } },
    masterwork_blade: { name: 'Masterwork Blade', cost: 3, kind: 'Attack', target: 'enemy', dmg: 22, crack: 3, rarity: 'rare', glyph: '⚔',
                   text: 'Deal 22. Apply 3 Crack.', up: { dmg: 8 } },
    second_firing: { name: 'Second Firing', cost: 1, kind: 'Skill', target: 'self', heal: 6, block: 6, exhaust: true, rarity: 'rare', glyph: '🔥',
                   text: 'Heal 6. Gain 6 Block. Exhaust.', up: { heal: 4, block: 3 } },
    echo_chisel: { name: 'Echo Chisel', cost: 1, kind: 'Attack', target: 'enemy', dmg: 4, hits: 2, crackPerHit: 1, rarity: 'uncommon', glyph: '‡',
                   text: 'Deal 4 twice. Each hit applies 1 Crack.', up: { dmg: 2 } },
    cobalt_veil: { name: 'Cobalt Veil', cost: 0, kind: 'Skill', target: 'self', block: 4, rarity: 'common', glyph: '◑',
                   text: 'Gain 4 Block.', up: { block: 3 } },
    fracture_bloom: { name: 'Fracture Bloom', cost: 1, kind: 'Skill', target: 'all', crack: 3, rarity: 'uncommon', glyph: '❀',
                   text: 'Apply 3 Crack to ALL enemies.', up: { crack: 1 } },
    silver_tongue: { name: 'Silver Tongue', cost: 1, kind: 'Skill', target: 'enemy', weak: 3, draw: 1, rarity: 'common', glyph: '♬',
                   text: 'Apply 3 Weak. Draw 1.', up: { weak: 1, draw: 1 } },
  };

  var STARTER_DECK = [
    'hairline', 'hairline', 'hairline', 'hairline',
    'porcelain_guard', 'porcelain_guard', 'porcelain_guard',
    'silver_thread', 'silver_thread', 'kiln_breath',
  ];

  function makeCardInstance(id, upgraded) {
    var base = CARDS[id];
    var card = { id: id, upgraded: !!upgraded };
    for (var k in base) card[k] = base[k];
    if (upgraded && base.up) {
      for (var u in base.up) {
        if (u === 'cost') card.cost = Math.max(0, card.cost + base.up[u]);
        else card[u] = (card[u] || 0) + base.up[u];
      }
      card.name = base.name + '+';
      card.text = describeCard(card);
    }
    return card;
  }

  // Rebuild rules text from numbers so upgraded cards always tell the truth.
  function describeCard(c) {
    var parts = [];
    if (c.gild && c.target === 'all') parts.push('GILD every enemy: convert all Crack into ' + c.gild + ' damage each.');
    else if (c.gild) parts.push('GILD: convert all Crack into ' + c.gild + ' damage each, +1 Mercury per 3.');
    if (c.amalgamate) parts.push('Drag ALL Crack onto one enemy. Deal ' + c.amalgamate + ' per Crack moved.');
    if (c.dmg) parts.push('Deal ' + c.dmg + (c.hits ? ' ×' + c.hits : '') + (c.target === 'all' ? ' to ALL enemies' : '') + '.');
    if (c.crack) parts.push('Apply ' + c.crack + ' Crack' + (c.target === 'all' ? ' to each' : '') + '.');
    if (c.crackPerHit) parts.push('Each hit applies ' + c.crackPerHit + ' Crack.');
    if (c.shatterNow) parts.push('Its Crack SHATTERS now.');
    if (c.block) parts.push('Gain ' + c.block + ' Block.');
    if (c.retainBlock) parts.push('Block does not fade next turn.');
    if (c.energy) parts.push('Gain ' + c.energy + ' Mercury.');
    if (c.draw) parts.push('Draw ' + c.draw + '.');
    if (c.weak) parts.push('Apply ' + c.weak + ' Weak.');
    if (c.heal) parts.push('Heal ' + c.heal + '.');
    if (c.power === 'vein') parts.push('POWER: Gilding draws 1 and gains 4 Block.');
    if (c.power === 'kiln') parts.push('POWER: +1 Mercury each turn.');
    if (c.exhaust) parts.push('Exhaust.');
    return parts.join(' ');
  }

  function draftPool() {
    return Object.keys(CARDS).filter(function (id) { return CARDS[id].rarity !== 'starter'; });
  }

  QP.CARDS = CARDS;
  QP.STARTER_DECK = STARTER_DECK;
  QP.makeCardInstance = makeCardInstance;
  QP.describeCard = describeCard;
  QP.draftPool = draftPool;
})();
