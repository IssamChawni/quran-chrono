# القرآن المرتّب · Quran Chrono

**Lecteur du Coran en arabe, français et anglais.** Choisissez Hafs ou Warsh, puis parcourez les 480 huitièmes de l’ordre chronologique proposé ou les 604 pages du Mushaf. Le lecteur conserve les repères de navigation au changement de lecture.

[Installer](#demarrage) · [Contribuer](CONTRIBUTING.md) · [Sources et licences](THIRD_PARTY.md) · [MIT](LICENSE)

L’application est un site statique utilisable hors connexion après installation. Cette édition ne contient aucun corpus de hadiths. Elle inclut la lecture facilitée et thématique, le défilement, la recherche, les traductions, le contexte de la Sîra et le suivi de la Khatma. Les préférences et la progression sont enregistrées dans le navigateur.

**Warsh en bêta pour le Tajwid** — La coloration est automatique et désactivée par défaut. Elle doit encore faire l’objet d’une relecture spécialisée.

<a id="demarrage"></a>
## Démarrage

Depuis la racine du dépôt ou de votre fork, utilisez Python 3 et Node.js avec npm. Les versions de référence pour les contrôles automatisés sont Python 3.12 et Node.js 24.

```sh
npm ci
python3 build.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Ouvrez [le lecteur local](http://127.0.0.1:8000/) ou [le sommaire](http://127.0.0.1:8000/sommaire.html). Modifiez les sources, relancez la génération puis rechargez le site. Si une ancienne version persiste, vérifiez le cache du service worker.

**English quick start.** Fork or clone the repository, install Python and Node.js, then run the three commands above. The default build produces the static reader without Hadith collections. No account or API key is required. Contributions in English, French and Arabic are welcome.

## Où intervenir

| Dossier | Contenu |
| --- | --- |
| [builder/](builder/) | Assemblage des ressources, pages HTML et données de navigation |
| [src/reader/](src/reader/) | Lecture dynamique, recherche, menus et préférences |
| [src/styles/](src/styles/) | Styles, thèmes et impression |
| [src/locales/](src/locales/) | Libellés de l’interface |
| [source/](source/) | Textes, métadonnées, traductions, annotations et polices |
| [tests/](tests/) | Contrôles Python, tests JavaScript et scénarios Playwright |

Le [guide de contribution](CONTRIBUTING.md) décrit les contrôles à exécuter. Les demandes de fusion vers `main` sont vérifiées par [GitHub Actions](.github/workflows/ci.yml). Une correction de texte doit documenter sa référence, sa version et le verset concerné.

## Génération et hébergement

`npm ci` installe notamment esbuild. `python3 build.py`, `npm run build` et `make build` produisent la même édition dans `dist/`. Le générateur remplace ce répertoire lors de chaque génération. Pour obtenir une sortie séparée, utilisez `python3 build.py --out chemin-vers-un-dossier-dedie`.

La version publique est en ligne sur **[issamchawni.github.io/quran-chrono](https://issamchawni.github.io/quran-chrono/)**. Elle est régénérée et publiée par GitHub Pages à chaque push sur `main`, une fois `make check` réussi.

Un hébergeur statique peut servir le contenu de `dist/` en HTTPS. Conservez l’arborescence et les notices de licence. Seuls les fichiers générés sont nécessaires sur le serveur. Le dépôt contient les sources pour permettre aux contributeurs de reconstruire le site.

## Synchronisation de Warsh

Le texte et les correspondances proviennent de [Quranpedia.net](https://quranpedia.net), [mushaf n° 4](https://api.quranpedia.net/dumps/mushafs-4.json.gz), version 2026-12-12. Voir les [conditions de réutilisation](source/warsh/Quranpedia-LICENSE.md) et [corrections](https://quranpedia.net/api/v1/changes?since=2026-12-12). Le fichier TTF du [Complexe du roi Fahd](https://qurancomplex.gov.sa/fonts/warsh) est fourni dans sa version originale avec sa [licence](source/warsh/FONT-LICENSE.txt).

Les deux lectures partagent les mêmes 480 huitièmes et 604 pages du lecteur Hafs. Les ancres historiques restent valables. Lorsqu’un même emplacement contient le début d’un deuxième verset Warsh, le suffixe `-wN` permet de viser ce verset. La numérotation Warsh apparaît uniquement en fin de verset. Les traductions sont repérées selon Hafs. Les annotations de tajwid Hafs restent réservées à Hafs.

La table `source/warsh/synchronisation-hafs-warsh.json` utilise les numéros canoniques et les indices UTF-16 du texte source, début inclus et fin exclue. Les cinq versets Warsh qui franchissent une limite de page ou de huitième sont 4:44, 7:28, 20:86, 24:36 et 24:42. Une relecture qualifiée des 80 repères internes reste à effectuer avant diffusion. Le contrôle automatique vérifie la reconstruction intégrale du texte et la stabilité des emplacements. Lors d’une mise à jour, revoir la concordance et valider les empreintes dans `warsh_data.py` avant de reconstruire le site.

## Tajwid Warsh · bêta

Dans **Réglages → Lecture du Coran**, choisir **Warsh ʿan Nafiʿ** puis activer **Tajwid Warsh · bêta**. Ce réglage est désactivé par défaut. Le lecteur mémorise séparément le choix pour Hafs et pour Warsh. Le bouton apparaît lorsque le texte arabe est visible. La lecture facilitée et sa ponctuation éditoriale sont projetées sur Warsh à partir de l’édition standard Hafs (`warsh_editorial_insertions` / `data-warsh-ins`). Les renvois vers les hadiths conservent leur référence Hafs, indiquée dans la Hâshiya.

Les couleurs constituent une aide partielle et automatique. Une relecture par un spécialiste de Warsh reste nécessaire avant diffusion. Le calcul suppose un arrêt à la fin de chaque verset Warsh. Il ne couvre ni les liaisons entre versets, ni les basmalas d’ouverture non numérotées. Il ne précise pas la durée des allongements. Le guide ajoute une septième couleur pour le naql, le taqlīl, le tashīl et l’ibdāl.

[Quranic Phonemizer 3.0.5](https://pypi.org/project/quranic-phonemizer/3.0.5/) ([licence MIT](source/warsh/QUD-LICENSE.txt)) analyse les 6 214 versets dans leur numérotation Warsh. Le générateur compare la séquence complète de lettres de chaque verset après normalisation des différences d’encodage. Il reporte les positions sur le texte original, sans le modifier. Il retient les règles pour lesquelles il peut identifier une lettre support et donne priorité à une seule couleur en cas de superposition. Les compteurs de plages affichées et de règles filtrées sont conservés dans le fichier de données.

Le site utilise directement `source/warsh/tajweed.json`, y compris hors connexion. Pour régénérer uniquement ce fichier, dans un environnement Python 3.12 isolé, exécuter les commandes suivantes.

```bash
python -m pip install quranic-phonemizer==3.0.5 PyYAML==6.0.5
python prepare_warsh_tajweed.py
```

Si le résultat change, contrôler les différences avant de mettre à jour `TAJWEED_SHA256` dans `warsh_data.py`. La génération du site vérifie les empreintes des données, les bornes des plages et leur découpage aux repères Hafs. Les tests comparent les couleurs de chaque fragment au verset Warsh complet dans les deux ordres de lecture.

## Rendu du Tajwid

Sur ordinateur, les couleurs s’appuient sur CSS Custom Highlight pour préserver les liaisons entre les lettres arabes. Sur écran tactile ou sans cette fonction, le lecteur colore des segments de lettres liées. Le Tajwid Warsh reste disponible dans les réglages en tant que fonctionnalité bêta.

La traduction anglaise masque les repères de versets dans le texte affiché. Les références restent disponibles pour la navigation et la sélection.

En mode traduction seule, le lecteur présente une version unique, sans sélecteur Hafs/Warsh ni repères ou notes de référence dans le texte. Le choix de lecture arabe est conservé et rétabli au retour au texte arabe. Les notes restent accessibles en mode bilingue.

## Polices de lecture

Le choix de la lecture détermine la police. Hafs utilise **Scheherazade New**, en lecture classique et en lecture facilitée. Warsh utilise **KFGQPC Warsh V3**. Le lecteur conserve la taille du texte en passant de l’une à l’autre. Les anciens choix de police sont ignorés.

Les deux familles et leurs [licences](source/fonts/README.txt) sont incluses dans le site et mises en cache à l’installation. Le navigateur charge les polices depuis le site, y compris pour la recherche et l’impression.

## Licence

Le [code original est sous licence MIT](LICENSE). Consultez les [sources et conditions de réutilisation](THIRD_PARTY.md) des textes, données, traductions, polices et annotations avant de redistribuer un fork.

## Mise à jour du lecteur

Sur le même site et dans le même navigateur, Quran Chrono reprend au premier chargement les préférences et la progression antérieures. Les valeurs déjà enregistrées sous le nouveau nom restent prioritaires. Une autre origine web ou une autre identité d’application dispose de son propre stockage.

## Documentation

- [Spécifications produit](docs/PRODUCT.md)
- [Architecture technique](docs/ARCHITECTURE.md)
- [Backlog et priorités](docs/BACKLOG.md)
