(function (global) {
  const Data = {
    FIRST_NAMES: [
      'Lucas', 'Hugo', 'Thomas', 'Nathan', 'Adrien', 'Mathis', 'Enzo', 'Louis', 'Gabriel',
      'Raphael', 'Martin', 'Antoine', 'Julien', 'Maxime', 'Victor', 'Alexandre', 'Damien',
      'Steve', 'Ibrahim', 'Moussa', 'Yann', 'Noah', 'Elian', 'Rayan', 'Sofiane', 'Karim',
      'Ousmane', 'Mario', 'Luca', 'Marco', 'Andrea', 'Pablo', 'Diego', 'Luka', 'Mateo',
      'Nikola', 'Emil', 'Jules', 'Paul', 'Rémi'
    ],
    LAST_NAMES: [
      'Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand',
      'Leroy', 'Moreau', 'Simon', 'Laurent', 'Lefebvre', 'Michel', 'Garcia', 'Roux',
      'David', 'Bertrand', 'Morel', 'Fournier', 'Girard', 'Bonnet', 'Dupont', 'Lambert',
      'Fontaine', 'Rousseau', 'Vincent', 'Muller', 'Lefort', 'Chevalier', 'Silva', 'Santos',
      'Costa', 'Pereira', 'Rossi', 'Ferrari', 'Esposito', 'Bianchi', 'Petrov', 'Popov',
      'Ivanov', 'Okafor', 'Diallo', 'Traore', 'Mensah', 'Lopez', 'Hernandez', 'Nguyen'
    ],
    NATIONALITIES: [
      'France', 'France', 'France', 'Brésil', 'Argentine', 'Portugal', 'Espagne',
      'Allemagne', 'Italie', 'Nigeria', 'Sénégal', 'Mali', 'Maroc', 'Algérie',
      'Croatie', 'Serbie', 'Pologne', 'Danemark', 'Pays-Bas', 'Angleterre'
    ],
    AI_CLUB_NAMES: [
      'Olympique Port', 'RC Forêt', 'SC Atlas', 'US Liberté', 'FC Océan', 'AS Cité',
      'RC Rochers', 'US Étoile', "FC Val d'Or", 'SC Avenir', 'AS Horizon', 'US Riviera'
    ],
    USER_CLUB_TEMPLATES: [
      {
        key: 'vallee',
        name: 'AS Vallée',
        stadium: 'Stade des Oliviers',
        strength: 68,
        money: 800000,
        objective: 4,
        reputation: 3,
        blurb: "Effectif solide mais caisse réduite. L'objectif du président est ambitieux."
      },
      {
        key: 'riviere',
        name: 'FC Rivière',
        stadium: 'Stade Municipal',
        strength: 62,
        money: 1200000,
        objective: 6,
        reputation: 2,
        blurb: 'Club équilibré avec un budget de départ confortable.'
      },
      {
        key: 'montagne',
        name: 'US Montagne',
        stadium: 'Stade des Pins',
        strength: 56,
        money: 1600000,
        objective: 8,
        reputation: 1,
        blurb: "Effectif jeune et président patient. Gros budget de départ pour reconstruire."
      }
    ],
    FORMATIONS: {
      '4-4-2': ['GK', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'ATT', 'ATT'],
      '4-3-3': ['GK', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'ATT', 'ATT', 'ATT'],
      '3-5-2': ['GK', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'MID', 'ATT', 'ATT'],
      '5-4-1': ['GK', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'ATT']
    },
    POSITIONS: { GK: 'Gardien', DEF: 'Défenseur', MID: 'Milieu', ATT: 'Attaquant' },
    MENTALITY: { defensive: 'Prudent', balanced: 'Équilibré', attacking: 'Offensif' },
    PRESSING: { low: 'Bas', normal: 'Normal', high: 'Haut' },
    TEMPO: { slow: 'Lent', normal: 'Normal', fast: 'Rapide' },
    FOCUS: { center: 'Par le milieu', wings: 'Par les ailes', counter: 'En contre' },
    TRAINING_FOCUS: { attack: 'Attaque', defense: 'Défense', midfield: 'Milieu', physical: 'Physique', cohesion: 'Cohésion' },
    INTENSITY: { light: 'Légère', normal: 'Normale', intense: 'Intense' },
    ATTRIBUTES: { attack: 'Attaque', midfield: 'Milieu', defense: 'Défense', physical: 'Physique', goalkeeping: 'Gardien' },
    STAFF_ROLES: {
      attack: 'Coach attaquants',
      defense: 'Coach défenseurs',
      midfield: 'Coach milieux',
      fitness: 'Préparateur physique',
      doctor: 'Médecin',
      scout: 'Recruteur'
    },
    FACILITIES: {
      stadium: { label: 'Stade', description: 'Revenus des matchs à domicile et avantage du public.' },
      training: { label: "Centre d'entraînement", description: "Progression plus rapide à l'entraînement." },
      medical: { label: 'Centre médical', description: 'Récupération plus rapide et moins de blessés.' },
      youth: { label: 'Centre de formation', description: 'Des jeunes talents peuvent rejoindre l équipe première.' }
    },
    COMMENTARY: {
      goal: [
        '{scorer} marque pour {team} ! Le stade explose.',
        'But de {scorer} ! {team} trouve la faille.',
        '{scorer} trompe le gardien. But ! {team}',
        '{scorer} conclut magnifiquement ! {team} marque.'
      ],
      save: [
        '{scorer} tire mais {gk} réalise un arrêt décisif !',
        'Occasion pour {team}, {gk} est impressionnant.',
        '{scorer} force le destin, mais {gk} repousse.'
      ],
      miss: [
        '{scorer} envoie en dehors pour {team}.',
        '{scorer} rate sa tentative pour {team}.',
        'Tentative de {scorer} à côté de la cible.'
      ],
      yellow: ['Carton jaune pour {player} ({team}).']
    }
  };
  global.Data = Data;
  if (typeof module !== 'undefined') module.exports = Data;
})(typeof window !== 'undefined' ? window : globalThis);
