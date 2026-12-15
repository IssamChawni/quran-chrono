# Architecture technique — Quran Chrono

Site 100 % statique et PWA hors-ligne généré par Python 3 et bundlé par `esbuild` (Node.js). Zéro dépendance externe au runtime.

## Pipeline de build

```text
source/ (XML Tanzil, JSON Warsh/Tajwid/thèmes/Sîra, CSV traductions, polices)
  + src/ (reader/, sunnah.js, locales/, styles/)
      │
      ▼
build.py ──▶ builder/ (validation, chunks JSON, templates HTML, CSP, PWA)
                 │
                 ├──▶ esbuild (bundle + minification JS/CSS avec i18n/config injectés)
                 ▼
            dist/ (remplacement atomique, permissions 0755)
```

- **Point d'entrée** : `build.py` (`--reading-script`, `--out` ; `--no-hadith` est conservé pour compatibilité, l'édition publique excluant toujours les hadiths).
- **Sorties générées dans `dist/`** : 480 pages statiques (`pages/1..480.html`), vue continue (`scroll.html`), 60 tranches JSON par hizb (`data/`), tranches traductions FR/EN, index de recherche (`data/search.<hash>.json`), frise (`assets/timeline.<hash>.json`), assets hashés, `manifest.webmanifest`, icônes, licences et `sw.js`.

## Carte des modules

| Emplacement | Rôle |
| --- | --- |
| `builder/` (modules < 400 L) | `config.py`, `security.py`, `sources.py`, `verses.py`, `indexes.py`, `chunks.py`, `assets.py`, `templates.py`, `templates_shell.py`, `templates_reader.py`, `templates_pages.py`, `site.py`. |
| Modules données racine | `quran_data.py` (anti-XXE, SHA-256), `warsh_data.py` (Warsh + Tajwid Warsh, SHA-256 épinglés), `reading_presentation.py` (lecture facilitée), `translations_data.py`, `export_sira_chronology.py`, `hadiths_data.py` (chargement facultatif du corpus de hadiths, absent de ce dépôt), `pwa_assets.py`. |
| Scripts de préparation | `prepare_tajweed.py`, `prepare_warsh_tajweed.py`, `enrich_reading_punctuation.py` (génèrent/enrichissent les données dans `source/`). |
| `src/reader/` (29 modules ES ≤ 400 L) | Client lecteur (état, i18n, traductions, Hâshiya, Tajwid, éditorial, Riwaya, scroll virtualisé, Mushaf, Khatma, recherche, PWA, sommaire). |
| `src/sunnah.js` | Page `sunnah.html` (Tresse du Temps + filtres hadiths), non générée dans l'édition publique. |
| `src/locales/{fr,en,ar}.json` | Dictionnaires i18n injectés au build dans `reader.js` et `sunnah.js`. |
| `src/styles/` (18 modules CSS ≤ 400 L) | Couches CSS `@layer base, layout, components, modes, utilities;`, thèmes, responsive et impression. |

## Décisions techniques clés

1. **Intégrité des sources et sécurité** :
   - Validation XML anti-XXE (`parse_xml_safely`), rejet des URL non `https://`, empreintes SHA-256 épinglées dans `warsh_data.py`.
   - **CSP stricte** : empreinte `sha256` sur le script `prepaint`, aucun `unsafe-inline`, aucun attribut `style="..."` inline dans le HTML généré.
2. **Tajwid sans casser la ligature arabe** :
   - Utilisation de la **CSS Custom Highlight API** sur des plages texte sans découper les nœuds DOM. Sur écran tactile ou sans cette API, repli par segments de lettres liées (`src/reader/tajweed-fallback.js`).
3. **Double rendu Python / JS** :
   - Le rendu des versets, de la couche éditoriale et de Warsh existe à la fois dans `builder/` (pages statiques) et dans `src/reader/` (défilement continu, Mushaf, bascule Warsh). Toute évolution du rendu doit maintenir la parité des deux côtés.
4. **Remplacement atomique de `dist/`** :
   - Construction dans un répertoire temporaire puis bascule atomique vers `dist/` (`0755`) pour éviter tout état partiel.
5. **Stratégie de tests** :
   - **Python (`make test`)** : suites `unittest` hermétiques via `tests/_build_fixture.py` (construisent le site dans des dossiers temporaires, vérifient aussi la parité i18n/config).
   - **JS (`make test-js`)** : tests unitaires via `node --test` (`tests/js/reader.test.mjs`).
   - **E2E (`make test-e2e`)** : Playwright sur `dist/` servi localement (`tests/e2e/reader.spec.js`).
   - **Qualité (`make lint`)** : `ruff` (Python) et `biome` (JS/CSS), outils dev-only.
