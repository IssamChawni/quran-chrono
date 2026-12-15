# Contribuer à Quran Chrono

Les contributions en français, en arabe et en anglais sont les bienvenues. Pour un premier changement, choisissez un problème reproductible, une amélioration d’accessibilité ou une précision de documentation.

## Proposer une modification

1. Créez un fork avec le bouton **Fork** sur GitHub. Clonez votre fork et placez-vous à sa racine.
2. Créez une branche dédiée avec `git switch -c fix/lecture-mobile`, par exemple.
3. Suivez le [guide de démarrage](README.md#demarrage) et reproduisez le problème. Ajoutez un test qui échoue avant la correction lorsque c’est possible.
4. Faites une modification ciblée. Le dossier `dist/` est régénéré. Ne le joignez pas à la demande de fusion.
5. Exécutez les contrôles ci-dessous. Poussez votre branche sur votre fork et ouvrez une demande de fusion vers `main`. Décrivez le résultat et les contrôles que vous avez réellement effectués.

## Contrôles locaux

Avec Python 3, Node.js, npm et Make installés, utilisez un environnement Python isolé pour les outils de développement.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements-dev.txt
npm ci
npx playwright install chromium
make check
```

| Commande | Fonction |
| --- | --- |
| `make build` | Produit l’édition sans hadiths dans `dist/`. |
| `make lint` | Contrôle Python avec Ruff et JavaScript et CSS avec Biome. |
| `make test` | Génère une édition temporaire et vérifie les données et le lecteur. |
| `make test-js` | Teste les fonctions JavaScript dans Node.js. |
| `make test-e2e` | Teste le site déjà généré avec Chromium sur le port local 4173. |

Pour une modification visuelle, vérifier les deux sens de lecture, les interfaces mobile et ordinateur, les thèmes clair et sombre, le zoom et la navigation au clavier. Vérifier également l’affichage après changement de lecture, en mode pages et en défilement. Les scénarios Playwright bloquent le service worker. Vérifiez le mode hors connexion séparément après une première installation.

## Intégrité du texte

- Préservez les fichiers d’origine, les signes et les numérotations propres à Hafs et à Warsh. Les couches de présentation, la ponctuation et la coloration sont séparées du texte de référence.
- Pour toute anomalie, indiquez la lecture, la sourate, le numéro du verset, la page, le mode d’affichage et une source vérifiable. Une capture partielle suffit.
- Pour actualiser un corpus, documentez sa provenance, sa version, les différences et la licence. Examinez les changements avant de modifier des empreintes. Ne contournez pas un test d’intégrité.
- La coloration du Tajwid Warsh est expérimentale. Fournissez des exemples précis et distinguez les observations automatiques des validations par une personne qualifiée.

## Réutilisation

Le code original est publié sous [licence MIT](LICENSE). En proposant du code original, veillez à pouvoir le fournir sous cette licence. Les ressources externes conservent leurs [conditions propres](THIRD_PARTY.md). Signalez leur origine et conservez leurs notices.
