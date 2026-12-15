# Quran Chrono

## Portée

Cette édition publique génère un lecteur sans corpus de hadiths. Le point d’entrée est `build.py`. Les fichiers publiés sont issus de `dist/`, un répertoire généré et ignoré. Garder les modifications dans les sources, les tests et la documentation.

## Développement

- Lire `README.md`, `CONTRIBUTING.md` et les conditions propres aux ressources concernées dans `THIRD_PARTY.md`.
- Utiliser `npm ci` pour installer les outils JavaScript et `python3 build.py` pour construire l’application.
- Les modules Python de `builder/` rendent les pages statiques. Le lecteur sous `src/reader/` assure le rendu à la demande. Vérifier les deux chemins pour toute modification de texte ou de navigation.
- Mettre à jour les traductions avec les nouveaux libellés. Contrôler la disposition de droite à gauche et de gauche à droite.
- Tester avec `make lint`, `make test` et `make test-js`, puis avec `make test-e2e` après génération et installation de Chromium. Décrire les contrôles effectués et toute limite.

## Invariants

- Préserver les 114 sourates, 6 236 versets Hafs et 6 214 versets Warsh, ainsi que les 480 huitièmes et les 604 pages du Mushaf. Respecter la numérotation propre à chaque lecture.
- Conserver les textes originaux. Appliquer ponctuation et coloration séparément. Vérifier la provenance et le détail des écarts avant de mettre à jour des empreintes.
- Préserver la protection XML, la politique CSP, la mise en cache hors connexion et les mentions de licence.
- Maintenir la sélection automatique des polices, la lecture facilitée, la lecture thématique et l’activation facultative de la coloration expérimentale Warsh.
- Colorer le Tajwid avec CSS Custom Highlight sur ordinateur, et avec des segments de lettres liées sur écran tactile ou en l’absence de cette API, sans jamais couper la liaison des lettres arabes.
- Les repères de versets de la traduction anglaise restent masqués dans le texte affiché. Les références internes sont conservées.
- En mode traduction seule, masquer le choix de lecture et les références dans le texte. Conserver la préférence arabe pour le retour au mode arabe ou bilingue.

## Identité du lecteur

Afficher **القرآن المرتّب** dans les trois langues avec l’étoile dorée à droite. La marque reste en haut à droite dans toutes les langues. Conserver `quran-chrono` pour les paquets et nouveaux réglages. Le préfixe historique de `pwa_assets.py` sert uniquement à importer les préférences et à retirer les anciens caches.

## Documentation

- [Spécifications produit](docs/PRODUCT.md)
- [Architecture technique](docs/ARCHITECTURE.md)
- [Backlog et priorités](docs/BACKLOG.md)
