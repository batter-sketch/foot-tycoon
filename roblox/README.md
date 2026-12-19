# Foot Tycoon pour Roblox

Version Roblox du jeu de gestion de club, écrite en **Luau** pour **Roblox Studio**.

## Installer le jeu dans Roblox Studio

1. Ouvre **Roblox Studio** et crée une nouvelle place avec le modèle **Baseplate**.
2. Dans l’**Explorer**, ouvre **StarterPlayer** puis **StarterPlayerScripts**.
3. Clique sur **StarterPlayerScripts** → **+** → **LocalScript**.
4. Ouvre le fichier [`FootTycoon.client.lua`](./FootTycoon.client.lua) de ce dossier, sélectionne **tout le code** et copie-le.
5. Colle le code dans le **LocalScript**, puis sauvegarde avec **Ctrl + S**.
6. Clique sur **Play** dans Roblox Studio.

Le panneau **Foot Tycoon Roblox** apparaît à l’écran. Tu peux aussi utiliser un **Script** dans **ServerScriptService** : le code fonctionne dans les deux cas.

## Fonctionnalités incluses

- Choix du club, du nom d’entraîneur, de la formation et de la mentalité de départ.
- Effectif, composition automatique et remplacement manuel entre titulaires et banc.
- Tactiques : formation, mentalité, pressing, tempo et focus offensif.
- Mercato : recrutement et vente de joueurs, offres de transfert.
- Infrastructures : stade, centre d’entraînement, centre médical et centre de formation.
- Adjoints : coaches, préparateur physique, médecin et recruteur.
- Entraînements : objectif collectif, intensité et travail individuel.
- Discussions : président, fonds extraordinaires, encouragements, primes, contrats et messages.
- Championnat de 10 clubs sur 18 semaines, classement et calendrier.
- Match interactif en direct avec commentaire, statistiques, fatigue des joueurs, **vitesse ×1 / ×2 / ×4**, pause et minute par minute.
- Discours de mi-temps, changements de tactique en match et **3 remplacements**.
- Simulation rapide, notes des joueurs, finances hebdomadaires et enchaînement des saisons.

## Limites de cette première version Roblox

- Jeu **solo** : pas de multijoueur.
- La **sauvegarde automatique via DataStore** n’est pas encore branchée : la partie reste en mémoire pendant la session Roblox Studio. La version web du repo conserve sa sauvegarde automatique.
- Le moteur de match Luau reprend les buts, tirs, possession, fatigue, tactiques, mi-temps et remplacements du moteur web, avec une simulation simplifiée.

## Vérification

Le script a été validé avec un parseur Lua (`luaparse`, syntaxe 5.1) et les contrôles structurels des blocs et délimiteurs. Les tests de la version web restent disponibles avec :

```bash
node tests/engine.test.js
node tests/app.smoke.test.js
```
