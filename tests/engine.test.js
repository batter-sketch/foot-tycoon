const assert = require('assert');
require('../js/data.js');
const Engine = require('../js/engine.js');
const Data = global.Data;

function makeRng(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('OK  ' + name);
  } catch (e) {
    failed += 1;
    console.error('FAIL ' + name + ' : ' + e.message);
  }
}

function newState(rng) {
  return Engine.newGame(rng, {
    template: Data.USER_CLUB_TEMPLATES[1],
    coachName: 'Test',
    tactic: { formation: '4-4-2', mentality: 'balanced' }
  });
}

function playUserFixture(state, rng) {
  const fixture = Engine.userFixture(state);
  const opp = Engine.opponentFor(state, fixture);
  const result = Engine.simulateFullMatch(state, opp, fixture.homeId === 'user', rng);
  if (fixture.homeId === 'user') {
    fixture.homeScore = result.match.userScore;
    fixture.awayScore = result.match.oppScore;
  } else {
    fixture.homeScore = result.match.oppScore;
    fixture.awayScore = result.match.userScore;
  }
  fixture.played = true;
  return result;
}

test('createPlayer produit un joueur valide', () => {
  const rng = makeRng(1);
  const p = Engine.createPlayer(rng, { overall: 65, position: 'ATT' });
  const ov = Engine.overall(p);
  assert(ov >= 30 && ov <= 95, 'overall hors bornes: ' + ov);
  assert(p.value > 0 && p.wage > 0, 'valeur ou salaire invalide');
  assert(p.name.length > 0, 'nom vide');
});

test('newGame initialise un état complet', () => {
  const rng = makeRng(2);
  const state = newState(rng);
  assert.strictEqual(state.squad.length, 18);
  assert.strictEqual(state.money, Data.USER_CLUB_TEMPLATES[1].money);
  assert.strictEqual(state.league.teams.length, 10);
  assert.strictEqual(state.league.fixtures.length, 90);
  Engine.ensureLineup(state);
  assert.strictEqual(state.lineup.lineup.length, 11);
  assert.strictEqual(new Set(state.lineup.lineup).size, 11, 'doublons dans la composition');
  state.lineup.lineup.forEach(id => {
    const p = Engine.findPlayer(state, id);
    assert(p, 'joueur de composition introuvable');
  });
});

test('roundRobin : chaque équipe joue une fois par round, paires uniques', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  const rounds = Engine.roundRobin(ids);
  assert.strictEqual(rounds.length, 9);
  const seen = new Set();
  rounds.forEach(round => {
    assert.strictEqual(round.length, 5);
    const inRound = new Set();
    round.forEach(([a, b]) => {
      assert(!inRound.has(a) && !inRound.has(b), 'équipe jouant deux fois dans le round');
      inRound.add(a);
      inRound.add(b);
      const key = [a, b].sort().join('-');
      assert(!seen.has(key), 'paire répétée: ' + key);
      seen.add(key);
    });
    assert.strictEqual(inRound.size, 10);
  });
  assert.strictEqual(seen.size, 45);
});

test('chaque semaine a un match pour l utilisateur', () => {
  const rng = makeRng(3);
  const state = newState(rng);
  for (let week = 1; week <= 18; week++) {
    const fixtures = state.league.fixtures.filter(f => f.week === week);
    assert.strictEqual(fixtures.length, 5, 'semaine ' + week);
    const userFixtures = fixtures.filter(f => f.homeId === 'user' || f.awayId === 'user');
    assert.strictEqual(userFixtures.length, 1, 'semaine ' + week + ' : match utilisateur');
  }
});

test('simulation complete : 90 minutes, score coherent, notes joueurs', () => {
  const rng = makeRng(4);
  const state = newState(rng);
  const fixture = Engine.userFixture(state);
  const opp = Engine.opponentFor(state, fixture);
  const moneyBefore = state.money;
  const result = Engine.simulateFullMatch(state, opp, true, rng);
  const m = result.match;
  assert(m.finished, 'match non terminé');
  assert.strictEqual(m.minute, 90);
  assert(Number.isInteger(m.userScore) && m.userScore >= 0);
  assert(Number.isInteger(m.oppScore) && m.oppScore >= 0);
  assert(m.stats.user.shots >= m.userScore, 'tirs insuffisants');
  assert(m.stats.opp.shots >= m.oppScore, 'tirs adverses insuffisants');
  assert(m.events.some(e => e.text.indexOf('sifflet final') >= 0), 'pas de coup de sifflet final');
  assert(result.summary.ratings.length >= 11, 'notes joueurs incomplètes');
  result.summary.ratings.forEach(r => {
    assert(r.rating >= 4 && r.rating <= 10, 'note hors bornes');
  });
  assert.strictEqual(state.money, moneyBefore + result.summary.gate, 'billetterie non appliquée');
  state.squad.forEach(p => {
    assert(p.morale >= 0 && p.morale <= 100, 'morale hors bornes');
    assert(p.fatigue >= 0 && p.fatigue <= 100, 'fatigue hors bornes');
  });
});

test('les scores restent plausibles sur 30 matchs', () => {
  const rng = makeRng(5);
  const state = newState(rng);
  const fixture = Engine.userFixture(state);
  const opp = Engine.opponentFor(state, fixture);
  let totalGoals = 0;
  for (let i = 0; i < 30; i++) {
    const result = Engine.simulateFullMatch(state, opp, i % 2 === 0, rng);
    totalGoals += result.match.userScore + result.match.oppScore;
    assert(result.match.userScore <= 8 && result.match.oppScore <= 8, 'score aberrant');
  }
  const avg = totalGoals / 30;
  assert(avg > 0.5 && avg < 7, 'moyenne de buts aberrante: ' + avg);
});

test('mi-temps bloque la simulation jusqu au discours', () => {
  const rng = makeRng(6);
  const state = newState(rng);
  const fixture = Engine.userFixture(state);
  const opp = Engine.opponentFor(state, fixture);
  const m = Engine.createMatch(state, opp, true);
  for (let i = 0; i < 45; i++) Engine.simulateMinute(m, state, rng);
  assert.strictEqual(m.minute, 45);
  assert(m.halftimePending, 'mi-temps non signalée');
  const events = Engine.simulateMinute(m, state, rng);
  assert.strictEqual(events.length, 0, 'la simulation avance pendant la mi-temps');
  assert.strictEqual(m.minute, 45);
  const talk = Engine.applyHalftimeTalk(m, 'motivate');
  assert(talk.ok, 'discours refusé');
  assert(m.talkDone && !m.halftimePending);
  assert(m.talkBonus > 0);
  while (!m.finished) Engine.simulateMinute(m, state, rng);
  assert.strictEqual(m.minute, 90);
});

test('remplacements : limitations et cohérence', () => {
  const rng = makeRng(7);
  const state = newState(rng);
  const fixture = Engine.userFixture(state);
  const opp = Engine.opponentFor(state, fixture);
  const m = Engine.createMatch(state, opp, true);
  Engine.simulateMinute(m, state, rng);
  const outP = m.userXI[1];
  const inP = m.userBench[0];
  const r1 = Engine.substitute(m, outP.id, inP.id);
  assert(r1.ok, 'remplacement valide refusé: ' + r1.error);
  assert.strictEqual(m.subsUsed, 1);
  assert(m.userXI.some(p => p.id === inP.id), 'joueur entrant pas sur le terrain');
  assert(m.userBench.some(p => p.id === outP.id), 'joueur sortant pas sur le banc');
  assert(!Engine.substitute(m, 'inconnu', inP.id).ok, 'sortant invalide accepté');
  assert(!Engine.substitute(m, outP.id, 'inconnu').ok, 'entrant invalide accepté');
  const bench = m.userBench.filter(p => p.id !== outP.id);
  Engine.substitute(m, m.userXI[2].id, bench[0].id);
  Engine.substitute(m, m.userXI[3].id, bench[1].id);
  assert.strictEqual(m.subsUsed, 3);
  const fourth = Engine.substitute(m, m.userXI[4].id, bench[2].id);
  assert(!fourth.ok, '4e remplacement autorisé');
});

test('changement de tactique en match', () => {
  const rng = makeRng(8);
  const state = newState(rng);
  const fixture = Engine.userFixture(state);
  const opp = Engine.opponentFor(state, fixture);
  const m = Engine.createMatch(state, opp, true);
  Engine.changeMatchTactic(m, { mentality: 'attacking', pressing: 'high' });
  assert.strictEqual(m.tactic.mentality, 'attacking');
  assert.strictEqual(m.tactic.pressing, 'high');
  assert.strictEqual(state.tactic.mentality, 'balanced', 'la tactique de sauvegarde a été modifié');
});

test('entraînement : progression, fatigue, blessé possible', () => {
  const rng = makeRng(9);
  const state = newState(rng);
  const p = state.squad[5];
  const before = p.attributes.midfield;
  const fatigueBefore = state.squad[0].fatigue;
  const report = Engine.applyTraining(state, rng, {
    teamFocus: 'midfield',
    intensity: 'normal',
    individual: { playerId: p.id, attribute: 'midfield' }
  });
  assert(report.progress > 0, 'aucune progression');
  assert(state.squad[0].fatigue > fatigueBefore, 'fatigue non appliquée');
  assert(p.attributes.midfield >= before, 'attribut individuel en régression');
  state.squad.forEach(pl => {
    Object.values(pl.attributes).forEach(v => assert(v <= 99 && v >= 30, 'attribut hors bornes'));
  });
});

test('finances hebdomadaires : le solde suit le ledger', () => {
  const rng = makeRng(10);
  const state = newState(rng);
  const before = state.money;
  const ledger = Engine.applyWeeklyFinances(state);
  assert.strictEqual(state.money, before + ledger.total);
  assert.strictEqual(ledger.total, ledger.sponsor - ledger.wages - ledger.salaries - ledger.upkeep);
});

test('finishWeek simule les autres matchs et fait avancer la semaine', () => {
  const rng = makeRng(11);
  const state = newState(rng);
  playUserFixture(state, rng);
  const week = state.week;
  Engine.finishWeek(state, rng);
  assert.strictEqual(state.week, week + 1);
  const playedThisWeek = state.league.fixtures.filter(f => f.week === week);
  assert(playedThisWeek.every(f => f.played), 'matchs non joués après finishWeek');
  assert(state.lastLedger, 'ledger absent');
});

test('mercado : achat, vente et composition recalculée', () => {
  const rng = makeRng(12);
  const state = newState(rng);
  state.money = 5000000;
  const target = state.transferMarket[0];
  const price = target.askingPrice;
  const moneyBefore = state.money;
  const buy = Engine.buyPlayer(state, target.id);
  assert(buy.ok, 'achat refusé: ' + buy.error);
  assert.strictEqual(state.money, moneyBefore - price);
  assert.strictEqual(state.squad.length, 19);
  const sold = state.squad[state.squad.length - 1];
  const sell = Engine.sellPlayer(state, sold.id);
  assert(sell.ok, 'vente refusée: ' + sell.error);
  assert.strictEqual(state.squad.length, 18);
  Engine.ensureLineup(state);
  assert.strictEqual(new Set(state.lineup.lineup).size, 11);
});

test('staff : un seul adjoint par poste', () => {
  const rng = makeRng(13);
  const state = newState(rng);
  const candidate = state.staffMarket[0];
  assert(Engine.hireStaff(state, candidate.id).ok);
  const sameRole = state.staffMarket.find(m => m.role === candidate.role);
  if (sameRole) {
    const r = Engine.hireStaff(state, sameRole.id);
    assert(!r.ok, 'deuxième adjoint sur le même poste accepté');
  }
  assert(Engine.fireStaff(state, candidate.id).ok);
});

test('infrastructures : coût et niveau max', () => {
  const rng = makeRng(14);
  const state = newState(rng);
  state.money = 10000000;
  const before = state.facilities.stadium;
  const moneyBefore = state.money;
  const r = Engine.upgradeFacility(state, 'stadium');
  assert(r.ok, 'amélioration refusée');
  assert.strictEqual(state.facilities.stadium, before + 1);
  assert.strictEqual(state.money, moneyBefore - Engine.upgradeCost(before));
  state.facilities.stadium = 5;
  assert(!Engine.upgradeFacility(state, 'stadium').ok, 'niveau max dépassé');
});

test('président : demande de fonds une fois par semaine', () => {
  const rng = makeRng(15);
  const state = newState(rng);
  const r1 = Engine.requestFunds(state, rng);
  assert(r1.ok, 'première demande refusée');
  const r2 = Engine.requestFunds(state, rng);
  assert(!r2.ok, 'deuxième demande dans la même semaine acceptée');
});

test('discussions joueurs : une discussion par semaine', () => {
  const rng = makeRng(16);
  const state = newState(rng);
  const p = state.squad[0];
  const morale = p.morale;
  assert(Engine.encouragePlayer(state, p.id).ok);
  assert.strictEqual(p.morale, Math.min(100, morale + 4));
  assert(!Engine.encouragePlayer(state, p.id).ok, 'double discussion acceptée');
});

test('saison complete sur 18 semaines puis saison suivante', () => {
  const rng = makeRng(17);
  const state = newState(rng);
  for (let i = 0; i < 18; i++) {
    playUserFixture(state, rng);
    Engine.finishWeek(state, rng);
  }
  assert.strictEqual(state.phase, 'seasonEnd', 'phase seasonEnd non atteinte');
  const table = Engine.standings(state.league);
  assert.strictEqual(table.length, 10);
  table.forEach(row => assert.strictEqual(row.played, 18, 'matchs joués incorrect pour ' + row.name));
  const review = Engine.seasonReview(state);
  assert(review.position >= 1 && review.position <= 10);
  assert(review.prize > 0);
  Engine.startNextSeason(state, rng, review.position);
  assert.strictEqual(state.season, 2);
  assert.strictEqual(state.week, 1);
  assert.strictEqual(state.phase, 'playing');
  assert(state.squad.length >= 16, 'effectif trop réduit en saison 2');
  assert(Engine.userFixture(state), 'pas de match en saison 2');
});

test('quickScore produit des scores valides', () => {
  const rng = makeRng(18);
  for (let i = 0; i < 100; i++) {
    const s = Engine.quickScore(rng, 60 + i % 15, 65);
    assert(Number.isInteger(s.home) && s.home >= 0 && s.home <= 8);
    assert(Number.isInteger(s.away) && s.away >= 0 && s.away <= 8);
  }
});

console.log('\n' + passed + ' tests réussis, ' + failed + ' échoués.');
process.exit(failed ? 1 : 0);
