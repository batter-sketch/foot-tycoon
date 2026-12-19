(function () {
  const SAVE_KEY = 'foot-tycoon-save-v1';
  const app = document.getElementById('app');
  let state = null;
  let liveMatch = null;
  let screen = 'welcome';
  let notice = null;
  let matchPlaying = false;
  let selectedPlayerId = null;
  let subDraft = { out: '', in: '' };
  let draft = null;
  let matchSpeed = 1;
  let matchTimer = null;
  let resumeAfterTalk = false;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmt(n) {
    return Math.round(n).toLocaleString('fr-FR') + ' €';
  }

  function ov(p) {
    return Math.round(Engine.overall(p));
  }

  function btn(label, action, params, cls) {
    params = params || {};
    const data = Object.keys(params).map(function (k) {
      return 'data-' + k + '="' + esc(params[k]) + '"';
    }).join(' ');
    return '<button class="btn ' + (cls || '') + '" data-action="' + action + '" ' + data + '>' + label + '</button>';
  }

  function bar(value, cls) {
    const v = Engine.clamp(value, 0, 100);
    const c = cls || (v >= 60 ? '' : v >= 35 ? 'warn' : 'bad');
    return '<div class="bar"><div class="bar-fill ' + c + '" style="width:' + v + '%"></div></div>';
  }

  function stars(n) {
    return '<span class="stars">' + '★'.repeat(n) + '☆'.repeat(5 - n) + '</span>';
  }

  function setNotice(msg) {
    notice = msg;
  }

  function save() {
    if (!state) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (e) { }
  }

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const s = JSON.parse(raw);
      if (!s || s.version !== 1 || !s.squad || !s.league) return false;
      state = s;
      return true;
    } catch (e) {
      return false;
    }
  }

  function layout(content) {
    const unread = state.messages.filter(function (m) { return !m.read; }).length;
    const navItems = [
      ['dashboard', '📊', 'Tableau de bord'],
      ['squad', '👥', 'Effectif'],
      ['market', '🛒', 'Recrutement'],
      ['tactic', '📐', 'Tactique'],
      ['training', '🏋️', 'Entraînement'],
      ['facilities', '🏟️', 'Infrastructures'],
      ['staff', '🎓', 'Adjoints'],
      ['discussions', '💬', 'Discussions'],
      ['calendar', '📅', 'Calendrier']
    ];
    const initials = state.club.name.split(' ').map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase();
    return '<div class="topbar">' +
      '<span class="club-badge">' + esc(initials) + '</span>' +
      '<div><div class="club-title">' + esc(state.club.name) + '</div>' +
      '<div class="club-meta">Saison ' + state.season + ' · Semaine ' + Math.min(state.week, 18) + '/18 · ' + esc(state.coachName) + '</div></div>' +
      '<span class="spacer"></span>' +
      '<span class="money">💰 ' + fmt(state.money) + '</span>' +
      '</div>' +
      '<div class="nav">' + navItems.map(function (item) {
        const label = item[2] + (item[0] === 'discussions' && unread ? ' (' + unread + ')' : '');
        return '<button class="' + (screen === item[0] ? 'active' : '') + '" data-action="nav" data-screen="' + item[0] + '">' + item[1] + ' ' + label + '</button>';
      }).join('') +
      '<button class="' + (screen === 'match' ? 'active' : '') + '" data-action="nav" data-screen="match">⚽ Match</button>' +
      '</div>' +
      '<div class="container">' +
      (notice ? '<div class="notice">' + esc(notice) + ' ' + btn('✕', 'dismiss-notice', {}, 'btn-small') + '</div>' : '') +
      content +
      '</div>';
  }

  function render() {
    if (!state) {
      if (screen === 'newClub') app.innerHTML = renderNewClub();
      else if (screen === 'newTactic') app.innerHTML = renderNewTactic();
      else app.innerHTML = renderWelcome();
      return;
    }
    if (state.phase === 'seasonEnd') {
      app.innerHTML = layout(renderSeasonEnd());
      return;
    }
    let content;
    switch (screen) {
      case 'squad': content = renderSquad(); break;
      case 'market': content = renderMarket(); break;
      case 'tactic': content = renderTactic(); break;
      case 'training': content = renderTraining(); break;
      case 'facilities': content = renderFacilities(); break;
      case 'staff': content = renderStaff(); break;
      case 'discussions': content = renderDiscussions(); break;
      case 'calendar': content = renderCalendar(); break;
      case 'match': content = renderMatch(); break;
      default: content = renderDashboard(); screen = 'dashboard';
    }
    app.innerHTML = layout(content);
  }

  function renderWelcome() {
    const hasSave = !!localStorage.getItem(SAVE_KEY);
    return '<div class="hero"><h1>Foot Tycoon</h1>' +
      '<p>Prends les rênes d\'un club de football : recrute tes joueurs, choisis tes tactiques, organise les entraînements, améliore tes infrastructures, recrute tes adjoints, discute avec le président et tes joueurs, et dirige tes matchs minute par minute.</p>' +
      (hasSave ? btn('Continuer la partie', 'continue-game', {}, 'btn-primary') + ' ' : '') +
      btn('Nouvelle partie', 'new-game', {}, hasSave ? '' : 'btn-primary') +
      '</div>';
  }

  function renderNewClub() {
    return '<div class="container"><h1>Choisis ton club</h1>' +
      '<div class="field"><label>Ton nom d\'entraîneur</label>' +
      '<input data-change="coach-name" value="' + esc(draft.coachName) + '" placeholder="Entraîneur"></div>' +
      '<div class="grid-3">' + Data.USER_CLUB_TEMPLATES.map(function (t) {
        return '<div class="card choice-card ' + (draft.templateKey === t.key ? 'chosen' : '') + '" data-action="pick-club" data-key="' + t.key + '">' +
          '<h3>' + esc(t.name) + '</h3><p class="muted small">' + esc(t.stadium) + '</p>' +
          '<div class="stat-line"><span>Effectif (moyenne)</span><span>' + t.strength + '</span></div>' +
          '<div class="stat-line"><span>Budget de départ</span><span>' + fmt(t.money) + '</span></div>' +
          '<div class="stat-line"><span>Objectif</span><span>Top ' + t.objective + '</span></div>' +
          '<p class="small">' + esc(t.blurb) + '</p></div>';
      }).join('') + '</div>' +
      btn('Continuer', 'to-tactic-choice', {}, 'btn-primary') + ' ' + btn('Retour', 'back-welcome') +
      '</div>';
  }

  function renderNewTactic() {
    return '<div class="container"><h1>Choisis ta tactique de départ</h1>' +
      '<div class="card"><h3>Formation</h3><div>' + Object.keys(Data.FORMATIONS).map(function (f) {
        return btn(f, 'draft-formation', { value: f }, 'btn-small ' + (draft.tactic.formation === f ? 'btn-active' : ''));
      }).join('') + '</div>' +
      '<h3 class="mt">Mentalité</h3><div>' + Object.keys(Data.MENTALITY).map(function (m) {
        return btn(Data.MENTALITY[m], 'draft-mentality', { value: m }, 'btn-small ' + (draft.tactic.mentality === m ? 'btn-active' : ''));
      }).join('') + '</div></div>' +
      '<p class="muted">Tu pourras modifier ta tactique à tout moment dans l\'onglet Tactique.</p>' +
      btn('Commencer la saison', 'start-game', {}, 'btn-primary') + ' ' + btn('Retour', 'back-club') +
      '</div>';
  }

  function messageCard(m) {
    return '<div style="margin-bottom:10px"><strong>' + esc(m.subject) + '</strong> ' +
      '<span class="muted small">— ' + esc(m.from) + ' (saison ' + m.season + ', semaine ' + m.week + ')</span>' +
      '<p class="small">' + esc(m.body) + '</p></div>';
  }

  function renderDashboard() {
    const fixture = Engine.userFixture(state);
    let nextMatch = '<p class="muted">Aucun match programmé.</p>';
    if (fixture) {
      const opp = Engine.opponentFor(state, fixture);
      const isHome = fixture.homeId === 'user';
      nextMatch = '<h3>' + (isHome ? 'À domicile' : 'À l\'extérieur') + ' contre ' + esc(opp.name) + '</h3>' +
        (fixture.played ? '<p><span class="badge badge-good">Match terminé</span></p>' :
          '<p>' + btn('Aller au match', 'nav', { screen: 'match' }, 'btn-primary') + '</p>');
    }
    const trained = state.trainedWeek === state.week;
    const canFinish = fixture && fixture.played;
    const recentMessages = state.messages.slice(0, 3).map(messageCard).join('');
    return '<div class="grid-2">' +
      '<div class="card"><h2>Tableau de bord</h2>' +
      '<div class="stat-line"><span>Objectif du président</span><span>' + esc(state.objective.label) + '</span></div>' +
      '<div class="stat-line"><span>Confiance du président</span><span>' + state.boardConfidence + '/100</span></div>' + bar(state.boardConfidence) +
      '<div class="stat-line"><span>Masse salariale</span><span>' + fmt(Engine.wageBill(state)) + '/sem</span></div>' +
      '<div class="stat-line"><span>Entraînement de la semaine</span><span>' + (trained ? '✅ Fait' : '⬜ À faire') + '</span></div>' +
      '</div>' +
      '<div class="card"><h2>Match de la semaine</h2>' + nextMatch +
      (canFinish ? '<p>' + btn('Terminer la semaine', 'finish-week', {}, 'btn-primary') + '</p>' :
        '<p class="small muted">Joue ton match pour pouvoir terminer la semaine.</p>') +
      '</div></div>' +
      '<div class="card"><h2>Dernières nouvelles</h2>' + (recentMessages || '<p class="muted">Aucune.</p>') + '</div>';
  }

  function renderComposition() {
    const lineup = state.lineup;
    const slots = Data.FORMATIONS[state.tactic.formation];
    const rows = slots.map(function (slot, i) {
      const options = state.squad.filter(function (p) { return p.injuryWeeks === 0; }).map(function (p) {
        return '<option value="' + p.id + '"' + (lineup.lineup[i] === p.id ? ' selected' : '') + '>' +
          esc(p.name) + ' (' + Data.POSITIONS[p.position] + ', ' + ov(p) + ')' + (p.position !== slot ? ' — hors poste' : '') + '</option>';
      }).join('');
      return '<div class="slot-row"><span class="slot-label">' + (i + 1) + '. ' + Data.POSITIONS[slot] + '</span>' +
        '<select data-change="lineup-slot" data-index="' + i + '">' + options + '</select></div>';
    }).join('');
    const bench = Engine.benchPlayers(state).map(function (p) { return esc(p.name) + ' (' + ov(p) + ')'; }).join(', ');
    return rows + '<p class="small muted">Banc : ' + bench + '</p>' +
      btn('Composition automatique', 'lineup-auto', {}, 'btn-small');
  }

  function renderPlayerDetail(p) {
    const attrs = Object.keys(Data.ATTRIBUTES).map(function (k) {
      return '<div class="stat-line"><span>' + Data.ATTRIBUTES[k] + '</span><span>' + p.attributes[k] + '</span></div>' + bar(p.attributes[k]);
    }).join('');
    const talked = p.lastTalkWeek === state.week;
    return '<div class="card"><h2>Discuter avec ' + esc(p.name) + '</h2>' +
      '<p class="small muted">' + Data.POSITIONS[p.position] + ' · ' + p.age + ' ans · ' + esc(p.nationality) +
      ' · Contrat : ' + p.contractYears + ' an(s) · Salaire : ' + fmt(p.wage) + ' · Valeur : ' + fmt(p.value) + '</p>' +
      '<div class="grid-2"><div><h3>Morale : ' + p.morale + '/100</h3>' + bar(p.morale) +
      '<h3 class="mt">Fatigue : ' + p.fatigue + '/100</h3>' + bar(p.fatigue, 'info') + '</div><div>' + attrs + '</div></div>' +
      '<div class="mt">' +
      btn('Encourager (+4 morale)', 'encourage', { id: p.id }, 'btn-small') +
      btn('Prime de 50 000 € (+12 morale)', 'bonus', { id: p.id }, 'btn-small') +
      btn('Prolonger le contrat (+2 ans, +15% salaire)', 'renew', { id: p.id }, 'btn-small') +
      btn('Vendre (' + fmt(p.value) + ')', 'sell', { id: p.id }, 'btn-small btn-danger') +
      (talked ? '<p class="small muted">Tu as déjà discuté avec ce joueur cette semaine.</p>' : '') +
      '</div></div>';
  }

  function renderSquad() {
    Engine.ensureLineup(state);
    const players = state.squad.slice().sort(function (a, b) { return Engine.overall(b) - Engine.overall(a); });
    const selected = selectedPlayerId ? Engine.findPlayer(state, selectedPlayerId) : null;
    const rows = players.map(function (p) {
      return '<tr class="' + (selectedPlayerId === p.id ? 'selected' : '') + '" data-action="select-player" data-id="' + p.id + '">' +
        '<td>' + esc(p.name) + (p.isCaptain ? ' <span class="badge">C</span>' : '') +
        (p.injuryWeeks > 0 ? ' <span class="badge badge-bad">Blessé ' + p.injuryWeeks + ' sem.</span>' : '') + '</td>' +
        '<td>' + Data.POSITIONS[p.position] + '</td><td>' + p.age + '</td>' +
        '<td><strong>' + ov(p) + '</strong></td><td>' + p.morale + '</td><td>' + p.fatigue + '</td>' +
        '<td>' + p.contractYears + ' an(s)</td><td>' + fmt(p.wage) + '</td><td>' + fmt(p.value) + '</td></tr>';
    }).join('');
    return '<div class="card"><h2>Composition (' + esc(state.tactic.formation) + ')</h2>' + renderComposition() + '</div>' +
      '<div class="card"><h2>Effectif (' + state.squad.length + '/25)</h2>' +
      '<table><thead><tr><th>Joueur</th><th>Poste</th><th>Âge</th><th>Overall</th><th>Morale</th><th>Fatigue</th><th>Contrat</th><th>Salaire</th><th>Valeur</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      '<p class="small muted">Clique sur un joueur pour voir ses attributs et discuter avec lui.</p></div>' +
      (selected ? renderPlayerDetail(selected) : '');
  }

  function renderMarket() {
    const rows = state.transferMarket.map(function (p) {
      return '<tr class="no-hover"><td>' + esc(p.name) + '</td><td>' + Data.POSITIONS[p.position] + '</td><td>' + p.age + '</td>' +
        '<td><strong>' + ov(p) + '</strong></td><td>' + fmt(p.askingPrice) + '</td><td>' + fmt(p.wage) + '/sem</td>' +
        '<td>' + btn('Recruter', 'buy', { id: p.id }, 'btn-small btn-primary') + '</td></tr>';
    }).join('');
    return '<div class="card"><h2>Mercato</h2>' +
      '<p class="small muted">Six joueurs sont proposés à la vente. Le marché se renouvelle chaque semaine ; un recruteur dans ton staff déniche des joueurs plus forts et négocie des prix plus bas.</p>' +
      '<table><thead><tr><th>Joueur</th><th>Poste</th><th>Âge</th><th>Overall</th><th>Prix</th><th>Salaire</th><th></th></tr></thead>' +
      '<tbody>' + (rows || '<tr class="no-hover"><td colspan="7" class="muted">Aucun joueur disponible.</td></tr>') + '</tbody></table></div>';
  }

  function renderTactic() {
    const t = state.tactic;
    function group(title, obj, key) {
      return '<h3>' + title + '</h3><div>' + Object.keys(obj).map(function (k) {
        return btn(obj[k], 'set-tactic', { key: key, value: k }, 'btn-small ' + (t[key] === k ? 'btn-active' : ''));
      }).join('') + '</div>';
    }
    return '<div class="card"><h2>Tactique d\'équipe</h2>' +
      group('Formation', Data.FORMATIONS, 'formation') +
      group('Mentalité', Data.MENTALITY, 'mentality') +
      group('Pressing', Data.PRESSING, 'pressing') +
      group('Tempo', Data.TEMPO, 'tempo') +
      group('Focus offensif', Data.FOCUS, 'focus') +
      '<p class="small muted">Mentalité offensive : plus d\'occasions mais une défense affaiblie. Prudente : l\'inverse. ' +
      'Pressing haut et tempo rapide : plus d\'occasions des deux côtés et de la fatigue. ' +
      'Focus par le milieu : renforce le milieu de terrain ; par les ailes : renforce l\'attaque ; en contre : attaque renforcée au détriment de la défense.</p></div>';
  }

  function renderTrainingReport(report) {
    return '<div class="mt"><h3>Résultat de la séance</h3><ul class="clean">' +
      '<li>' + report.progress + ' joueurs ont progressé. Fatigue ajoutée : ' + report.fatigueGain + '.</li>' +
      report.messages.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') +
      (report.injured.length ? '<li><span class="badge badge-bad">Blessés : ' + report.injured.map(esc).join(', ') + '</span></li>' : '') +
      '</ul></div>';
  }

  function renderTraining() {
    const tr = state.training;
    const done = state.trainedWeek === state.week;
    function group(title, obj, key, current) {
      return '<h3>' + title + '</h3><div>' + Object.keys(obj).map(function (k) {
        return btn(obj[k], 'training-set', { key: key, value: k }, 'btn-small ' + (current === k ? 'btn-active' : ''));
      }).join('') + '</div>';
    }
    const individual = tr.individual || {};
    const playerSelect = '<select data-change="training-player"><option value="">Aucun (travail collectif)</option>' +
      state.squad.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (p) {
        return '<option value="' + p.id + '"' + (individual.playerId === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>';
      }).join('') + '</select>';
    const attrSelect = '<select data-change="training-attr">' + Object.keys(Data.ATTRIBUTES).map(function (k) {
      return '<option value="' + k + '"' + ((individual.attribute || 'attack') === k ? ' selected' : '') + '>' + Data.ATTRIBUTES[k] + '</option>';
    }).join('') + '</select>';
    const report = state.lastTraining && state.lastTraining.week === state.week ? state.lastTraining.report : null;
    return '<div class="card"><h2>Entraînement de la semaine</h2>' +
      group('Objectif collectif', Data.TRAINING_FOCUS, 'teamFocus', tr.teamFocus) +
      group('Intensité', Data.INTENSITY, 'intensity', tr.intensity) +
      '<h3 class="mt">Travail individuel (optionnel)</h3><div class="grid-2">' +
      '<div class="field"><label>Joueur</label>' + playerSelect + '</div>' +
      '<div class="field"><label>Attribut</label>' + attrSelect + '</div></div>' +
      (done ? '<p><span class="badge badge-good">Entraînement déjà effectué cette semaine</span></p>' :
        '<p>' + btn('Appliquer l\'entraînement', 'apply-training', {}, 'btn-primary') + '</p>') +
      (report ? renderTrainingReport(report) : '') +
      '</div>';
  }

  function renderFacilities() {
    return '<div class="grid-2">' + Object.keys(Data.FACILITIES).map(function (key) {
      const f = Data.FACILITIES[key];
      const level = state.facilities[key];
      const maxed = level >= 5;
      const cost = Engine.upgradeCost(level);
      return '<div class="card"><h3>' + f.label + ' ' + stars(level) + '</h3>' +
        '<p class="small muted">' + f.description + '</p>' +
        '<p class="small">Niveau ' + level + '/5</p>' +
        (maxed ? '<span class="badge badge-good">Niveau maximum</span>' :
          btn('Améliorer — ' + fmt(cost), 'upgrade', { key: key }, 'btn-small btn-primary')) + '</div>';
    }).join('') + '</div>';
  }

  function renderStaff() {
    const current = state.staff.length ? state.staff.map(function (m) {
      return '<tr class="no-hover"><td>' + esc(m.name) + '</td><td>' + Data.STAFF_ROLES[m.role] + '</td><td>' + stars(m.stars) + '</td>' +
        '<td>' + fmt(m.salary) + '/sem</td><td>' + btn('Licencier', 'fire-staff', { id: m.id }, 'btn-small btn-danger') + '</td></tr>';
    }).join('') : '<tr class="no-hover"><td colspan="5" class="muted">Aucun adjoint pour le moment.</td></tr>';
    const market = state.staffMarket.map(function (m) {
      return '<tr class="no-hover"><td>' + esc(m.name) + '</td><td>' + Data.STAFF_ROLES[m.role] + '</td><td>' + stars(m.stars) + '</td>' +
        '<td>' + fmt(m.salary) + '/sem</td><td>' + btn('Recruter', 'hire-staff', { id: m.id }, 'btn-small btn-primary') + '</td></tr>';
    }).join('');
    return '<div class="card"><h2>Mon staff — ' + fmt(Engine.staffBill(state)) + '/sem</h2>' +
      '<table><thead><tr><th>Nom</th><th>Poste</th><th>Niveau</th><th>Salaire</th><th></th></tr></thead><tbody>' + current + '</tbody></table></div>' +
      '<div class="card"><h2>Candidats</h2>' +
      '<table><thead><tr><th>Nom</th><th>Poste</th><th>Niveau</th><th>Salaire</th><th></th></tr></thead><tbody>' + market + '</tbody></table>' +
      '<p class="small muted">Un seul adjoint par poste. Les coaches améliorent l\'entraînement et les performances en match dans leur domaine ; le préparateur physique réduit la fatigue, le médecin limite les blessures, le recruteur améliore le mercato.</p></div>';
  }

  function renderDiscussions() {
    const fundsDisabled = state.presidentWeek === state.week;
    const offers = state.offers.length ? state.offers.map(function (o) {
      return '<div style="margin-bottom:10px"><strong>' + esc(o.club) + ' souhaite acheter ' + esc(o.playerName) + ' pour ' + fmt(o.fee) + '.</strong><div>' +
        btn('Accepter', 'accept-offer', { id: o.id }, 'btn-small btn-primary') +
        btn('Refuser', 'decline-offer', { id: o.id }, 'btn-small') + '</div></div>';
    }).join('') : '<p class="muted">Aucune offre en attente.</p>';
    const messages = state.messages.map(messageCard).join('');
    return '<div class="grid-2"><div class="card"><h2>Le président</h2>' +
      '<div class="stat-line"><span>Confiance</span><span>' + state.boardConfidence + '/100</span></div>' + bar(state.boardConfidence) +
      '<div class="stat-line"><span>Objectif</span><span>' + esc(state.objective.label) + '</span></div>' +
      (fundsDisabled ? '<p class="small muted">Tu as déjà rencontré le président cette semaine.</p>' :
        '<p>' + btn('Demander des fonds extraordinaires', 'request-funds', {}, 'btn-small btn-primary') + '</p>') +
      '<p class="small muted">Une demande de fonds réussie rapporte de l\'argent mais use de la confiance du président.</p></div>' +
      '<div class="card"><h2>Offres de transfert</h2>' + offers + '</div></div>' +
      '<div class="card"><h2>Messages</h2>' + (messages || '<p class="muted">Aucun message.</p>') + '</div>';
  }

  function renderCalendar() {
    const table = Engine.standings(state.league);
    const rows = table.map(function (r, i) {
      return '<tr class="no-hover"><td>' + (i + 1) + '</td><td>' + esc(r.name) + (r.id === 'user' ? ' (toi)' : '') + '</td>' +
        '<td>' + r.played + '</td><td>' + r.won + '</td><td>' + r.drawn + '</td><td>' + r.lost + '</td>' +
        '<td>' + r.gf + '</td><td>' + r.ga + '</td><td><strong>' + r.points + '</strong></td></tr>';
    }).join('');
    const fixtures = state.league.fixtures.slice().sort(function (a, b) { return a.week - b.week; }).map(function (f) {
      const home = state.league.teams.find(function (t) { return t.id === f.homeId; });
      const away = state.league.teams.find(function (t) { return t.id === f.awayId; });
      const involvesUser = f.homeId === 'user' || f.awayId === 'user';
      const score = f.played ? f.homeScore + ' - ' + f.awayScore : (f.week === state.week ? 'À venir' : '—');
      return '<tr class="no-hover ' + (f.week === state.week && involvesUser ? 'selected' : '') + '">' +
        '<td>S' + f.week + '</td><td>' + esc(home.name) + '</td><td class="center">' + score + '</td><td>' + esc(away.name) + '</td></tr>';
    }).join('');
    return '<div class="card"><h2>Classement</h2>' +
      '<table><thead><tr><th>#</th><th>Club</th><th>J</th><th>V</th><th>N</th><th>D</th><th>BP</th><th>BC</th><th>Pts</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<div class="card"><h2>Calendrier (18 semaines)</h2>' +
      '<table><tbody>' + fixtures + '</tbody></table></div>';
  }

  function renderPreMatch() {
    const fixture = Engine.userFixture(state);
    if (!fixture) return '<div class="card"><p>Aucun match cette semaine.</p></div>';
    if (fixture.played) {
      return '<div class="card"><h2>Match de la semaine terminé</h2><p>Score : ' + fixture.homeScore + ' - ' + fixture.awayScore + '</p>' +
        btn('Terminer la semaine', 'finish-week', {}, 'btn-primary') + '</div>';
    }
    const opp = Engine.opponentFor(state, fixture);
    const isHome = fixture.homeId === 'user';
    const ratings = Engine.teamRatings(Engine.lineupPlayers(state), {
      tactic: state.tactic,
      staffStars: Engine.staffStars(state),
      isHome: isHome,
      stadiumLevel: state.facilities.stadium
    });
    return '<div class="card"><h2>' + (isHome ? 'À domicile' : 'À l\'extérieur') + ' contre ' + esc(opp.name) + '</h2>' +
      '<p class="small muted">' + esc(state.club.stadium) + ' · Semaine ' + state.week + ' · Saison ' + state.season + '</p>' +
      '<h3>Tes forces</h3>' +
      '<div class="stat-line"><span>Attaque</span><span>' + Math.round(ratings.attack) + '</span></div>' +
      '<div class="stat-line"><span>Milieu</span><span>' + Math.round(ratings.midfield) + '</span></div>' +
      '<div class="stat-line"><span>Défense</span><span>' + Math.round(ratings.defense) + '</span></div>' +
      '<p class="small muted">Tactique : ' + esc(state.tactic.formation) + ' · ' + Data.MENTALITY[state.tactic.mentality] +
      ' · Pressing ' + Data.PRESSING[state.tactic.pressing] + ' · Tempo ' + Data.TEMPO[state.tactic.tempo] + '</p>' +
      btn('Coup d\'envoi interactif', 'kickoff', {}, 'btn-primary') + ' ' +
      btn('Simulation rapide', 'quick-sim', {}, 'btn-small') +
      '<p class="small muted">En interactif, tu peux changer de tactique en cours de match, faire jusqu\'à 3 remplacements et donner un discours de mi-temps.</p></div>';
  }

  function renderMatchTactics(m) {
    function group(title, obj, key) {
      return '<h3>' + title + '</h3><div>' + Object.keys(obj).map(function (k) {
        return btn(obj[k], 'match-set-tactic', { key: key, value: k }, 'btn-small ' + (m.tactic[key] === k ? 'btn-active' : ''));
      }).join('') + '</div>';
    }
    return '<div class="card"><h2>Instructions en match</h2>' +
      group('Mentalité', Data.MENTALITY, 'mentality') +
      group('Pressing', Data.PRESSING, 'pressing') +
      group('Tempo', Data.TEMPO, 'tempo') +
      group('Focus', Data.FOCUS, 'focus') + '</div>';
  }

  function renderMatchSubs(m) {
    if (m.subsUsed >= m.maxSubs) {
      return '<div class="card"><p class="muted">Tous les remplacements sont utilisés.</p></div>';
    }
    const outOptions = '<option value="">Joueur sortant</option>' + m.userXI.map(function (p) {
      return '<option value="' + p.id + '"' + (subDraft.out === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>';
    }).join('');
    const inOptions = '<option value="">Joueur entrant</option>' + m.userBench.map(function (p) {
      return '<option value="' + p.id + '"' + (subDraft.in === p.id ? ' selected' : '') + '>' + esc(p.name) + ' (' + ov(p) + ')</option>';
    }).join('');
    return '<div class="card"><h2>Remplacements</h2><div class="grid-2">' +
      '<div class="field"><label>Sortant</label><select data-change="sub-out">' + outOptions + '</select></div>' +
      '<div class="field"><label>Entrant</label><select data-change="sub-in">' + inOptions + '</select></div></div>' +
      btn('Effectuer le remplacement', 'do-sub', {}, 'btn-small btn-primary') + '</div>';
  }

  function renderMatchSummary(m) {
    const s = m.summary || Engine.finishMatch(m, state);
    const title = s.win ? 'Victoire !' : s.draw ? 'Match nul' : 'Défaite';
    const fixture = Engine.userFixture(state);
    return '<div class="card"><h2>' + title + ' ' + s.userScore + ' - ' + s.oppScore + '</h2>' +
      (s.gate ? '<p>Recettes de billetterie : ' + fmt(s.gate) + '</p>' : '') +
      '<h3>Notes des joueurs</h3><table><tbody>' + s.ratings.map(function (r) {
        return '<tr class="no-hover"><td>' + esc(r.name) + '</td><td class="right"><strong>' + r.rating.toFixed(1) + '</strong></td></tr>';
      }).join('') + '</tbody></table>' +
      btn('Retour au tableau de bord', 'leave-match', {}, 'btn-primary') + ' ' +
      (fixture && fixture.played ? btn('Terminer la semaine', 'finish-week', {}, 'btn-small') : '') +
      '</div>' +
      '<div class="card"><h2>Résumé du match</h2><div class="feed">' +
      m.events.slice().reverse().map(eventRow).join('') + '</div></div>';
  }

  function renderMatch() {
    if (!liveMatch) return renderPreMatch();
    const m = liveMatch;
    if (m.finished) {
      return scoreBoard(m) + renderMatchSummary(m);
    }
    const totalPos = m.stats.user.posSum + m.stats.opp.posSum;
    const userPos = totalPos ? Math.round(m.stats.user.posSum / totalPos * 100) : 50;
    let html = scoreBoard(m) +
      '<div class="card stats-card">' +
      statBar('Possession', userPos, 100 - userPos, '%') +
      statBar('Tirs', m.stats.user.shots, m.stats.opp.shots) +
      statBar('Tirs cadrés', m.stats.user.onTarget, m.stats.opp.onTarget) +
      '</div>';
    if (m.halftimePending) {
      html += '<div class="card talk-box"><h2>Mi-temps : que fais-tu ?</h2>' +
        btn('Motiver les joueurs', 'talk', { choice: 'motivate' }, 'btn-small btn-primary') + ' ' +
        btn('Calmer le jeu', 'talk', { choice: 'calm' }, 'btn-small') + ' ' +
        btn('Critiquer pour réagir', 'talk', { choice: 'criticize' }, 'btn-small') + '</div>';
    }
    html += '<div class="card"><h2>Contrôles</h2>' +
      btn(matchPlaying ? '⏸ Pause' : '▶ Lancer le match', 'match-toggle', {}, 'btn-primary') + ' ' +
      btn('⏭ Minute par minute', 'match-next', {}, 'btn-small') +
      '<div class="speed-control"><span class="small muted">Vitesse du direct :</span> ' +
      [1, 2, 4].map(function (s) {
        return btn('×' + s, 'match-speed', { speed: s }, 'btn-small ' + (matchSpeed === s ? 'btn-active' : ''));
      }).join('') +
      '</div>' +
      '<p class="small muted">Remplacements utilisés : ' + m.subsUsed + '/' + m.maxSubs + '</p></div>' +
      renderMatchTactics(m) + renderMatchSubs(m) +
      '<div class="card"><h2>Commentaire en direct</h2><div class="feed">' +
      m.events.slice(-40).reverse().map(eventRow).join('') + '</div></div>' +
      '<div class="card"><h2>Joueurs sur le terrain</h2>' + m.userXI.map(function (p) {
        const fatigue = Math.round(Engine.clamp(p.fatigue + (m.fatigueGain[p.id] || 0), 0, 100));
        return '<div class="player-live"><span>' + esc(p.name) +
          ' <span class="muted small">(' + Data.POSITIONS[p.position] + ')</span></span>' +
          '<span class="player-fatigue">' + bar(fatigue, 'info') + '<span class="small muted">' + fatigue + '%</span></span></div>';
      }).join('') + '</div>';
    return html;
  }

  function scoreBoard(m) {
    const progress = Math.round(m.minute / 90 * 100);
    const live = !m.finished && !m.halftimePending;
    return '<div class="scoreboard ' + (live ? 'live' : '') + '">' +
      '<div class="team-name">' + esc(m.userName) + (m.userIsHome ? ' (dom.)' : ' (ext.)') + '</div>' +
      '<div class="score-block"><div class="score">' + m.userScore + ' - ' + m.oppScore + '</div>' +
      '<div class="minute">' + (live ? '● ' : '') + m.minute + '/90\'</div></div>' +
      '<div class="team-name">' + esc(m.oppName) + '</div></div>' +
      '<div class="match-progress"><div class="match-progress-fill" style="width:' + progress + '%"></div></div>';
  }

  function statBar(label, userVal, oppVal, suffix) {
    suffix = suffix || '';
    const total = userVal + oppVal || 1;
    const userPct = Math.round(userVal / total * 100);
    return '<div class="stat-bar"><div class="stat-bar-label"><span>' + label + '</span>' +
      '<span>' + userVal + suffix + ' - ' + oppVal + suffix + '</span></div>' +
      '<div class="stat-bar-track"><div class="stat-bar-user" style="width:' + userPct + '%"></div>' +
      '<div class="stat-bar-opp" style="width:' + (100 - userPct) + '%"></div></div></div>';
  }

  function eventIcon(type) {
    return { goal: '⚽', card: '🟨', sub: '🔄', chance: '🎯', info: '⏱️' }[type] || '•';
  }

  function eventRow(e) {
    return '<div class="event ' + e.type + '"><span class="minute-tag">' + e.minute + '\'</span>' +
      '<span class="event-icon">' + eventIcon(e.type) + '</span>' + esc(e.text) + '</div>';
  }

  function ordinal(n) {
    return n + (n === 1 ? 'er' : 'ème');
  }

  function renderSeasonEnd() {
    const r = state.review;
    if (!r) return '<div class="card"><p>Saison terminée.</p></div>';
    const rows = r.table.map(function (t, i) {
      return '<tr class="no-hover"><td>' + (i + 1) + '</td><td>' + esc(t.name) + (t.id === 'user' ? ' (toi)' : '') + '</td><td>' + t.points + ' pts</td></tr>';
    }).join('');
    return '<div class="card"><h2>Fin de saison ' + state.season + '</h2>' +
      '<p>Tu termines <strong>' + ordinal(r.position) + '</strong> au championnat.</p>' +
      '<p>Objectif du président : ' + esc(state.objective.label) + ' → ' +
      (r.success ? '<span class="badge badge-good">Objectif atteint</span>' : '<span class="badge badge-bad">Objectif manqué</span>') + '</p>' +
      '<p>Prime de fin de saison : ' + fmt(r.prize) + '</p>' +
      '<h3>Classement final</h3><table><tbody>' + rows + '</tbody></table>' +
      btn('Commencer la saison ' + (state.season + 1), 'next-season', {}, 'btn-primary') + '</div>';
  }

  function startGame() {
    const template = Data.USER_CLUB_TEMPLATES.find(function (t) { return t.key === draft.templateKey; });
    if (!template) {
      setNotice('Choisis d\'abord un club.');
      screen = 'newClub';
      render();
      return;
    }
    state = Engine.newGame(Math.random, {
      template: template,
      coachName: draft.coachName || 'Entraîneur',
      tactic: draft.tactic
    });
    screen = 'dashboard';
    save();
    render();
  }

  function applyTraining() {
    if (state.trainedWeek === state.week) {
      setNotice('Entraînement déjà effectué cette semaine.');
      render();
      return;
    }
    const report = Engine.applyTraining(state, Math.random, state.training);
    state.trainedWeek = state.week;
    state.lastTraining = { week: state.week, report: report };
    Engine.ensureLineup(state);
    setNotice('Séance d\'entraînement terminée.');
    save();
    render();
  }

  function recordFixture(match) {
    const fixture = Engine.userFixture(state);
    if (!fixture || fixture.played) return;
    if (fixture.homeId === 'user') {
      fixture.homeScore = match.userScore;
      fixture.awayScore = match.oppScore;
    } else {
      fixture.homeScore = match.oppScore;
      fixture.awayScore = match.userScore;
    }
    fixture.played = true;
  }

  function kickoff() {
    const fixture = Engine.userFixture(state);
    if (!fixture || fixture.played) {
      setNotice('Match indisponible.');
      render();
      return;
    }
    const opp = Engine.opponentFor(state, fixture);
    liveMatch = Engine.createMatch(state, opp, fixture.homeId === 'user');
    matchPlaying = false;
    subDraft = { out: '', in: '' };
    screen = 'match';
    scheduleTick();
    render();
  }

  function quickSim() {
    const fixture = Engine.userFixture(state);
    if (!fixture || fixture.played) {
      setNotice('Match indisponible.');
      render();
      return;
    }
    const opp = Engine.opponentFor(state, fixture);
    const result = Engine.simulateFullMatch(state, opp, fixture.homeId === 'user', Math.random);
    liveMatch = result.match;
    recordFixture(liveMatch);
    matchPlaying = false;
    screen = 'match';
    scheduleTick();
    save();
    render();
  }

  function tickMatch() {
    if (!liveMatch || liveMatch.finished || liveMatch.halftimePending) return;
    Engine.simulateMinute(liveMatch, state, Math.random);
    if (liveMatch.halftimePending) {
      resumeAfterTalk = matchPlaying;
      matchPlaying = false;
    }
    if (liveMatch.finished) {
      matchPlaying = false;
      Engine.finishMatch(liveMatch, state);
      recordFixture(liveMatch);
    }
    save();
    render();
    scheduleTick();
  }

  function doSub() {
    if (!subDraft.out || !subDraft.in) {
      setNotice('Choisis un joueur sortant et un joueur entrant.');
      render();
      return;
    }
    const r = Engine.substitute(liveMatch, subDraft.out, subDraft.in);
    setNotice(r.ok ? 'Remplacement effectué.' : r.error);
    subDraft = { out: '', in: '' };
    save();
    render();
  }

  function finishWeek() {
    const fixture = Engine.userFixture(state);
    if (!fixture || !fixture.played) {
      setNotice('Joue d\'abord ton match de la semaine.');
      render();
      return;
    }
    const res = Engine.finishWeek(state, Math.random);
    let msg = 'Semaine terminée. Bilan financier : ' + (res.ledger.total >= 0 ? '+' : '') + fmt(res.ledger.total) + '.';
    if (res.events.length) msg += ' ' + res.events.join(' ');
    liveMatch = null;
    matchPlaying = false;
    scheduleTick();
    if (state.phase === 'seasonEnd') {
      state.review = Engine.seasonReview(state);
      screen = 'seasonEnd';
    } else {
      screen = 'dashboard';
    }
    setNotice(msg);
    save();
    render();
  }

  function nextSeason() {
    const prevPos = state.review ? state.review.position : 6;
    Engine.startNextSeason(state, Math.random, prevPos);
    screen = 'dashboard';
    setNotice('Bienvenue dans la saison ' + state.season + ' !');
    save();
    render();
  }

  function handleAction(action, d) {
    switch (action) {
      case 'continue-game':
        if (load()) screen = 'dashboard';
        render();
        break;
      case 'new-game':
        draft = { templateKey: null, coachName: '', tactic: { formation: '4-4-2', mentality: 'balanced' } };
        screen = 'newClub';
        render();
        break;
      case 'back-welcome': screen = 'welcome'; render(); break;
      case 'pick-club': draft.templateKey = d.key; render(); break;
      case 'to-tactic-choice':
        if (!draft.templateKey) setNotice('Choisis un club.');
        screen = 'newTactic';
        render();
        break;
      case 'back-club': screen = 'newClub'; render(); break;
      case 'draft-formation': draft.tactic.formation = d.value; render(); break;
      case 'draft-mentality': draft.tactic.mentality = d.value; render(); break;
      case 'start-game': startGame(); break;
      case 'nav':
        screen = d.screen;
        if (screen === 'discussions') {
          state.messages.forEach(function (m) { m.read = true; });
          save();
        }
        render();
        break;
      case 'dismiss-notice': notice = null; render(); break;
      case 'select-player': selectedPlayerId = d.id; render(); break;
      case 'lineup-auto': state.lineup = null; Engine.ensureLineup(state); save(); render(); break;
      case 'set-tactic': state.tactic[d.key] = d.value; Engine.ensureLineup(state); save(); render(); break;
      case 'training-set': state.training[d.key] = d.value; save(); render(); break;
      case 'apply-training': applyTraining(); break;
      case 'upgrade': {
        const r = Engine.upgradeFacility(state, d.key);
        setNotice(r.ok ? 'Infrastructure améliorée !' : r.error);
        save(); render();
        break;
      }
      case 'buy': {
        const r = Engine.buyPlayer(state, d.id);
        setNotice(r.ok ? r.player.name + ' rejoint ton effectif !' : r.error);
        save(); render();
        break;
      }
      case 'encourage': {
        const r = Engine.encouragePlayer(state, d.id);
        setNotice(r.ok ? 'Discussion positive, morale améliorée.' : r.error);
        save(); render();
        break;
      }
      case 'bonus': {
        const r = Engine.bonusPlayer(state, d.id);
        setNotice(r.ok ? 'Prime versée, morale en hausse.' : r.error);
        save(); render();
        break;
      }
      case 'renew': {
        const r = Engine.renewContract(state, d.id);
        setNotice(r.ok ? 'Contrat prolongé.' : r.error);
        save(); render();
        break;
      }
      case 'sell': {
        const r = Engine.sellPlayer(state, d.id);
        setNotice(r.ok ? 'Joueur vendu : ' + fmt(r.price) : r.error);
        selectedPlayerId = null;
        save(); render();
        break;
      }
      case 'hire-staff': {
        const r = Engine.hireStaff(state, d.id);
        setNotice(r.ok ? 'Adjoint recruté !' : r.error);
        save(); render();
        break;
      }
      case 'fire-staff': {
        const r = Engine.fireStaff(state, d.id);
        setNotice(r.ok ? 'Adjoint licencié.' : r.error);
        save(); render();
        break;
      }
      case 'request-funds': {
        const r = Engine.requestFunds(state, Math.random);
        setNotice(r.ok ? (r.amount ? 'Le président débloque ' + fmt(r.amount) + ' !' : 'Le président refuse...') : r.error);
        save(); render();
        break;
      }
      case 'accept-offer': {
        const r = Engine.acceptOffer(state, d.id);
        setNotice(r.ok ? 'Transfert accepté : ' + fmt(r.fee) : r.error);
        save(); render();
        break;
      }
      case 'decline-offer': {
        const r = Engine.declineOffer(state, d.id);
        setNotice(r.ok ? 'Offre refusée.' : r.error);
        save(); render();
        break;
      }
      case 'kickoff': kickoff(); break;
      case 'quick-sim': quickSim(); break;
      case 'match-toggle': matchPlaying = !matchPlaying; scheduleTick(); render(); break;
      case 'match-next': matchPlaying = false; tickMatch(); break;
      case 'match-speed': matchSpeed = Number(d.speed) || 1; scheduleTick(); render(); break;
      case 'talk': {
        const r = Engine.applyHalftimeTalk(liveMatch, d.choice);
        if (!r.ok) setNotice(r.error);
        else if (resumeAfterTalk) {
          resumeAfterTalk = false;
          matchPlaying = true;
        }
        scheduleTick();
        render();
        break;
      }
      case 'match-set-tactic':
        Engine.changeMatchTactic(liveMatch, { [d.key]: d.value });
        render();
        break;
      case 'do-sub': doSub(); break;
      case 'leave-match':
        liveMatch = null;
        matchPlaying = false;
        scheduleTick();
        screen = 'dashboard';
        render();
        break;
      case 'finish-week': finishWeek(); break;
      case 'next-season': nextSeason(); break;
    }
  }

  function handleChange(kind, d, el) {
    const value = el.value;
    if (kind === 'coach-name') {
      draft.coachName = value;
      return;
    }
    if (kind === 'lineup-slot') {
      const index = Number(d.index);
      const lineup = state.lineup.lineup;
      const newId = value;
      const oldId = lineup[index];
      const existing = lineup.indexOf(newId);
      if (existing >= 0 && existing !== index) {
        lineup[existing] = oldId;
        lineup[index] = newId;
      } else if (existing === -1 && newId !== oldId) {
        lineup[index] = newId;
        const benchIdx = state.lineup.bench.indexOf(newId);
        if (benchIdx >= 0) state.lineup.bench[benchIdx] = oldId;
        else state.lineup.bench.push(oldId);
      }
      save();
      render();
      return;
    }
    if (kind === 'training-player') {
      state.training.individual = value ? {
        playerId: value,
        attribute: (state.training.individual && state.training.individual.attribute) || 'attack'
      } : null;
      save();
      render();
      return;
    }
    if (kind === 'training-attr') {
      if (!state.training.individual) state.training.individual = { playerId: null, attribute: value };
      else state.training.individual.attribute = value;
      save();
      render();
      return;
    }
    if (kind === 'sub-out') { subDraft.out = value; return; }
    if (kind === 'sub-in') { subDraft.in = value; return; }
  }

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    handleAction(el.dataset.action, el.dataset);
  });

  document.addEventListener('change', function (e) {
    const el = e.target.closest('[data-change]');
    if (!el) return;
    handleChange(el.dataset.change, el.dataset, el);
  });

  const MATCH_SPEEDS = { 1: 1000, 2: 500, 4: 250 };

  function scheduleTick() {
    if (matchTimer) {
      clearTimeout(matchTimer);
      matchTimer = null;
    }
    if (state && liveMatch && matchPlaying && !liveMatch.finished && !liveMatch.halftimePending) {
      matchTimer = setTimeout(function () {
        matchTimer = null;
        tickMatch();
      }, MATCH_SPEEDS[matchSpeed] || 1000);
    }
  }

  if (load()) screen = 'dashboard';
  else screen = 'welcome';
  render();
})();
