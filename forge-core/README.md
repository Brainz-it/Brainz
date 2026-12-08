# forge-core

> **Déplacé.** Ce prototype est maintenu dans `Brainz-it/brainz-core`, sous `packages/governance` (`@brainz/governance`), avec son historique. Cette copie reste pour référence du dossier de conception et n'évolue plus.

Le harnais de gouvernance de Brainz Forge : `CONTEXT → INTENT → SPEC → PLAN → EXECUTE → VERIFY ⇄ REPAIR → (ESCALATED) → REVIEW → DELIVERED`, avec `REJECTED` et `ABORTED` comme sorties.

- **Qui agit** : les rôles viennent d'un annuaire côté serveur ; les agents ne changent jamais l'état ; les transitions automatiques sont réservées à la plateforme ; abandon, rejet et révision exigent un rôle et un motif.
- **Signatures** : liées au hash de l'artefact (un artefact remplacé fait tomber la signature) ; une personne ne signe pas deux rôles dans une même porte ; le signataire de l'Intent ne signe pas la revue ; nombre minimal de signataires distincts à la livraison.
- **Artefacts** : chaque type n'est attachable que dans sa phase et par son producteur ; le diff vient uniquement de la sandbox (`computeDiff`, calculé avec git), jamais d'une déclaration de l'agent.
- **Portes** : périmètre du plan (chemins normalisés, fichiers protégés), secrets, tests supprimés ou désactivés, caractérisation (JS, Java, Python, C#, Go), commandes réelles (`commandGate` + `runCommand`). Une porte qui plante échoue fermée.
- **Réparation et escalade** : budget de réparation, puis escalade au tech lead.
- **Politique figée** : copie gelée et hashée à la création du run ; liste blanche des modèles appliquée.
- **Journal** : chaîné SHA-256, lisible seulement en copie, tête signée Ed25519 (`seal`) ; la vérification avec l'ancre détecte troncature et réécriture.
- **forge-guard** (`src/guard.ts`) : la commande appelée par les hooks de Claude Code (PreToolUse : code 0 autorise, code 2 bloque ; PostToolUse : journalise). Modèle de settings gérés : `templates/claude-managed-settings.json`.

```bash
npm ci
npm run check             # typecheck + tous les tests
npm run test:unit         # moteur, portes, journal, guard, régressions de la revue
npm run test:integration  # vrai repo git, vrais tests, guard lancé comme par Claude Code
npm run demo
```

Node 22.18 ou plus (exécution native de TypeScript).
