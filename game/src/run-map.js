// run-map.js — the astrolabe road: a branching map of rooms that ends a run.
// One job: generate the node graph and describe node types. Eight floors of
// choices (fight, elite, event, kiln-rest, vault-shop) climb to the boss.
(function () {
  'use strict';
  var QP = (window.QP = window.QP || {});

  var NODE_TYPES = {
    combat: { icon: '⚔', label: 'Duel', hint: 'Fight. Win gold and draft a card.' },
    elite:  { icon: '♛', label: 'Elite Duel', hint: 'Harder fight. Win a relic.' },
    event:  { icon: '?', label: 'Strange Room', hint: 'A choice with teeth.' },
    kiln:   { icon: '♨', label: 'Kiln Rest', hint: 'Heal, or upgrade a card in the fire.' },
    vault:  { icon: '⚖', label: 'Silver Vault', hint: 'Spend gold: cards, relics, repairs.' },
    boss:   { icon: '☠', label: 'THE UNFIRED KING', hint: 'The run ends here — one way or the other.' },
  };

  var FLOORS = 8; // floors 0..7 of choices, then the boss floor

  function generateRunMap(rng) {
    var floors = [];
    for (var f = 0; f < FLOORS; f++) {
      var width = f === 0 ? 2 : 2 + Math.floor(rng() * 3); // 2..4 rooms
      var row = [];
      for (var i = 0; i < width; i++) {
        row.push({ id: 'f' + f + 'n' + i, floor: f, index: i, type: 'combat', next: [], done: false });
      }
      floors.push(row);
    }
    // Assign room flavours with guarantees: a kiln before the boss, a vault
    // mid-run, elites only from floor 2, events sprinkled, never two
    // non-combat rooms forced on the same floor.
    for (var g = 1; g < FLOORS; g++) {
      var rowG = floors[g];
      rowG.forEach(function (node) {
        var roll = rng();
        if (g >= 2 && roll < 0.16) node.type = 'elite';
        else if (roll < 0.34) node.type = 'event';
        else if (roll < 0.46) node.type = 'kiln';
        else if (roll < 0.56) node.type = 'vault';
        else node.type = 'combat';
      });
      if (rowG.every(function (n) { return n.type !== 'combat' && n.type !== 'elite'; })) {
        rowG[0].type = 'combat';
      }
    }
    floors[FLOORS - 1][0].type = 'kiln'; // breathe before the King
    if (floors[FLOORS - 1].length > 1) floors[FLOORS - 1][1].type = 'elite';
    floors[4][0].type = 'vault';

    var boss = { id: 'boss', floor: FLOORS, index: 0, type: 'boss', next: [], done: false };
    floors.push([boss]);

    // Wire edges: each room connects to 1-2 rooms on the next floor,
    // chosen by horizontal closeness so the road reads cleanly; then make
    // sure every room above floor 0 has at least one road into it.
    for (var h = 0; h < floors.length - 1; h++) {
      var here = floors[h], above = floors[h + 1];
      here.forEach(function (node, idx) {
        var frac = here.length === 1 ? 0.5 : idx / (here.length - 1);
        var sorted = above.slice().sort(function (a, b) {
          var fa = above.length === 1 ? 0.5 : a.index / (above.length - 1);
          var fb = above.length === 1 ? 0.5 : b.index / (above.length - 1);
          return Math.abs(fa - frac) - Math.abs(fb - frac);
        });
        node.next.push(sorted[0].id);
        if (sorted[1] && rng() < 0.55) node.next.push(sorted[1].id);
      });
      above.forEach(function (node) {
        var reached = here.some(function (n) { return n.next.indexOf(node.id) >= 0; });
        if (!reached) {
          var nearest = here[Math.min(here.length - 1, Math.round(node.index * (here.length - 1) / Math.max(1, above.length - 1)))];
          nearest.next.push(node.id);
        }
      });
    }

    var byId = {};
    floors.forEach(function (row) { row.forEach(function (n) { byId[n.id] = n; }); });
    return { floors: floors, byId: byId, bossId: 'boss' };
  }

  // Which rooms may the player enter right now?
  function reachableNodes(map, currentId) {
    if (!currentId) return map.floors[0].map(function (n) { return n.id; });
    var current = map.byId[currentId];
    return current ? current.next.slice() : [];
  }

  QP.NODE_TYPES = NODE_TYPES;
  QP.MAP_FLOORS = FLOORS;
  QP.generateRunMap = generateRunMap;
  QP.reachableNodes = reachableNodes;
})();
