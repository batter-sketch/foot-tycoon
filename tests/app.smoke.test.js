const assert = require('assert');

const listeners = {};
const appStub = {
  _html: '',
  set innerHTML(v) { this._html = v; },
  get innerHTML() { return this._html; }
};

global.document = {
  getElementById: () => appStub,
  addEventListener: (event, fn) => { listeners[event] = fn; }
};
global.localStorage = {
  store: {},
  getItem(k) { return this.store[k] || null; },
  setItem(k, v) { this.store[k] = v; },
  removeItem(k) { delete this.store[k]; }
};
global.setInterval = () => 0;

require('../js/data.js');
require('../js/engine.js');
require('../js/app.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('OK  ' + name);
  } catch (e) {
    failed += 1;
    console.error('FAIL ' + name + ' : ' + e.message + '\n' + e.stack);
  }
}

function html() {
  return appStub.innerHTML;
}

function click(action, dataset) {
  const data = Object.assign({ action: action }, dataset || {});
  listeners.click({
    target: {
      closest: () => ({ dataset: data })
    }
  });
}

function change(kind, value, dataset) {
  const data = Object.assign({ change: kind }, dataset || {});
  listeners.change({
    target: {
      closest: () => ({ dataset: data, value: value })
    }
  });
}

function extractId(action) {
  const re = new RegExp('data-action="' + action + '" data-id="([^"]+)"');
  const m = html().match(re);
  return m ? m[1] : null;
}

function nav(screen) {
  click('nav', { screen: screen });
}

test('écran de bienvenue affiché au chargement', () => {
  assert(html().includes('Foot Tycoon'), 'accueil absent');
  assert(html().includes('Nouvelle partie'), 'bouton nouvelle partie absent');
});

test('parcours de création de partie', () => {
  click('new-game');
  assert(html().includes('Choisis ton club'));
  change('coach-name', 'Boss');
  click('pick-club', { key: 'riviere' });
  click('to-tactic-choice');
  assert(html().includes('tactique de départ'));
  click('draft-formation', { value: '4-3-3' });
  click('start-game');
  assert(html().includes('FC Rivière'), 'club absent du tableau de bord');
  assert(html().includes('Boss'), 'nom entraîneur absent');
  assert(html().includes('Semaine 1/18'), 'semaine incorrecte');
});

test('tous les écrans se rendent sans erreur', () => {
  ['dashboard', 'squad', 'market', 'tactic', 'training', 'facilities', 'staff', 'discussions', 'calendar', 'match'].forEach(screen => {
    nav(screen);
    assert(html().length > 500, 'écran vide: ' + screen);
  });
});

test('discussion avec un joueur', () => {
  nav('squad');
  const id = extractId('select-player');
  assert(id, 'aucun joueur cliquable');
  click('select-player', { id: id });
  assert(html().includes('Discuter avec'), 'fiche joueur absente');
  click('encourage', { id: id });
  assert(html().includes('Discussion positive'), 'encouragement non pris en compte');
});

test('entraînement appliqué depuis l interface', () => {
  nav('training');
  click('training-set', { key: 'teamFocus', value: 'attack' });
  click('apply-training');
  assert(html().includes('Résultat de la séance') || html().includes('déjà effectué'), 'rapport absent');
});

test('amélioration d infrastructure', () => {
  nav('facilities');
  click('upgrade', { key: 'stadium' });
  assert(html().includes('Infrastructure améliorée'), 'amélioration refusée');
  assert(html().includes('Niveau 2/5'), 'niveau non mis à jour');
});

test('vente, recrutement d un joueur et d un adjoint', () => {
  nav('squad');
  const sellId = extractId('select-player');
  click('select-player', { id: sellId });
  click('sell', { id: sellId });
  assert(html().includes('Joueur vendu'), 'vente refusée');
  nav('market');
  const buyIds = Array.from(html().matchAll(/data-action="buy" data-id="([^"]+)"/g)).map(m => m[1]);
  assert(buyIds.length > 0, 'aucun joueur au mercato');
  let bought = false;
  for (const id of buyIds) {
    click('buy', { id: id });
    if (html().includes('rejoint ton effectif')) {
      bought = true;
      break;
    }
  }
  assert(bought, 'aucun joueur abordable');
  nav('staff');
  const staffId = extractId('hire-staff');
  assert(staffId, 'aucun candidat');
  click('hire-staff', { id: staffId });
  assert(html().includes('Adjoint recruté'), 'recrutement staff refusé');
});

test('match interactif complet avec mi-temps', () => {
  nav('match');
  assert(html().includes('Coup d\'envoi interactif'), 'pré-match absent');
  click('kickoff');
  assert(html().includes('Contrôles'), 'écran match absent');
  assert(html().includes('Vitesse du direct'), 'contrôle de vitesse absent');
  click('match-speed', { speed: '4' });
  assert(/class="[^"]*btn-active[^"]*" data-action="match-speed" data-speed="4"/.test(html()), 'vitesse ×4 non activée');
  click('match-speed', { speed: '1' });
  let guard = 0;
  while (!html().includes('Mi-temps : que fais-tu') && guard < 60) {
    click('match-next');
    guard += 1;
  }
  assert(html().includes('Mi-temps : que fais-tu'), 'mi-temps non atteinte');
  click('talk', { choice: 'motivate' });
  guard = 0;
  while (!html().includes('Retour au tableau de bord') && guard < 60) {
    click('match-next');
    guard += 1;
  }
  assert(html().includes('Retour au tableau de bord'), 'match non terminé');
  assert(html().includes('Notes des joueurs'), 'notes absentes');
});

test('fin de semaine et enchaînement jusqu en fin de saison', () => {
  click('finish-week');
  assert(html().includes('Semaine 2/18'), 'semaine non avancée');
  let guard = 0;
  while (!html().includes('Fin de saison') && guard < 25) {
    nav('match');
    click('quick-sim');
    assert(html().includes('Retour au tableau de bord'), 'simulation rapide impossible');
    click('finish-week');
    guard += 1;
  }
  assert(html().includes('Fin de saison 1'), 'fin de saison non atteinte');
  assert(html().includes('Classement final'), 'classement final absent');
  click('next-season');
  assert(html().includes('Saison 2'), 'saison 2 non démarrée');
  assert(html().includes('Semaine 1/18'), 'semaine non réinitialisée');
});

test('sauvegarde et rechargement de la partie', () => {
  assert(global.localStorage.getItem('foot-tycoon-save-v1'), 'sauvegarde absente');
  const saved = JSON.parse(global.localStorage.getItem('foot-tycoon-save-v1'));
  assert.strictEqual(saved.season, 2);
  assert(saved.squad.length >= 16);
});

async function runAsyncTests() {
  try {
    nav('match');
    click('kickoff');
    click('match-speed', { speed: '4' });
    click('match-toggle');
    await new Promise(resolve => setTimeout(resolve, 1300));
    click('match-toggle');
    const minuteMatch = html().match(/(\d+)\/90/);
    assert(minuteMatch && Number(minuteMatch[1]) >= 3, 'le direct accéléré ne avance pas, minute=' + (minuteMatch && minuteMatch[1]));
    assert(html().includes('Lancer le match'), 'pause non effective');
    passed += 1;
    console.log('OK  direct accéléré ×4 : la minute avance tout seule et la pause marche');
  } catch (e) {
    failed += 1;
    console.error('FAIL direct accéléré : ' + e.message);
  }
  console.log('\n' + passed + ' tests de fumée réussis, ' + failed + ' échoués.');
  process.exit(failed ? 1 : 0);
}

runAsyncTests();
