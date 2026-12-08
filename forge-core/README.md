# forge-core

Le moteur du cycle de vie gouverné : `INTENT → SPEC → PLAN → EXECUTE → VERIFY ⇄ REPAIR → REVIEW → DELIVERED`.

- **Machine à états** : seules les transitions légales sont acceptées.
- **Governance Harness** : artefacts obligatoires, approbations humaines par rôle, séparation des rôles, les agents ne peuvent pas approuver, budget de réparation limité.
- **Portes déterministes** : périmètre du diff (le plan approuvé borne les fichiers modifiables), détection de secrets, et un adaptateur `commandGate` pour build, tests et SAST.
- **Deux modes** : `greenfield` (démarre à INTENT) et `brownfield` (démarre à CONTEXT, où la spec vivante de l'existant doit être validée), avec des politiques par défaut (`defaultPolicy(mode)`) et une porte de caractérisation.
- **Ledger** : journal d'audit chaîné en SHA-256 ; toute modification après coup est détectée.

```bash
npm test       # 11 tests, aucune dépendance (Node >= 22.18)
npm run demo   # un run complet avec un échec de porte puis une réparation
```
