# 04 — Roadmap et plan d'exécution

> **Note de travail.** Le document de référence pour le périmètre, la gouvernance, l'architecture et le planning est le dossier de conception v0.2 (`docs/design/dossier-conception.html`). En cas d'écart, le dossier fait foi.

## Phase 0 — Fondations (semaines 1 à 2)
- [x] Analyse concurrentielle, vision, architecture (ce dossier)
- [x] `forge-core` : machine à états du cycle de vie, politique, Harness, journal chaîné, tests
- [ ] Choisir le nom et la marque, réserver le domaine
- [ ] Recruter 3 design partners (lettres d'intention)

## Phase 1 — « Understand » / Scan gratuit (semaines 3 à 6)
- [ ] GitHub App : installation, clone, webhooks
- [ ] Indexeur tree-sitter (TS, Java, Python, C#) vers Postgres/pgvector
- [ ] Agent Cartographe : spec vivante en Markdown et JSON
- [ ] Console : projet, run, affichage de la spec, validation humaine
- [ ] Export du rapport de risques (le produit d'appel)

## Phase 2 — « Remediate » (semaines 7 à 10)
- [ ] Ingestion des findings (Dependabot, Snyk, Semgrep, SonarQube)
- [ ] Agents Planificateur, Développeur et Réparateur avec écriture limitée au périmètre
- [ ] Sandbox Runner et portes : build, tests, lint, Semgrep, gitleaks, périmètre du diff
- [ ] Ouverture de la PR avec le dossier de preuve en pièce jointe
- [ ] File d'approbations et signatures

## Phase 3 — Bêta payante (semaines 11 à 12)
- [ ] Billing Stripe (déjà dans le template), plafonds et usage
- [ ] Export d'audit PDF/JSON, vérification du journal par un outil tiers
- [ ] Image Docker et Helm pour l'auto-hébergement, passerelle vLLM

## Après le MVP
- Workflow « Build » depuis une Intent (connecteurs Jira/Linear)
- SSO SAML/SCIM, RBAC fin, multi-repo
- Workflow « Replace SaaS »
- Programme partenaires ESN, marketplaces AWS et Azure

## Équipe minimale
- 1 fondateur produit/business (toi)
- 2 ingénieurs full-stack/infra (TypeScript, conteneurs)
- 1 ingénieur IA/agents (évaluation, prompts, outillage)
- Budget LLM du MVP : environ 2 à 5 k€/mois

## Budget indicatif sur 6 mois
| Poste | Montant |
|---|---|
| Équipe (3 personnes) | ~180 k€ |
| Infra et LLM | ~30 k€ |
| Juridique, marque, sécurité | ~20 k€ |
| **Total** | **~230 k€** (pre-seed, BPI, French Tech) |
