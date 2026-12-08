# 02 — Vision produit : notre « Solario »

> **Note de travail.** Le document de référence pour le périmètre, la gouvernance, l'architecture et le planning est le dossier de conception v0.2 (`docs/design/dossier-conception.html`). En cas d'écart, le dossier fait foi.

*Nom de travail : **Brainz Forge**. À remplacer par la marque définitive. Ne pas reprendre les noms ni l'identité visuelle de Solario ou de Blitzy.*

## 1. Positionnement
> **La software factory IA gouvernée et prouvable, pour les équipes qui doivent rendre des comptes.**
> Chaque ligne livrée par un agent arrive avec sa spec signée, son plan approuvé, ses tests et une preuve d'audit infalsifiable.

Différenciation face à Solario : **gouvernance déterministe et vérifiable** (les portes sont du code et des politiques, pas un LLM qui se note lui-même), un **prix accessible** et une entrée en **self-service**.
Différenciation face à Blitzy : **souveraineté européenne** (on-prem, modèles open-weight, RGPD, AI Act) et un **ticket d'entrée 50× plus bas**.

## 2. Clients cibles (ICP)
1. **ESN et cabinets de conseil** (WeScale, Theodo, Octo, etc.) : ils vendent de la modernisation et veulent industrialiser leur delivery. C'est le canal n° 1 : ils revendent et déploient.
2. **Éditeurs SaaS B2B (50 à 500 devs)** : dette technique, mises à jour de frameworks, remédiation de CVE.
3. **DSI d'ETI et grands comptes régulés** (banque, assurance, santé, secteur public) : souveraineté et audit obligatoires.

### Personas
| Persona | Douleur | Ce qu'il achète |
|---|---|---|
| CTO / VP Eng | Backlog de dette et de migrations infini | Débit × productivité |
| Product Owner | Spec perdue entre le métier et le code | Intent signée et traçable |
| RSSI / Compliance | « Qui a écrit ce code ? Avec quel modèle ? » | Journal d'audit, politiques |
| Tech lead | Relire des PR IA géantes | PR petites, avec spec, plan et tests |

## 3. Jobs-to-be-done (par ordre de lancement)
1. **Comprendre** un code existant → spec vivante, cartographie, risques (produit d'appel).
2. **Remédier** : CVE, dette, montée de version de framework, sans migrer.
3. **Construire** : nouvelle fonctionnalité à partir d'une Intent signée.
4. **Remplacer** : un SaaS sous licence par du code possédé (plus tard).

## 4. Le cycle de vie gouverné (cœur du produit)
```
INTENT ──signée PO──▶ SPEC ──validée archi──▶ PLAN ──approuvé──▶ EXECUTE
   ▲                                                           │
   └──────── REPAIR ◀── échec ── VERIFY (portes déterministes) ◀┘
                                  │ succès
                                  ▼
                       REVIEW humaine ──▶ DELIVER (PR + dossier de preuve)
```
- Chaque flèche est une **transition contrôlée** par le Harness : politique + rôle + preuve requise.
- **VERIFY** = portes **déterministes** : build, tests, lint, SAST (Semgrep), secrets (gitleaks), licences, couverture, diff minimal, respect du périmètre de fichiers autorisés. Un LLM-juge peut *compléter* ces portes, jamais les *remplacer*.
- Tout événement est ajouté à un **journal chaîné par hash** (et signé), exportable pour l'auditeur.

## 5. MVP (12 semaines) — périmètre strict
**Dedans**
- Connexion GitHub/GitLab (GitHub App), ingestion d'un repo (≤ 500 k lignes).
- **Spec vivante** générée : architecture, modules, dépendances, risques → validation humaine.
- Workflow **Remediate** : à partir d'une liste de CVE/findings ou d'un ticket → plan → exécution en sandbox → portes → PR.
- Console : projets, runs, file d'approbations, journal d'audit, export PDF/JSON du dossier de preuve.
- CLI `forge` (init, run, approve, verify, export).
- Modèles : Claude via API par défaut, plus une passerelle compatible OpenAI pour vLLM/open-weight.
- Mono-tenant SaaS, puis image Docker/Helm pour l'auto-hébergement.

**Dehors (v2+)** : replace-SaaS, multi-repo à 10 M+ lignes, SSO SAML/SCIM, marketplace d'agents.

## 6. Métriques
- **North Star** : *PR mergées sans retouche majeure par semaine et par client*.
- Taux de merge des PR agents (objectif > 60 % au MVP), temps intent → PR, % de runs passant les portes du premier coup, coût LLM par PR mergée, temps de revue humaine par PR.

## 7. Modèle économique
| Offre | Prix indicatif | Contenu |
|---|---|---|
| **Scan** (gratuit) | 0 € | Spec vivante et rapport de risques sur 1 repo ≤ 100 k lignes |
| **Team** | 1 500 €/mois | 5 repos, Remediate et Build, SaaS, crédits LLM inclus jusqu'à un plafond |
| **Business** | 5 000 €/mois | Repos illimités, politiques sur mesure, export d'audit, VPC |
| **Sovereign** | à partir de 60 k€/an | On-prem, open-weight, support, SLA |
| **Partenaire ESN** | Revenue share 20 à 30 % | Licence de delivery multi-clients |

Plus une consommation au-delà des plafonds (par run ou par lignes analysées), sur le modèle de la lecture et de l'écriture chez Blitzy.

## 8. Go-to-market
1. **Mois 0 à 3** : 3 design partners (1 ESN, 1 éditeur SaaS, 1 compte régulé). Scan gratuit comme porte d'entrée.
2. **Mois 3 à 6** : contenu « preuve » (étude de cas avec chiffres : CVE corrigées, heures économisées), articles d'expertise sur la gouvernance de l'IA et l'AI Act.
3. **Mois 6 à 12** : programme partenaires ESN, présence sur les marketplaces AWS et Azure, certification SecNumCloud ou hébergement souverain.

## 9. Risques et parades
| Risque | Parade |
|---|---|
| Qualité du code agent | Portes déterministes, petites PR, boucle de réparation bornée |
| Coût LLM | Cache de prompts, routage modèle (petit modèle pour la lecture), budgets par run |
| Sécurité (agent qui exécute du code) | Sandbox éphémère sans réseau par défaut, secrets jamais exposés, allowlist d'outils |
| Les gros acteurs (GitHub, Anthropic) | Verticale gouvernance, souveraineté, on-prem, canal ESN |
| Cycles de vente longs | Self-service et Scan gratuit, puis canal ESN |
