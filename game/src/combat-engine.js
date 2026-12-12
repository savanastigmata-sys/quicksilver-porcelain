// combat-engine.js — the duel rules of Quicksilver & Porcelain.
// One job: turn state and card resolution. Rendering reads the state and
// the event list this engine returns (damage numbers, shatters, gilds),
// so what the player sees is exactly what the rules did.
(function () {
  'use strict';
  var QP = (window.QP = window.QP || {});

  var SHATTER_AT = 5;      // Crack stacks that break porcelain open
  var SHATTER_DAMAGE = 12; // damage when it breaks
  var CHAIN_CRACK = 2;     // Crack shards give every other enemy

  function shuffle(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function createCombat(run, enemyIds, rng, opts) {
    opts = opts || {};
    // Regular enemies toughen with depth; the King is already a wall.
    var depthScale = opts.boss ? 1.12 : 1 + (opts.depth || 0) * 0.06;
    var combat = {
      run: run, rng: rng, turn: 0, over: false, won: false,
      drawPile: shuffle(run.deck.map(function (c) { return { id: c.id, upgraded: c.upgraded }; }), rng),
      hand: [], discardPile: [], exhaustPile: [],
      energy: 0, maxEnergy: 3, block: 0, retainBlock: false,
      playerWeak: 0, mercuryStolen: 0, cardsPlayedThisTurn: 0,
      powers: {}, firstCrackSpent: false, log: [],
      enemies: enemyIds.map(function (id) { return QP.spawnEnemy(id, rng, depthScale); }),
      elite: !!opts.elite, boss: !!opts.boss, depth: opts.depth || 0,
    };
    if (QP.hasRelic(run, 'wax_stamp')) combat.block += 6;
    startPlayerTurn(combat, []);
    return combat;
  }

  function drawCards(combat, count, events) {
    for (var i = 0; i < count; i++) {
      if (combat.drawPile.length === 0) {
        if (combat.discardPile.length === 0) break;
        combat.drawPile = shuffle(combat.discardPile, combat.rng);
        combat.discardPile = [];
        events.push({ type: 'reshuffle' });
      }
      if (combat.hand.length >= 10) break;
      combat.hand.push(combat.drawPile.pop());
    }
  }

  function startPlayerTurn(combat, events) {
    combat.turn += 1;
    if (!combat.retainBlock) combat.block = combat.turn === 1 ? combat.block : 0;
    combat.retainBlock = false;
    combat.energy = combat.maxEnergy - combat.mercuryStolen;
    combat.mercuryStolen = 0;
    if (combat.turn === 1 && QP.hasRelic(combat.run, 'mercury_flask')) combat.energy += 1;
    if (combat.powers.kiln) combat.energy += 1;
    combat.cardsPlayedThisTurn = 0;
    var draw = 5 + (combat.turn === 1 && QP.hasRelic(combat.run, 'astrolabe_key') ? 1 : 0);
    drawCards(combat, draw, events);
    combat.enemies.forEach(function (enemy) {
      if (enemy.hp > 0) enemy.intent = QP.chooseIntent(enemy, combat.rng, combat.turn);
    });
    // Player Weak is decremented in endPlayerTurn, so a Weak applied by an
    // enemy actually weakens the player's following turn before fading.
  }

  function livingEnemies(combat) {
    return combat.enemies.filter(function (e) { return e.hp > 0; });
  }

  // Raw damage into an enemy: Block soaks first, Crack makes attacks bite.
  function damageEnemy(combat, enemy, amount, events, source) {
    if (enemy.hp <= 0 || amount <= 0) return 0;
    var dealt = amount;
    if (enemy.block > 0) {
      var soaked = Math.min(enemy.block, dealt);
      enemy.block -= soaked;
      dealt -= soaked;
      if (soaked > 0) events.push({ type: 'blocked', target: enemy, amount: soaked });
    }
    enemy.hp = Math.max(0, enemy.hp - dealt);
    enemy.flash = 1;
    events.push({ type: 'damage', target: enemy, amount: dealt, source: source || 'hit' });
    if (enemy.hp <= 0) events.push({ type: 'enemyDown', target: enemy });
    checkCombatEnd(combat, events);
    return dealt;
  }

  function applyCrack(combat, enemy, stacks, events) {
    if (enemy.hp <= 0 || stacks <= 0) return;
    if (!combat.firstCrackSpent && QP.hasRelic(combat.run, 'hairline_lens')) {
      stacks += 2;
      combat.firstCrackSpent = true;
      events.push({ type: 'relic', text: 'Hairline Lens: +2 Crack' });
    }
    enemy.crack += stacks;
    events.push({ type: 'crack', target: enemy, amount: stacks, total: enemy.crack });
    while (enemy.crack >= SHATTER_AT && enemy.hp > 0) {
      shatterEnemy(combat, enemy, events);
    }
  }

  // Porcelain breaks: heavy damage, and shards crack everyone else — which
  // can itself reach the threshold and chain. The combo the game is about.
  function shatterEnemy(combat, enemy, events) {
    enemy.crack = Math.max(0, enemy.crack - SHATTER_AT);
    var bonus = QP.hasRelic(combat.run, 'shard_charm') ? 6 : 0;
    events.push({ type: 'shatter', target: enemy, amount: SHATTER_DAMAGE + bonus });
    damageEnemy(combat, enemy, SHATTER_DAMAGE + bonus, events, 'shatter');
    var chain = CHAIN_CRACK + (QP.hasRelic(combat.run, 'shard_charm') ? 1 : 0);
    livingEnemies(combat).forEach(function (other) {
      if (other !== enemy) applyCrack(combat, other, chain, events);
    });
  }

  // Gild: pour silver into the fractures. Crack becomes damage and energy.
  function gildEnemy(combat, enemy, perCrack, events) {
    if (enemy.hp <= 0) return;
    var converted = enemy.crack;
    if (QP.hasRelic(combat.run, 'gilders_brush')) perCrack += 1;
    enemy.crack = 0;
    var energyBack = Math.floor(converted / 3);
    events.push({ type: 'gild', target: enemy, amount: converted, perCrack: perCrack, energyBack: energyBack });
    if (converted > 0) damageEnemy(combat, enemy, converted * perCrack, events, 'gild');
    if (energyBack > 0) combat.energy += energyBack;
    if (combat.powers.vein) {
      combat.block += 4;
      drawCards(combat, 1, events);
      events.push({ type: 'relic', text: 'Silver Vein: +4 Block, draw 1' });
    }
  }

  function attackDamage(combat, card, enemy) {
    var dmg = card.dmg + enemy.crack; // attacks bite +1 per Crack
    if (combat.playerWeak > 0) dmg = Math.floor(dmg * 0.75);
    return Math.max(0, dmg);
  }

  function canPlay(combat, handIndex) {
    var ref = combat.hand[handIndex];
    if (!ref || combat.over) return false;
    var card = QP.makeCardInstance(ref.id, ref.upgraded);
    return combat.energy >= card.cost;
  }

  // Play hand[handIndex]; targetIndex required for 'enemy' cards.
  function playCard(combat, handIndex, targetIndex) {
    var events = [];
    var ref = combat.hand[handIndex];
    if (!ref || combat.over) return events;
    var card = QP.makeCardInstance(ref.id, ref.upgraded);
    if (combat.energy < card.cost) return events;
    var target = targetIndex != null ? combat.enemies[targetIndex] : null;
    if (card.target === 'enemy' && (!target || target.hp <= 0)) return events;

    combat.energy -= card.cost;
    combat.hand.splice(handIndex, 1);
    combat.cardsPlayedThisTurn += 1;
    events.push({ type: 'play', card: card, target: target });

    var targets = card.target === 'all' ? livingEnemies(combat)
      : card.target === 'enemy' ? [target] : [];

    if (card.amalgamate && target) {
      var moved = 0;
      combat.enemies.forEach(function (e) {
        if (e !== target && e.hp > 0) { moved += e.crack; e.crack = 0; }
      });
      events.push({ type: 'amalgamate', target: target, amount: moved });
      if (moved > 0) {
        damageEnemy(combat, target, moved * card.amalgamate, events, 'amalgamate');
        applyCrack(combat, target, moved, events);
      }
    }
    if (card.gild) targets.slice().forEach(function (e) { gildEnemy(combat, e, card.gild, events); });

    if (card.dmg) {
      var hits = card.hits || 1;
      for (var h = 0; h < hits; h++) {
        targets.slice().forEach(function (e) {
          if (e.hp > 0) damageEnemy(combat, e, attackDamage(combat, card, e), events, 'attack');
        });
        if (card.crackPerHit) targets.slice().forEach(function (e) { applyCrack(combat, e, card.crackPerHit, events); });
        if (combat.over) break;
      }
    }
    if (card.crack) targets.slice().forEach(function (e) { applyCrack(combat, e, card.crack, events); });
    if (card.shatterNow && target && target.hp > 0 && target.crack > 0) {
      target.crack = Math.max(target.crack, SHATTER_AT);
      shatterEnemy(combat, target, events);
    }
    if (card.weak) targets.forEach(function (e) {
      e.weak += card.weak;
      events.push({ type: 'weak', target: e, amount: card.weak });
    });
    if (card.block) { combat.block += card.block; events.push({ type: 'playerBlock', amount: card.block }); }
    if (card.retainBlock) combat.retainBlock = true;
    if (card.energy) combat.energy += card.energy;
    if (card.heal) {
      combat.run.hp = Math.min(combat.run.maxHp, combat.run.hp + card.heal);
      events.push({ type: 'heal', amount: card.heal });
    }
    if (card.power) { combat.powers[card.power] = true; events.push({ type: 'power', card: card }); }
    if (card.draw) drawCards(combat, card.draw, events);
    if (QP.hasRelic(combat.run, 'echo_bell') && combat.cardsPlayedThisTurn % 3 === 0) {
      drawCards(combat, 1, events);
      events.push({ type: 'relic', text: 'Echo Bell: draw 1' });
    }

    if (card.exhaust || card.power) combat.exhaustPile.push(ref);
    else combat.discardPile.push(ref);
    checkCombatEnd(combat, events);
    return events;
  }

  function damagePlayer(combat, amount, events, source) {
    var dealt = amount;
    if (combat.block > 0) {
      var soaked = Math.min(combat.block, dealt);
      combat.block -= soaked;
      dealt -= soaked;
      if (soaked > 0) events.push({ type: 'playerBlocked', amount: soaked });
    }
    combat.run.hp = Math.max(0, combat.run.hp - dealt);
    events.push({ type: 'playerDamage', amount: dealt, source: source });
    if (combat.run.hp <= 0) {
      combat.over = true; combat.won = false;
      events.push({ type: 'defeat' });
    }
    return dealt;
  }

  // End the player's turn: discard, then every living enemy does exactly
  // what its intent promised, then a fresh hand is drawn.
  function endPlayerTurn(combat) {
    var events = [];
    if (combat.over) return events;
    combat.discardPile = combat.discardPile.concat(combat.hand);
    combat.hand = [];
    if (combat.playerWeak > 0) combat.playerWeak -= 1;
    events.push({ type: 'enemyPhase' });

    livingEnemies(combat).forEach(function (enemy) {
      if (combat.over) return;
      enemy.block = 0; // enemy Block fades at the start of its own turn
      var intent = enemy.intent;
      if (!intent) return;
      events.push({ type: 'enemyAct', target: enemy, intent: intent });
      if (intent.kind === 'attack') {
        var perHit = intent.value;
        if (enemy.weak > 0) perHit = Math.floor(perHit * 0.75);
        var hits = intent.hits || 1;
        for (var h = 0; h < hits; h++) damagePlayer(combat, perHit, events, enemy.name);
      } else if (intent.kind === 'block') {
        enemy.block += intent.value;
        events.push({ type: 'enemyBlock', target: enemy, amount: intent.value });
      } else if (intent.kind === 'buff') {
        enemy.strength += intent.value;
        events.push({ type: 'enemyBuff', target: enemy, amount: intent.value });
      } else if (intent.kind === 'debuff') {
        if (intent.steal) { combat.mercuryStolen += 1; events.push({ type: 'steal', target: enemy }); }
        else { combat.playerWeak += intent.value; events.push({ type: 'playerWeak', amount: intent.value }); }
      }
      if (enemy.weak > 0) enemy.weak -= 1;
    });

    if (!combat.over) startPlayerTurn(combat, events);
    return events;
  }

  function checkCombatEnd(combat, events) {
    if (combat.over) return;
    if (livingEnemies(combat).length === 0) {
      combat.over = true; combat.won = true;
      events.push({ type: 'victory' });
    }
  }

  QP.SHATTER_AT = SHATTER_AT;
  QP.createCombat = createCombat;
  QP.playCard = playCard;
  QP.endPlayerTurn = endPlayerTurn;
  QP.canPlay = canPlay;
  QP.livingEnemies = livingEnemies;
  QP.shuffleDeck = shuffle;
})();
