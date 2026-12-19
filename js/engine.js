(function (global) {
  const Data = global.Data;

  const Engine = (function () {
    let counter = 1;

    function uid(prefix) {
      counter += 1;
      return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + counter + '_' + Math.random().toString(36).slice(2, 8);
    }

    function rnd(rng) { return (rng || Math.random)(); }
    function ri(rng, min, max) { return Math.floor(rnd(rng) * (max - min + 1)) + min; }
    function pick(rng, arr) { return arr[Math.floor(rnd(rng) * arr.length)]; }
    function chance(rng, p) { return rnd(rng) < p; }
    function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
    function roundTo(v, step) { return Math.round(v / step) * step; }

    const POSITION_WEIGHTS = {
      GK: { attack: 0.05, defense: 0.55, midfield: 0.1, physical: 0.3 },
      DEF: { attack: 0.1, defense: 0.55, midfield: 0.15, physical: 0.2 },
      MID: { attack: 0.25, defense: 0.15, midfield: 0.55, physical: 0.05 },
      ATT: { attack: 0.6, defense: 0.05, midfield: 0.25, physical: 0.1 }
    };

    function overall(p) {
      const a = p.attributes;
      if (p.position === 'GK') return a.goalkeeping * 0.7 + a.physical * 0.15 + a.defense * 0.15;
      if (p.position === 'DEF') return a.defense * 0.55 + a.physical * 0.25 + a.midfield * 0.12 + a.attack * 0.08;
      if (p.position === 'MID') return a.midfield * 0.5 + a.physical * 0.2 + a.attack * 0.15 + a.defense * 0.15;
      return a.attack * 0.55 + a.midfield * 0.2 + a.physical * 0.15 + a.defense * 0.1;
    }

    function computeValue(p) {
      const ov = overall(p);
      let base = Math.pow(Math.max(ov - 40, 1), 2) * 2000 + 50000;
      if (p.age <= 21) base *= 1.3;
      else if (p.age <= 23) base *= 1.15;
      else if (p.age >= 31) base *= 0.8;
      return roundTo(base, 10000);
    }

    function computeWage(p) {
      return roundTo(p.value / 1000 + overall(p) * 20, 50);
    }

    function refreshPlayer(p) {
      p.value = computeValue(p);
      p.wage = computeWage(p);
      return p;
    }

    function createPlayer(rng, opts) {
      opts = opts || {};
      const target = opts.overall != null ? opts.overall : 60;
      const position = opts.position || pick(rng, ['GK', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'ATT', 'ATT']);
      const base = clamp(target + ri(rng, -6, 6), 35, 90);
      const attr = function (v) { return clamp(v + ri(rng, -8, 8), 30, 95); };
      const attributes = {
        attack: attr(base),
        midfield: attr(base),
        defense: attr(base),
        physical: attr(base),
        goalkeeping: attr(base)
      };
      if (position === 'GK') attributes.goalkeeping = clamp(base + ri(rng, 2, 10), 30, 95);
      if (position === 'ATT') attributes.attack = clamp(base + ri(rng, 2, 10), 30, 95);
      if (position === 'DEF') attributes.defense = clamp(base + ri(rng, 2, 10), 30, 95);
      if (position === 'MID') attributes.midfield = clamp(base + ri(rng, 2, 10), 30, 95);
      const player = {
        id: uid('p'),
        firstName: pick(rng, Data.FIRST_NAMES),
        lastName: pick(rng, Data.LAST_NAMES),
        age: opts.age != null ? opts.age : ri(rng, 18, 32),
        nationality: pick(rng, Data.NATIONALITIES),
        position: position,
        attributes: attributes,
        morale: 70,
        fatigue: 0,
        injuryWeeks: 0,
        contractYears: ri(rng, 1, 4),
        isCaptain: false,
        lastTalkWeek: 0
      };
      player.name = player.firstName + ' ' + player.lastName;
      return refreshPlayer(player);
    }

    function createSquad(rng, targetOverall) {
      const positions = ['GK', 'GK', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'MID', 'MID', 'ATT', 'ATT', 'ATT', 'ATT'];
      return positions.map(function (pos, i) {
        const offset = i < 11 ? ri(rng, -3, 5) : ri(rng, -12, 0);
        return createPlayer(rng, { position: pos, overall: targetOverall + offset });
      });
    }

    function findPlayer(state, id) {
      return state.squad.find(function (p) { return p.id === id; }) || null;
    }

    function playerScore(p) {
      return overall(p) * (1 - p.fatigue * 0.002) * (1 + (p.morale - 50) * 0.001);
    }

    function autoLineup(squad, formationName) {
      const slots = Data.FORMATIONS[formationName] || Data.FORMATIONS['4-4-2'];
      const remaining = squad.filter(function (p) { return p.injuryWeeks === 0; }).slice();
      const lineup = slots.map(function (slot) {
        let candidates = remaining.filter(function (p) { return p.position === slot; });
        if (!candidates.length) candidates = remaining.slice();
        if (!candidates.length) return null;
        candidates.sort(function (a, b) { return playerScore(b) - playerScore(a); });
        const chosen = candidates[0];
        remaining.splice(remaining.indexOf(chosen), 1);
        return chosen.id;
      });
      const bench = remaining
        .sort(function (a, b) { return playerScore(b) - playerScore(a); })
        .slice(0, 7)
        .map(function (p) { return p.id; });
      return { lineup: lineup, bench: bench };
    }

    function ensureLineup(state) {
      const formation = state.tactic.formation;
      const current = state.lineup;
      let valid = !!current && current.formation === formation &&
        Array.isArray(current.lineup) && current.lineup.length === 11 &&
        new Set(current.lineup).size === 11 &&
        current.lineup.every(function (id) {
          const p = findPlayer(state, id);
          return p && p.injuryWeeks === 0;
        }) &&
        Array.isArray(current.bench) &&
        current.bench.every(function (id) {
          const p = findPlayer(state, id);
          return p && p.injuryWeeks === 0 && current.lineup.indexOf(id) === -1;
        });
      if (!valid) {
        const auto = autoLineup(state.squad, formation);
        state.lineup = { formation: formation, lineup: auto.lineup, bench: auto.bench };
      }
      return state.lineup;
    }

    function lineupPlayers(state) {
      ensureLineup(state);
      return state.lineup.lineup.map(function (id) { return findPlayer(state, id); }).filter(Boolean);
    }

    function benchPlayers(state) {
      ensureLineup(state);
      return state.lineup.bench.map(function (id) { return findPlayer(state, id); }).filter(function (p) { return p && p.injuryWeeks === 0; });
    }

    function teamRatings(players, opts) {
      opts = opts || {};
      const totals = { attack: 0, defense: 0, midfield: 0, physical: 0 };
      const weights = { attack: 0, defense: 0, midfield: 0, physical: 0 };
      let gk = 50;
      players.forEach(function (p) {
        const ov = overall(p);
        const extra = opts.extraFatigue && opts.extraFatigue[p.id] ? opts.extraFatigue[p.id] : 0;
        const fatigue = clamp(p.fatigue + extra, 0, 100);
        const factor = (1 - fatigue * 0.0015) * (1 + (p.morale - 50) * 0.002);
        const skill = {
          attack: (p.attributes.attack * 0.75 + ov * 0.25) * factor,
          defense: ((p.position === 'GK' ? p.attributes.goalkeeping : p.attributes.defense) * 0.75 + ov * 0.25) * factor,
          midfield: (p.attributes.midfield * 0.75 + ov * 0.25) * factor,
          physical: p.attributes.physical * factor
        };
        const w = POSITION_WEIGHTS[p.position] || POSITION_WEIGHTS.MID;
        ['attack', 'defense', 'midfield', 'physical'].forEach(function (k) {
          totals[k] += skill[k] * w[k];
          weights[k] += w[k];
        });
        if (p.position === 'GK') gk = p.attributes.goalkeeping * factor;
      });
      const ratings = {};
      ['attack', 'defense', 'midfield', 'physical'].forEach(function (k) {
        ratings[k] = weights[k] ? totals[k] / weights[k] : 50;
      });
      ratings.gk = gk;
      const t = opts.tactic || {};
      if (t.mentality === 'attacking') { ratings.attack *= 1.08; ratings.defense *= 0.94; }
      if (t.mentality === 'defensive') { ratings.attack *= 0.92; ratings.defense *= 1.08; }
      if (t.pressing === 'high') { ratings.midfield *= 1.05; ratings.defense *= 0.97; }
      if (t.pressing === 'low') { ratings.defense *= 1.03; ratings.attack *= 0.96; }
      if (t.tempo === 'fast') ratings.attack *= 1.03;
      if (t.tempo === 'slow') ratings.defense *= 1.03;
      if (t.focus === 'center') ratings.midfield *= 1.04;
      if (t.focus === 'wings') ratings.attack *= 1.03;
      if (t.focus === 'counter') { ratings.attack *= 1.05; ratings.defense *= 0.96; }
      const stars = opts.staffStars || {};
      ratings.attack *= 1 + 0.02 * (stars.attack || 0);
      ratings.defense *= 1 + 0.02 * (stars.defense || 0);
      ratings.midfield *= 1 + 0.02 * (stars.midfield || 0);
      if (opts.isHome) {
        ratings.attack *= 1.04;
        ratings.defense *= 1.04;
        ratings.midfield *= 1.04;
        if (opts.stadiumLevel) {
          const bonus = 1 + 0.01 * (opts.stadiumLevel - 1);
          ratings.attack *= bonus;
          ratings.defense *= bonus;
        }
      }
      if (opts.talkBonus) {
        const m = 1 + opts.talkBonus;
        ratings.attack *= m;
        ratings.defense *= m;
        ratings.midfield *= m;
      }
      return ratings;
    }

    function tacticMods(t) {
      const mods = { chance: 1, fatigue: 1 };
      if (t.pressing === 'high') { mods.chance *= 1.12; mods.fatigue *= 1.3; }
      if (t.pressing === 'low') { mods.chance *= 0.9; mods.fatigue *= 0.8; }
      if (t.tempo === 'fast') { mods.chance *= 1.12; mods.fatigue *= 1.25; }
      if (t.tempo === 'slow') { mods.chance *= 0.9; mods.fatigue *= 0.85; }
      if (t.focus === 'counter') mods.chance *= 1.05;
      if (t.mentality === 'attacking') { mods.chance *= 1.08; mods.fatigue *= 1.1; }
      if (t.mentality === 'defensive') { mods.chance *= 0.94; mods.fatigue *= 0.95; }
      return mods;
    }

    function staffStars(state) {
      const stars = {};
      state.staff.forEach(function (m) { stars[m.role] = Math.max(stars[m.role] || 0, m.stars); });
      return stars;
    }

    function clonePlayer(p) {
      return Object.assign({}, p, { attributes: Object.assign({}, p.attributes) });
    }

    function createMatch(state, opponent, isHome) {
      ensureLineup(state);
      const xi = lineupPlayers(state);
      const bench = benchPlayers(state);
      const oppAuto = autoLineup(opponent.squad, '4-4-2');
      const oppXI = oppAuto.lineup
        .map(function (id) { return opponent.squad.find(function (p) { return p.id === id; }); })
        .filter(Boolean)
        .map(clonePlayer);
      const match = {
        minute: 0,
        userIsHome: isHome,
        userScore: 0,
        oppScore: 0,
        userName: state.club.name,
        oppName: opponent.name,
        userXI: xi,
        userBench: bench,
        oppXI: oppXI,
        subsUsed: 0,
        maxSubs: 3,
        tactic: Object.assign({}, state.tactic),
        events: [],
        stats: {
          user: { shots: 0, onTarget: 0, posSum: 0 },
          opp: { shots: 0, onTarget: 0, posSum: 0 }
        },
        fatigueGain: {},
        ratings: {},
        playedIds: xi.map(function (p) { return p.id; }),
        talkDone: false,
        talkBonus: 0,
        talkMorale: 0,
        halftimePending: false,
        finished: false,
        applied: false,
        summary: null,
        opponent: opponent,
        stadiumLevel: state.facilities.stadium,
        staffStars: staffStars(state)
      };
      xi.forEach(function (p) {
        match.fatigueGain[p.id] = 0;
        match.ratings[p.id] = { delta: 0 };
      });
      match.events.push({ minute: 0, type: 'info', text: 'Coup d\'envoi !' });
      return match;
    }

    function weightedShooter(rng, team) {
      const weights = { GK: 0.05, DEF: 1, MID: 2.5, ATT: 5 };
      const total = team.reduce(function (s, p) { return s + (weights[p.position] || 1); }, 0);
      let roll = rnd(rng) * total;
      for (let i = 0; i < team.length; i++) {
        roll -= weights[team[i].position] || 1;
        if (roll <= 0) return team[i];
      }
      return team[team.length - 1];
    }

    function fillTemplate(rng, template, values) {
      return template.replace(/\{(\w+)\}/g, function (m, key) {
        return values[key] != null ? values[key] : m;
      });
    }

    function rollChance(match, side, att, def, events, rng) {
      const isUser = side === 'user';
      const mods = isUser ? tacticMods(match.tactic) : { chance: 1, fatigue: 1 };
      const attackScore = att.attack * 0.6 + att.midfield * 0.4;
      const defenseScore = def.defense * 0.5 + def.gk * 0.5;
      const strength = attackScore / Math.max(defenseScore, 1);
      const p = clamp(0.065 * strength * mods.chance, 0.008, 0.4);
      if (!chance(rng, p)) return;
      const team = isUser ? match.userXI : match.oppXI;
      const otherXI = isUser ? match.oppXI : match.userXI;
      const teamName = isUser ? match.userName : match.oppName;
      const stats = isUser ? match.stats.user : match.stats.opp;
      stats.shots += 1;
      const shooter = weightedShooter(rng, team);
      const gkPlayer = otherXI.find(function (p) { return p.position === 'GK'; });
      const gkName = gkPlayer ? gkPlayer.name : 'le gardien';
      const onTarget = chance(rng, 0.5);
      if (onTarget) stats.onTarget += 1;
      const goalP = clamp(0.5 * (shooter.attributes.attack / Math.max(def.gk, 1)), 0.05, 0.8);
      const values = { scorer: shooter.name, team: teamName, gk: gkName };
      if (chance(rng, goalP)) {
        if (isUser) match.userScore += 1; else match.oppScore += 1;
        if (isUser) {
          match.ratings[shooter.id] = match.ratings[shooter.id] || { delta: 0 };
          match.ratings[shooter.id].delta += 1.2;
        }
        events.push({ minute: match.minute, type: 'goal', text: fillTemplate(rng, pick(rng, Data.COMMENTARY.goal), values) });
        const others = team.filter(function (p) { return p.id !== shooter.id; });
        if (others.length && chance(rng, 0.7)) {
          const assister = pick(rng, others);
          if (isUser) {
            match.ratings[assister.id] = match.ratings[assister.id] || { delta: 0 };
            match.ratings[assister.id].delta += 0.6;
          }
        }
      } else if (onTarget) {
        events.push({ minute: match.minute, type: 'chance', text: fillTemplate(rng, pick(rng, Data.COMMENTARY.save), values) });
      } else {
        events.push({ minute: match.minute, type: 'chance', text: fillTemplate(rng, pick(rng, Data.COMMENTARY.miss), values) });
      }
    }

    function maybeCard(match, side, events, rng) {
      if (!chance(rng, 0.004)) return;
      const team = side === 'user' ? match.userXI : match.oppXI;
      const candidates = team.filter(function (p) { return p.position !== 'GK'; });
      if (!candidates.length) return;
      const player = pick(rng, candidates);
      const teamName = side === 'user' ? match.userName : match.oppName;
      events.push({
        minute: match.minute,
        type: 'card',
        text: fillTemplate(rng, Data.COMMENTARY.yellow[0], { player: player.name, team: teamName })
      });
      if (side === 'user') {
        match.ratings[player.id] = match.ratings[player.id] || { delta: 0 };
        match.ratings[player.id].delta -= 0.2;
      }
    }

    function simulateMinute(match, state, rng) {
      if (match.finished || match.halftimePending) return [];
      match.minute += 1;
      const events = [];
      const talkBonus = match.minute > 45 ? match.talkBonus : 0;
      const userRatings = teamRatings(match.userXI, {
        tactic: match.tactic,
        staffStars: match.staffStars,
        isHome: match.userIsHome,
        stadiumLevel: match.stadiumLevel,
        extraFatigue: match.fatigueGain,
        talkBonus: talkBonus
      });
      const oppRatings = teamRatings(match.oppXI, {
        tactic: { mentality: 'balanced', pressing: 'normal', tempo: 'normal', focus: 'center' },
        isHome: !match.userIsHome,
        extraFatigue: match.fatigueGain
      });
      const totalMid = userRatings.midfield + oppRatings.midfield;
      const userPos = clamp(userRatings.midfield / Math.max(totalMid, 1) * 100, 20, 80);
      match.stats.user.posSum += userPos;
      match.stats.opp.posSum += 100 - userPos;
      rollChance(match, 'user', userRatings, oppRatings, events, rng);
      rollChance(match, 'opp', oppRatings, userRatings, events, rng);
      maybeCard(match, 'user', events, rng);
      maybeCard(match, 'opp', events, rng);
      const mods = tacticMods(match.tactic);
      match.userXI.forEach(function (p) {
        match.fatigueGain[p.id] = (match.fatigueGain[p.id] || 0) + 0.12 * mods.fatigue;
      });
      match.oppXI.forEach(function (p) {
        match.fatigueGain[p.id] = (match.fatigueGain[p.id] || 0) + 0.12;
      });
      if (match.minute === 45 && !match.talkDone) {
        match.halftimePending = true;
        events.push({ minute: 45, type: 'info', text: 'Mi-temps.' });
      }
      if (match.minute >= 90) {
        match.finished = true;
        events.push({ minute: 90, type: 'info', text: 'Coup de sifflet final !' });
      }
      match.events.push.apply(match.events, events);
      return events;
    }

    function applyHalftimeTalk(match, choice) {
      if (!match.halftimePending) return { ok: false, error: 'Mi-temps pas atteinte.' };
      const configs = {
        motivate: { bonus: 0.06, fatigue: 3, morale: 2, label: 'Motiver les joueurs' },
        calm: { bonus: 0.03, fatigue: -2, morale: 1, label: 'Calmer le jeu' },
        criticize: { bonus: 0.02, fatigue: 0, morale: -4, label: 'Critiquer pour réagir' },
        neutral: { bonus: 0, fatigue: 0, morale: 0, label: 'Aucun discours particulier' }
      };
      const cfg = configs[choice] || configs.neutral;
      match.talkBonus = cfg.bonus;
      match.talkMorale = cfg.morale;
      match.userXI.forEach(function (p) {
        match.fatigueGain[p.id] = (match.fatigueGain[p.id] || 0) + cfg.fatigue;
      });
      match.talkDone = true;
      match.halftimePending = false;
      match.events.push({ minute: 45, type: 'info', text: 'Discours de mi-temps : ' + cfg.label + '.' });
      return { ok: true };
    }

    function substitute(match, outId, inId) {
      if (match.finished) return { ok: false, error: 'Le match est terminé.' };
      if (match.halftimePending) return { ok: false, error: "Fais d'abord ton discours de mi-temps." };
      if (match.subsUsed >= match.maxSubs) return { ok: false, error: 'Plus de remplacements disponibles.' };
      const outIdx = match.userXI.findIndex(function (p) { return p.id === outId; });
      if (outIdx < 0) return { ok: false, error: 'Joueur sortant introuvable.' };
      const inIdx = match.userBench.findIndex(function (p) { return p.id === inId; });
      if (inIdx < 0) return { ok: false, error: 'Joueur entrant introuvable sur le banc.' };
      const outP = match.userXI[outIdx];
      const inP = match.userBench[inIdx];
      match.userXI[outIdx] = inP;
      match.userBench[inIdx] = outP;
      match.subsUsed += 1;
      match.playedIds.push(inP.id);
      match.ratings[inP.id] = match.ratings[inP.id] || { delta: 0 };
      match.fatigueGain[inP.id] = match.fatigueGain[inP.id] || 0;
      match.events.push({
        minute: match.minute,
        type: 'sub',
        text: inP.name + ' remplace ' + outP.name + ' (' + match.userName + ').'
      });
      return { ok: true };
    }

    function changeMatchTactic(match, patch) {
      Object.assign(match.tactic, patch);
    }

    function finishMatch(match, state, rng) {
      if (match.applied) return match.summary;
      match.applied = true;
      const win = match.userScore > match.oppScore;
      const draw = match.userScore === match.oppScore;
      const resultDelta = win ? 0.4 : draw ? 0.1 : -0.3;
      const played = match.playedIds.map(function (id) { return findPlayer(state, id); }).filter(Boolean);
      const ratingsList = played.map(function (p) {
        const d = match.ratings[p.id] ? match.ratings[p.id].delta : 0;
        const rating = clamp(6 + d + resultDelta + (rnd(rng) - 0.5) * 0.8, 4, 10);
        return { id: p.id, name: p.name, rating: Math.round(rating * 10) / 10 };
      }).sort(function (a, b) { return b.rating - a.rating; });
      played.forEach(function (p) {
        p.fatigue = clamp(p.fatigue + (match.fatigueGain[p.id] || 0) + 6, 0, 100);
        const moraleDelta = (win ? 6 : draw ? 1 : -6) + match.talkMorale;
        p.morale = clamp(p.morale + moraleDelta, 0, 100);
      });
      let gate = 0;
      if (match.userIsHome) {
        gate = state.facilities.stadium * 15000 + (win ? 5000 : 0);
        state.money += gate;
      }
      state.boardConfidence = clamp(state.boardConfidence + (win ? 4 : draw ? 0 : -5), 0, 100);
      match.summary = {
        userScore: match.userScore,
        oppScore: match.oppScore,
        win: win,
        draw: draw,
        ratings: ratingsList,
        gate: gate
      };
      return match.summary;
    }

    function simulateFullMatch(state, opponent, isHome, rng, opts) {
      const match = createMatch(state, opponent, isHome);
      let guard = 0;
      while (!match.finished && guard < 200) {
        simulateMinute(match, state, rng);
        if (match.halftimePending) applyHalftimeTalk(match, opts && opts.talk ? opts.talk : 'neutral');
        guard += 1;
      }
      const summary = finishMatch(match, state, rng);
      return { match: match, summary: summary };
    }

    function poisson(rng, lambda) {
      const L = Math.exp(-lambda);
      let k = 0;
      let p = 1;
      do {
        k += 1;
        p *= rnd(rng);
      } while (p > L);
      return k - 1;
    }

    function quickScore(rng, homeStrength, awayStrength) {
      const diff = (homeStrength - awayStrength) / 10 + 0.25;
      const hg = poisson(rng, clamp(1.4 + diff * 0.35, 0.2, 4));
      const ag = poisson(rng, clamp(1.2 - diff * 0.35, 0.2, 4));
      return { home: hg, away: ag };
    }

    function roundRobin(ids) {
      const arr = ids.slice();
      const n = arr.length;
      const rounds = [];
      for (let r = 0; r < n - 1; r++) {
        const pairs = [];
        for (let i = 0; i < n / 2; i++) pairs.push([arr[i], arr[n - 1 - i]]);
        rounds.push(pairs);
        arr.splice(1, 0, arr.pop());
      }
      return rounds;
    }

    function createLeague(rng, userName) {
      const names = Data.AI_CLUB_NAMES.slice();
      for (let i = names.length - 1; i > 0; i--) {
        const j = Math.floor(rnd(rng) * (i + 1));
        const tmp = names[i];
        names[i] = names[j];
        names[j] = tmp;
      }
      const teams = [{ id: 'user', name: userName, isUser: true }];
      names.slice(0, 9).forEach(function (name, i) {
        const strength = ri(rng, 56, 74);
        teams.push({
          id: 'ai_' + i,
          name: name,
          stadium: 'Stade ' + name.split(' ').pop(),
          strength: strength,
          squad: createSquad(rng, strength),
          isUser: false
        });
      });
      const rounds = roundRobin(teams.map(function (t) { return t.id; }));
      const fixtures = [];
      let week = 1;
      function addRound(pairs, reverse) {
        pairs.forEach(function (pair) {
          const a = pair[0];
          const b = pair[1];
          fixtures.push({
            week: week,
            homeId: reverse ? b : a,
            awayId: reverse ? a : b,
            homeScore: null,
            awayScore: null,
            played: false
          });
        });
        week += 1;
      }
      rounds.forEach(function (pairs) { addRound(pairs, false); });
      rounds.forEach(function (pairs) { addRound(pairs, true); });
      return { teams: teams, fixtures: fixtures };
    }

    function standings(league) {
      const table = {};
      league.teams.forEach(function (t) {
        table[t.id] = { id: t.id, name: t.name, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 };
      });
      league.fixtures.forEach(function (f) {
        if (!f.played) return;
        const h = table[f.homeId];
        const a = table[f.awayId];
        if (!h || !a) return;
        h.played += 1;
        a.played += 1;
        h.gf += f.homeScore;
        h.ga += f.awayScore;
        a.gf += f.awayScore;
        a.ga += f.homeScore;
        if (f.homeScore > f.awayScore) { h.won += 1; a.lost += 1; h.points += 3; }
        else if (f.homeScore < f.awayScore) { a.won += 1; h.lost += 1; a.points += 3; }
        else { h.drawn += 1; a.drawn += 1; h.points += 1; a.points += 1; }
      });
      return Object.values(table).sort(function (x, y) {
        return y.points - x.points || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf;
      });
    }

    function userFixture(state) {
      return state.league.fixtures.find(function (f) {
        return f.week === state.week && (f.homeId === 'user' || f.awayId === 'user');
      }) || null;
    }

    function opponentFor(state, fixture) {
      const id = fixture.homeId === 'user' ? fixture.awayId : fixture.homeId;
      return state.league.teams.find(function (t) { return t.id === id; }) || null;
    }

    function wageBill(state) {
      return state.squad.reduce(function (s, p) { return s + p.wage; }, 0);
    }

    function staffBill(state) {
      return state.staff.reduce(function (s, m) { return s + m.salary; }, 0);
    }

    function upkeep(state) {
      return Object.values(state.facilities).reduce(function (s, l) { return s + l; }, 0) * 8000;
    }

    function sponsorIncome(state) {
      return 60000 + state.club.reputation * 15000;
    }

    function applyWeeklyFinances(state) {
      const ledger = {
        sponsor: sponsorIncome(state),
        wages: wageBill(state),
        salaries: staffBill(state),
        upkeep: upkeep(state)
      };
      ledger.total = ledger.sponsor - ledger.wages - ledger.salaries - ledger.upkeep;
      state.money += ledger.total;
      return ledger;
    }

    function applyTraining(state, rng, config) {
      const intensityFatigue = { light: 6, normal: 12, intense: 20 }[config.intensity] || 12;
      const intensityProgress = { light: 0.6, normal: 1, intense: 1.4 }[config.intensity] || 1;
      const stars = staffStars(state);
      const facility = state.facilities.training;
      const report = { messages: [], injured: [], progress: 0 };
      const fatigueGain = intensityFatigue * (1 - 0.05 * (stars.fitness || 0)) * (1 - 0.03 * (state.facilities.medical - 1));
      state.squad.forEach(function (p) {
        if (p.injuryWeeks === 0) p.fatigue = clamp(p.fatigue + fatigueGain, 0, 100);
      });
      const focus = config.teamFocus;
      state.squad.forEach(function (p) {
        if (p.injuryWeeks > 0) return;
        if (focus === 'cohesion') {
          p.morale = clamp(p.morale + ri(rng, 2, 5), 0, 100);
          report.progress += 1;
          return;
        }
        let attr;
        if (focus === 'physical') attr = 'physical';
        else if (focus === 'attack') attr = p.position === 'DEF' ? 'defense' : p.position === 'GK' ? 'goalkeeping' : 'attack';
        else if (focus === 'defense') attr = p.position === 'ATT' ? 'attack' : p.position === 'GK' ? 'goalkeeping' : 'defense';
        else attr = p.position === 'ATT' ? 'midfield' : p.position === 'GK' ? 'goalkeeping' : 'midfield';
        const inc = 1 + (chance(rng, 0.4 * intensityProgress * (1 + 0.15 * (facility - 1))) ? 1 : 0);
        p.attributes[attr] = clamp(p.attributes[attr] + inc, 30, 99);
        report.progress += 1;
      });
      if (config.individual && config.individual.playerId) {
        const p = findPlayer(state, config.individual.playerId);
        if (p && p.injuryWeeks === 0 && p.attributes[config.individual.attribute] != null) {
          p.attributes[config.individual.attribute] = clamp(p.attributes[config.individual.attribute] + ri(rng, 1, 3), 30, 99);
          report.messages.push(p.name + ' progresse individuellement.');
        }
      }
      state.squad.forEach(refreshPlayer);
      const riskBase = { light: 0.01, normal: 0.025, intense: 0.05 }[config.intensity] || 0.025;
      const risk = riskBase * (1 - 0.12 * (stars.doctor || 0)) * (1 - 0.08 * (state.facilities.medical - 1));
      if (chance(rng, risk)) {
        const candidates = state.squad.filter(function (p) { return p.injuryWeeks === 0; });
        if (candidates.length) {
          const p = pick(rng, candidates);
          p.injuryWeeks = ri(rng, 1, 3);
          report.injured.push(p.name);
        }
      }
      report.fatigueGain = Math.round(fatigueGain * 10) / 10;
      return report;
    }

    function weeklyRecovery(state, rng) {
      const medical = state.facilities.medical;
      const stars = staffStars(state);
      state.squad.forEach(function (p) {
        p.fatigue = clamp(p.fatigue - (25 + 5 * medical + 3 * (stars.fitness || 0)), 0, 100);
        if (p.injuryWeeks > 0) {
          p.injuryWeeks -= 1;
          if ((stars.doctor || 0) > 0 && chance(rng, 0.15 * stars.doctor)) p.injuryWeeks -= 1;
        }
        if (p.morale < 60) p.morale = clamp(p.morale + 1, 0, 100);
        if (p.morale > 80) p.morale = clamp(p.morale - 1, 0, 100);
      });
    }

    function squadAverage(state) {
      if (!state.squad.length) return 60;
      return state.squad.reduce(function (s, p) { return s + overall(p); }, 0) / state.squad.length;
    }

    function refreshMarkets(state, rng) {
      const scout = staffStars(state).scout || 0;
      while (state.transferMarket.length < 6) {
        const p = createPlayer(rng, { overall: clamp(squadAverage(state) + ri(rng, -8, 10) + scout * 2, 40, 85) });
        p.askingPrice = roundTo(p.value * (1 - 0.02 * scout), 10000);
        p.listedWeek = state.week;
        state.transferMarket.push(p);
      }
      while (state.staffMarket.length < 4) {
        const role = pick(rng, Object.keys(Data.STAFF_ROLES));
        const stars = ri(rng, 1, 5);
        state.staffMarket.push({
          id: uid('s'),
          name: pick(rng, Data.FIRST_NAMES) + ' ' + pick(rng, Data.LAST_NAMES),
          role: role,
          stars: stars,
          salary: stars * 4000 + ri(rng, 0, 3000)
        });
      }
    }

    function weeklyEvents(state, rng) {
      const events = [];
      const youth = state.facilities.youth;
      if (chance(rng, 0.25 * youth) && state.squad.length < 25) {
        const p = createPlayer(rng, { overall: clamp(squadAverage(state) - 15 + ri(rng, 0, 10) + youth * 2, 40, 75), age: ri(rng, 16, 18) });
        p.contractYears = 2;
        p.morale = 75;
        state.squad.push(p);
        events.push(p.name + ' (' + p.age + ' ans), formé au centre de formation, rejoint l équipe première.');
      }
      if (chance(rng, 0.12) && state.squad.length > 16) {
        const p = pick(rng, state.squad);
        const fee = roundTo(p.value * (0.9 + rnd(rng) * 0.3), 10000);
        const club = pick(rng, Data.AI_CLUB_NAMES);
        state.offers.push({ id: uid('o'), playerId: p.id, playerName: p.name, club: club, fee: fee, week: state.week });
        events.push('Offre reçue de ' + club + ' pour ' + p.name + ' : ' + fee + ' €.');
      }
      return events;
    }

    function addMessage(state, msg) {
      state.messages.unshift({
        id: uid('m'),
        week: state.week,
        season: state.season,
        from: msg.from,
        subject: msg.subject,
        body: msg.body,
        read: false
      });
    }

    function requestFunds(state, rng) {
      if (state.presidentWeek === state.week) return { ok: false, error: 'Tu as déjà vu le président cette semaine.' };
      state.presidentWeek = state.week;
      if (state.boardConfidence >= 55 && chance(rng, state.boardConfidence / 100)) {
        const amount = 200000 + state.club.reputation * 100000;
        state.money += amount;
        state.boardConfidence = clamp(state.boardConfidence - 8, 0, 100);
        return { ok: true, amount: amount };
      }
      state.boardConfidence = clamp(state.boardConfidence - 2, 0, 100);
      return { ok: true, amount: 0 };
    }

    function encouragePlayer(state, playerId) {
      const p = findPlayer(state, playerId);
      if (!p) return { ok: false, error: 'Joueur introuvable.' };
      if (p.lastTalkWeek === state.week) return { ok: false, error: 'Tu as déjà discuté avec ce joueur cette semaine.' };
      p.lastTalkWeek = state.week;
      p.morale = clamp(p.morale + 4, 0, 100);
      return { ok: true };
    }

    function bonusPlayer(state, playerId) {
      const p = findPlayer(state, playerId);
      if (!p) return { ok: false, error: 'Joueur introuvable.' };
      if (p.lastTalkWeek === state.week) return { ok: false, error: 'Tu as déjà discuté avec ce joueur cette semaine.' };
      if (state.money < 50000) return { ok: false, error: 'Fonds insuffisants (50 000 € requis).' };
      p.lastTalkWeek = state.week;
      state.money -= 50000;
      p.morale = clamp(p.morale + 12, 0, 100);
      return { ok: true };
    }

    function renewContract(state, playerId) {
      const p = findPlayer(state, playerId);
      if (!p) return { ok: false, error: 'Joueur introuvable.' };
      if (p.contractYears > 2) return { ok: false, error: 'Ce joueur est encore sous contrat pour un moment.' };
      p.wage = roundTo(p.wage * 1.15, 50);
      p.contractYears += 2;
      p.morale = clamp(p.morale + 5, 0, 100);
      return { ok: true };
    }

    function sellPlayer(state, playerId) {
      const p = findPlayer(state, playerId);
      if (!p) return { ok: false, error: 'Joueur introuvable.' };
      if (state.squad.length <= 16) return { ok: false, error: "Effectif trop réduit pour vendre (16 minimum)." };
      const price = p.value;
      state.money += price;
      state.squad = state.squad.filter(function (x) { return x.id !== playerId; });
      state.offers = state.offers.filter(function (o) { return o.playerId !== playerId; });
      ensureLineup(state);
      return { ok: true, price: price };
    }

    function acceptOffer(state, offerId) {
      const offer = state.offers.find(function (o) { return o.id === offerId; });
      if (!offer) return { ok: false, error: 'Offre introuvable.' };
      if (state.squad.length <= 16) return { ok: false, error: "Effectif trop réduit pour vendre (16 minimum)." };
      state.money += offer.fee;
      state.squad = state.squad.filter(function (p) { return p.id !== offer.playerId; });
      state.offers = state.offers.filter(function (o) { return o.id !== offerId; });
      ensureLineup(state);
      return { ok: true, fee: offer.fee };
    }

    function declineOffer(state, offerId) {
      const offer = state.offers.find(function (o) { return o.id === offerId; });
      if (!offer) return { ok: false, error: 'Offre introuvable.' };
      state.offers = state.offers.filter(function (o) { return o.id !== offerId; });
      return { ok: true };
    }

    function buyPlayer(state, playerId) {
      const p = state.transferMarket.find(function (x) { return x.id === playerId; });
      if (!p) return { ok: false, error: 'Joueur introuvable.' };
      if (state.squad.length >= 25) return { ok: false, error: 'Effectif au maximum (25 joueurs).' };
      if (state.money < p.askingPrice) return { ok: false, error: 'Fonds insuffisants.' };
      state.money -= p.askingPrice;
      state.transferMarket = state.transferMarket.filter(function (x) { return x.id !== playerId; });
      p.morale = 65;
      delete p.askingPrice;
      delete p.listedWeek;
      state.squad.push(p);
      return { ok: true, player: p };
    }

    function hireStaff(state, candidateId) {
      const c = state.staffMarket.find(function (x) { return x.id === candidateId; });
      if (!c) return { ok: false, error: 'Candidat introuvable.' };
      if (state.staff.some(function (m) { return m.role === c.role; })) return { ok: false, error: 'Ce poste est déjà pourvu.' };
      state.staff.push(c);
      state.staffMarket = state.staffMarket.filter(function (x) { return x.id !== candidateId; });
      return { ok: true };
    }

    function fireStaff(state, staffId) {
      const m = state.staff.find(function (x) { return x.id === staffId; });
      if (!m) return { ok: false, error: 'Membre du staff introuvable.' };
      state.staff = state.staff.filter(function (x) { return x.id !== staffId; });
      return { ok: true };
    }

    function upgradeCost(level) {
      return 300000 * level * level;
    }

    function upgradeFacility(state, key) {
      if (!(key in state.facilities)) return { ok: false, error: 'Infrastructure inconnue.' };
      const level = state.facilities[key];
      if (level >= 5) return { ok: false, error: 'Niveau maximum atteint.' };
      const cost = upgradeCost(level);
      if (state.money < cost) return { ok: false, error: 'Fonds insuffisants.' };
      state.money -= cost;
      state.facilities[key] += 1;
      return { ok: true, cost: cost };
    }

    function newGame(rng, options) {
      const template = options.template;
      const squad = createSquad(rng, template.strength);
      const captainCandidates = squad.filter(function (p) { return p.position === 'DEF' || p.position === 'MID'; });
      captainCandidates.sort(function (a, b) { return overall(b) - overall(a); });
      if (captainCandidates.length) captainCandidates[0].isCaptain = true;
      const state = {
        version: 1,
        phase: 'playing',
        season: 1,
        week: 1,
        coachName: options.coachName || 'Entraîneur',
        club: { name: template.name, stadium: template.stadium, reputation: template.reputation },
        money: template.money,
        boardConfidence: 70,
        objective: { target: template.objective, label: 'Terminer parmi les ' + template.objective + ' premiers' },
        tactic: {
          formation: options.tactic.formation,
          mentality: options.tactic.mentality || 'balanced',
          pressing: 'normal',
          tempo: 'normal',
          focus: 'center'
        },
        training: { teamFocus: 'cohesion', intensity: 'normal', individual: null },
        squad: squad,
        staff: [],
        staffMarket: [],
        transferMarket: [],
        offers: [],
        facilities: { stadium: 1, training: 1, medical: 1, youth: 1 },
        lineup: null,
        league: createLeague(rng, template.name),
        messages: [],
        trainedWeek: 0,
        presidentWeek: 0,
        lastLedger: null,
        lastTraining: null,
        review: null
      };
      ensureLineup(state);
      refreshMarkets(state, rng);
      addMessage(state, {
        from: 'Le président',
        subject: 'Bienvenue au ' + template.name,
        body: 'Bienvenue, ' + state.coachName + ' ! Notre objectif pour cette saison : ' + state.objective.label +
          '. Le budget de départ est de ' + template.money + ' €. À toi de jouer !'
      });
      return state;
    }

    function finishWeek(state, rng) {
      const week = state.week;
      const fixtures = state.league.fixtures.filter(function (f) { return f.week === week && !f.played; });
      fixtures.forEach(function (f) {
        if (f.homeId === 'user' || f.awayId === 'user') return;
        const home = state.league.teams.find(function (t) { return t.id === f.homeId; });
        const away = state.league.teams.find(function (t) { return t.id === f.awayId; });
        const score = quickScore(rng, home.strength || 65, away.strength || 65);
        f.homeScore = score.home;
        f.awayScore = score.away;
        f.played = true;
      });
      const ledger = applyWeeklyFinances(state);
      weeklyRecovery(state, rng);
      refreshMarkets(state, rng);
      const events = weeklyEvents(state, rng);
      state.lastLedger = ledger;
      state.week += 1;
      if (state.week > 18) state.phase = 'seasonEnd';
      return { events: events, ledger: ledger };
    }

    function seasonReview(state) {
      const table = standings(state.league);
      const position = table.findIndex(function (r) { return r.id === 'user'; }) + 1;
      const prizes = { 1: 2000000, 2: 1500000, 3: 1000000, 4: 700000, 5: 500000, 6: 400000 };
      const prize = prizes[position] || 300000;
      state.money += prize;
      const success = position <= state.objective.target;
      state.boardConfidence = clamp(state.boardConfidence + (success ? 10 : -15), 0, 100);
      return { position: position, prize: prize, success: success, table: table };
    }

    function startNextSeason(state, rng, previousPosition) {
      state.season += 1;
      state.squad.forEach(function (p) {
        p.age += 1;
        p.contractYears -= 1;
        p.fatigue = 0;
      });
      const leaving = state.squad.filter(function (p) { return p.contractYears <= 0 || p.age >= 35; });
      leaving.forEach(function (p) {
        state.squad = state.squad.filter(function (x) { return x.id !== p.id; });
      });
      while (state.squad.length < 16) {
        const p = createPlayer(rng, { overall: clamp(squadAverage(state) - 12 + ri(rng, -3, 5), 40, 70), age: ri(rng, 18, 24) });
        state.squad.push(p);
      }
      state.offers = [];
      state.week = 1;
      state.trainedWeek = 0;
      state.presidentWeek = 0;
      state.lastTraining = null;
      state.league = createLeague(rng, state.club.name);
      const target = clamp((previousPosition || 6) - 2, 1, 10);
      state.objective = {
        target: target,
        label: target === 1 ? 'Rempoter le titre de champion' : 'Terminer parmi les ' + target + ' premiers'
      };
      state.phase = 'playing';
      state.review = null;
      ensureLineup(state);
      refreshMarkets(state, rng);
      addMessage(state, {
        from: 'Le président',
        subject: 'Saison ' + state.season,
        body: 'Nouvelle saison, nouveaux objectifs ! Nous visons : ' + state.objective.label + '. Le club compte sur toi.'
      });
      return state;
    }

    return {
      uid: uid,
      clamp: clamp,
      overall: overall,
      computeValue: computeValue,
      computeWage: computeWage,
      refreshPlayer: refreshPlayer,
      createPlayer: createPlayer,
      createSquad: createSquad,
      findPlayer: findPlayer,
      autoLineup: autoLineup,
      ensureLineup: ensureLineup,
      lineupPlayers: lineupPlayers,
      benchPlayers: benchPlayers,
      teamRatings: teamRatings,
      staffStars: staffStars,
      createMatch: createMatch,
      simulateMinute: simulateMinute,
      applyHalftimeTalk: applyHalftimeTalk,
      substitute: substitute,
      changeMatchTactic: changeMatchTactic,
      finishMatch: finishMatch,
      simulateFullMatch: simulateFullMatch,
      quickScore: quickScore,
      roundRobin: roundRobin,
      createLeague: createLeague,
      standings: standings,
      userFixture: userFixture,
      opponentFor: opponentFor,
      wageBill: wageBill,
      staffBill: staffBill,
      upkeep: upkeep,
      sponsorIncome: sponsorIncome,
      applyWeeklyFinances: applyWeeklyFinances,
      applyTraining: applyTraining,
      weeklyRecovery: weeklyRecovery,
      refreshMarkets: refreshMarkets,
      weeklyEvents: weeklyEvents,
      addMessage: addMessage,
      requestFunds: requestFunds,
      encouragePlayer: encouragePlayer,
      bonusPlayer: bonusPlayer,
      renewContract: renewContract,
      sellPlayer: sellPlayer,
      buyPlayer: buyPlayer,
      acceptOffer: acceptOffer,
      declineOffer: declineOffer,
      hireStaff: hireStaff,
      fireStaff: fireStaff,
      upgradeCost: upgradeCost,
      upgradeFacility: upgradeFacility,
      newGame: newGame,
      finishWeek: finishWeek,
      seasonReview: seasonReview,
      startNextSeason: startNextSeason
    };
  })();

  global.Engine = Engine;
  if (typeof module !== 'undefined') module.exports = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
