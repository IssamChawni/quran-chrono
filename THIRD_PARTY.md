# Sources et conditions de réutilisation

La [licence MIT](LICENSE) couvre le code original de Quran Chrono. Les textes, données, polices, traductions et autres ressources de tiers conservent leurs conditions propres. Les références ci-dessous indiquent les versions incluses dans cette édition. Vérifier les mises à jour auprès des éditeurs avant de redistribuer un fork.

## Texte coranique et correspondances

- **[Tanzil Project](https://tanzil.net/)** fournit les textes Simple et Uthmani 1.1, le texte Simple 1.0.2 utilisé dans le fichier chronologique et les métadonnées. Les mentions figurent dans les fichiers XML sous `source/`. Conserver les textes à l’identique, les mentions et le lien vers Tanzil. Consulter les [conditions de Tanzil](https://tanzil.net/docs/Text_License).
- **[Quranpedia.net](https://quranpedia.net)**, mushaf nº 4, version **2026-12-12**, fournit le texte Warsh et ses correspondances. La table de synchronisation les projette sur les repères de navigation du lecteur. Conserver la référence et la version du jeu de données. Lire la [notice fournie](source/warsh/Quranpedia-LICENSE.md).
- Les informations éditoriales et les données de navigation sont distinctes des textes de référence. Les contributions à ces fichiers doivent documenter leurs sources.

## Traductions

Les fichiers CSV sont issus de [QuranEnc.com](https://quranenc.com/en/home). Le site affiche la provenance et la version de chaque traduction.

| Langue | Traduction et éditeur | Version incluse |
| --- | --- | --- |
| Français | [Rachid Maach](https://quranenc.com/fr/browse/french_rashid), Rowad Translation Center | 1.0.3 |
| Anglais | [Saheeh International](https://quranenc.com/en/browse/english_saheeh), Noor International Center | 1.1.2 |

Suivre les conditions de republication de QuranEnc. Préserver le texte et les informations du document, citer la source, l’éditeur et la version, signaler les erreurs à la source, suivre les mises à jour et éviter les publicités inappropriées.

## Tajwid

- Quranpedia fournit les annotations et les règles sous CC BY 4.0. Les données sont adaptées en plages de coloration. Consulter les notices des [annotations](source/tajweed-annotations-LICENSE.txt) et des [règles](source/tajweed-rules-LICENSE.txt).
- Le calcul expérimental pour Warsh exploite Quranic Phonemizer 3.0.5 de QUD³. La [licence du projet](source/warsh/QUD-LICENSE.txt) est conservée. Le résultat automatique ne constitue pas une validation savante.

## Polices

- [Scheherazade New](source/fonts/README.txt), SIL Global, version 4.500, est fournie sous [SIL Open Font License 1.1](source/fonts/ScheherazadeNew-OFL.txt).
- KFGQPC Warsh V3 est fournie avec la [licence du Complexe du roi Fahd](source/warsh/FONT-LICENSE.txt). Distribuer le fichier original avec sa notice et respecter les restrictions de modification et de vente.

## Outils

Les dépendances npm et les outils Python conservent leurs licences respectives. Les versions des dépendances JavaScript sont enregistrées dans [package-lock.json](package-lock.json).
