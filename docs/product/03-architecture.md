# 03 — Architecture technique

> **Note de travail.** Le document de référence pour le périmètre, la gouvernance, l'architecture et le planning est le dossier de conception v0.2 (`docs/design/dossier-conception.html`). En cas d'écart, le dossier fait foi.

## Vue d'ensemble
```
┌──────────── Console (Wasp/React, ./app) ────────────┐   ┌── CLI `forge` ──┐
│ projets · approbations · audit · billing (Stripe)   │   │ init/run/approve│
└───────────────┬─────────────────────────────────────┘   └───────┬─────────┘
                │ API (REST + webhooks)                            │
┌───────────────▼──────────────────────────────────────────────────▼─────────┐
│                         Forge Core (./forge-core)                          │
│  Lifecycle state machine ── Governance Harness (politiques, rôles, portes) │
│  Audit Ledger (journal chaîné SHA-256, signé)  ·  Orchestrateur d'agents   │
└──────┬───────────────┬───────────────────┬───────────────────┬────────────┘
       │               │                   │                   │
┌──────▼─────┐ ┌───────▼────────┐ ┌────────▼────────┐ ┌────────▼─────────┐
│ Code Graph │ │ Model Gateway  │ │ Sandbox Runner  │ │ Artefact Store   │
│ tree-sitter│ │ Claude API,    │ │ conteneurs      │ │ S3/MinIO + PG    │
│ + PG/      │ │ vLLM, budgets, │ │ éphémères sans  │ │ specs, plans,    │
│ pgvector   │ │ allowlist      │ │ réseau, gates   │ │ diffs, rapports  │
└────────────┘ └────────────────┘ └─────────────────┘ └──────────────────┘
       ▲
  GitHub/GitLab App (clone, PR, checks)
```

## Composants
| Composant | Rôle | Stack proposée |
|---|---|---|
| **Console** | UI web, auth, multi-tenant, billing | Template Open SaaS déjà présent dans `./app` (Wasp, React, Prisma, Stripe) |
| **Forge Core** | Machine à états du cycle de vie, Harness, Ledger | TypeScript (Node 22), voir `./forge-core` |
| **Orchestrateur d'agents** | Agents de lecture, de planification, de code et de réparation | Claude Agent SDK ou boucle d'outils maison, file BullMQ/Temporal |
| **Code Graph** | Indexation : symboles, appels, dépendances, embeddings | tree-sitter + Postgres + pgvector (Neo4j en option, comme Blitzy) |
| **Model Gateway** | Seuls les modèles approuvés, budgets, journalisation des configs | Proxy compatible API Anthropic et OpenAI, LiteLLM possible |
| **Sandbox Runner** | Exécute build, tests et portes de façon isolée | Docker/Firecracker/gVisor, sans réseau par défaut |
| **Artefact Store** | Specs, plans, diffs, rapports, dossiers de preuve | S3/MinIO, métadonnées en Postgres |

## Agents (rôles bornés)
| Agent | Outils autorisés | Sortie |
|---|---|---|
| Cartographe | lecture du repo, requêtes au graphe | Spec vivante |
| Planificateur | lecture, spec | Plan d'action (fichiers touchés, étapes, tests attendus) |
| Développeur | écriture **limitée aux fichiers du plan**, exécution en sandbox | Diff |
| Réparateur | idem, avec le rapport d'échec des portes | Diff corrigé (N tentatives max) |
| Relecteur (optionnel) | lecture du diff et de la spec | Commentaires, jamais un verdict bloquant seul |

## Modèle de données (simplifié)
- `Project(id, org, repo, policyId)`
- `Run(id, projectId, kind: understand|remediate|build, state)`
- `Artefact(id, runId, type: intent|spec|plan|diff|report|evidence, uri, sha256)`
- `Approval(id, runId, transition, actorId, role, signature, at)`
- `LedgerEntry(seq, runId, type, payload, prevHash, hash)`
- `Policy(id, requiredApprovals{transition→roles}, gates[], maxRepairAttempts, allowedModels[], pathAllowlist[])`

## Principes de sécurité
1. **Déterministe d'abord** : une porte en échec bloque, quelle que soit l'opinion d'un LLM.
2. **Moindre privilège** : chaque agent n'a que ses outils, et l'écriture est limitée au périmètre du plan approuvé.
3. **Séparation des rôles** : l'auteur d'une Intent ne peut pas approuver seul sa propre livraison (configurable).
4. **Preuve infalsifiable** : journal chaîné par hash, ancrage périodique (signature, horodatage RFC 3161).
5. **Données client** : mode zero-retention, BYO-model, on-prem possible.
