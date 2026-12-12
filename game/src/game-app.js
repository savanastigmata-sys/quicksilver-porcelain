// game-app.js — screens, input and the run loop of Quicksilver & Porcelain.
// One job: wire the engine, map, relics and renderers into a playable run:
// title → astrolabe map → duels → draft / event / kiln / vault → the King.
// Keyboard: 1-9 play/select cards, E or Space ends the turn, M map,
// H help, Esc pause/cancel. Mouse: click a card, then click its target.
(function () {
  'use strict';
  var QP = window.QP;
  var root = document.getElementById('app');

  var settings = QP.loadSettings();
  QP.setMuted(!!settings.muted);

  var state = {
    screen: 'title',        // title | map | combat | draft | event | kiln | vault | upgrade | remove | end
    run: null,              // persistent run data
    combat: null,
    selectedCard: null,     // hand index awaiting a target
    floaters: [],           // damage numbers etc, cleared after animation
    banner: '',             // big centre announcement ("SHATTER!", "Turn 3")
    log: [],                // recent combat lines
    draftChoices: [], draftGold: 0, draftRelic: null,
    eventData: null, shopStock: null, pendingNode: null,
    modal: null,            // help | pause | deck
    endTitle: '', endText: '',
    busy: false,
  };

  // ---------- run setup ----------
  function newRun(seed) {
    var rng = QP.makeRng(seed);
    var run = {
      seed: seed, rngState: seed, hp: 72, maxHp: 72, gold: 60,
      deck: QP.STARTER_DECK.map(function (id) { return { id: id, upgraded: false }; }),
      relics: [], map: QP.generateRunMap(rng), currentNodeId: null,
      floor: 0, wins: 0, turns: 0, startedAt: Date.now(),
    };
    return run;
  }

  function runRng() {
    // Advance a stored seed so a reloaded run continues its own stream.
    state.run.rngState = (state.run.rngState * 1664525 + 1013904223) >>> 0;
    return QP.makeRng(state.run.rngState);
  }

  function persist() { if (state.run) QP.saveRun(state.run); }

  function startFreshRun() {
    QP.unlockAudio();
    state.run = newRun(QP.randomSeed());
    state.combat = null;
    state.screen = 'map';
    state.banner = '';
    persist();
    render();
  }

  function continueRun() {
    var saved = QP.loadRun();
    if (!saved) { startFreshRun(); return; }
    QP.unlockAudio();
    state.run = saved;
    state.combat = null;
    state.screen = 'map';
    render();
  }

  // ---------- map / nodes ----------
  function enterNode(nodeId) {
    var run = state.run;
    var node = run.map.byId[nodeId];
    if (!node || QP.reachableNodes(run.map, run.currentNodeId).indexOf(nodeId) < 0) return;
    QP.playSound('click');
    state.pendingNode = node;
    run.floor = node.floor;
    if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
      startCombat(node);
    } else if (node.type === 'event') {
      state.eventData = rollEvent();
      state.screen = 'event';
      render();
    } else if (node.type === 'kiln') {
      state.screen = 'kiln';
      render();
    } else if (node.type === 'vault') {
      state.shopStock = rollShop();
      state.screen = 'vault';
      render();
    }
  }

  function completeNode() {
    var run = state.run;
    if (state.pendingNode) {
      run.map.byId[state.pendingNode.id].done = true;
      run.currentNodeId = state.pendingNode.id;
      state.pendingNode = null;
    }
    persist();
  }

  function startCombat(node) {
    var rng = runRng();
    var ids = node.type === 'boss' ? ['unfired_king']
      : QP.encounterForDepth(node.floor, rng, node.type === 'elite');
    state.combat = QP.createCombat(state.run, ids, rng, {
      depth: node.floor, elite: node.type === 'elite', boss: node.type === 'boss',
    });
    state.selectedCard = null;
    state.floaters = [];
    state.log = [node.type === 'boss' ? 'THE UNFIRED KING rises from his unfired throne.'
      : 'The duel begins. Read the intents above their heads.'];
    state.banner = node.type === 'boss' ? '☠ THE UNFIRED KING' : node.type === 'elite' ? '♛ ELITE DUEL' : '⚔ DUEL';
    state.screen = 'combat';
    render();
    clearBannerSoon();
  }

  // ---------- combat interaction ----------
  function clickCard(handIndex) {
    var combat = state.combat;
    if (!combat || combat.over || state.busy) return;
    QP.unlockAudio();
    var ref = combat.hand[handIndex];
    if (!ref) return;
    var card = QP.makeCardInstance(ref.id, ref.upgraded);
    if (combat.energy < card.cost) {
      state.banner = 'Not enough Mercury ☿';
      render(); clearBannerSoon();
      return;
    }
    if (card.target === 'enemy') {
      state.selectedCard = state.selectedCard === handIndex ? null : handIndex;
      QP.playSound('click');
      render();
    } else {
      resolvePlay(handIndex, null);
    }
  }

  function clickEnemy(enemyIndex) {
    var combat = state.combat;
    if (!combat || combat.over || state.busy) return;
    if (state.selectedCard == null) return;
    resolvePlay(state.selectedCard, enemyIndex);
  }

  function resolvePlay(handIndex, targetIndex) {
    var events = QP.playCard(state.combat, handIndex, targetIndex);
    state.selectedCard = null;
    narrateEvents(events);
    render();
    afterCombatEvents(events);
  }

  function clickEndTurn() {
    var combat = state.combat;
    if (!combat || combat.over || state.busy) return;
    QP.playSound('endTurn');
    state.selectedCard = null;
    var events = QP.endPlayerTurn(combat);
    narrateEvents(events);
    if (!combat.over) state.banner = 'Turn ' + combat.turn;
    render();
    clearBannerSoon();
    afterCombatEvents(events);
  }

  function afterCombatEvents(events) {
    var combat = state.combat;
    if (!combat || !combat.over) return;
    state.busy = true;
    setTimeout(function () {
      state.busy = false;
      if (combat.won) winCombat();
      else loseRun();
    }, 1100);
  }

  function winCombat() {
    var run = state.run, combat = state.combat;
    run.wins += 1;
    run.turns += combat.turn;
    QP.playSound('victory');
    if (QP.hasRelic(run, 'kiln_coal')) run.hp = Math.min(run.maxHp, run.hp + 4);
    var node = state.pendingNode;
    completeNode();
    if (node && node.type === 'boss') {
      QP.clearRun();
      state.endTitle = '♛ THE KING SHATTERS';
      state.endText = 'Silver runs through every fracture you made. The Unfired King breaks into a thousand '
        + 'glazed pieces, and the kiln finally fires true. You win the run in ' + run.wins
        + ' duels over ' + run.turns + ' turns, with ' + run.hp + '/' + run.maxHp + ' HP and '
        + run.gold + ' gold. Seed ' + run.seed + '.';
      state.screen = 'end';
      render();
      return;
    }
    // Rewards: gold always, a draft always, a relic from elites.
    var rng = runRng();
    var baseGold = combat.elite ? 55 + Math.floor(rng() * 30) : 24 + Math.floor(rng() * 22) + combat.depth * 3;
    state.draftGold = QP.goldWithRelics(run, baseGold);
    run.gold += state.draftGold;
    var offerCount = QP.hasRelic(run, 'cobalt_ink') ? 4 : 3;
    state.draftChoices = rollDraft(rng, offerCount);
    state.draftRelic = null;
    if (combat.elite) {
      var pool = QP.unownedRelics(run);
      if (pool.length) {
        state.draftRelic = pool[Math.floor(rng() * pool.length)];
        gainRelic(state.draftRelic);
      }
    }
    state.combat = null;
    state.screen = 'draft';
    persist();
    render();
  }

  function loseRun() {
    QP.playSound('defeat');
    QP.clearRun();
    var run = state.run;
    state.endTitle = '✸ THE DUELIST BREAKS';
    state.endText = 'Porcelain, once shattered, does not argue. Your run ends on floor ' + (run.floor + 1)
      + ' after ' + run.wins + ' won duels. The kiln is patient: crack wider, gild deeper, '
      + 'and watch the intents. Seed ' + run.seed + '.';
    state.combat = null;
    state.screen = 'end';
    render();
  }

  function gainRelic(id) {
    var run = state.run;
    if (run.relics.indexOf(id) >= 0) return;
    run.relics.push(id);
    if (id === 'porcelain_heart') {
      run.maxHp += 14;
      run.hp = Math.min(run.maxHp, run.hp + 14);
    }
  }

  function rollDraft(rng, count) {
    var pool = QP.draftPool();
    var weighted = [];
    pool.forEach(function (id) {
      var rarity = QP.CARDS[id].rarity;
      var copies = rarity === 'rare' ? 1 : rarity === 'uncommon' ? 3 : 5;
      for (var i = 0; i < copies; i++) weighted.push(id);
    });
    var picks = [];
    while (picks.length < count && weighted.length) {
      var id = weighted[Math.floor(rng() * weighted.length)];
      if (picks.indexOf(id) < 0) picks.push(id);
    }
    return picks;
  }

  function pickDraft(cardId) {
    if (cardId) {
      state.run.deck.push({ id: cardId, upgraded: false });
      QP.playSound('coin');
    }
    state.draftChoices = [];
    state.screen = 'map';
    persist();
    render();
  }

  // ---------- events, kiln, vault ----------
  var EVENTS = [
    { title: 'The Gilder\'s Ghost', art: '✦',
      text: 'A translucent gilder still brushes silver into cracks that are not there. It offers to gild YOU.',
      choices: [
        { label: 'Accept the gilding (−8 HP, upgrade a random card)', apply: function (run, rng) {
            run.hp = Math.max(1, run.hp - 8);
            var plain = run.deck.filter(function (c) { return !c.upgraded; });
            if (plain.length) plain[Math.floor(rng() * plain.length)].upgraded = true;
            return 'Silver burns, then sings. A card in your deck gleams brighter.';
          } },
        { label: 'Refuse politely (+30 gold from its tip jar)', apply: function (run) {
            run.gold += 30; return 'The ghost bows and tips you for the courtesy.';
          } },
      ] },
    { title: 'A Teapot the Size of a Chapel', art: '☕',
      text: 'Steam curls from a spout like a chimney. Something inside is steeping — possibly you, if you climb in.',
      choices: [
        { label: 'Steep yourself (heal 18 HP)', apply: function (run) {
            run.hp = Math.min(run.maxHp, run.hp + 18);
            return 'You emerge glazed, warm, and faintly jasmine.';
          } },
        { label: 'Fish out the treasure (−6 HP, gain a relic if any remain)', apply: function (run, rng) {
            run.hp = Math.max(1, run.hp - 6);
            var pool = QP.unownedRelics(run);
            if (pool.length) { gainRelic(pool[Math.floor(rng() * pool.length)]); return 'Scalding, but the thing in your hand is priceless.'; }
            run.gold += 45; return 'Only coins at the bottom. Still, coins.';
          } },
      ] },
    { title: 'The Wax Confessional', art: '⬤',
      text: 'Speak a flaw into the wax and it seals it away forever. The seal, however, is heavy.',
      choices: [
        { label: 'Confess a card (remove a random card, −20 gold)', apply: function (run, rng) {
            run.gold = Math.max(0, run.gold - 20);
            if (run.deck.length > 5) run.deck.splice(Math.floor(rng() * run.deck.length), 1);
            return 'The wax takes it. Your deck feels lighter already.';
          } },
        { label: 'Confess nothing (gain 12 gold)', apply: function (run) {
            run.gold += 12; return 'Silence, it turns out, also pays.';
          } },
      ] },
    { title: 'Mercury Fountain', art: '☿',
      text: 'Liquid silver arcs between porcelain basins. Drinking is traditional. So is regretting it.',
      choices: [
        { label: 'Drink deep (+7 Max HP, −10 HP now)', apply: function (run) {
            run.maxHp += 7; run.hp = Math.max(1, run.hp - 10);
            return 'Your reflection in the basin now has a silver smile.';
          } },
        { label: 'Bottle it to sell (+55 gold)', apply: function (run) {
            run.gold += 55; return 'The Vault pays well for bottled moonlight.';
          } },
      ] },
  ];

  function rollEvent() {
    var rng = runRng();
    return EVENTS[Math.floor(rng() * EVENTS.length)];
  }

  function chooseEvent(index) {
    var choice = state.eventData.choices[index];
    var result = choice.apply(state.run, runRng());
    QP.playSound('coin');
    state.eventData = { title: state.eventData.title, art: state.eventData.art, text: result, choices: [] , resolved: true};
    completeNode();
    persist();
    render();
  }

  function kilnHeal() {
    var run = state.run;
    var amount = Math.round(run.maxHp * 0.3);
    run.hp = Math.min(run.maxHp, run.hp + amount);
    QP.playSound('gild');
    completeNode();
    state.screen = 'map';
    persist();
    render();
  }

  function kilnUpgrade() {
    state.screen = 'upgrade';
    render();
  }

  function applyUpgrade(deckIndex) {
    var card = state.run.deck[deckIndex];
    if (!card || card.upgraded) return;
    card.upgraded = true;
    QP.playSound('shatter');
    completeNode();
    state.screen = 'map';
    persist();
    render();
  }

  function rollShop() {
    var rng = runRng();
    var cards = rollDraft(rng, 3).map(function (id) {
      var rarity = QP.CARDS[id].rarity;
      var price = rarity === 'rare' ? 150 : rarity === 'uncommon' ? 95 : 60;
      return { id: id, price: QP.shopPrice(state.run, price), sold: false };
    });
    var pool = QP.unownedRelics(state.run);
    var relic = pool.length ? { id: pool[Math.floor(rng() * pool.length)], price: QP.shopPrice(state.run, 160), sold: false } : null;
    return { cards: cards, relic: relic, healPrice: QP.shopPrice(state.run, 50), removePrice: QP.shopPrice(state.run, 75), healed: false };
  }

  function buyShopCard(index) {
    var item = state.shopStock.cards[index];
    if (!item || item.sold || state.run.gold < item.price) return;
    state.run.gold -= item.price;
    item.sold = true;
    state.run.deck.push({ id: item.id, upgraded: false });
    QP.playSound('coin');
    persist(); render();
  }

  function buyShopRelic() {
    var item = state.shopStock.relic;
    if (!item || item.sold || state.run.gold < item.price) return;
    state.run.gold -= item.price;
    item.sold = true;
    gainRelic(item.id);
    QP.playSound('coin');
    persist(); render();
  }

  function buyShopHeal() {
    var stock = state.shopStock;
    if (stock.healed || state.run.gold < stock.healPrice) return;
    state.run.gold -= stock.healPrice;
    stock.healed = true;
    state.run.hp = Math.min(state.run.maxHp, state.run.hp + 25);
    QP.playSound('gild');
    persist(); render();
  }

  function leaveVault() {
    completeNode();
    state.screen = 'map';
    persist();
    render();
  }

  // ---------- narration: events → floaters, sounds, log ----------
  function narrateEvents(events) {
    state.floaters = [];
    events.forEach(function (ev) {
      if (ev.type === 'play') { QP.playSound('cardPlay'); pushLog('You play ' + ev.card.name + '.'); }
      else if (ev.type === 'damage') {
        state.floaters.push({ where: enemyKey(ev.target), text: '−' + ev.amount, cls: ev.source === 'gild' ? 'floater-gild' : 'floater-damage' });
        QP.playSound(ev.source === 'gild' ? 'gild' : 'hit');
      }
      else if (ev.type === 'blocked') state.floaters.push({ where: enemyKey(ev.target), text: '🛡 ' + ev.amount, cls: 'floater-block' });
      else if (ev.type === 'crack') {
        state.floaters.push({ where: enemyKey(ev.target), text: '✸ Crack ' + ev.total + '/' + QP.SHATTER_AT, cls: 'floater-crack' });
        QP.playSound('crack');
      }
      else if (ev.type === 'shatter') {
        state.banner = '✸ SHATTER! −' + ev.amount;
        state.floaters.push({ where: enemyKey(ev.target), text: 'SHATTER −' + ev.amount, cls: 'floater-shatter' });
        QP.playSound('shatter');
        pushLog(ev.target.name + ' SHATTERS for ' + ev.amount + '; shards crack the others.');
        clearBannerSoon();
      }
      else if (ev.type === 'gild' && ev.amount > 0) {
        state.banner = '✦ GILDED ×' + ev.amount + (ev.energyBack ? '  (+' + ev.energyBack + ' ☿)' : '');
        pushLog('You gild ' + ev.amount + ' Crack on ' + ev.target.name + ' into silver damage.');
        clearBannerSoon();
      }
      else if (ev.type === 'amalgamate') pushLog('Amalgamate drags ' + ev.amount + ' Crack onto ' + ev.target.name + '.');
      else if (ev.type === 'enemyDown') { QP.playSound('enemyDown'); pushLog(ev.target.name + ' breaks into shards.'); }
      else if (ev.type === 'playerDamage') {
        if (ev.amount > 0) {
          state.floaters.push({ where: 'hero', text: '−' + ev.amount, cls: 'floater-damage' });
          QP.playSound('hurt');
        }
      }
      else if (ev.type === 'playerBlocked') state.floaters.push({ where: 'hero', text: '🛡 ' + ev.amount, cls: 'floater-block' });
      else if (ev.type === 'playerBlock') { QP.playSound('block'); state.floaters.push({ where: 'hero', text: '🛡 +' + ev.amount, cls: 'floater-block' }); }
      else if (ev.type === 'heal') state.floaters.push({ where: 'hero', text: '♥ +' + ev.amount, cls: 'floater-heal' });
      else if (ev.type === 'relic') pushLog(ev.text);
      else if (ev.type === 'enemyAct') pushLog(ev.target.name + ': ' + QP.intentLabel(ev.intent) + '.');
      else if (ev.type === 'reshuffle') pushLog('Discard reshuffled into the deck.');
    });
  }

  function enemyKey(enemy) { return 'enemy-' + state.combat.enemies.indexOf(enemy); }
  function pushLog(line) {
    state.log.push(line);
    if (state.log.length > 5) state.log = state.log.slice(-5);
  }

  var bannerTimer = null;
  function clearBannerSoon() {
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () {
      if (state.banner) { state.banner = ''; if (state.screen === 'combat') render(); }
    }, 1500);
  }

  // ---------- rendering ----------
  function topBarHtml() {
    var run = state.run;
    if (!run) return '';
    var relics = run.relics.map(function (id) {
      var r = QP.RELICS[id];
      return '<span class="relic-chip" title="' + QP.escapeHtml(r.name + ' — ' + r.text) + '">' + r.glyph + ' ' + QP.escapeHtml(r.name) + '</span>';
    }).join('') || '<span class="relic-chip relic-none">no relics yet — elites carry them</span>';
    return '<header class="topbar">'
      + '<div class="brand">☿ Quicksilver <span>&amp;</span> Porcelain</div>'
      + '<div class="top-stats">'
      + '<span class="stat hp-stat" title="Health">♥ ' + run.hp + '/' + run.maxHp + '</span>'
      + '<span class="stat gold-stat" title="Gold">⬤ ' + run.gold + ' gold</span>'
      + '<span class="stat" title="Floor">Floor ' + (run.floor + 1) + '/9</span>'
      + '<span class="stat" title="Deck size">🂠 ' + run.deck.length + ' cards</span>'
      + '<span class="stat seed-stat" title="Run seed">seed ' + run.seed + '</span>'
      + '</div>'
      + '<div class="top-actions">'
      + '<button class="mini-btn" data-action="deck">Deck</button>'
      + '<button class="mini-btn" data-action="help">? Help</button>'
      + '<button class="mini-btn" data-action="mute">' + (QP.isMuted() ? '🔇 Sound off' : '🔊 Sound on') + '</button>'
      + '<button class="mini-btn" data-action="pause">⏸ Pause</button>'
      + '</div>'
      + '<div class="relic-bar" aria-label="Relics">' + relics + '</div>'
      + '</header>';
  }

  function hpBarHtml(current, max, cls) {
    var pct = Math.max(0, Math.min(100, Math.round(current / max * 100)));
    return '<div class="hpbar ' + (cls || '') + '"><div class="hpbar-fill" style="width:' + pct + '%"></div>'
      + '<span class="hpbar-text">♥ ' + current + ' / ' + max + '</span></div>';
  }

  function floatersFor(where) {
    return state.floaters.filter(function (f) { return f.where === where; })
      .map(function (f, i) {
        return '<span class="floater ' + f.cls + '" style="--fi:' + i + '">' + QP.escapeHtml(f.text) + '</span>';
      }).join('');
  }

  function combatHtml() {
    var run = state.run, combat = state.combat;
    var targeting = state.selectedCard != null;
    var enemies = combat.enemies.map(function (enemy, i) {
      if (enemy.hp <= 0) {
        return '<div class="enemy-slot defeated"><div class="shard-pile">✸<span>' + QP.escapeHtml(enemy.name) + '<br>shattered</span></div></div>';
      }
      var intentCls = 'intent intent-' + enemy.intent.kind;
      var status = '';
      if (enemy.crack > 0) status += '<span class="status-chip crack-chip" title="Crack: attacks bite +1 per stack; shatters at ' + QP.SHATTER_AT + '">✸ Crack ' + enemy.crack + '/' + QP.SHATTER_AT + '</span>';
      if (enemy.block > 0) status += '<span class="status-chip block-chip">🛡 ' + enemy.block + '</span>';
      if (enemy.strength > 0) status += '<span class="status-chip buff-chip">⬆ STR +' + enemy.strength + '</span>';
      if (enemy.weak > 0) status += '<span class="status-chip weak-chip">⬇ Weak ' + enemy.weak + '</span>';
      return '<div class="enemy-slot">'
        + '<div class="' + intentCls + '" title="' + QP.escapeHtml(QP.intentTooltip(enemy)) + '">' + QP.intentLabel(enemy.intent) + '</div>'
        + '<button type="button" class="enemy-figure' + (targeting ? ' targetable' : '') + '" data-enemy-index="' + i + '" '
        + 'aria-label="' + QP.escapeHtml(enemy.name + ', ' + enemy.hp + ' HP. ' + QP.intentTooltip(enemy)) + '">'
        + QP.enemySvg(enemy) + floatersFor('enemy-' + i) + '</button>'
        + '<div class="enemy-name">' + QP.escapeHtml(enemy.name) + '</div>'
        + hpBarHtml(enemy.hp, enemy.maxHp, 'enemy-hp')
        + '<div class="status-row">' + status + '</div>'
        + '</div>';
    }).join('');

    var heroStatus = '';
    if (combat.block > 0) heroStatus += '<span class="status-chip block-chip big-chip">🛡 Block ' + combat.block + '</span>';
    if (combat.playerWeak > 0) heroStatus += '<span class="status-chip weak-chip">⬇ Weak ' + combat.playerWeak + '</span>';
    if (combat.powers.vein) heroStatus += '<span class="status-chip power-chip">≋ Silver Vein</span>';
    if (combat.powers.kiln) heroStatus += '<span class="status-chip power-chip">♥ Kiln Heart</span>';

    var energyOrbs = '';
    for (var e = 0; e < Math.max(combat.maxEnergy, combat.energy); e++) {
      energyOrbs += '<span class="energy-orb' + (e < combat.energy ? ' filled' : '') + '">☿</span>';
    }

    return '<section class="arena">'
      + QP.arenaBackdropSvg()
      + (state.banner ? '<div class="banner">' + QP.escapeHtml(state.banner) + '</div>' : '')
      + '<div class="arena-floor">'
      + '<div class="hero-slot">'
      + '<div class="hero-figure">' + QP.heroSvg(false) + floatersFor('hero') + '</div>'
      + '<div class="enemy-name hero-name">The Porcelain Duelist</div>'
      + hpBarHtml(run.hp, run.maxHp, 'hero-hp')
      + '<div class="status-row">' + heroStatus + '</div>'
      + '</div>'
      + '<div class="enemy-row">' + enemies + '</div>'
      + '</div>'
      + '<div class="combat-log" aria-live="polite">' + state.log.map(function (l) {
          return '<div>' + QP.escapeHtml(l) + '</div>';
        }).join('') + '</div>'
      + '</section>'
      + '<section class="hand-zone">'
      + '<div class="pile pile-draw" title="Draw pile"><span class="pile-count">' + combat.drawPile.length + '</span><span class="pile-label">DECK</span></div>'
      + '<div class="energy-counter" title="Mercury energy: cards cost Mercury; it refills each turn">'
      + '<div class="energy-orbs">' + energyOrbs + '</div>'
      + '<div class="energy-text">☿ ' + combat.energy + ' / ' + combat.maxEnergy + ' MERCURY</div></div>'
      + '<div class="hand">' + QP.handHtml(combat, state.selectedCard) + '</div>'
      + '<div class="turn-controls">'
      + '<div class="turn-label">Turn ' + combat.turn + (targeting ? ' · pick a target 🎯' : '') + '</div>'
      + '<button type="button" class="end-turn-btn" data-action="end-turn">END TURN ⏭<span>E / Space</span></button>'
      + '<div class="pile pile-discard" title="Discard pile"><span class="pile-count">' + combat.discardPile.length + '</span><span class="pile-label">DISCARD</span></div>'
      + '</div>'
      + '</section>';
  }

  function mapHtml() {
    var run = state.run;
    var reachable = QP.reachableNodes(run.map, run.currentNodeId);
    var floors = run.map.floors;
    // Row height 82 with r=24 nodes: a label under one room (baseline +40)
    // now clears the room below it (its circle top sits at +58) — no more
    // labels printed across the next row of circles.
    var W = 880, rowH = 82, H = floors.length * rowH + 30;
    function nodePos(node) {
      var row = floors[node.floor];
      var x = row.length === 1 ? W / 2 : 130 + (W - 260) * node.index / (row.length - 1);
      var y = H - 58 - node.floor * rowH;
      return { x: x, y: y };
    }
    // Shortest road from where you stand to the King, drawn in gold so the
    // climb — and how far the crown still is — reads at a glance.
    var routeEdges = {};
    (function markRoute() {
      var start = run.currentNodeId;
      if (!start) return;
      var prev = {}, queue = [start], seen = {};
      seen[start] = true;
      while (queue.length) {
        var id = queue.shift();
        if (id === run.map.bossId) break;
        run.map.byId[id].next.forEach(function (n) {
          if (!seen[n]) { seen[n] = true; prev[n] = id; queue.push(n); }
        });
      }
      var cur = run.map.bossId;
      while (prev[cur]) { routeEdges[prev[cur] + '>' + cur] = true; cur = prev[cur]; }
    })();
    var edges = '';
    floors.forEach(function (row) {
      row.forEach(function (node) {
        var a = nodePos(node);
        node.next.forEach(function (nextId) {
          var b = nodePos(run.map.byId[nextId]);
          var live = reachable.indexOf(nextId) >= 0 && (run.currentNodeId === node.id || (!run.currentNodeId && node.floor === 0));
          var onRoute = !!routeEdges[node.id + '>' + nextId];
          edges += '<path d="M' + a.x + ' ' + a.y + ' Q' + ((a.x + b.x) / 2) + ' ' + ((a.y + b.y) / 2) + ' ' + b.x + ' ' + b.y + '" '
            + 'class="map-edge' + (onRoute ? ' map-edge-route' : '') + (live ? ' map-edge-live' : '')
            + (node.done && !onRoute ? ' map-edge-done' : '') + '"/>';
        });
      });
    });
    var floorTicks = floors.map(function (row, f) {
      var y = H - 58 - f * rowH;
      return '<text x="36" y="' + (y + 5) + '" class="map-floor-tick">F' + (f + 1) + '</text>'
        + '<line x1="58" y1="' + y + '" x2="82" y2="' + y + '" class="map-floor-rule"/>';
    }).join('');
    var nodes = '', youMarker = '';
    floors.forEach(function (row) {
      row.forEach(function (node) {
        var p = nodePos(node);
        var meta = QP.NODE_TYPES[node.type];
        var isReachable = reachable.indexOf(node.id) >= 0;
        var isCurrent = run.currentNodeId === node.id;
        var cls = 'map-node node-' + node.type
          + (isReachable ? ' reachable' : '') + (node.done ? ' done' : '') + (isCurrent ? ' current' : '');
        nodes += '<g class="' + cls + '" ' + (isReachable ? 'data-node-id="' + node.id + '" tabindex="0" role="button"' : '')
          + ' aria-label="' + QP.escapeHtml(meta.label + '. ' + meta.hint) + '">'
          + '<title>' + QP.escapeHtml(meta.label + ' — ' + meta.hint) + '</title>'
          + '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + (node.type === 'boss' ? 34 : 24) + '"/>'
          + '<text x="' + p.x + '" y="' + (p.y + 8) + '" class="map-node-icon">' + meta.icon + '</text>'
          + (node.done && !isCurrent
              ? '<text x="' + (p.x + 22) + '" y="' + (p.y - 16) + '" class="map-done-tick">✓</text>' : '')
          + '<text x="' + p.x + '" y="' + (p.y + (node.type === 'boss' ? 54 : 40)) + '" class="map-node-label">' + meta.label + '</text>'
          + '</g>';
        if (isCurrent) {
          // Side pill, drawn after every node: above/below would collide
          // with the neighbouring rows' circles and labels.
          var pillX = p.x > W / 2 ? p.x - 108 : p.x + 40;
          youMarker = '<g class="map-you"><rect x="' + pillX + '" y="' + (p.y - 13)
            + '" width="68" height="26" rx="13"/>'
            + '<text x="' + (pillX + 34) + '" y="' + (p.y + 5) + '">'
            + (p.x > W / 2 ? 'YOU ▶' : '◀ YOU') + '</text></g>';
        }
      });
    });
    return '<section class="panel map-panel">'
      + '<h2>⚙ The Astrolabe Road</h2>'
      + '<p class="panel-sub">Choose a glowing room. Every road climbs to the Unfired King — '
      + 'detour for relics and rest, or rush the crown. ♥ ' + run.hp + '/' + run.maxHp
      + ' · ⬤ ' + run.gold + ' gold · 🂠 ' + run.deck.length + ' cards</p>'
      + '<svg class="run-map" viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="Run map">'
      + '<circle cx="' + (W / 2) + '" cy="' + (H / 2) + '" r="' + (H / 2.4) + '" class="map-ring"/>'
      + '<circle cx="' + (W / 2) + '" cy="' + (H / 2) + '" r="' + (H / 3.1) + '" class="map-ring map-ring-dashed"/>'
      + floorTicks + edges + nodes + youMarker + '</svg>'
      + '<div class="map-legend">'
      + Object.keys(QP.NODE_TYPES).map(function (t) {
          return '<span><b>' + QP.NODE_TYPES[t].icon + ' ' + QP.NODE_TYPES[t].label + '</b> ' + QP.NODE_TYPES[t].hint + '</span>';
        }).join('')
      + '</div></section>';
  }

  function draftHtml() {
    var relicLine = state.draftRelic
      ? '<p class="reward-relic">♛ Elite relic: <b>' + QP.RELICS[state.draftRelic].glyph + ' '
        + QP.escapeHtml(QP.RELICS[state.draftRelic].name) + '</b> — ' + QP.escapeHtml(QP.RELICS[state.draftRelic].text) + '</p>'
      : '';
    return '<section class="panel draft-panel">'
      + '<h2>✦ Victory — Draft a Card</h2>'
      + '<p class="panel-sub">Spoils: <b class="gold-text">⬤ +' + state.draftGold + ' gold</b> · ♥ '
      + state.run.hp + '/' + state.run.maxHp + '. Choose one card for your deck, or skip to stay lean.</p>'
      + relicLine
      + '<div class="draft-row">'
      + state.draftChoices.map(function (id) {
          return QP.cardHtml(QP.makeCardInstance(id, false), { dataAttr: ' data-draft-id="' + id + '"' });
        }).join('')
      + '</div>'
      + '<button type="button" class="big-btn ghost-btn" data-action="skip-draft">Skip — keep the deck lean</button>'
      + '</section>';
  }

  function eventHtml() {
    var ev = state.eventData;
    var choices = ev.resolved
      ? '<button type="button" class="big-btn" data-action="event-done">Back to the road ⚙</button>'
      : ev.choices.map(function (c, i) {
          return '<button type="button" class="choice-btn" data-event-choice="' + i + '">' + QP.escapeHtml(c.label) + '</button>';
        }).join('');
    return '<section class="panel event-panel"><div class="event-art">' + ev.art + '</div>'
      + '<h2>' + QP.escapeHtml(ev.title) + '</h2>'
      + '<p class="event-text">' + QP.escapeHtml(ev.text) + '</p>'
      + '<div class="choice-col">' + choices + '</div></section>';
  }

  function kilnHtml() {
    var heal = Math.round(state.run.maxHp * 0.3);
    return '<section class="panel kiln-panel"><div class="event-art">♨</div>'
      + '<h2>The Kiln Rest</h2>'
      + '<p class="event-text">The great kiln breathes warm and patient. ♥ ' + state.run.hp + '/' + state.run.maxHp
      + '. Rest in the heat, or feed a card to the fire and take it out stronger.</p>'
      + '<div class="choice-col">'
      + '<button type="button" class="choice-btn" data-action="kiln-heal">♨ Rest — heal ' + heal + ' HP</button>'
      + '<button type="button" class="choice-btn" data-action="kiln-upgrade">✦ Fire a card — upgrade one card</button>'
      + '</div></section>';
  }

  function upgradeHtml() {
    return '<section class="panel"><h2>✦ Choose a Card to Fire</h2>'
      + '<p class="panel-sub">Upgraded cards hit harder, guard deeper and crack wider. Already-fired cards are marked +.</p>'
      + '<div class="deck-grid">'
      + state.run.deck.map(function (ref, i) {
          var card = QP.makeCardInstance(ref.id, ref.upgraded);
          return QP.cardHtml(card, { small: true, dataAttr: ref.upgraded ? ' disabled' : ' data-upgrade-index="' + i + '"' });
        }).join('')
      + '</div></section>';
  }

  function vaultHtml() {
    var stock = state.shopStock, run = state.run;
    function priceTag(price) {
      return '<span class="price-tag' + (run.gold < price ? ' too-expensive' : '') + '">⬤ ' + price + '</span>';
    }
    var relicBlock = stock.relic
      ? '<div class="shop-relic' + (stock.relic.sold ? ' sold' : '') + '"><div class="shop-relic-glyph">'
        + QP.RELICS[stock.relic.id].glyph + '</div><b>' + QP.escapeHtml(QP.RELICS[stock.relic.id].name) + '</b>'
        + '<p>' + QP.escapeHtml(QP.RELICS[stock.relic.id].text) + '</p>'
        + (stock.relic.sold ? '<span class="sold-tag">SOLD</span>'
          : '<button type="button" class="big-btn" data-action="buy-relic">Buy ' + priceTag(stock.relic.price) + '</button>')
        + '</div>'
      : '<div class="shop-relic sold"><p>Every relic is already yours.</p></div>';
    return '<section class="panel vault-panel"><h2>⚖ The Silver Vault</h2>'
      + '<p class="panel-sub">⬤ ' + run.gold + ' gold · ♥ ' + run.hp + '/' + run.maxHp
      + '. The keeper weighs everything twice and smiles once.</p>'
      + '<div class="draft-row">'
      + stock.cards.map(function (item, i) {
          if (item.sold) return '<div class="card sold-card"><span class="sold-tag">SOLD</span></div>';
          return '<div class="shop-item">' + QP.cardHtml(QP.makeCardInstance(item.id, false), { dataAttr: ' data-shop-index="' + i + '"' })
            + priceTag(item.price) + '</div>';
        }).join('')
      + relicBlock + '</div>'
      + '<div class="choice-col">'
      + (stock.healed ? '<span class="sold-tag">Repairs done</span>'
        : '<button type="button" class="choice-btn" data-action="buy-heal">♥ Porcelain repairs — heal 25 for ⬤ ' + stock.healPrice + '</button>')
      + '<button type="button" class="big-btn" data-action="leave-vault">Leave the Vault ⚙</button>'
      + '</div></section>';
  }

  function titleHtml() {
    var saved = QP.loadRun();
    return '<section class="title-screen">'
      + QP.arenaBackdropSvg()
      + '<div class="title-card">'
      + '<div class="title-hero">' + QP.heroSvg(true) + '</div>'
      + '<h1>Quicksilver<br><span>&amp; Porcelain</span></h1>'
      + '<p class="title-tag">A roguelike deckbuilder of cracked porcelain and liquid silver. '
      + 'Stack <b>✸ Crack</b> until enemies <b>SHATTER</b> in chains — or <b>✦ Gild</b> their fractures '
      + 'into damage and fresh Mercury. Climb the astrolabe road and break the Unfired King.</p>'
      + '<div class="title-how">'
      + '<span>🂠 Deck of 10 → draft after every duel</span>'
      + '<span>☿ 3 Mercury a turn · hand of 5</span>'
      + '<span>⚔ Intents above heads never lie</span>'
      + '<span>⚙ 9 floors · elites, events, kiln, vault, boss</span>'
      + '</div>'
      + '<div class="title-actions">'
      + '<button type="button" class="big-btn title-btn" data-action="new-run">⚔ Begin a New Run</button>'
      + (saved ? '<button type="button" class="big-btn ghost-btn" data-action="continue-run">Continue — floor '
          + (saved.floor + 1) + ', ♥ ' + saved.hp + '/' + saved.maxHp + ', seed ' + saved.seed + '</button>' : '')
      + '<button type="button" class="big-btn ghost-btn" data-action="help">? How to Play</button>'
      + '</div>'
      + '<p class="title-keys">Mouse: click a card, then its target · Keys: 1–9 cards, E end turn, M map, H help, Esc pause</p>'
      + '</div></section>';
  }

  function endHtml() {
    return '<section class="panel end-panel"><h2>' + QP.escapeHtml(state.endTitle) + '</h2>'
      + '<p class="event-text">' + QP.escapeHtml(state.endText) + '</p>'
      + '<div class="choice-col"><button type="button" class="big-btn title-btn" data-action="new-run">⚔ Begin a New Run</button></div>'
      + '</section>';
  }

  function modalHtml() {
    if (!state.modal) return '';
    var body = '';
    if (state.modal === 'help') {
      body = '<h2>? How to Duel</h2><div class="help-text">'
        + '<p><b>Goal:</b> climb 9 floors of the astrolabe road and shatter THE UNFIRED KING. Death ends the run; every run\'s map, drafts and enemies differ by seed.</p>'
        + '<p><b>☿ Mercury</b> is energy: 3 per turn, cards cost 0–3. You draw 5 cards a turn; unplayed cards discard. <b>END TURN</b> (E / Space) lets enemies act.</p>'
        + '<p><b>⚔ Intents never lie.</b> The icon + number above an enemy is exactly its next move: attack, block, buff (⬆ Strength), or debuff (⬇ Weak / Mercury steal). Plan around the big hits.</p>'
        + '<p><b>✸ Crack</b> stacks on enemies. Your attacks bite +1 per Crack. At <b>5 Crack</b> porcelain <b>SHATTERS</b>: 12 damage, and shards give every other enemy +2 Crack — chains can clear a room.</p>'
        + '<p><b>✦ Gild</b> pours silver into fractures: convert all Crack on a target into heavy damage plus 1 Mercury per 3 converted. <b>⬢ Amalgamate</b> drags every enemy\'s Crack onto one victim.</p>'
        + '<p><b>🛡 Block</b> soaks damage and fades each turn. <b>⬇ Weak</b> cuts attack damage by 25%. After each duel, draft 1 of 3 cards; elites drop relics; the Kiln heals or upgrades; the Vault sells.</p>'
        + '<p><b>Keys:</b> 1–9 select/play cards, E or Space end turn, M map (between rooms), H help, Esc pause/cancel target.</p>'
        + '</div>';
    } else if (state.modal === 'pause') {
      body = '<h2>⏸ Paused</h2><p class="event-text">The kiln holds its breath. Your run is saved automatically.</p>'
        + '<div class="choice-col">'
        + '<button type="button" class="choice-btn" data-action="close-modal">Resume the duel</button>'
        + '<button type="button" class="choice-btn" data-action="mute">' + (QP.isMuted() ? '🔇 Sound is off — turn on' : '🔊 Sound is on — mute') + '</button>'
        + '<button type="button" class="choice-btn" data-action="abandon">Abandon run (back to title)</button>'
        + '</div>';
    } else if (state.modal === 'deck') {
      body = '<h2>🂠 Your Deck (' + state.run.deck.length + ')</h2><div class="deck-grid">'
        + state.run.deck.map(function (ref) {
            return QP.cardHtml(QP.makeCardInstance(ref.id, ref.upgraded), { small: true });
          }).join('') + '</div>';
    }
    return '<div class="modal-backdrop" data-action="close-modal"><div class="modal-card" role="dialog">'
      + body + '<button type="button" class="big-btn" data-action="close-modal">Close</button></div></div>';
  }

  function render() {
    var html = '';
    if (state.screen === 'title') html = titleHtml();
    else {
      html = topBarHtml();
      if (state.screen === 'map') html += mapHtml();
      else if (state.screen === 'combat') html += combatHtml();
      else if (state.screen === 'draft') html += draftHtml();
      else if (state.screen === 'event') html += eventHtml();
      else if (state.screen === 'kiln') html += kilnHtml();
      else if (state.screen === 'upgrade') html += upgradeHtml();
      else if (state.screen === 'vault') html += vaultHtml();
      else if (state.screen === 'end') html += endHtml();
    }
    html += modalHtml();
    root.innerHTML = html;
  }

  // ---------- input wiring (one delegated listener) ----------
  root.addEventListener('click', function (event) {
    var el = event.target.closest('[data-action],[data-hand-index],[data-enemy-index],[data-node-id],[data-draft-id],[data-event-choice],[data-upgrade-index],[data-shop-index]');
    if (!el) return;
    if (el.dataset.handIndex != null) { clickCard(Number(el.dataset.handIndex)); return; }
    if (el.dataset.enemyIndex != null) { clickEnemy(Number(el.dataset.enemyIndex)); return; }
    if (el.dataset.nodeId) { enterNode(el.dataset.nodeId); return; }
    if (el.dataset.draftId) { pickDraft(el.dataset.draftId); return; }
    if (el.dataset.eventChoice != null) { chooseEvent(Number(el.dataset.eventChoice)); return; }
    if (el.dataset.upgradeIndex != null) { applyUpgrade(Number(el.dataset.upgradeIndex)); return; }
    if (el.dataset.shopIndex != null) { buyShopCard(Number(el.dataset.shopIndex)); return; }
    var action = el.dataset.action;
    if (action === 'new-run') { state.modal = null; startFreshRun(); }
    else if (action === 'continue-run') continueRun();
    else if (action === 'end-turn') clickEndTurn();
    else if (action === 'skip-draft') pickDraft(null);
    else if (action === 'event-done') { state.screen = 'map'; render(); }
    else if (action === 'kiln-heal') kilnHeal();
    else if (action === 'kiln-upgrade') kilnUpgrade();
    else if (action === 'buy-relic') buyShopRelic();
    else if (action === 'buy-heal') buyShopHeal();
    else if (action === 'leave-vault') leaveVault();
    else if (action === 'help') { state.modal = 'help'; render(); }
    else if (action === 'pause') { state.modal = 'pause'; render(); }
    else if (action === 'deck') { state.modal = 'deck'; render(); }
    else if (action === 'mute') {
      QP.setMuted(!QP.isMuted());
      QP.saveSettings({ muted: QP.isMuted() });
      render();
    }
    else if (action === 'abandon') {
      QP.clearRun();
      state.modal = null; state.run = null; state.combat = null; state.screen = 'title';
      render();
    }
    else if (action === 'close-modal') {
      if (event.target === el || el.tagName === 'BUTTON') { state.modal = null; render(); }
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      if (state.modal) { state.modal = null; render(); }
      else if (state.selectedCard != null) { state.selectedCard = null; render(); }
      else if (state.screen !== 'title') { state.modal = 'pause'; render(); }
      return;
    }
    if (state.modal) return;
    var key = event.key.toLowerCase();
    if (key === 'h') { state.modal = 'help'; render(); return; }
    if (state.screen === 'combat') {
      if (key === 'e' || key === ' ') { event.preventDefault(); clickEndTurn(); }
      else if (/^[1-9]$/.test(key)) clickCard(Number(key) - 1);
    }
  });

  render();
})();
