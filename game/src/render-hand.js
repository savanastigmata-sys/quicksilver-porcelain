// render-hand.js — cards as porcelain tiles you can read at a glance.
// One job: card HTML (cost orb, kind ribbon, glyph art, rules text) and the
// fanned hand. Hover lifts and zooms; a selected card stays raised while
// you pick its target; unaffordable cards dim but stay legible.
(function () {
  'use strict';
  var QP = (window.QP = window.QP || {});

  var KIND_CLASS = { Attack: 'kind-attack', Skill: 'kind-skill', Power: 'kind-power' };

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function cardHtml(card, opts) {
    opts = opts || {};
    var classes = ['card', KIND_CLASS[card.kind] || 'kind-skill'];
    if (card.upgraded) classes.push('upgraded');
    if (opts.selected) classes.push('selected');
    if (opts.unaffordable) classes.push('unaffordable');
    if (opts.small) classes.push('card-small');
    var keyHint = opts.keyHint != null ? '<span class="card-key">' + opts.keyHint + '</span>' : '';
    var targetHint = card.target === 'enemy' ? '🎯 target' : card.target === 'all' ? '✳ all enemies' : '◍ self';
    var rarityGem = card.rarity && card.rarity !== 'starter'
      ? '<span class="card-rarity rarity-' + card.rarity + '" title="' + card.rarity + ' card">◆ '
        + card.rarity.toUpperCase() + '</span>'
      : '';
    return '<button type="button" class="' + classes.join(' ') + '"'
      + (opts.handIndex != null ? ' data-hand-index="' + opts.handIndex + '"' : '')
      + (opts.dataAttr || '')
      + ' aria-label="' + escapeHtml(card.name + ', cost ' + card.cost + '. ' + card.text) + '">'
      + '<span class="card-cost" title="Mercury cost">' + card.cost + '</span>' + keyHint
      + '<span class="card-name">' + escapeHtml(card.name) + '</span>'
      + '<span class="card-art"><span class="card-glyph">' + card.glyph + '</span>'
      + '<span class="card-art-cracks"></span>' + rarityGem + '</span>'
      + '<span class="card-kind">' + card.kind + ' · ' + targetHint + '</span>'
      + '<span class="card-text">' + escapeHtml(card.text) + '</span>'
      + '</button>';
  }

  function handHtml(combat, selectedIndex) {
    var count = combat.hand.length;
    return combat.hand.map(function (ref, i) {
      var card = QP.makeCardInstance(ref.id, ref.upgraded);
      var angle = count > 1 ? (i - (count - 1) / 2) * 4.5 : 0;
      var lift = count > 1 ? Math.abs(i - (count - 1) / 2) * 7 : 0;
      return '<div class="hand-slot" style="--tilt:' + angle + 'deg;--lift:' + lift + 'px">'
        + cardHtml(card, {
            handIndex: i,
            keyHint: i + 1,
            selected: selectedIndex === i,
            unaffordable: combat.energy < card.cost,
          })
        + '</div>';
    }).join('');
  }

  QP.escapeHtml = escapeHtml;
  QP.cardHtml = cardHtml;
  QP.handHtml = handHtml;
})();
