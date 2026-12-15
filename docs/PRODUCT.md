# Spécifications produit — Quran Chrono

Quran Chrono est un lecteur statique et PWA hors-ligne pour la lecture du Coran, sans dépendance externe à l'exécution.

## Ordres et modes de lecture

- **Ordre chronologique de révélation** : découpage en **480 huitièmes** (60 hizbs, 114 sourates, 15 sajdas).
- **Ordre du Mushaf** : découpage en **604 pages**.
- **Modes d'affichage** :
  - **Par pages** : 480 pages HTML statiques (`pages/1..480.html`).
  - **Défilement continu virtualisé** : vue unique (`scroll.html`) chargée par tranches JSON (60 tranches par hizb).
- **Défilement automatique** : vitesse réglable et contrôle intégré au lecteur.
- **Impression** : mise en page dédiée (`print.css`) avec polices embarquées.

## Lectures (Riwayāt) et polices

- **Hafs ʿan ʿAsim** (par défaut) : **6 236 versets**, police **Scheherazade New**.
- **Warsh ʿan Nafiʿ** : **6 214 versets**, police **KFGQPC Warsh V3** (Complexe du roi Fahd).
- Les deux lectures partagent les mêmes **480 huitièmes** et **604 pages** Hafs, ainsi que les ancres historiques (suffixe `-wN` lorsqu'un même emplacement contient le début d'un second verset Warsh).
- La police s'adapte automatiquement à la lecture sélectionnée dans **Réglages → Lecture du Coran** en conservant la taille du texte.

## Tajwid et lecture facilitée

- **Tajwid Hafs** : coloration sur les versets Hafs via la CSS Custom Highlight API sur ordinateur, et par segments de lettres liées sur écran tactile ou sans cette API (la liaison des lettres arabes est toujours préservée).
- **Tajwid Warsh · bêta** : désactivé par défaut, mémorisé séparément du réglage Hafs. Généré à partir de `source/warsh/tajweed.json` (7e couleur dédiée au naql, taqlīl, tashīl et ibdāl). Aide partielle supposant un arrêt en fin de verset Warsh.
- **Lecture facilitée** : couche éditoriale projective (ponctuation éditoriale Hafs, projetée sur Warsh via `warsh_editorial_insertions` / `data-warsh-ins`) sans jamais altérer le texte coranique source.

## Thèmes, traductions, Khatma et Sîra

- **Répartition thématique et frise interactive** : navigation par thèmes et chronologie visuelle (`timeline`).
- **Traductions FR / EN** : 60 tranches par langue, repérées selon la numérotation Hafs ; interface multilingue FR / EN / AR (`src/locales/`).
- **Recherche plein texte** : index normalisé (`search.<hash>.json`) disponible hors-ligne.
- **Bilan de Khatma** : suivi de progression par huitièmes/pages mémorisé localement (reprise automatique des anciennes préférences au premier chargement sur la même origine).
- **Chronologie de la Sîra** : contexte historique des révélations (`sira-chronology.json`).
- **Thèmes visuels** : clair, sépia et 3 palettes sombres, gestion RTL/LTR.

## PWA et mode hors-ligne

- Manifeste (`manifest.webmanifest`), icônes PNG/SVG et Service Worker (`sw.js`) mettant en cache l'ensemble des pages, données, polices et licences.

## Périmètre de l'édition publique

- **Inclus** : lectures Hafs et Warsh, polices automatiques, Tajwid Hafs, Tajwid Warsh bêta (désactivé par défaut), lecture facilitée, thèmes et frise, traductions FR/EN, Khatma, Sîra, PWA hors-ligne.
- **Exclu** : section Sunna / corpus de hadiths. Le dépôt ne contient pas ce corpus et `build.py` génère toujours le lecteur sans `sunnah.html` ni données de hadiths.
