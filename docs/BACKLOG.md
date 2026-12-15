# Backlog — Quran Chrono

Suivi des tâches restantes et priorités connues. Les contributions sont bienvenues : voir [`CONTRIBUTING.md`](../CONTRIBUTING.md).

## Haute priorité (avant diffusion large de Warsh)

- [ ] **Relecture qualifiée des 80 repères internes Warsh** : valider manuellement les 80 correspondances internes de `source/warsh/synchronisation-hafs-warsh.json` (le contrôle automatique vérifie déjà la reconstruction intégrale du texte et les 5 versets franchissant une limite de page/huitième : 4:44, 7:28, 20:86, 24:36, 24:42).
- [ ] **Relecture qualifiée du Tajwid Warsh (bêta)** : faire relire par un spécialiste Warsh les annotations générées par `quranic-phonemizer` (`source/warsh/tajweed.json`), notamment les limites actuelles (arrêt supposé en fin de verset, pas de liaisons inter-versets ni de durée des allongements) avant de retirer le statut bêta.

## Performance et architecture

- [ ] **Phase 4 — Lazy-loading des données Warsh** : différer le chargement des données Warsh au changement de Riwaya afin de réduire le poids initial du lecteur en mode Hafs par défaut, tout en conservant le fonctionnement hors-ligne via `sw.js`.

## Évolutions envisagées

- [ ] **Suivi des mises à jour Quranpedia** : surveiller les corrections publiées sur `quranpedia.net/api/v1/changes?since=2026-12-12`, revoir la concordance et mettre à jour les empreintes SHA-256 dans `warsh_data.py` après validation.
- [ ] **Application desktop** : empaqueter la distribution statique dans une application de bureau (Tauri v2, en cours).
