// relics.js — the relic shelf of Quicksilver & Porcelain.
// One job: relic definitions plus tiny pure queries the combat engine asks.
// Every relic changes a real number somewhere; none is decoration.
(function () {
  'use strict';
  var QP = (window.QP = window.QP || {});

  var RELICS = {
    wax_stamp:    { name: 'Wax Stamp', glyph: '⬤', text: 'Start each combat with 6 Block.' },
    mercury_flask:{ name: 'Mercury Flask', glyph: '☿', text: '+1 Mercury on your first turn of each combat.' },
    hairline_lens:{ name: 'Hairline Lens', glyph: '◎', text: 'Your first Crack each combat applies +2 more.' },
    gilders_brush:{ name: "Gilder's Brush", glyph: '✦', text: 'Gild deals +1 damage per Crack converted.' },
    shard_charm:  { name: 'Shard Charm', glyph: '✸', text: 'Shatters deal +6 damage and chain +1 extra Crack.' },
    kiln_coal:    { name: 'Kiln Coal', glyph: '♨', text: 'Heal 4 after every combat.' },
    silver_scale: { name: 'Silver Scale', glyph: '⚖', text: 'Gain +25% gold from every reward.' },
    astrolabe_key:{ name: 'Astrolabe Key', glyph: '⚿', text: 'Draw +1 card on your first turn of each combat.' },
    porcelain_heart:{ name: 'Porcelain Heart', glyph: '♥', text: '+14 Max HP. Heal 14 now.' },
    vault_seal:   { name: 'Vault Seal', glyph: '♜', text: 'Everything in the Vault costs 25% less.' },
    echo_bell:    { name: 'Echo Bell', glyph: '🔔', text: 'Every 3rd card you play each turn draws 1.' },
    cobalt_ink:   { name: 'Cobalt Ink', glyph: '✒', text: 'Draft rewards offer 4 cards instead of 3.' },
  };

  function hasRelic(run, id) { return run.relics.indexOf(id) >= 0; }

  function unownedRelics(run) {
    return Object.keys(RELICS).filter(function (id) { return !hasRelic(run, id); });
  }

  function goldWithRelics(run, amount) {
    return hasRelic(run, 'silver_scale') ? Math.round(amount * 1.25) : amount;
  }

  function shopPrice(run, amount) {
    return hasRelic(run, 'vault_seal') ? Math.ceil(amount * 0.75) : amount;
  }

  QP.RELICS = RELICS;
  QP.hasRelic = hasRelic;
  QP.unownedRelics = unownedRelics;
  QP.goldWithRelics = goldWithRelics;
  QP.shopPrice = shopPrice;
})();
