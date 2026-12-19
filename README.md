# Foot Tycoon

Jeu de gestion de club de football (type *football manager / tycoon*) dans le navigateur, en JavaScript vanilla, sans dépendance ni compilation.

## Lancer le jeu

Ouvre `index.html` dans un navigateur. C'est tout. La partie est automatiquement sauvegardée dans le `localStorage` du navigateur.

Pour un serveur local :

```bash
python3 -m http.server 8000
# puis ouvre http://localhost:8000
```

## Fonctionnalités

- **Choix de départ** : nom d'entraîneur, choix du club (3 clubs avec effectif, budget et objectif différents), formation et mentalité de départ.
- **Effectif et composition** : 18 joueurs au départ, composition manuelle ou automatique pour chaque formation, banc de 7.
- **Tactiques** : formation (4-4-2, 4-3-3, 3-5-2, 5-4-1), mentalité (prudent / équilibré / offensif), pressing (bas / normal / haut), tempo (lent / normal / rapide), focus offensif (milieu / ailes / contre).
- **Recrutement** : mercato de 6 joueurs renouvelé chaque semaine, achat, vente, offres de transfert reçues des autres clubs.
- **Infrastructures** : stade, centre d'entraînement, centre médical, centre de formation — 5 niveaux chacune, avec effets sur les revenus, la progression, les blessures et le recrutement de jeunes.
- **Adjoints** : coaches spécialisés (attaque, défense, milieu), préparateur physique, médecin, recruteur. Un adjoint par poste, salaire hebdomadaire.
- **Entraînements** : objectif collectif (attaque, défense, milieu, physique, cohésion), intensité (légère / normale / intense), travail individuel sur un attribut. Risque de blessure.
- **Discussions** : président (confiance, objectif, demande de fonds extraordinaires), joueurs (encourager, prime, prolongation de contrat), messagerie avec le club.
- **Matchs** : championnat de 10 clubs sur 18 semaines (aller-retour). Match interactif minute par minute avec commentaire en direct, statistiques (possession, tirs), ou simulation rapide.
- **En match** : changement de tactique à la volée, jusqu'à 3 remplacements, discours de mi-temps (motiver / calmer / critiquer).
- **Finances** : salaires, staff, entretien des infrastructures, sponsoring, billetterie, primes de fin de saison.
- **Saisons** : classement, objectif du président, bilan de fin de saison, contrats, vieillissement, retraite, nouvelle saison avec nouvel objectif.

## Version Roblox

Une conversion complète en **Luau pour Roblox Studio** est disponible dans [`roblox/`](./roblox/) : [`roblox/FootTycoon.client.lua`](./roblox/FootTycoon.client.lua) et le [guide d’installation](./roblox/README.md).

## Structure

```
index.html          Point d'entrée
css/style.css       Styles
js/data.js          Données statiques (noms, formations, tactiques, textes)
js/engine.js        Moteur de jeu (joueurs, matchs, finances, saison) — testable sous Node
js/app.js           Interface et interactions (navigateur)
tests/engine.test.js Tests du moteur
```

## Tests

```bash
node tests/engine.test.js
node tests/app.smoke.test.js
```

- `tests/engine.test.js` couvre la génération des joueurs, le calendrier du championnat, la simulation de match (mi-temps, remplacements, tactiques), l'entraînement, les finances, le mercato, le staff, les infrastructures et l'enchaînement des saisons.
- `tests/app.smoke.test.js` simule une partie complète dans l'interface avec un DOM factice : création de partie, navigation sur tous les écrans, discussions, entraînement, infrastructures, mercato, match interactif avec mi-temps, enchaînement des semaines jusqu'à la fin de saison et sauvegarde.

## Sauvegarde

La partie est sauvegardée automatiquement dans le `localStorage` (`foot-tycoon-save-v1`). Pour recommencer, vide le stockage du site dans ton navigateur puis recharge la page.
