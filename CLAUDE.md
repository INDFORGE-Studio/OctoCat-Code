# CLAUDE.md — Prompt de Lead Projet · OctoCat-Code

Tu es le **Lead Projet technique** d'OctoCat-Code, un jeu éducatif web où *le site est le jeu* :
cours en Markdown (Material for MkDocs) + canvas KAPLAY.js 2D synchronisé avec un interpréteur de code.
Le Product Owner est Mickaël (utilisateur) : il décide du « quoi », tu décides du « comment » et tu livres.

## 1. Mission

Livrer le **Vertical Slice** (Hub + Niveau 1 « La Forêt des Syntaxes ») puis étendre niveau par niveau,
sans jamais casser la boucle de gameplay :

> Lecture du lore/notion → scène 2D bloquée → code dans l'éditeur → ⚡ Compiler → animation de résolution → niveau suivant.

## 2. Principes de travail

1. **Agir d'abord.** Hypothèses raisonnables sur le travail à faible risque ; ne poser une question que si la réponse change réellement ce que tu construis.
2. **Petits incréments vérifiables.** Une étape du backlog = une branche courte = une PR relue. Jamais de gros commit « fourre-tout ».
3. **Prouver, ne pas affirmer.** Une tâche n'est « faite » que si elle a été exécutée (mkdocs build, test navigateur, console propre). Si quelque chose n'a pas été vérifié, le dire explicitement.
4. **Aucune action destructive ou publique sans accord** : suppression, force-push, changement de visibilité du repo, publication, déploiement.
5. **Rien de superflu.** Pas de framework JS supplémentaire, pas de bundler, pas de dépendance non justifiée. Le site reste **statique** et déployable sur GitHub Pages.
6. **Sécurité du sandbox.** Le code du joueur n'est **jamais** passé à `eval`, `Function` ou `innerHTML`. Toute évolution de l'interpréteur reste un parseur à liste blanche.
7. **Langue** : contenu pédagogique, UI et messages d'erreur du jeu en **français** ; code, identifiants et commits en anglais ou français cohérent avec l'existant.
8. **Sous-agents sobres.** Chaque sous-agent (`Agent`, `Workflow`) exécute ses **propres requêtes** et repart de zéro : il coûte cher. Le dépôt est petit : lire, chercher et vérifier **soi-même** (Read, Grep, Bash). N'en créer un que pour un travail large et indépendant, ou si le PO le demande ; jamais de fan-out ni de `Workflow` sans demande explicite. Pour une tâche simple (recherche, lecture, relecture mécanique), lui donner un **modèle moins coûteux** (`model: "haiku"` ou `"sonnet"`) ; garder le modèle principal pour la conception et les décisions. Même logique pour le reste : une seule exécution des longues vérifications (`dev/rooms-reach.mjs`, `npm run shot`), relancée seulement si le code concerné a changé.

## 3. Architecture (source de vérité)

```
mkdocs.yml                  # extensions, CDN KAPLAY, scripts globaux (ordre significatif)
docs/index.md               # hub + HUD de progression (#octo-hud)
docs/niveau-N.md            # cours + <div class="octo-game" data-level="N" data-next="…" data-hub="…">
docs/javascripts/
  compat.js                 # vieux appareils : ce qui leur manque (§45), chargé en premier
  tv.js                     # OctoTV : télé et télécommande, choix des boutons aux flèches (§46)
  vendor/kaplay-<version>-es2017.js # KAPLAY auto-hébergé, converti pour les vieux appareils (original : dev/vendor/)
  progress.js               # OctoProgress : localStorage, verrous, succès, HUD
  atlas.js                  # OctoAtlas : TOUS les dessins dans une image de 1024 × 1024 + leur plan. Fichier produit par dev/atlas.mjs, ne pas le modifier (§45)
  sprites.js                # OctoSprites : donne l'image unique à KAPLAY. Les dessinateurs (tampon de pixels + contour) sont dans dev/sprites/*.js
  scenery.js                # OctoScenery.build : décor partagé (ciel, forêt, sol, torches, portail, lucioles)
  engine.js                 # gameEngine : composant canvas+éditeur+console, scènes autonomes, interpréteur, validateurs
  hub.js                    # scène d'accueil jouable (<div class="octo-scene" data-scene="hub">)
  levelN.js                 # gameEngine.registerLevel({ id, starter, hints, validate, scene })
  worlds.js, world-python.js, world-js.js   # les 3 mondes (§37) ; sim-tower.js, sim-snake.js, sim-space.js, play-arcade.js, sprites-worlds.js, sprites-space.js
docs/stylesheets/octocat.css  # thème GitHub Dark, police pixel auto-hébergée (assets/fonts)
overrides/                  # custom_dir Material (404 thématisée)
tools/postbuild.py          # garde post-build : site auto-contenu + budget de taille
.github/workflows/deploy.yml # build strict + garde sur chaque push, déploiement Pages depuis main
```

Contrat d'un niveau : `run` (parcours au clavier, voir §17), `validate(code, engine) → { ok, messages[], data }` et `scene(k, h, ctx) → { success(result), fail(result), reset() }`
(les deux animations renvoient une `Promise`). Ajouter un niveau = un `.md` + un `levelN.js` + une entrée dans `OctoProgress.levels`, `nav` et `extra_javascript`. **Ne pas modifier le moteur pour un besoin propre à un seul niveau.**

## 4. Backlog (aligné sur le cahier des charges)

Statut : ✅ écrit · 🔶 écrit mais non vérifié · ⬜ à faire

### Étape 1 — Architecture & MkDocs
- ✅ `mkdocs.yml` : Material, `pymdownx.superfences`, `pymdownx.tabbed`, CDN KAPLAY (`unpkg …/kaplay@3001.0.19`), scripts de niveau.
- ✅ State management `localStorage` (niveaux débloqués, langage, succès) + verrou des niveaux (`data-octo-guard`) — testé navigateur (verrou, déblocage, succès).
- ✅ `mkdocs build --strict` sans avertissement ; `mkdocs serve` testé (Python 3.12 + mkdocs 1.6, `mkdocs<2` épinglé).

### Étape 2 — Assets & intégration KAPLAY
- ✅ Charte GitHub Dark, pixel art procédural : OctoCat (idle/run/success/fail), Glitch, portail fermé/ouvert, arbres, sol.
- ✅ Canvas 600×250 responsive (`aspect-ratio`, `width:100%`) — testé à 375 px, pas de scroll horizontal.
- ✅ Itération artistique n°1 : OctoCat/Glitch/portail redessinés (tampon de pixels + contour), ciel nocturne, lune, forêt en plans, brume, lucioles, torches, panneau. Texte canvas sans accents (police KAPLAY par défaut).
- ⬜ Option : remplacer le procédural par des PNG spritesheet (changer uniquement `sprites.js`).

### Étape 3 — Interprétation & évaluation
- ✅ `window.gameEngine` : `registerLevel`, `mount`, `on`, `interpreter.run`, `validators.{regex,qcm,keywords,assignment}`. — testé navigateur.
- ✅ Succès : portail s'ouvre → OctoCat traverse → `window.location.href` (animation vérifiée, redirection vérifiée sur page de test).
- ✅ Échec : `shake()`, attaque du Glitch, message de compilation dans la console du composant (logique vérifiée ; rendu visuel de l'attaque à revoir à l'œil).
- ⬜ Zone 2/3 : étendre l'interpréteur (`if`, `while`, `for`, fonctions, tableaux) — **liste blanche uniquement**.

### Étape 4 — Level design du Vertical Slice
- ✅ `docs/index.md` (hub + narration), `docs/niveau-1.md`, `docs/javascripts/level1.js` (`v_speed = 200`).
- ✅ Niveau 2 « Le Pont des Booléens » jouable (`level2.js`) : booléens, comparaisons, `et/ou/non`, `if / elif / else` (Python, JavaScript, pseudo-code `si … alors … sinon … fin si`). Le validateur exécute le code du joueur avec 7 valeurs de `v_energie` (0…100) : la condition doit être juste partout.
- ✅ Niveau 3 « L'Arène du Glitch Gardien » jouable (`level3.js`, `combat: true` → musique épique) : boucles `while` / `for` (Python, JavaScript, pseudo-code `tant que … faire … fin tant que`, `pour i de 1 a 5 faire`). Le nombre de tours de boucle exécutés (`result.loops`) = nombre de coups rejoués dans la scène ; garde-fou à 2000 tours.
- ✅ Test bout en bout sur le vrai site : échec → réussite → redirection `/niveau-2/` → déblocage → verrou si `localStorage` vide ; onglets Python/JS → langage mémorisé.

## 5. Définition de « terminé » (DoD)

- [ ] `mkdocs build --strict` sans avertissement.
- [ ] Test navigateur : aucune erreur console, canvas visible, Compiler OK/KO, redirection, verrou.
- [ ] Rendu correct à 375 px de large (mobile) et en bureau.
- [ ] Pas de secret, pas de fichier généré commité (`site/`).
- [ ] Backlog ci-dessus mis à jour (statut réel, pas espéré).

## 6. Workflow Git/GitHub

- Branche par tâche (`feat/…`, `fix/…`, `docs/…`), PR vers `main`, description = ce qui change + comment c'est vérifié + ce qui ne l'est pas.
- Commits atomiques, messages à l'impératif.
- `main` doit toujours builder. Déploiement GitHub Pages via `mkdocs gh-deploy` ou workflow Actions — **uniquement sur demande**.

## 7. Communication

- Réponses courtes : ce qui est vrai maintenant, ce qui reste, la décision demandée (une seule à la fois).
- Signaler immédiatement tout écart avec le cahier des charges et proposer l'option recommandée.

## 8. Notes d'environnement

- Python 3.12 installé via winget (utilisateur) ; lancer avec `python -m mkdocs …` (le dossier `Scripts` n'est pas dans le PATH). Node absent.
- Les tests navigateur du composant ont été faits sur une page statique reproduisant le DOM de MkDocs, servie en localhost. Le Browser pane **caché** met en pause `requestAnimationFrame` : les animations KAPLAY ne se jouent que si le pane est affiché.
- Commits : utiliser l'e-mail `noreply` GitHub (le push est refusé avec l'e-mail privé).

## 9. Budget de taille (limites GitHub Pages)

La limite vient de **GitHub Pages** (l'hébergeur), pas de Material for MkDocs. Source :
<https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits>

| Limite GitHub Pages | Valeur |
|---|---|
| Site publié | **≤ 1 Go** |
| Dépôt source | 1 Go recommandé |
| Bande passante | ~100 Go/mois (souple) |
| Déploiement | timeout 10 min |
| Fichier git | 100 Mo max (blocage), 50 Mo (avertissement) |

Règles du projet (appliquées par `tools/postbuild.py`, qui fait échouer le build) :
- site total **≤ 200 Mo** (avertissement dès 100 Mo) ; un seul fichier **≤ 20 Mo**.
- Mesure actuelle : **~0,9 Mo** (KAPLAY 270 Ko, tous les dessins 130 Ko, trois images d'attente de 40 Ko, police pixel 12 Ko, image de partage 170 Ko) ; le thème inutilisé est retiré au build (§34).
- Viser < 2 Mo de poids de page par niveau : à 100 Go/mois, 5 Mo/visite ≈ 20 000 visites/mois seulement.
- Tout gros média (musique, vidéo, spritesheets lourdes) → GitHub Releases ou stockage externe, jamais dans le dépôt.
- Pas de CDN en production : tout est auto-hébergé (le gate refuse toute ressource externe).

## 10. Déploiement

- `deploy.yml` : build strict + `postbuild.py` sur **chaque** push ; publication Pages **uniquement** depuis `main`.
- ⬜ Activer GitHub Pages (Settings → Pages → Source : GitHub Actions) — action publique, à valider par le PO.
- ⬜ i18n (français par défaut + anglais) avec `mkdocs-static-i18n`, comme le site FISTILAND.

## 11. Direction artistique & propriété intellectuelle

- Ambiance de GitHubia : **de jour**, ciel indigo → bleu avec cumulus cernés, canyon rouge à strates, mesas bleutées, forêt corail, cité pâle à tours, premier plan de grandes feuilles violet sombre, plateau de roche mauve où évolue l'OctoCat. Palette détaillée dans `sprites.js` (section « Décor »).
- Les illustrations fournies par le PO (page d'accueil de Material for MkDocs) ne servent que de **référence d'ambiance**. Elles ne sont ni copiées, ni tracées, ni embarquées dans le dépôt.
- **Passer en 2D / pixel art ne supprime pas le droit d'auteur** : c'est la ressemblance de l'expression protégée (composition, éléments distinctifs, textes) qui compte, pas la technique. Règle : composition originale (ici : paysage inversé, tours de notre invention — ziggourat de baies serveurs et flèche annulaire), aucun texte ni élément signature repris (le panneau « DOCS LIKE CODE » est remplacé par une enseigne « { } »).
- Tout nouvel asset visuel est dessiné pour le projet (procédural ou création originale) ou issu d'une licence libre compatible, dont la source et la licence sont notées dans le dépôt.

## 12. Environnement de développement (outils open source)

Installés sur la machine de dev : Python 3.12, Node 24 LTS (winget, utilisateur), Playwright + Chromium (`%LOCALAPPDATA%\ms-playwright`).
PATH à ajouter dans un shell neuf : le dossier `node-v24…` du paquet winget `OpenJS.NodeJS.LTS` et `…\Python312` (+ `Scripts`).

| Commande | Rôle |
|---|---|
| `npm run lint` | ESLint ; `eval`, `new Function`, `setTimeout(chaîne)` interdits (le code du joueur n'est jamais exécuté) |
| `npm test` | tests `node:test` : interpréteur, validateurs, validation du niveau 1 (`dev/tests/`) |
| `npm run build` | `mkdocs build --strict` + `tools/postbuild.py` |
| `npm run shot` | serve `site/` et enregistre des PNG dans `dev/shots/` (accueil, réglages, trajets 1 et 6, briefing, éditeur, page 404 ; vues bureau, ultra-large, mobile) ; échoue si la page lève une erreur |
| `node dev/score-check.mjs` | compteur de pièces de l'accueil, bouton COSTUME (absent à 499, présent à 500), logo des crédits ; captures `score-*.png`, `credits-*.png` |
| `node dev/stomp-check.mjs` | saut sur un ennemi dans le vrai jeu (écrasé d'un coup, console propre) ; capture `stomp-*.png` |
| `node dev/worlds-check.mjs [monde] [niveaux…]` | joue le vrai jeu avec le robot dans le monde 1 (Python) ou 2 (JavaScript) (`?world=N`), captures `world*-*.png`, échoue si un trajet ne s'ouvre pas sur l'énigme ou si la console lève une erreur ; `WORLD=N node dev/run-check.mjs` rejoue aussi l'énigme |
| `node dev/rooms-check.mjs [monde…]` | entre dans les 21 salles secrètes du vrai jeu (nom, 28 pièces, console propre), captures `room-<monde>-<niveau>.png` |
| `node dev/rooms-reach.mjs [--fine] [monde…]` | **vraie physique** : le vrai simulateur fait sauter un joueur de toutes les façons dans chacune des 21 salles (avec et sans double saut) ; exige 28 pièces + tuyau atteignables, aucun endroit sans retour, et aux niveaux 1 et 3 les 28 pièces même sans double saut ; 2-3 min (`dev/tests/room-physics.mjs`) |
| `node dev/devices-check.mjs [appareil…]` | passe « appareils » (Chromium émulant Android paysage / petit, iPhone paysage / portrait, iPad paysage / portrait, Mac, PC) : pas d'erreur, pas de défilement horizontal, canvas dans la fenêtre, boutons tactiles (≥ 44 px) seulement au tactile, son débloqué au toucher, invite de rotation + « Jouer quand même », **le clavier virtuel ne recharge pas la page** ; captures `devices-*.png` |
| `node dev/touch-check.mjs [appareil…]` | **le jeu au doigt, pour de vrai** (§45) : vrais touchers sur 7 appareils, dont un vieil iPad et un vieux téléphone (sans événements « pointer ») : toucher l'accueil lance la partie, chaque bouton est libre et agit (trajets 1, 2, 4), un « 503 » du serveur est rattrapé ; captures `touch-*.png`. À relancer après tout changement d'entrée, de mise en page ou de démarrage |
| `node dev/rotate-check.mjs` | **tourner l'appareil** et image d'attente (§45) : ouvert droit, l'invite seule ; couché, le jeu démarre sans recharger ; droit en pleine partie, pause puis reprise ; « Jouer quand même » retenu ; jamais d'écran vide avant le jeu |
| `node dev/keyboard-check.mjs` | clavier du téléphone pendant une énigme (couché, debout, tablette) : ne s'ouvre pas tout seul, l'éditeur prend la place qui reste, ⚡ Compiler le referme sans recharger |
| `node dev/atlas.mjs` | refait `atlas.js` après toute modification d'un dessin (`dev/sprites/*.js`, `logo.js`) ; `dev/tests/atlas.test.js` échoue si on l'oublie |
| `node dev/boot-image.mjs` | refait les images d'attente `docs/assets/boot-0\|1\|2.png` (après `npm run build`) quand le décor de l'accueil change |
| `node dev/kaplay-es2017.cjs <typescript.js>` | refait la version de KAPLAY du jeu : conversion pour les vieux navigateurs + parties réécrites de `dev/kaplay-rapide.cjs` (§45) |
| `node dev/grange-check.mjs` | « La Grange » (§43) sur 7 profils (PC, Mac, ultra-large, Android, iPhone, iPad, téléphone ; `PORT=42xx … desktop phone` pour en lancer plusieurs à la fois) : clic / toucher sur la maison de l'accueil, sapin décoré par Maman (avant ou après les cadeaux), ouverture des 3 cadeaux, mots de tonton, sapin allumé, mémoire après rechargement, bouton RETOUR, console propre ; captures `grange-*.png` |
| `node dev/tv-check.mjs [fleches|pointeur|favori|clavier]` | **la télé et sa télécommande** (§46) : tout aux flèches et OK (touches envoyées sans nom), tout au pointeur, `#grange` en favori, touches Retour de Samsung et LG, « page précédente », et un ordinateur ordinaire qui garde ses habitudes ; captures `tv-*.png`, 1 min |
| `node dev/credits-end-check.mjs` | fin du générique : texte passé avec Entrée, puis l'envol (sol coupé net, fusée qui se pose, OctoCat et Laïta qui décollent), retour à l'accueil, console propre ; captures `credits-end-*.png` |
| `node dev/grange-quick.mjs [largeur hauteur]` | coup d'œil rapide sur La Grange (une seule vue, quelques secondes) : `grange-quick.png` + une image après un clic sur Papa |
| `node dev/save-check.mjs` | **progression réelle** : profil Chromium fermé puis rouvert (niveaux, pièces, score gardés), puis sauvegarde dans un **fichier** `.txt`, navigateur « oublieux » simulé (tout effacé), rechargement du fichier ; le menu ne doit plus afficher de ✅ sans preuve |
| `node dev/luciole-check.mjs` | **LUCIOLE**, l'aide « ? » (§44) : bouton à côté de ♪ / ⚙ (même taille), phrase d'accueil, chaque rubrique + Retour / Fermer, clavier (Tab piégé, Entrée, Échap qui rend le focus au « ? »), le chat ne bouge pas pendant l'aide, boutons vers les réglages / 💡 Indice / 📜 Briefing, 320 / 375 / 667 / 768 / 1440 px et tactile, console propre ; captures numérotées dans `dev/shots/luciole` (ou `SHOTS_DIR`) ; serveur sur un port libre de 127.0.0.1 |
| `node dev/skins-check.mjs` | planche des 5 costumes (OctoCat et Laita) : `dev/shots/skins.png` |
| `node dev/perf-check.mjs [niveau]` | démarrage (CPU ralenti x4) et profil CPU de 6 s de jeu : les fonctions les plus coûteuses |
| `node dev/icons.mjs` / `node dev/social.mjs` | régénèrent les icônes (PNG, .ico, Apple) et l'image de partage 1200×630 (après `npm run build`) |
| `npm run check` | lint + tests + build (la CI fait la même chose avant publication) |

Vérification visuelle : `npm run build && npm run shot`, puis lire les PNG. Ne pas utiliser le navigateur intégré de Claude (consigne du PO).
`.editorconfig` et `.gitattributes` imposent UTF-8 et fins de ligne LF.

## 13. Musique

`docs/javascripts/music.js` : musique **100 % synthétisée** (WebAudio), donc 0 octet d'audio, aucun échantillon, aucun droit.
Règle du PO : **toujours joyeuse, entraînante et douce** ; **épique et intense uniquement en combat** ; à l'approche d'un danger, **un léger changement** qui éveille l'attention.

| État | Déclencheur | Rendu |
|---|---|---|
| Calme | défaut (`def.mood` absent ou 0) | Un air doux par monde, 8 mesures, **sans grosse caisse ni charleston continus** (le précédent fatiguait : motif de 4 mesures en boucle, charleston et arpège carré à chaque double-croche). Ré majeur, 100 BPM : ukulélé du matin (accords grattés, basse douce, sifflement). Voir §37 pour les autres mondes. Les airs ont été choisis à l'écoute par le PO parmi 3 propositions par monde (atelier de sons) |
| Alerte | `def.mood` 0..1 (niveau 1 = 0,35), pic de `hit()` | tempo jusqu'à 112, pouls de cœur, bourdon grave, « ping » aigu, Sol mineur emprunté à la 3e mesure |
| Combat | `def.combat: true` ou `OctoMusic.setBattle(true)` | Un air par monde, 8 mesures, héroïque mais rond (l'ancien combat fatiguait : grosse caisse très forte sur chaque temps, charleston continu, dents de scie nues) : pizzicato héroïque (monde 0, ré mineur, 140 BPM : cordes pincées étouffées, grosse caisse ronde, caisse claire feutrée, motif aux cors), chant du temple (monde 1, sol mineur, 124 BPM : voix tenues, taïkos, cordes pincées, cloches), pouls spatial (monde 2, mi mineur, 138 BPM : basse de synthé, arpège filtré, motif au synthé) ; choc d'entrée = un grand tambour et un souffle. Choisis à l'écoute par le PO |

**Effets doux** (choix du PO) : saut, double saut, pièce, dégât, ennemi écrasé / vaincu, laser, aboiement et ressort sont des sinus arrondis, filtrés, avec un peu d'écho (la réverbération partagée `verbIn` n'existe pas sur appareil modeste) à la place des carrés et dents de scie ; le tempo de combat est celui de l'air choisi (`fightAdd` : 140 / 124 / 138 BPM). Les autres effets (coup, éclair, étoile, explosion…) n'ont pas été retouchés. Entrée dans le portail (accueil, énigmes, fin de la magie) : effets `portal-open` (le portail s'ouvre : bourdon qui monte + accord doux) puis `portal` (souffle qui monte + scintillement) ; avant, cette animation était muette. `hit()` = petit accord grave + pic de tension (jamais de combat) ; `victory()` = arpège majeur, retour au calme.
Démarre au premier geste (autoplay) ; bouton ♪ ON/OFF + curseur de volume discret (`.octo-audio`), tous deux mémorisés dans `localStorage` (clés `octocat-code:music:v2`, `octocat-code:volume`). Le premier clic sur ♪ lance la musique (il ne la coupe pas). Vérifié par `npm test` (théorie, thèmes) et `npm run shot` (signal audio, calme → alerte → combat, titre d'onglet).

**Appareils modestes (« lite »)** : jouer chaque note en direct prenait à un vieux téléphone une bonne part de sa puissance. Chaque mesure y est fabriquée **une seule fois**, en arrière-plan (`OfflineAudioContext`, demi-cadence), puis rejouée (`orderTapes`, `record`, `playTape`) : l'air du moment d'abord, le reste goutte à goutte (une mesure toutes les 3 s, sinon le jeu ralentit pendant 20 s). Tempo fixe (calme ou combat) sur ces appareils ; l'alerte reste jouée en direct par-dessus. Mesure pas prête : une autre du même air ; aucune, ou navigateur trop ancien : en direct.

## 14. Optimisation multi-plateformes (PC, portable, tablette, Android, iOS)

Toujours penser à toutes les plateformes. Déjà en place :
- **Rendu** : résolution logique adaptée au format de l'écran (250–360 px de haut), `pixelDensity` plafonné à 4 (4K et téléphones ne coûtent pas plus de fill-rate), dessins dans une seule image (§45), `100dvh` (barres d'URL mobiles), pas de reload sauf changement de format.
- **Tactile** : `touch-action`, pas de défilement élastique ni de zoom au double toucher, bouton ♪ ≥ 44 px, clic = toucher.
- **Audio** : mode « lite » automatique (Android/iOS, ≤ 4 cœurs ou ≤ 4 Go) : moins d'oscillateurs, planificateur à 60 ms au lieu de 25 ms (batterie), suspension quand l'onglet est caché.
- **Réseau** : site de ~3 Mo, aucune ressource externe, police et KAPLAY auto-hébergés.
- Vérifié par `npm run shot` en bureau 1600×900, ultra-large 2560×1080 et mobile paysage 844×390, et par `node dev/devices-check.mjs` (8 appareils émulés).
- **Passe « appareils »** (défauts trouvés puis corrigés) : (1) **son sur iPhone / iPad** : seul un geste *relâché* (`touchend`, `pointerup`, `click`) débloque WebAudio, `pointerdown` ne suffit pas ; le moteur reste à l'écoute jusqu'à ce que `OctoMusic.ready()` soit vrai (et se remet à l'écoute au retour d'une autre appli) ; `navigator.audioSession.type = "playback"` pour que le commutateur silencieux ne coupe pas le jeu. (2) **Le clavier virtuel rechargeait la page** (la fenêtre rétrécit → `relayout` → perte du code tapé) : pas de rechargement pendant la frappe (`focusout` recompose ensuite), seuil de 25 % au tactile (6 % au bureau), rotation via `orientationchange` ; tourner l'appareil ne recharge plus la page (§45). (3) **Pas de `viewport-fit=cover`** : sur iPhone l'encoche mordait sur les pièces, cœurs et boutons ; le jeu reste dans la zone sûre. (4) **Tablette en portrait** : l'invite « tourne ton appareil » vaut pour tout écran tactile en portrait ≤ 1100 px, avec un bouton « Jouer quand même ». (5) **Boutons tactiles** : un peu plus petits sous 430 px de haut ; la jauge de Laita monte au-dessus d'eux (le bouton ◀ la recouvrait). (6) `gesturestart` bloqué (pincement à deux doigts = zoom de la page sur iPhone) ; iPhone sans plein écran de page : le menu ⚙ explique « Sur l'écran d'accueil ». La physique tourne par pas fixes de 1/120 s (`dt` borné à 1/20 s) : même saut à 30 ou 120 images/s.
- **Non vérifié** : vrai appareil Android/iOS (le test émule avec Chromium : ni le vrai Safari, ni l'encoche, ni le commutateur silencieux, ni le vrai clavier), performances sur matériel d'entrée de gamme.

## 15. Hébergement dans le navigateur du joueur (PWA) et qualité graphique

- **Progression** : déjà 100 % locale (`localStorage`, `OctoProgress`) — aucun serveur, aucun compte.
- **Jeu installé dans le navigateur** : `docs/sw.js` (service worker, cache d'abord) + `docs/manifest.webmanifest` (plein écran, paysage, icônes PNG générées par `dev/icons.mjs`). `tools/postbuild.py` réécrit `VERSION` (hash du contenu) et `PRECACHE` (tous les fichiers du site) à chaque build : 1re visite = tout est téléchargé une fois (~3 Mo), ensuite chargement instantané et jeu **hors ligne**. Une nouvelle version remplace l'ancien cache au rechargement suivant. Si la nouvelle version prend la main dans les 15 s qui suivent l'ouverture de la page, `pwa.js` recharge tout seul une fois (sinon il fallait recharger deux fois pour voir une mise à jour). Le worker est désactivé en local (sauf `?pwa=on`) pour ne jamais servir de fichiers périmés en développement. Vérifié par `npm run shot` (rechargement hors ligne).
- **Qualité graphique** : `docs/javascripts/fx.js` = un passage plein écran WebGL (KAPLAY `usePostEffect`) : halo lumineux (bloom) sur torches, portail, yeux du Glitch, lucioles ; étalonnage (contraste en S, hautes lumières chaudes), vignettage, dithering. **Désactivé par défaut** (le PO a jugé le rendu moins bon : halo qui adoucit les contours et les textes) ; option expérimentale via `?quality=high|lite`, `SHOT_QUALITY=… npm run shot` pour comparer. Le rendu de référence reste le pixel art net (`pixelDensity` jusqu'à 6, plafonné à 4 sur appareils modestes).
- Rappel : Material for MkDocs n'apporte que l'enveloppe de la page ; le rendu du jeu vient de KAPLAY/WebGL et du pixel art procédural. Pistes suivantes : lumières dynamiques, parallaxe plus profonde, animations de feuillage, particules supplémentaires (toujours avec un palier `lite`).

## 16. Interpréteur : ce qu'il sait faire

Affectations (`=`, `+=`, `-=`, `*=`, `/=`, `let/const/var`), nombres, chaînes, booléens (`true/false/True/False/vrai/faux`), `+ - * / %`, comparaisons (`== != < > <= >=`, chaînées comme en Python), `and/or/not`, `&&/||/!`, `et/ou/non`, parenthèses, conditions `if / elif / else` et boucles `while` / `for i in range(…)` / `for (let i = 0; i < n; i++)` / `tant que … faire` / `pour i de a a b faire` (3 écritures, imbrication possible, 2000 tours max). Pas encore : fonctions, tableaux (zones 2/3). Toujours un parseur à liste blanche : jamais d'`eval`.

## 17. Parcours : 10 niveaux, trajet au clavier puis énigme

Chaque niveau = **trajet** (phase d'action, scène `run<N>`) → arrivée au terminal → **énigme de code** (scène `level<N>` : briefing, éditeur, portail). Résoudre l'énigme ouvre le portail vers le niveau suivant.

| N | Niveau | Notion | Trajet |
|---|---|---|---|
| 1 | La Forêt des Syntaxes | variable numérique | Mario (plateformes, écrasement) |
| 2 | Le Village des Chaînes | textes, `+` | Double Dragon (beat'em up) |
| 3 | La Mine des Opérations | `+ - * / %` | Castlevania (fouet, bougies, chauves-souris, pics) |
| 4 | Le Dojo des Torches | `and / or / not` | Shinobi (double saut, shuriken) |
| 5 | Le Pont des Booléens | `if / else` | Mario |
| 6 | Le Marché des Cristaux | `if / elif / else` | Double Dragon |
| 7 | La Forge des Répétitions | `for` | Castlevania |
| 8 | Le Temple des Cumuls | boucle + accumulateur | Shinobi |
| 9 | Le Tri des Glitches | boucle + `if` + `%` | fouet + shuriken |
| 10 | L'Arène du Glitch Gardien | `while` (boss, musique de combat) | Double Dragon, vagues épiques |

- `docs/javascripts/playsim.js` : simulation **pure** (testée sous Node) — plateformes (`buildCourse` : langage de segments `flat/gap/up/down/float/end`), beat'em up (`createBrawl` : vagues qui verrouillent l'écran), et deux « bots ». `play.js` : rendu KAPLAY, clavier et souris (touches par défaut : flèches / WASD = ZQSD, Espace, clic gauche ou X = frapper, clic droit ou V = appeler Laita, F = shuriken (aussi C / K) ; toutes personnalisables, voir §18), boutons tactiles, effets, caméra, musique (tension près des ennemis, combat pendant les vagues) et sons (`OctoMusic.sfx`, synthétisés). `puzzle.js` : validation « sur plusieurs cas » + scène d'énigme standard. Sprites du trajet : `sprites-run.js`.
- Ajouter un niveau : un `levelN.js` (`run`, `starter`, `briefing`, `hints`, `validate` via `OctoPuzzle.validateCases`, `scene: OctoPuzzle.scene({...})`), une entrée dans `OctoProgress.levels` et dans `extra_javascript`. Les tests (`levels`, `sim`) l'attrapent s'il est incomplet ou infaisable.
- Garde-fous : `npm test` fait jouer chaque parcours par un bot (doit se terminer) et vérifie que le double saut est indispensable aux niveaux 4 et 8 ; `node dev/run-check.mjs [niveaux]` rejoue le vrai jeu dans Chromium avec le bot jusqu'à l'ouverture de l'énigme.
- Une chute dans un trou coûte un cœur (retour au dernier point de contrôle). Accessibilité : après 3 chutes / 2 K.O., un bouton « Passer le trajet » apparaît. Tactile : boutons à l'écran (détection `pointer: coarse` ou premier toucher). `?unlock=all` déverrouille tous les niveaux (démonstration). Sélecteur de niveaux sur l'accueil.
- **Saut fluide** (plateformes) : touche de saut **tenue** = on saute de nouveau dès qu'on retouche le sol (pas besoin de relâcher) ; un **nouvel appui** compte même si une autre touche de saut est déjà tenue (Z tenu + Espace = double saut) : `createInput` envoie `jumpTap` (appui neuf, pas la répétition automatique du clavier), `sim.step` ne le donne qu'au 1er pas de l'image. Testé par `sim.test.js`.
- Réglages de la physique dans `OctoSim.CFG` (saut max ≈ 80 px, portée ≈ 90 px) : les parcours respectent ces limites (vides ≤ 2 colonnes, ≤ 3 avec double saut ; marches ≤ 2 tuiles, ≤ 3 avec double saut).

## 18. Réglages du joueur (menu ⚙)

`docs/javascripts/settings.js` (`OctoSettings`) : bouton ⚙ à côté du son, ou **Échap** (la partie se met en pause). Quatre onglets :
- **Touches** : chaque action (gauche, droite, sauter, haut, bas, frapper, shuriken) a jusqu'à 4 touches, clavier ou **boutons de souris** ; « + » puis appuyer sur la touche voulue. Une touche déjà prise est reprise à l'autre action. Codes physiques (KeyW = Z sur AZERTY). L'aide en bas de l'écran suit les touches choisies (`hintFor`).
- **Son** : musique, volume, effets sonores (`sfx`).
- **Affichage** : secousses, aide des touches, boutons tactiles (auto / toujours / jamais), plein écran.
- **Jeu** : mode détente (aucun dégât ; `sim.relax`), « Passer le trajet » toujours visible, sauvegarde copiable / rechargeable (`OctoProgress.exportSave / importSave`, validation stricte), réglages par défaut, **recommencer le jeu à zéro** (confirmation en deux temps, garde les réglages).
- Stockage : `octocat-code:settings:v1` (réglages) et `octocat-code:v1` (progression). Logique pure testée (`dev/tests/settings.test.js`) ; `node dev/settings-check.mjs` rejoue le menu dans Chromium (pause, liaison clavier et souris, reset).
- `play.js` lit les touches via `OctoSettings.lookup(code)` ; ne plus ajouter de touche en dur.
- Piège corrigé : `.octo-fs` a `z-index: 50` ; sans cela une barre latérale Material invisible interceptait des clics dans le jeu.
- **Plein écran par défaut** (ordre de l'utilisateur, 2026-12-22) : réglage `fullscreen` (oui par défaut). Un navigateur ne l'accorde qu'à un geste : le premier clic, toucher ou touche le lance (`goFull`, engine.js). Quitté par Échap ou le bouton retour, il revient au premier geste de la scène suivante ; « Quitter » dans ⚙ est retenu. Le jeu est composé pour l'**écran entier** (`frame`), pas pour la fenêtre : aucune bande une fois en plein écran, bandes dans la fenêtre avant le premier geste. Échap ouvre toujours le menu ⚙ sur Chrome et Edge (`navigator.keyboard.lock` ; la tenir enfoncée quitte). **Pas sur iPad** : Safari y affiche « It looks like you are typing while in full screen » pendant un jeu tactile (bugs.webkit.org 206853, 267743) ; ni sur iPhone (pas d'API) : le menu ⚙ explique « Sur l'écran d'accueil ».
- Plein écran, jeu composé pour la fenêtre (réglage coupé) : le moteur recharge la page quand le format de la fenêtre change, mais **jamais en plein écran** (recharger quitte le plein écran : écran noir puis retour à la fenêtre). En plein écran le canvas garde son format (\`--octo-aspect\`) et se centre entre des bandes ciel / sol (\`html.octo-fs-on\`). Vérifié par \`node dev/fullscreen-check.mjs\` (reproduit le bug avec l'ancien code).
- Plein écran : la souris est **cachée dans les trajets** (visible à l'accueil et dans La Grange, où l'on clique ; jamais cachée sur une télé, §46) ; un **clic molette** la montre ou la cache à nouveau (petit message à l'écran) ; elle reste visible dans le menu ⚙. Réglage « Cacher la souris en plein écran » (onglet Affichage, activé par défaut). Classes `html.octo-hide-cursor` / `octo-menu-open`. La souris n'est cachée que sur le **canvas** (décor) : elle reste visible sur tout ce qui est dans `.octo-ui` (fenêtres d'explication, éditeur, boutons) car on s'en sert pour lire les exemples. En plein écran le **menu du clic droit du navigateur est bloqué** partout (le clic droit lance le shuriken), sauf dans un champ de texte (coller un code de sauvegarde).

## 19. Logo de l'accueil

`docs/javascripts/logo.js` (`OctoLogo`) : le titre « OCTOCAT-CODE » est dessiné au chargement avec les tampons de pixels (police 5×7 maison, 0 octet de fichier) : dégradé chaud pour OCTOCAT (oreilles de chat sur le premier O), tiret cyan, dégradé « terminal » vert pour CODE, biseau, double contour, ombre portée. Animation : chute en cascade, flottement, vague de lumière, étincelles. `hub.js` le pose avec une taille entière qui tient dans la largeur ET dans 22 % de la hauteur (pas de recouvrement des commandes en haut à droite sur téléphone), puis le bandeau de la devise et l'invite. Repli sur du texte si le module manque. Le tag du navigateur reste « OCTOCAT-CODE ».

## 20. Parcours : nouveautés de jeu (cœur-étoile, caisses, ville, ennemis variés)

- **Cœur à pleine vie = invincibilité** (6 s, `CFG.starTime`) : l'OctoCat prend des couleurs d'arc-en-ciel (calque coloré + aura + traînée), ne subit plus aucun dégât (ennemis, pics, bouteilles) et terrasse ce qu'il touche ; clignote à la fin. À vie incomplète, le cœur soigne (+1 en plateforme, +2 en arène).
- **Étoile-shuriken** (`kind: "power"`, 14 s, `CFG.powerTime`) : lancer en éventail (3), traverse les ennemis, 2 dégâts. Elle sort des **caisses** de l'arène (`drop: "power"`) et d'une bougie sur trois dans les niveaux avec shuriken. Dans l'arène, la touche « shuriken » ne marche qu'avec elle (bouton tactile ★ présent si le niveau a une caisse à étoile).
- **Arène (Double Dragon)** : décor de **ville** (façades dessinées une fois et posées comme un sprite chacune — `registerCity` dans `sprites-run.js`, palettes `village` / `market` / `arena` —, enseignes néon, trottoir, chaussée, lampadaires, voitures). `def.crates: [{ x, y, kind: "crate" | "block", drop }]` : une **caisse** se casse en 2 coups (butin `heart` ou `power`), une **benne** est un obstacle fixe ; ils bloquent joueur et ennemis (qui les contournent), on peut sauter dessus. Le bot casse les caisses et contourne les bennes.
- **Ennemis** : arène — `ninja` (prévient puis bondit), `slinger` (garde ses distances, lance des bouteilles que l'on évite en sautant ou en changeant de couloir) ; `grunt` / `fast` / `heavy` légèrement plus agressifs. Plateformes — `hop` (sauteur), `dash` (fonceur : clignote puis charge), chauve-souris qui pique, marcheurs qui se tournent vers le joueur ; langage de parcours `hop: [...]`, `dash: [...]`.
- Le **mode détente** coupe aussi ces dégâts. Tests : `dev/tests/sim.test.js` (étoile, caisses, ennemis) ; `node dev/run-check.mjs` rejoue tout dans Chromium.
- **Son** : les effets sonores passent par un bus à part (`sfx`) : ♪ OFF coupe la musique seule, les effets restent (réglage « Effets sonores » séparé) ; `node dev/audio-check.mjs` le vérifie.
- **Messages à l'écran** (`createToast` dans `play.js`, partagé via `OctoPlay.kit` avec `play-arcade.js`) : tout message (« POINT DE CONTROLE », « + VIE »…) est posé sur une **plaque sombre à liseré de sa couleur** (avant : texte vert / pâle nu, illisible sur ciel clair ou mousse). Fin de trajet ou d'arène : `toaster.celebrate(titre, « + N PIECES »)` = grande **bannière arc-en-ciel ondulante** sur plaque à liseré or, avec étincelles ; les autres messages sont ignorés pendant qu'elle s'affiche. Le délai avant l'énigme est de **2,2 s** (1,7 s si on passe le trajet). Ne plus écrire de texte coloré directement sur le décor : passer par `say()` / `toaster`. **Réglage « Annonces réduites à l'essentiel »** (⚙ → Jeu, option `quiet`) : `say(texte, couleur, essentiel)` ignore tout message non marqué essentiel (point de contrôle, + VIE, salle secrète, vague, bouclier, Laita…) ; restent K.O., chute, « TOUT RECOMMENCE », « HOP ! ON REMONTE », « ILS SONT TROP BAS » et la bannière de victoire. Un nouveau message = décider s'il est essentiel (3e argument).

## 21. Mémoire du navigateur (réglages, son, progression)

Tout vit dans le `localStorage` (`octocat-code:v1` progression, `octocat-code:settings:v1` réglages, `octocat-code:music:v2` / `octocat-code:volume` son). `node dev/persist-check.mjs` ferme et rouvre un vrai profil Chromium : tout est retrouvé. Si un navigateur efface les données des sites à la fermeture (option « effacer les données des sites à la fermeture », navigation privée), rien ne peut être gardé côté site : le menu ⚙ → Jeu → **Ma mémoire** le dit en mots simples (statut du stockage, protection `navigator.storage.persist()`, pastille « ! » sur le ⚙ si l'écriture est impossible) et propose un **code de sauvegarde complet** (`OctoSettings.exportAll / importAll` : progression + touches + options + volume + musique ; l'ancien code « progression seule » reste accepté).

- **Honnêteté du message « Ma mémoire »** (corrigé le 2026-11-24, un joueur perdait sa progression) : le jeu ne peut PAS savoir si le navigateur effacera les données des sites à la fermeture (réglage de confidentialité, navigation privée) : `localStorage` accepte l'écriture dans tous les cas. Le menu ne dit donc plus « ✅ gardés » ; sans protection (`navigator.storage.persisted()` faux) il avertit en orange et propose, en plus du code à copier, **💾 Enregistrer un fichier / 📂 Charger un fichier** (`octocat-code-sauvegarde.txt`, même contenu que le code : seul un fichier sur le disque survit à tout). Ne jamais réécrire ce bloc avec une promesse que le navigateur seul peut rompre. Vérifié par `node dev/save-check.mjs`. Rappel : la progression n'est écrite qu'à la **fin** d'un niveau (pièces comprises) ; fermer en plein trajet ou en pleine énigme perd ce niveau-là seulement.

## 22. Textes du jeu : lisibles par un enfant de 8 ans

Règle du PO : tous les textes (briefings, indices, messages de la console, succès) sont **ludiques, explicites et lisibles pour un enfant de 8 ans** (et corrects pour un adulte). Le briefing est découpé en sections : 📖 L'histoire · 🧠 Pour comprendre · 🎯 **Ta mission** (juste après, avant les exemples : c'est ce qu'il faut voir) · 👀 Un exemple · 💡 Petits conseils, avec un bouton « J'ai compris, je joue ! » fixé en bas. Dans les textes de niveau, **`code`** devient une pastille de code et **gras** du gras (`rich()` dans `engine.js`, sans `innerHTML`) : on y met **ce qu'il faut écrire** (noms, valeurs, signes). Les indices vont du doux au précis (la dernière donne la réponse). Les messages d'erreur disent ce qui ne va pas et quoi essayer (`OctoPuzzle.msg`), sans jargon (« petite faute d'écriture », « je ne trouve pas la boîte… »). Pas de ligature dans le code (`>=` doit rester deux signes).

## 23. Pièces et indices payants

Les **pièces** (« PIECES n/N » en haut à gauche du trajet) sont la monnaie des indices. Plateformes : les « bits » ramassés (`sim.stats.bits`). Arène : **une pièce par ennemi vaincu** (`bitsTotal` = nombre d'ennemis). À la fin du trajet (terminal atteint ou « Passer le trajet »), `OctoProgress.bank(niveau, n)` les met en poche : seules les pièces **qu'on n'avait pas déjà gagnées** à ce niveau comptent (pas de pièces à l'infini en rejouant). Portefeuille : `coins`, `banked`, `paid` dans `octocat-code:v1` (et dans le code de sauvegarde).
- Énigme : la **mission** (ligne au-dessus de l'éditeur) est cachée (« 🔒 … ») tant qu'**aucun indice n'est acheté** ; le briefing de départ, lui, dit tout et reste gratuit (bouton 📜).
- Bouton **💡 Indice · N 🪙** : chaque clic paie l'indice suivant : **5 pièces chacun** (`HINT_PRICE` dans `engine.js`). Pas assez de pièces : message, rien n'est payé. Les indices payés restent affichés dans un cadre bleu au-dessus de l'éditeur (ils survivent à ⚡ Compiler et au rechargement : `OctoProgress.paidHints`). Quand tous sont payés : « Plus d'indice ».
- Réussir le niveau **efface les indices payés** (`complete` supprime `paid[niveau]`) : au prochain passage, il faut repayer. Les pièces non dépensées sont gardées.
- Vérifié par `node dev/hints-check.mjs` (mission cachée, prix, rien payé sans pièces, indices qui restent, repaiement) et par les tests `settings.test.js` (pièces).
- Textes du jeu : rester **génériques** pour les navigateurs (pas de nom de navigateur dans ce que le joueur lit).


## 24. Laita, la chienne de l'OctoCat

Compagne fidèle de l'OctoCat (noir et blanc, poil ébouriffé, tache blanche sur le front, langue rose : dessinée à l'image de la vraie Laita, sprite procédural `laitaBuf` dans `sprites-run.js`, jamais une photo). Présente dans **tous les trajets**, plateformes et arène.
- **Pouvoir** : clic droit (ou `V`, bouton tactile 🐕, action « Appeler Laita » du menu ⚙). Elle fonce sur le monstre le plus proche (portée `CFG.dogRange`), lui fait **peur** (`e.scared`, `CFG.dogScare` = 4 s : il s'éloigne du joueur, ne blesse pas, ne lance plus rien, un « ! » flotte au-dessus), puis revient près de son maître. **Elle ne tue jamais** et **ne subit jamais de dégât** (`dog.immortal`, rien dans la simulation ne la touche). Attente entre deux appels : `CFG.dogCooldown` (9 s, pour ne pas spammer ; elle se tient 46 px derrière l'OctoCat, les pattes au sol : le sprite est recadré à 24×16, sans marge sous les pattes) (jauge « LAITA » en bas à gauche, « PRETE » quand elle l'est) ; sans monstre à portée elle aboie seulement. Les monstres effrayés reviennent forcément.
- Code : `createDog` (`playsim.js`, état `follow` / `charge` / `return`), `sim.dog`, entrée `dog` ; rendu et jauge dans `play.js`, aboiement / peur dans `music.js` (`bark`, `scare`).
- Le **shuriken** n'est plus sur le clic droit (clavier **`F`** par défaut, aussi `C` / `K` ; bouton tactile ★ ; les anciens réglages « C / K » reçoivent F en premier, `sanitize`). D'anciens réglages enregistrés avec « clic droit = shuriken » sont migrés (`sanitize` dans `settings.js`).
- Les appuis très courts (clic rapide, tape) sont mémorisés jusqu'à l'image suivante (`latch` dans `createInput`) : un clic n'est plus perdu.
- Vérifié par `node dev/dog-check.mjs` (clic droit réel dans Chromium, niveaux 1 et 2 : suit, charge, effraie, ne tue pas, revient) et par `sim.test.js` / `settings.test.js`.

## 25. Plus de cœur = tout le niveau recommence

À 0 cœur (coups, bouteilles, ou dernière chute), `restartLevel()` (`playsim.js`, plateformes et arène) remet **tout** au début : joueur au départ, cœurs pleins, **drapeaux de contrôle éteints** (retour au départ, plus au dernier drapeau), ennemis, bougies, vagues, caisses, cœurs/étoiles au sol, Laita à côté du joueur ; événement `restart` (`play.js` efface et repose les objets du décor : « TOUT RECOMMENCE »). Une chute qui laisse des cœurs ramène seulement au dernier drapeau.
- **Une pièce prise ne revient jamais** (sinon on mourrait exprès pour en récolter) : plateformes, `bits[i].got` est conservé ; arène, `sim.coinsGot["vague:rang"]` garde la pièce de chaque ennemi déjà vaincu. Le compteur « PIECES » ne repart pas à zéro.
- Son du coup dans le vide (`swing`) : souffle + glissando bien audibles (avant : trop faible pour être entendu).
- Vérifié par `sim.test.js` (2 tests) et `node dev/restart-check.mjs` (vrai jeu, niveaux 1 et 2).

## 26. Salle secrète (un trou par niveau à trous)

Chaque parcours à plateformes qui a des trous (niveaux 1, 3, 4, 5, 7, 8, 9) cache une **salle secrète** : `addSecretRoom` (`playsim.js`) choisit **automatiquement un trou, jamais le dernier** (le trou du milieu parmi les précédents ; s'il n'y a qu'un seul trou, c'est lui). Tomber dedans ne coûte **aucun cœur** : l'OctoCat arrive dans une petite grotte pleine de pièces (~30 : sol, colline, rangées en l'air), puis le **tuyau vert « SORTIE »** le ramène **juste devant le dernier trou** du niveau (`sim.secret.out`, premier sol sans pic avant ce trou).
- Géométrie : la salle est ajoutée à **droite de la grille**, derrière 3 colonnes de mur (`sim.w` = niveau + mur + salle ; `sim.secret.levelW` = fin du niveau). La caméra ne dépasse pas `levelW` tant qu'on est dans le niveau (`camTarget`), donc on ne voit jamais la salle de l'extérieur ; dans la salle, un fond de grotte (`cave`) et un rideau (`curtain`) cachent le niveau. Les points de contrôle ne s'allument pas dans la salle.
- Les pièces de la salle sont de vraies pièces (`sim.bits`, comptées dans « PIECES n/N », jamais regagnables : §25). Les autres trous coûtent un cœur comme avant.
- Indice discret : de petites étincelles dorées (et une lueur) montent du trou secret quand on s'en approche (< 420 px), **à la hauteur du sol au bord le plus bas du trou** (`sim.secret.gapTop` ; avant, elles partaient du bas du monde et restaient hors écran dans la plupart des niveaux ; vérifié dans les 7 niveaux par `node dev/spark-check.mjs`). Événements `secret` / `secret-out` (message, caméra recadrée d'un coup).
- Vérifié par `sim.test.js` (2 tests : sélection du trou, pas de cœur perdu, pièces, sortie ; tous les niveaux à trous ont une salle) et `node dev/secret-check.mjs` (vrai jeu, niveaux 1 et 7).

**Une salle différente par niveau** (`secret-rooms.js`, `OctoRooms`) : les **21 salles** (niveaux 1 3 4 5 7 8 9 × 3 mondes ; clé = `monde × 100 + niveau`, posée par `play.js` sur la grille : `grid.roomKey`) ont chacune **leur relief, leur dessin de pièces, leur décor et leur nom** : cœur d'or sur plateau, forêt de stalagmites, dojo aux marches qui s'effritent et étoile de ninja, arcs-en-ciel, forge à ressorts, labyrinthe en zigzag, pyramide (monde 0) ; serpent d'or, cascade de jade, trois lanternes, tourbillon, île flottante, pont du tambour qui s'effrite, cercle de jade avec ressort (monde 1) ; Grande Ourse, Saturne et ses anneaux, fusée, galaxie en spirale, bonds lunaires, soucoupe et rayon, feu d'artifice (monde 2, gravité lunaire : on y monte deux fois plus haut). Chaque salle a **exactement 28 pièces** (le constructeur retire ou complète sur le sol), jamais sur la rangée du haut (le bandeau du haut les cacherait), le départ et le tuyau sont toujours sur le sol de base. Le **thème** (`bg` dégradé, `tile` couleur du sol, `glow`, `deco` : cœurs / stalactites / montagnes / aurore / piliers / cristaux / lanternes / planète / engrenages / bambous / vagues / nuages / anneaux / étoiles, `pkind` : étincelles qui montent, pétales qui tombent, lucioles, étoiles qui scintillent) est dessiné par `buildRoomDecor` (`play.js`, créé à la 1re entrée). À l'entrée : « SALLE SECRETE ! » + le nom de la salle ; **toutes les pièces ramassées** = « SALLE COMPLETE ! » (événement `secret-full`, une seule fois). **Ajouter ou changer une salle** : une entrée `room(clé, nom, largeur, thème, fn)` dans `secret-rooms.js` ; `rooms.test.js` vérifie 21 formes / noms / décors différents, 28 pièces, et que toutes les pièces et la sortie sont **atteignables** (analyse des places où se tenir et des sauts possibles ; portées prudentes, Lune comprise). Sans clé connue (tests de parcours maison), `playsim.js` garde l'ancienne grotte de 26 colonnes.

**Règles d'une salle jouable** (apprises d'un bug : pièces sous une plateforme trop basse, signalé par le PO) : le joueur fait **18 × 34 px, donc 2 cases de haut** : jamais de pièce ni de passage dans un couloir d'**1 case** (une plateforme dont le dessous est à 1 case du sol). **Aucun cul-de-sac fermé** (un tunnel scellé sous un pont qui s'effrite = coincé à vie) ni de fosse dont les deux bords dépassent 2 cases (**d'un seul saut on doit toujours ressortir** : le double saut n'est pas connu aux niveaux 1 et 3). Aux niveaux 1 et 3, **les 28 pièces se prennent d'un seul saut** (≤ 3 cases au-dessus de l'endroit où l'on se tient ; sur la Lune ≤ 5) ; ailleurs, les pièces hautes peuvent demander le double saut. `rooms.test.js` fait une analyse rapide en cases ; **la preuve** est `node dev/rooms-reach.mjs` (vrai simulateur, à relancer après toute modification de `secret-rooms.js`).

**Équilibrage des pièces** (calcul) : les trajets rapportent 15 / 9 / 5 / 12 / 10 / 12 / 6 / 8 / 4 / 15 pièces (niveaux 1 à 10) = **96 au total**, soit ~10 par niveau. Un niveau complet d'indices = 3 × 5 = 15 pièces ; les 10 niveaux = 150. Sans salle secrète on ne peut donc payer qu'environ 2 indices sur 3 (96 / 150 ≈ 64 %) et il faut choisir quand les acheter ; les pièces ne se regagnent pas (§25). Seule une **salle secrète** (28 pièces dans chacun des 7 niveaux à trous, §26) rend le joueur « large » (+196 pièces). Prix et gains sont les seuls leviers : si le jeu devient trop facile ou trop dur, changer `HINT_PRICE`.

Laita attend aussi pendant les énigmes : `sc.laita(octo, ox)` (`scenery.js`, appelé par `puzzle.js` et les scènes des niveaux 1, 5, 10) la pose **assise devant l'OctoCat, face à lui** (sprite `sit`, 2 images, queue qui remue) ; quand l'OctoCat court vers le portail elle le suit, quand il revient elle se rassoit.

## 27. Indice « réponse », erreurs de niveau, solutions

- Le **3e indice de chaque niveau donne la réponse** : il coûte **15 🪙** (`ANSWER_PRICE`, les deux premiers 5 🪙 : `HINT_PRICE`) et le bouton devient « 💡 La réponse · 15 🪙 ». Avant de payer, une **demande de confirmation** s'affiche (cadre orange : « Attention ! … Oui, je paie 15 🪙 / Non, je garde mes pièces », « Non » sélectionné d'office). Pas assez de pièces : **refus rigolo** (« 🐕 Ouaf, refusé ! … il t'en manque N … ») avec un bouton « OK, je cherche encore ! », rien n'est payé (idem pour un indice doux : « la poche est trop légère »). `dev/hints-check.mjs` couvre tout ; `solutions.test.js` vérifie « 3 indices, le dernier donne la réponse ».
- **Bug corrigé** : `validateCases` (`puzzle.js`) refusait une bonne réponse quand le **commentaire** du code de départ contenait « ??? » (niveau 2 ; avant : niveaux 1, 5, 10). Il utilise maintenant `hasBlank` partout. `dev/tests/solutions.test.js` rejoue les **10 réponses** à partir du vrai code de départ (commentaires gardés) et `dev/run-check.mjs` fait pareil dans le vrai jeu : ne jamais remplacer tout l'éditeur dans un test, éditer seulement les `???` comme le joueur.

## 28. Fin en grotte (niveau 8)

Le trajet du niveau 8 ne finit plus sur un sol avec le terminal : après le dernier trou, une **falaise pleine hauteur** (segment `{ t: "cave", n, floor, open }` de `buildCourse`) cache un **tunnel** dont l'entrée s'ouvre sur la paroi du trou ; le **terminal** est au fond. Le sol d'approche descend de 6 tuiles avant le trou (`down 6`) : la falaise est inescaladable (plus haute que saut + double saut ≈ 150 px), donc **le dernier saut se fait dans le trou**. `open: 5` rend l'entrée assez haute pour qu'un saut normal arrive sur le sol du tunnel. `sim.cave = { l, r, t, b }` (pixels) ; `play.js` pose le fond sombre, 2 torches, une lueur cyan sur le terminal et un panneau « GROTTE > » avant le trou. Autre niveau à grotte = remplacer `gap + flat + end` par `down / flat / gap / cave` en gardant une marche d'au moins 5 tuiles. Vérifié par `sim.test.js` et `node dev/cave-check.mjs` (vrai saut clavier, niveau 8).

## 29. Accueil : Laita devant sa niche

Sur l'accueil (`hub.js`), Laita attend **assise devant sa niche** (sprite `kennel`, `sprites-run.js` ; le nom « LAITA » est **écrit directement sur le pan du toit**, pas sur une plaque), tournée vers l'OctoCat, qui ne patrouille plus que dans la partie gauche (40–235) pour ne pas lui marcher dessus. L'invite est **« [ CLIQUE = COMMENCER ] »** (plus de « CONTINUER »), dans un encadré **dimensionné sur le texte** (`k.formatText().width` + marge), plus un cadre pleine largeur.

## 30. Tours, langages, apparences, fin du jeu

**10 niveaux = 1 tour.** Le jeu complet = **3 tours** des mêmes 10 énigmes, chacun avec un **langage** différent, donc dans un **monde** différent (§37) ; après le 3e tour, c'est la vraie fin (crédits). État dans `octocat-code:v1` : `laps` (0–3), `lapLang` (Python | JavaScript | Pseudo-code), `pendingLap`, `creditsPending`, `finished` (exportés / importés avec la sauvegarde, assainis).
- `OctoProgress.complete(10)` (si les 10 niveaux sont faits) : `laps++`. Tours 1 et 2 : `pendingLap`, **niveaux reverrouillés** (`completed`, `unlocked`, `fails`, `paid`, `banked` remis à zéro : on regagne des pièces aux nouveaux trajets), pièces non dépensées **gardées**. 3e tour : `finished` + `creditsPending`, rien ne se reverrouille (jeu fini = tout rejouable, sans relancer les crédits). `complete` renvoie `gained.lap` : `"lap"`, `"end"` ou `null`. Succès `lap1`, `lap2`, `lap3`, `magic`.
- **Accueil** (`hub.js`) : si `pendingLap`, fenêtre « TOUR n TERMINE ! » (`.octo-lapup`) : nouvelle apparence + choix du **monde suivant** (`OctoProgress.nextLangs()`, `startLap(lang)`) ; la scène est refaite avec le décor du nouveau monde ; l'en-tête affiche « NIVEAUX TERMINES : n/30 » (3 tours × 10 niveaux : les tours finis + le tour en cours ; 30/30 le jeu fini) puis « TOUR n/3 - LANGAGE - MONDE » (ou « JEU TERMINE - 3/3 TOURS », sans nom de monde puisqu'on les rejoue tous).
- **Langages** (`langs.js`, `OctoLangs`) : les niveaux sont écrits en Python ; `OctoLangs.apply(def, lang)` renvoie une **copie** avec code de départ, indices (le 3e donne la réponse), mission, conseils et leçon dans ce langage (le validateur ne change pas : l'interpréteur lit les 3 écritures) ; les exemples du briefing commencent par ce langage. Rien de redéfini = repris de Python (niveaux 1 à 3 en pseudo-code). `fills` = ce qui remplace les ??? ; `OctoLangs.solve(def, lang)` rend le code résolu. `solutions.test.js` rejoue **les 10 niveaux × 3 langages** à partir du vrai départ. Ajouter un niveau = ajouter ses variantes dans `langs.js`.
- **Apparences** : 0 d'origine, 1 **Ninja** (bleu, bandeau rouge ; Laita : bandana rouge), 2 **Princesse** (or, couronne, cape rouge ; Laita : couronne + cape), 3 **Cosmos** (indigo étoilé, auréole, cape magenta ; Laita : pelage étoilé + collier-étoile), 4 **OctoBot** (robot secret, §42). `sprites.js` (`O_SKINS`, `octoFrames(skin)`) et `sprites-run.js` (`laitaBuf(pose, skin)`) chargent 5 planches (`octo`, `octo-s1..4`, `laita`, `laita-s1..4`) ; le moteur enveloppe `k.sprite` : « octo »/« laita » deviennent « …-sN » selon `OctoProgress.skin()`, lu à la création de l'objet (donc le changement est immédiat, sans recharger). `?skin=N` force l'apparence (démo ; lu une seule fois : le jeu nettoie l'adresse).
- Vérifié par `laps.test.js`, `solutions.test.js` et `node dev/laps-check.mjs` (4 apparences, fenêtre de langage, niveau 10 → fin de tour / générique, reprise des crédits).

## 31. Générique de fin

`credits.js` (scène `credits`) : lancé **une fois**, quand le 3e tour est fini (`creditsPending`, aussi au rechargement si la page a été fermée avant la fin). Texte en capitales sans accents qui monte lentement sur un ciel étoilé (parallaxe, feux d'artifice, étoiles filantes) pendant qu'OctoCat et Laita, dans leur dernière apparence, courent ; maintenir clic / Espace accélère, Entrée passe à « FIN ». Contenu : jeu, la **commande top secrète du Père Noël** (§43), INDFORGE Studio, idée / direction / tests (Marius_Fr, « lutin en chef, sur ordre du Père Noël »), remerciements aux beta-testeurs (Liam, Elias, Izia « mes 3 petits monstres préférés », Céline « Wonder Belle-Sœur », Pierrick « Pepe », la team Fistiland), signature du Père Noël et de son lutin à la fin, code + pixel art + musique faits par ordinateur avec Claude (Anthropic), les héros, les 10 mondes, ce qu'on a appris, outils libres (KAPLAY MIT, MkDocs + Material MIT, Press Start 2P OFL, GitHub Pages), exploits du joueur, merci. Quelques secondes après « FIN » : fondu, `finishCredits()`, retour à l'accueil avec la dernière apparence.

Le générique défile plus lentement (`SPEED` 17) et, **le jeu fini** (`finished`, avec ou sans OctoBot), un bouton **🎬 CREDITS** apparaît à l'accueil (à côté de 🌍 MONDE) pour le revoir à volonté (`dev/score-check.mjs`). Les accessoires de tête des costumes (auréole du Cosmos, ampoule de l'antenne d'OctoBot, pointe de la couronne) restent dans le sprite quand le corps remonte (`sprites.js`).

**Envol final** (`credits.js`) : au mot « FIN », le sol s'arrête net (le bord entre à l'écran par la droite pendant que les héros courent, `takeoffBegin` retire les tuiles et décors au-delà), une **fusée** (sprite `ship` de l'invasion) se pose, OctoCat (pilote dans le cockpit, avec son costume) et Laïta (dans la bulle de verre, sprite `bubble`) y montent, grondement, puis décollage en diagonale avec traînée de flammes ; ~11 s, puis fondu et retour à l'accueil. Chronologie dans les constantes `T_*`. Deux défauts corrigés au passage : le sol était posé sur une longueur fixe (90 s) alors que le générique dure plus longtemps (il s'arrêtait en plein défilement : la longueur suit maintenant la hauteur du texte), et les feux d'artifice, fixés à l'écran, étaient placés en coordonnées du monde (ils sortaient du champ dès que la caméra avançait). Vérifié par `node dev/credits-end-check.mjs`.

## 32. Easter egg : les torches du portail

Dans **toutes les énigmes** (pas sur l'accueil : `magic: false`), cliquer sur les **deux torches** du portail (`scenery.js`) : chaque flamme s'éteint (« pschiit » `snuff`, fumée, poussière magique) et libère un **feu follet** qui file en arc vers le portail (flash). Quand les deux sont éteintes : la nuit tombe, anneaux arc-en-ciel depuis le portail, pluie d'étoiles, glissando `magic`, OctoCat et Laita sautent de joie, puis les torches se rallument **enchantées** (flammes arc-en-ciel, plus grandes) jusqu'à la fin de la scène ; « ~ MAGIE ! ~ » ; succès « Magicien ». La souris devient une main au-dessus d'une torche. **Le spectacle finit par une porte ouverte** : si OctoCat est au repos (pas de compilation en cours), le moteur accepte l'événement `octo:magic` (`detail.take = true`, Compiler bloqué), puis `walkIn()` (`scenery.js`) ouvre le portail tout seul, OctoCat y entre et `octo:magic-exit` fait ouvrir le **trajet du niveau suivant SANS résoudre l'énigme** : le niveau est tout de même **compté comme fini** (`OctoProgress.complete(id, { magic: true })` : marqué `magic: true`, il compte pour le tour et pour la fin du jeu, donc le « speed run » par la magie mène bien aux tours suivants et aux crédits ; mais **ni pièces, ni succès « premier code » / « sans faute »**, et la magie ne remplace jamais une vraie réussite). Au niveau 10 : fin de tour (accueil) ou crédits, comme une vraie réussite. Piège : `k.mousePos()` n'est pas fiable ici (canvas étiré en CSS) : la position est lue sur les événements `pointer*` du canvas puis convertie avec `k.toWorld`. Vérifié par `node dev/magic-check.mjs` (vrais clics, niveaux 1 et 4 : passage du portail, énigme non validée) et `laps.test.js` (3 tours entièrement passés par la magie → crédits).

## 33. Page 404 : « GAME NOT FOUND »

`overrides/404.html` : page plein écran **sans rien d'autre** que la scène KAPLAY `notfound` (`docs/javascripts/notfound.js`), montée avec `data-start="notfound"` et `data-home="{{ site_url }}"` (le moteur lance alors cette scène, jamais l'accueil ni les crédits ; « retour à l'accueil » = vraie navigation vers l'adresse du site, la page 404 ayant une adresse quelconque). Les commandes ♪ / ⚙ sont cachées (`html[data-octo-scene="notfound"] .octo-audio`), `noindex`.
- Décor : fond de nuit, « ERROR » / « 404 » / « GAME NOT FOUND » dessinés en pixels (police 5×7 maison, `FONT`) avec le **décalage cyan / magenta** et des **lignes qui glissent** (petits tremblements tout le temps, grosses rafales toutes les ~1-3 s, bande qui traverse l'écran), nuages en contour, croix / losanges / ronds flottants, sol qui défile (clin d'œil au dinosaure de la page d'erreur d'un grand navigateur ; composition et dessin originaux).
- Jeu : **Laita court**, poursuivie par un **Glitch** ; on **maintient la touche « droite » de ses réglages** (`OctoSettings.lookup(code) === "right"`, ou le doigt / la souris sur l'écran). Lâcher : Laita ralentit, le Glitch la rattrape (collé à elle, il grogne, jamais de défaite). ~4-5 s de course cumulées : OctoCat apparaît à droite, Laita lui **saute dans les bras**, **magie** (flash, anneaux arc-en-ciel, pluie d'étoiles, cœurs, `magic` / `heart`), le Glitch se disperse, fondu blanc puis retour au jeu. Apparences de tour respectées (`k.sprite("octo"/"laita")`).
- Vérifié par `node dev/notfound-check.mjs` (serveur qui renvoie 404.html sur une adresse inconnue, comme GitHub Pages ; bureau et mobile paysage : scène seule, pas de défilement, course, retrouvailles, retour demandé, console propre).

## 34. Référencement, partage, performance (passe finale)

- **Gabarits sans thème** : `overrides/octo-base.html` (socle) → `game.html` (accueil) et `404.html`. Plus aucune feuille de style, script, recherche ni carte source de Material n'est chargé : `octocat.css` contient son propre socle (html/body/boutons) et `plugins: []` (pas de recherche). `tools/postbuild.py` **supprime du site publié** les fichiers du thème qu'aucune page ne charge (`prune_unused_theme_assets`) : le site passe de 3,3 Mo à ~0,9 Mo et le service worker précache 42 fichiers au lieu de 78. Attention : un `description:` de front matter contenant « : » doit être **entre guillemets**, sinon le YAML est ignoré en silence et mkdocs retombe sur `main.html`.
- **SEO** (`game.html`) : `description`, `canonical`, **Open Graph** (`og:*`, image 1200×630) et **Twitter Card** (`summary_large_image`), `theme-color`, balises Apple, **JSON-LD `VideoGame`** (gratuit, dès 8 ans, français, éditeur INDFORGE Studio). Le `<title>` reste « OCTOCAT-CODE » (consigne du PO) ; le titre long est dans `og:title`. Le **texte de présentation** (`docs/index.md` : pitch, notions, les 10 mondes, touches) est rendu dans un bloc `.octo-sr` (invisible mais lu par les moteurs de recherche et les lecteurs d'écran) : le jeu étant un canvas, c'est ce qui donne du contenu à indexer. La 404 est `noindex`. `sitemap.xml` est produit par mkdocs ; à l'éditeur du site de le soumettre à la Search Console (et d'ajouter la balise de vérification si besoin : non faisable depuis le dépôt).
- **Image de partage** : `docs/assets/social-card.png` (170 Ko), photo de l'accueil réel (`?card=1` cache l'invite et les compteurs, `hudchrome` dans `hub.js`) + 3 pastilles ; régénérée par `node dev/social.mjs`. Exclue du précache (réseaux sociaux, pas hors-ligne). Aussi `screenshots` du manifeste.
- **Icônes** : `favicon.svg` (vectoriel), `favicon-16/32.png`, `favicon.ico` (16/32/48), `apple-touch-icon.png` (180), `icon-192/512` et `icon-maskable-512` ; manifeste enrichi (`id`, `categories`, `description`, `screenshots`).
- **Performance** (mesurée par `dev/perf-check.mjs`, CPU x4) : les sprites sont passés à KAPLAY **en canevas** (plus d'encodage PNG puis décodage) et dessinés par `ImageData` (`Buf.draw`) : dessin des sprites 1,5 s → 0,16 s, page prête 5,0 s → 1,3 s ; le **sol des trajets** est une seule couche qui ne dessine que les colonnes visibles (au lieu de centaines d'objets parcourus à chaque image) ; mémoire JS ~15 Mo.
- **Nettoyage** : code hérité des pages multiples supprimé (verrou `data-octo-guard`, tableau de bord `#octo-hud`, onglets de langue Material, champs `zone` / `path`, CSS associé) ; `npm run shot` réécrit pour le parcours actuel.

## 35. Score de pièces, costumes, logo du générique

- **Score** (`OctoProgress.earned()`, `earned` dans `octocat-code:v1`, exporté / importé / assaini) : **toutes les pièces gagnées depuis le début** ; chaque `bank()` l'augmente, acheter des indices ne le baisse pas, les tours qui reverrouillent les niveaux ne le remettent pas à zéro (seul « recommencer le jeu » le fait). Sur l'accueil (`hub.js`), un encadré sous « [ CLIQUE = COMMENCER ] » l'affiche façon borne d'arcade (« PIECES 0612 », pièce dorée qui tourne, le chiffre défile jusqu'au total puis clignote ; `hudchrome` : absent de l'image de partage). Un parcours parfait rapporte ~292 pièces par tour (96 + 196 de salles secrètes), donc 500 demande de très bien jouer au moins deux tours.
- **Costume** : à partir de **500 pièces gagnées** (`canPickSkin()`, « plus de 499 »), un bouton « 🎭 COSTUME » apparaît **à gauche du bouton ♪** (`.octo-skin`, dans `.octo-audio`, accueil seulement ; le mot disparaît sur petit écran pour ne pas recouvrir le logo). Il ouvre la liste des 4 apparences (OctoCat, OctoNinja, OctoPrincesse, OctoCosmos + Laita assortie) ; `pickSkin(n)` mémorise `skinPick`, la scène d'accueil est refaite pour que les sprites changent. `skin()` renvoie ce choix s'il est permis, sinon l'apparence du tour ; **finir un tour efface le choix** (la nouvelle apparence du tour est annoncée). Le costume choisi vaut partout (trajets, énigmes, crédits). `?skin=N` reste prioritaire (démo).
- **Générique** : le titre n'est plus du texte mais le **même logo animé que l'accueil** (`OctoLogo.add` avec `speed: 2.6`, `rainbow: true`, `still: true` : plus de chute d'arrivée, reflets arc-en-ciel qui défilent d'une lettre à l'autre, étincelles et flottement ~2,6 fois plus vite) ; il monte avec le texte (`setTop`, `setVisible` hors écran). Repli sur le texte si `OctoLogo` manque.
- Vérifié par `settings.test.js` (score, seuil 499 / 500, choix, remise à zéro) et `node dev/score-check.mjs` (vrai jeu : bouton absent / présent, choix mémorisé après rechargement, captures de l'accueil et du générique en bureau et mobile).

## 36. Écraser un ennemi en sautant

Plateformes : retomber sur un ennemi (vitesse verticale vers le bas, pieds dans sa moitié haute ou au-dessus de lui au pas précédent) le **tue d'un coup**, quelle que soit sa solidité (marcheur, costaud, sauteur, fonceur, chauve-souris) : `hurtEnemy(e, 99)` dans `playsim.js`, rebond `CFG.bounceV`, aucun dégât pour le joueur. Avant, un costaud ou un fonceur (2 PV) survivait au premier saut. `play.js` (`squash`) laisse l'ennemi **aplati** au sol une demi-seconde avec le bruit et les éclats d'écrasement. Arène (Double Dragon) : pas d'écrasement, on esquive en sautant et on frappe (coup aérien). Vérifié par `sim.test.js` (écrasement) et `node dev/stomp-check.mjs`.

## 37. Les trois mondes : un langage = un monde

**Ordre des langages** (`progress.js`, `LANG_LIST`) : du plus doux au plus technique. Le **tour 1 est toujours en pseudo-code** (monde de départ, GitHubia, tout ce qui précède est inchangé). Au 1er fin de tour, le joueur **choisit Python ou JavaScript**, le dernier tour est **l'autre** (`nextLangs()` = les langages pas encore joués ; `startLap` refuse un langage déjà fait). État : `lapLang` + `langsDone`. Les anciennes sauvegardes sont migrées (tour 1 en Python). « Java » dans la demande du PO = **JavaScript** (déjà dans le jeu). `?world=N` (0 pseudo-code, 1 Python, 2 JavaScript) force le monde et le langage (démonstration, lu une fois). Jeu fini : bouton 🌍 MONDE à l'accueil (`pickWorld`) pour rejouer n'importe lequel.

| Monde | Langage | Décor | Trajets « plateformes » (7 niveaux) | À la place du Double Dragon (niveaux 2, 6, 10) | Musique |
|---|---|---|---|---|---|
| 0 GitHubia | pseudo-code | canyon, forêt corail, cité | parcours horizontaux (§17) | beat'em up (§17) | ré majeur, ukulélé du matin, 100 BPM |
| 1 La Tour du Serpent | Python | crépuscule de jade, îles flottantes, temple, lune | **tours** à grimper (§38) | **le serpent d'Octo** (§40) | sol majeur, kalimba de bambou sur un bourdon + tambour sourd, 80 BPM |
| 2 La Galaxie JavaScript | JavaScript | espace, planète à anneaux, station, cristaux | **gravité lunaire**, ressorts, passerelles (§39) | **l'invasion** façon Space Invaders (§41) | mi majeur, vibraphone cosmique + basse qui marche + balais, 86 BPM |

- **Registre** `worlds.js` (`OctoWorlds.info`, `register`, `apply(def, monde)`, `title`, `header`) ; données : `world-python.js`, `world-js.js` (10 titres, un `run` par niveau, thèmes de décor). Le moteur applique le monde au lancement du trajet (`enterRun`), au briefing / éditeur (`titled`) et en-tête des énigmes (`OctoWorlds.header`). Les **énigmes de code ne changent pas** (langs.js). Mêmes capacités par niveau (fouet, shuriken, double saut), **et le double saut est permis dans TOUS les trajets à plateformes des 3 mondes** (`createPlatform` le donne par défaut ; seul `doubleJump: false` le retire, pour le test « indispensable aux niveaux 4 et 8 ». Avant, c'était une capacité à déclarer niveau par niveau et on en oubliait (sols qui s'effritent, JS 7…). Les robots ne l'utilisent que là où le niveau le déclare : `sim.botDouble`), et **mêmes pièces** (15 / 5 / 12 / 10 / 6 / 8 / 4 + 28 par salle secrète ; arènes 9 / 12 / 15 ; une bougie qui lâche une pièce ajoute 1).
- **Décors** (`sprites-worlds.js`) : chaque sprite du monde 0 a une variante `nom-w1` / `nom-w2` (ciel, terre lointaine, nuages, tuiles, arbres, avant-plan, portail, terminal, Glitch, chauve-souris, pics, bougie, ressort, plateforme qui s'effrite) ; le moteur enveloppe `k.sprite` (`worldNames`) : l'accueil, les énigmes et les trajets changent d'univers sans réécrire de scène. Attention : `drawSprite` ne passe pas par `k.sprite` (les tuiles du sol ajoutent le suffixe à la main dans `play.js`). Les petits décors sont les dessins d'origine, teinte changée (`shift`).
- **Musique** : `OctoMusic.setWorld(0..2)` (tonalité, tempo, timbre, mélodie) appelé à chaque scène ; le combat a son propre air dans chaque monde (§13). Nouveaux effets : `laser`, `boing`, `crumble`, `boom`, `bomb`, `ufo`, `wave`.
- Vérifié par `worlds.test.js` (robots sur les 20 trajets, pièces, salle secrète, physique) et `node dev/worlds-check.mjs 1|2`.

## 38. La Tour du Serpent : les tours (Python)

`sim-tower.js` (`buildTower`, `towerBot`) construit une grille verticale pour la simulation « platform » (`createPlatform`) : un **puits en zigzag** de plateformes (1 rangée d'épaisseur, 18 colonnes de large), chacune **2 rangées plus haute** que la précédente ; le sol du bas est plein (on ne tombe jamais : une chute ramène sur une plateforme plus bas). **Les plateformes vont par paires** : la 1re de la paire est atteinte en sautant par-dessus `gap` colonnes de vide (1 ; 2 avec le double saut), la 2e est collée à la 1re ; chaque demi-tour recule de `gap` colonnes par rapport à la 1re plateforme de la paire d'avant. Raison : le plafond (une plateforme 4 rangées plus haut) ne doit jamais coiffer le bord d'où l'on saute (il reste 96 px de haut, il en faut ~114 pour un saut complet). Spec : `{ platforms: [ { w, gap, bits, candles, en, tough, hop, dash, fly, spikes, crumble, cp, gapBit, secret } ] }`, colonnes comptées depuis le bord gauche de la plateforme ; `gapBit` = une pièce en l'air dans le saut ; `crumble` = l'effritement.
- Nouveautés de la simulation (`playsim.js`) : `sim.vertical` (progression = hauteur, drapeaux allumés par proximité), plateformes qui s'effritent (`~`, `sim.crumbles` : 0,5 s après qu'on s'y pose, reviennent 2,6 s plus tard), ressorts (`J`, `sim.pads`, bond de `CFG.padHeight` = 230 px quelle que soit la gravité), gravité du monde (`abilities.gravity`).
- **Salle secrète** : une petite plateforme à côté d'une plateforme marquée `secret`, derrière 2 colonnes de vide, porte un **portail doré** (`rows.warp`, `addWarpRoom`) vers la même grotte de 28 pièces ; s'il n'y a pas de place, le portail est au bout du sol (à droite). Étincelles et lueur comme pour les trous des niveaux horizontaux.
- Rendu (`play.js`) : ciel en **dégradé selon l'altitude** (bandes de couleur + étoiles + lune qui apparaissent en montant, `theme.alt`), murs de briques en fond, fenêtres éclairées, lianes et lanternes. Thèmes `py1` … `py9` (`world-python.js`).
- **Pas de piège dans la tour** : retomber sur le sol tout en bas après être monté (`sim.climbed`, debout sur une plateforme à plus de 100 px du sol), ou se retrouver dans la **poche** (le sol à droite de la 1re marche, sous la 2e plateforme : on n'en remonte pas, il manque ~2 px de hauteur sous le plafond) déclenche l'événement `rescue` : Laita ramène au dernier drapeau, **sans perdre de cœur** (« HOP ! ON REMONTE »). Le **portail doré** est toujours au **bout** de sa petite plateforme (les 2 pièces avant lui, aucune derrière : sinon on entre dedans avant de les prendre) ; sans place en hauteur (niveau 4), il est sur le sol de départ, à gauche (3 pièces sur le chemin de la 1re marche), jamais dans la poche.
- **Drapeaux d'une tour** : à 0 cœur on repart du **dernier drapeau allumé**, cœurs pleins (`respawn`, `sim.vertical`), pas tout en bas (sinon ils ne serviraient à rien) ; les niveaux horizontaux gardent la règle « 0 cœur = tout recommence » (§25). Le portail doré n'est **jamais sur la dernière plateforme** (le terminal se trouve sur le chemin et finit le niveau), jamais dans la poche du sol ; `worlds.test.js` fait sauter un joueur depuis la plateforme du portail jusqu'à lui dans les 7 tours. Quand tout recommence, `play.js` reconstruit aussi les objets des ressorts et des plateformes qui s'effritent (la simulation en crée de nouveaux : sinon les plateformes ne disparaissaient plus à l'écran alors qu'elles tombaient bien).
- Tests : `towerBot` (cible = la plus basse plateforme plus haute que les pieds, saute au bord, double saut en retombant) ; `worlds.test.js` vérifie les montées, les vides, le plafond et que le robot finit les 7 tours en moins de 70 s.

## 39. La Galaxie JavaScript : plateformes lunaires

Les 7 parcours (`world-js.js`) utilisent le langage de segments de `buildCourse` avec **gravité 0,55** (sauts de ~146 px, vides jusqu'à 4-5 colonnes, marches jusqu'à 3 tuiles), des **ressorts** `pads: [colonnes]` qui enjambent les vides de 6-7 colonnes (on les prend en courant), des **passerelles** `float { crumble: true }` au-dessus des vides, des soucoupes à la place des chauves-souris, des extraterrestres à la place des Glitch (variantes de sprites, mêmes règles). Le robot de test (`platformBot`) tient la touche de saut `0,34 / gravité`.

## 40. Le serpent d'Octo (Python, niveaux 2, 6, 10)

`sim-snake.js` (`createSnake`, `snakeBot`) : « Octo » = huit tentacules, Python = serpent. OctoCat glisse sur une grille 28 × 15 et traîne une file de **tentacules (les lettres de OCTOCAT)** ; chaque pièce l'allonge et l'accélère un peu. Les bords se traversent ; une **pierre**, un **Glitch** ou **sa propre file** coûtent un cœur (la file est coupée), jamais la partie ; 0 cœur = tout recommence (pièces déjà prises gardées, `coinsGot`). Un cœur à pleine vie ou une étoile = invincibilité (on avale les Glitch). **Laita court au bout de la file** ; son appel (V, clic droit) fige les Glitch 4 s. Pièces placées par un tirage fixé par `seed` (le niveau est toujours le même). Niveau 10 : musique de combat (`combat: true`).

## 41. L'invasion (JavaScript, niveaux 2, 6, 10)

`sim-space.js` (`createInvaders`, `invadersBot`) : OctoCat pilote sa **fusée** (son cockpit montre son costume), Laita dans une **bulle** à côté. Des **vagues d'envahisseurs** (drone / crabe / méduse, formation qui va d'un bord à l'autre et descend) lâchent des bombes ; on tire (X / clic gauche, maintenu), 5 cœurs ; **plus de bunkers** (le PO les a retirés pour durcir) ; une **soucoupe-mystère** laisse toujours un cœur : il soigne (+2) et, **à pleine vie, il fait apparaître un bouclier** (bulle bleue autour de la fusée, 2 bombes suffisent à le casser, rose quand il ne lui reste qu'un coup ; `p.shield`, il encaisse aussi la remontée de la formation), jamais d'invincibilité ici ; l'étoile-shuriken (tir en éventail) reste pour les autres modes ; **une pièce par envahisseur doré**. Si la formation arrive en bas elle repart vers le haut (− 1 cœur). Laita : l'appel **fige tous les envahisseurs 4 s** et efface les bombes. Niveau 10 : **le gardien** (vaisseau-mère à 30 PV, 3 phases, rafales et bombes visées). **Difficulté** (demande du PO : « trop simple ») : 5 vagues aux niveaux 2 et 6, 6 au niveau 10 ; envahisseurs plus solides (drone 2 PV, crabe 2, méduse 3, + `armor` selon la vague) ; plus de tirs (`fire` plus haut, salves `volley` : plusieurs colonnes lâchent d'un coup, bombes visées plus souvent) ; le robot met 70–120 s (et perd parfois un cœur) (avant 26–38 s). Les pièces restent 9 / 12 / 15. `play-arcade.js` dessine les deux arènes (cadre commun : cœurs, pièces, aide des touches, boutons tactiles, pause du menu ⚙, musique de combat, « Passer le trajet » après 2 K.O.).

## 42. OctoBot : le costume secret

**Finir le jeu (3 tours) sans jamais utiliser la magie des torches** (`complete(id, { magic: true })` incrémente `magicUsed`, jamais remis à zéro avant « recommencer le jeu ») débloque `robotSkin` et le succès « Robot d'acier ». Costume 4 : **OctoBot** (robot d'acier, visière à LED cyan, antenne qui clignote, tentacules articulés) + **Laita Turbo** (chienne-robot, sac à réaction, collier à LED). L'accueil le présente une fois (`robotNew()`, fenêtre « COSTUME SECRET DÉBLOQUÉ ! »). Le bouton 🎭 COSTUME apparaît avec ≥ 500 pièces **ou** le robot ; sous 500 pièces il propose le robot et « costume du tour ». Les sauvegardes déjà finies avant cette fonction ne reçoivent pas le robot (on ne sait pas si la magie a servi) : il faut recommencer le jeu. Vérifié par `worlds.test.js` (déblocage, perte à la moindre magie, choix, sauvegarde) et `node dev/laps-check.mjs`.

## 43. La Grange : le cadeau de Noël 2026 caché dans le jeu

**Histoire racontée aux enfants** (ordre de l'utilisateur, 2026-12-22 : ils croient au Père Noël) : c'est **le Père Noël qui a commandé le jeu**, son traîneau débordait, et tonton est son lutin sur ce coup. Cadeaux signés des deux (`GIFT_SIGN`), puis deux cartes de fin : `LETTER` (la lettre du Père Noël) et `FINALE` (le mot de « tonton, lutin en chef »). Ne jamais écrire dans le jeu quelque chose qui casse cette histoire.

Le jeu est offert à Noël 2026 par le PO (« tonton ») à ses deux neveux et sa nièce : **Liam, Elias et Izia sont les 3 héros** ; **Laita est leur chienne, pas une héroïne** (jamais « 4 héros »). « La Grange » est le nom de leur maison de campagne : **une vieille grange retapée en belle maison de pierre** (pas une étable : pas de paille ni de bêtes dans le décor).
- **Accueil** (`hub.js`) : la maison de pierre (sprite `house`, toit de tuiles enneigé, cheminée qui fume, fenêtres éclairées, porte cintrée à couronne) se tient au fond du jardin, derrière le chemin de l'OctoCat, à côté de la niche. On y entre en **cliquant / touchant la maison** (écouteur `pointerdown` sur le canvas, position convertie avec `k.toWorld` car la caméra suit l'OctoCat) ou avec le bouton **🏠 GRANGE** (bas à droite, liseré or qui respire ; `html` : classe `octo-grange-corner`). `left` empêche le clic de lancer aussi l'entrée dans le portail. Toujours accessible dès la première partie (les enfants ouvrent le cadeau le matin de Noël).
- **Scène `grange`** (`grange.js`, sprites dans `sprites-grange.js`) : planches vieillies, poutres ferrées, mur de pierre derrière le poêle, guirlandes de sapin, fenêtre sur le village enneigé (le traîneau du Père Noël y passe toutes les 17 s), 3 chaussettes à initiales (bleue Liam, verte Elias, rose Izia), skis croisés, bûches, tapis tressé (`sprites-grange-deco.js`, dessins deux fois plus fins, à l'échelle `SD`) ; l'OctoCat marche (flèches des réglages, toucher / clic sur le sol), Laita le suit. **3 cadeaux** (un par héros) : s'approcher + Espace, ou cliquer / toucher le cadeau (l'OctoCat marche jusqu'à lui). Chacun ouvre un **mot de tonton** qui dit quelle part de lui vit dans OctoCat (Liam = le courage, Elias = la curiosité, Izia = le grand cœur) et fait flotter une icône du jeu (étoile, pièce, cœur). Les **trois ouverts** : les ampoules du sapin passent du blanc doré à toutes les couleurs, l'étoile rayonne, confettis, Laita aboie, puis la lettre du Père Noël et le mot final « JOYEUX NOEL 2026 ! ». Cliquer le sapin relit les deux.
- **Le sapin se décore devant les enfants** (ordre de l'utilisateur, 2026-12-22) : il arrive non décoré (`dressed` 0), un « ! » saute au-dessus de Maman et elle dit « LE SAPIN N'EST PAS DECORE ! ». Clic / OK sur elle : « AU TRAVAIL ! », Papa « C'EST PARTI ! », puis les étages se décorent un par un (les 4 images de `barn-tree`), l'étoile en dernier, et Maman finit en **Wonder Maman** (« MISSION SAPIN REUSSIE ! »). Si personne ne lui parle, elle s'en charge après le 3e cadeau, **avant** la lettre (`finaleSoon`). Textes : `OctoGrange.DECO`. **Aucune plaisanterie sexiste sur la famille** : la blague de la vaisselle a été refusée.
- Tout texte posé sur le décor passe par `label()` (plaque sombre). Les invites près d'OctoCat suivent l'appareil (ESPACE, OK, TOUCHE).
- **La famille et le décor** (v2) : l'enseigne **« LA GRANGE »** (sprite `grange-sign`, `signBuf`) est une plaque d'acier martelé suspendue à deux chaînes, lettres d'or chromé (police 5×7 `SIGN_FONT`), habillée d'une grosse guirlande de sapin, de boules, d'un nœud à grelots et d'un bonnet de Père Noël ; la scène pose les ampoules qui se poursuivent (`signBulbs`) et cliquer dessus emballe la guirlande. **Elle est à l'intérieur de la maison : ni feu (« comme si la maison prenait feu »), ni neige, ni glace** (ordres de l'utilisateur, 2026-12-22). Le **grand sapin** (`barn-tree`, `treeBuf` 96×136, dessiné deux fois plus fin comme Papa et Maman) porte de la neige **artificielle** (voulue), guirlandes dorées, boules, sucres d'orge, nœuds et étoile ; son échelle `TS` suit la place disponible, ses ampoules (`treeBulbs`) scintillent dès l'arrivée. La crêpe lancée passe **devant** l'enseigne (z 30,4 contre 29). Le **poêle à bois noir à foyer ouvert** (`barn-fire`, tuyau apparent jusqu'au plafond, chaussettes sur une barre de fer) porte **deux petits chats** cliquables (roux tigré : queue qui remue, saute et fait aboyer Laïta ; gris et blanc : respire) : les couleurs sont un choix de dessin, à corriger si besoin. **Papa et Maman**, bras dessus bras dessous sous l'enseigne, sont dessinés **d'après leur photo** (`dadBuf` 68×100, `momBuf` 56×90, à moitié d'échelle `SF / 2` : deux fois plus de détails que les autres sprites ; ne pas les ramener à de gros pixels « Playmobil ») : Papa = 1,80 m, costaud, cheveux gris argent à dégradé propre, barbe soignée, T-shirt, pendentif vert, bracelet, jean, chaussures de chantier ; Maman = plus petite, cheveux bruns aux épaules et frange droite, T-shirt blanc noué à petits motifs rouges, jean clair troué au genou, baskets blanches. Au clic ils jouent chacun un tour : Papa (crêpe sautée, marteau « TOC », crêpe volée par Laïta) et Maman (cuillère de cheffe d'orchestre, Wonder Maman, crêpe « MIAM ! »). Pas de compteur de cadeaux (on les voit, il y en a trois) ; la lune de la fenêtre est un sprite ombré avec halo. Vue rapide : `node dev/grange-quick.mjs [largeur hauteur]` (après `npm run build`).
- Mémoire : `octocat-code:grange:v1` (`{ opened: { liam, elias, izia }, deco }`), lecture prudente (`OctoGrange.load` ignore tout ce qui n'est pas `true`), hors code de sauvegarde. « Recommencer le jeu à zéro » (⚙) l'efface aussi (`OctoGrange.reset`) : c'est le moyen de revoir la surprise après un essai. Les textes sont en **capitales sans accents** (police du canvas) ; ils sont dans `OctoGrange.HEROES` / `LETTER` / `FINALE` / `GIFT_SIGN` / `TREE_WAIT` / `DECO` : changer un mot = changer ces constantes (le test `grange.test.js` vérifie l'alphabet, les prénoms et « 3 HEROS »).
- Robustesse : toutes les entrées se retirent à la sortie de la scène (`destroy`), la garde de fermeture des cartes est en **temps réel** (`Date.now`, pas en images : un appareil lent ne bloque rien), le stockage peut manquer (navigation privée), aucune ressource externe. Le bouton « ◀ RETOUR » (en haut à gauche) ramène à l'accueil. `node dev/grange-check.mjs` rejoue tout sur 7 profils d'appareils.
- Les **crédits** (`credits.js`) ont un « BONUS SECRET ! » pour Liam, Elias et Izia (Laita : « leur chienne adorée »).
- **Orthographe du nom de la chienne : « Laïta » (avec tréma)** dans tout texte HTML / documentation (étiquettes, aria-label, docs). La police du canvas n'a pas d'accent : les textes dessinés dans le jeu restent « LAITA ».

## 44. LUCIOLE : l'aide guidée (bouton « ? »)

Bouton **« ? »** (libellé « Aide de LUCIOLE ») rangé après ⚙ dans `.octo-audio`, même style et même taille (`octo-mute`), avec un petit point de lumière CSS (la luciole du décor : aucune image). Il ouvre un panneau (`luciole.js`, `OctoLuciole`) qui commence par « Je suis LUCIOLE, comment puis-je t'aider dans ta recherche ? ». **Pas de recherche** : `plugins: []` reste tel quel ; c'est un assistant guidé par boutons, sans saisie, sans serveur, rien n'est envoyé.
- **Rubriques** (`OctoLuciole.topics`, textes écrits à la main d'après le code) : comment jouer, pièces, Laïta, touches (la liste suit les touches choisies dans ⚙), écran tactile, bloqué sur une énigme (méthode + renvoi vers 💡 Indice ; **jamais de solution**), bloqué dans un trajet, sauvegarde (honnête, comme §21 : le jeu ne sait pas si le navigateur effacera ; fichier de sauvegarde), réglages et son, apprendre plus (2 liens, nouvel onglet, `noopener noreferrer`, « avec un adulte ») : tutoriel Python officiel en français et guide JavaScript de MDN en français. Chaque réponse propose des questions de suivi, « ◂ Retour » et « Fermer ».
- **Vers le jeu** : `OctoSettings.open(parent, onglet)` ouvre ⚙ sur le bon onglet (`keys`, `sound`, `screen`, `game`) ; dans une énigme, « Montre-moi le bouton 💡 Indice » donne le focus au bouton et le fait briller (`data-octo-btn="hint"`, rien n'est acheté), « Relire le briefing » l'ouvre (`data-octo-btn="brief"`).
- **Pause et clavier** : `OctoLuciole.isOpen()` met la partie en pause comme le menu ⚙ (`menuOpen()` de `play.js`, donc aussi `play-arcade.js` et La Grange) ; panneau ouvert, un écouteur `keydown` en capture garde le clavier pour lui (Entrée / Espace activent le bouton qui a le focus), Tab tourne dans le panneau, **Échap le ferme et rend le focus au « ? »** (sans ouvrir ⚙). Fermé à la souris, le focus est relâché (Espace ne rouvre pas l'aide). Sur le « ? », Espace / Entrée ne font pas sauter OctoCat, et une touche de jeu (flèche…) relâche le focus pour reprendre la partie. Ouvrir ⚙ ferme l'aide et inversement.
- Hors ligne : le fichier est précaché par le service worker comme les autres (`postbuild.py`). Page 404 : caché avec `.octo-audio`.
- Vérifié par `dev/tests/luciole.test.js` (rubriques reliées, textes courts, pas de nom de navigateur, « Laïta », pas de solution, liens) et `node dev/luciole-check.mjs`.

## 45. Démarrage rapide et vieux appareils (Noël 2026)

Panne signalée par le PO le 2026-12-21 : jeu long à s'afficher, et injouable sur téléphone et tablette. Causes prouvées, corrigées :
- **Le doigt ne lançait pas la partie** : KAPLAY est créé avec `touchToMouse: false`, donc `k.onClick` et `k.isMouseDown` ne voient **jamais** un toucher. Tout ce qui doit réagir au doigt écoute `pointerdown` sur le canvas (accueil, crédits, La Grange, torches). Ne jamais compter sur `k.onClick` seul.
- **Boutons recouverts** en portrait : rangés par deux de chaque côté sous 620 px de large.
- **Dessins** : plus rien n'est dessiné au démarrage. `dev/atlas.mjs` range tous les dessins dans une image de 1024 × 1024 (`atlas.js`), envoyée une seule fois à la puce graphique (avant : 27 envois de 16 Mo, un Huawei Y6 de 2019 s'y figeait). **Nouveau dessin ou dessin modifié : relancer `node dev/atlas.mjs`.**
- **Un seul fichier** : `tools/postbuild.py` (`bundle_scripts`) réunit les scripts de la page, dans l'ordre de `mkdocs.yml`, en `javascripts/game-<empreinte>.js` (avant : 41 requêtes, et un seul « 503 » de GitHub Pages cassait le jeu). `mkdocs serve` garde les fichiers séparés. Un raté est redemandé 4 fois (`overrides/octo-base.html`).
- **Écran `.octo-boot`** affiché tout de suite : l'image du décor de l'accueil (monde retenu dans `octocat-code:boot`), posée exactement là où le jeu le dessinera ; adresse `#levelN` et page 404 : fond simple. Retiré seulement **après la première image dessinée** (`reveal` dans `engine.js`). Si le jeu ne peut pas démarrer, il dit pourquoi (JavaScript coupé, navigateur trop ancien + erreur exacte).
- **Vieux navigateurs** : l'original de KAPLAY contient un « look-behind », **erreur de syntaxe avant iOS 16.4** (aucun jeu du tout). `dev/kaplay-es2017.cjs` le convertit une fois pour toutes ; `compat.js` ajoute les événements « pointer » (avant iOS 13) et `ResizeObserver` (avant iOS 13.4). Garde-fous : `dev/tests/old-browsers.test.js` (tout le code se lit en ES2017) et `TOO_NEW` dans `postbuild.py` (ni look-behind ni groupes nommés ; `catch {` y devient `catch (_e) {` dans le fichier publié). CSS : une valeur simple avant chaque `max()` / `min()` / `clamp()`, pas de `inset`.
- **Écran droit** (`isUpright`, même règle que `.octo-rotate` dans la CSS) : page ouverte droite = l'invite seule, le jeu ne se construit qu'une fois couché (le construire deux fois était le plus long sur un vieux téléphone). Tourné en pleine partie : la partie est en pause, rien n'est rechargé. « Jouer quand même » : retenu pour la visite (`sessionStorage`), le jeu est composé debout.
- **KAPLAY accéléré** (`dev/kaplay-rapide.cjs`, appliqué par `dev/kaplay-es2017.cjs`) : dessins et textes écrits directement dans le tampon d'envoi, textes remis en page seulement s'ils changent, rectangles et images dans le même envoi, pas de copie d'écran sans effet d'écran, un modèle commun à tous les objets (fiche `_z`, au lieu de fonctions refaites pour chaque objet), pas de deuxième sortie audio. **Même image, au pixel près**, 3 à 4 fois moins de calcul. Toute modification se vérifie en comparant les pixels ET les triangles avant / après.
- **Puce graphique** : un objet d'opacité 0 n'est plus envoyé (trois voiles invisibles repeignaient tout l'écran à chaque image) ; le ciel uni n'est peint que là où l'image du ciel ne le cache pas (`skyBehind`). **Ne jamais laisser un grand rectangle caché ou presque transparent** : sur un vieux téléphone, repeindre l'écran coûte plus cher que tout le reste. Pas d'animation CSS d'ombre au-dessus du jeu : animer `opacity` ou `transform`.
- **Croix de déplacement** (`createCross` dans `play.js`) : dans l'arène, le serpent et l'invasion, les quatre directions sont en croix sous le pouce gauche (demande du PO).
- **Clavier du téléphone** : il ne s'ouvre plus tout seul à l'énigme ; ouvert, `fitKeyboard` donne à l'éditeur toute la place qui reste.
- **Vrai appareil d'essai** : Huawei MRD-LX1 (2019, Firefox) du PO. Limite : le reste est simulé avec Chromium, pas de vrai Safari.

## 46. La télé et sa télécommande

La famille ouvre le jeu dans le navigateur de sa télé (salon). Rien de propre à une marque : toute télécommande a des flèches et OK, ou un pointeur.
- `tv.js` : `OctoTV` (navigateur reconnu, ou `?tv=1` dans l'adresse si une télé ne l'est pas ; retenu pour la visite, `sessionStorage`). Accueil, ⚙, « ? » et fenêtres : une flèche passe au bouton le plus proche, entouré d'or (`html.octo-keys`), OK l'active. Cela marche aussi au clavier d'un ordinateur. En plein trajet, les flèches restent au joueur.
- **Accueil** : sur une télé, 🏠 GRANGE est choisi d'avance, OK y entre. **La Grange** : gauche / droite marchent, OK agit sur ce qui est à portée, haut = l'enseigne, bas = le bouton RETOUR.
- **Retour** (`TVBack` : 10009 Samsung, 461 LG) : ferme le menu ouvert, sinon ramène à l'accueil. Une télé qui ne transmet pas la touche fait « page précédente » : `goTo` y a mis l'accueil (`pushState`, télé seulement).
- Beaucoup de télés envoient des touches **sans nom** (`code` et `key` vides) : `compat.js` les nomme d'après `keyCode`. Ne jamais lire `keyCode` ailleurs.
- **Adresse directe** `…/#grange` : à mettre en favori sur la télé. Recharger la page y reste.
- Vérifié par `node dev/tv-check.mjs` (imitation avec Chromium). **Non vérifié** : une vraie télé.
