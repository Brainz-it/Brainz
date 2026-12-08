# 01 — Analyse concurrentielle : Solario & Blitzy

> Sources : recherches web de décembre 2026 (pages solario.io indexées, presse, marketplaces).
> Les sites n'ont pas pu être lus directement depuis l'environnement de travail ; les chiffres marqués *(non vérifié)* sont à recouper sur les sites officiels.

## 1. Solario (Paris) — « Governed AI software factory »

**Promesse** : une usine logicielle IA *gouvernée* pour les grands comptes. On construit du neuf ou on transforme l'existant à partir d'une **intention validée** (Intent) ou du **code existant**. Des agents travaillent sous **points de contrôle humains**, avec une **piste d'audit complète**.

### Les trois parcours de transformation
| Parcours | Ce que ça fait |
|---|---|
| Build | Nouveau logiciel à partir d'une Intent signée par un Product Owner |
| Remediate | Corriger défauts, failles de sécurité et dette technique **sur place**, sans migrer l'application |
| Replace SaaS | Remplacer une application SaaS sous licence par du code que le client possède |

(Plus la modernisation et la transformation de systèmes existants.)

### Composants de la plateforme
- **Console** : interface web (pilotage, approbations, audit).
- **CLI** : usage développeur et CI.
- **Core** : moteur qui exécute le cycle de vie gouverné.
- **AI SDK** : accès aux modèles **approuvés** seulement (passerelle).
- **Artefact Store** : stocke tout ce qui est produit (specs, code, rapports, verdicts).
- **Governance Harness** : la pièce centrale. Il lie le *Project* avant l'exécution, contrôle **chaque transition d'état**, donne aux agents des outils et permissions **strictement bornés**, vérifie ce qu'ils produisent, exige une **autorité humaine responsable** là où le jugement ne se délègue pas, et enregistre chaque décision.

**Ce qui est journalisé** : exigences, décisions, configurations de modèles, runs, findings, réparations, approbations, verdicts.

### Déploiement
SaaS, dans le cloud du client, ou sur infrastructure privée avec calcul local et **modèles open-weight** (argument souveraineté, fort en Europe).

### Entreprise
1 à 10 personnes (Crunchbase). Présentée par des tiers comme une initiative commune avec WeScale (cabinet DevOps/cloud parisien), avec « huit agents de domaine » *(non vérifié)*.

### Faiblesse relevée par des analystes
Solario n'explique pas **comment** les garde-fous sont appliqués : est-ce une porte **déterministe** qui bloque le merge, ou un LLM qui note son propre travail ? → **C'est une ouverture pour nous.**

## 2. Blitzy (USA) — « Autonomous enterprise software development »

**Promesse** : développement logiciel autonome sur des bases de code d'entreprise énormes (jusqu'à 100 M de lignes revendiquées), « 5 à 10× plus rapide » *(chiffres du vendeur)*.

### Fonctionnement
1. **Ingestion** de tout le code dans un **knowledge graph** (Neo4j + index vectoriel) : architecture, dépendances, logique métier, vocabulaire du domaine.
2. **Living Technical Spec** : une spec vivante du système existant → **1re validation humaine**.
3. **Agent Action Plan** : plan propre à la tâche → **2e validation humaine** avant toute écriture de code.
4. **Exécution** par des essaims d'agents spécialisés (« des milliers » selon certaines sources).
5. **Validation** : compilation et tests dans des environnements isolés **avant** l'ouverture de la PR.
6. **PR + Project Guide** : la PR arrive avec un guide, les résultats de tests/QA et une vérification contre la spec. Produit annexe « PR Review » pour aider à relire le code IA.

### Business
- Levée de 200 M$ à 1,4 Md$ de valorisation (2026). SWE-Bench Pro : 66,5 % (presse).
- Prix entreprise : 250 k$/an (Microsoft Marketplace), paliers Core 500 k$ / Scale ~1 M$ / Transformation ~10 M$ *(non vérifié)*.
- Tarification **à la ligne** : rétro-ingénierie ~0,10 $/ligne, l'écriture coûte environ 2× la lecture *(analyse tierce)*.
- **Produit d'appel gratuit** : Sandbox / « Reverse Engineer » (rétro-ingénierie de 100 k à 1 M de lignes, jusqu'à 25 k lignes générées et testées, détection de vulnérabilités).
- Contrats de 36 à 48 mois.

## 3. Comparaison

| Axe | Solario | Blitzy | Opportunité pour nous |
|---|---|---|---|
| Angle | Gouvernance, audit, souveraineté | Échelle, autonomie, vitesse | Gouvernance **prouvable** + accessible au mid-market |
| Contexte code | Peu documenté | Knowledge graph Neo4j | Graphe de code open source (tree-sitter + Postgres/pgvector) |
| Contrôle humain | Intent signée + checkpoints | 2 validations (spec, plan) | Portes configurables par politique, signatures |
| Preuve | Audit trail | Project Guide + tests | **Journal chaîné par hash** + portes déterministes vérifiables |
| Déploiement | SaaS / VPC / on-prem + open-weight | SaaS entreprise | Pareil que Solario dès le jour 1 (BYO model) |
| Prix | Non public | 250 k$ à 10 M$/an | 1 à 5 k€/mois, entrée en self-service |
| Cible | Grands comptes FR/EU | Fortune 500 | ESN, éditeurs, ETI et DSI européennes |

## 4. Enseignements clés
1. **Le produit n'est pas l'agent, c'est le harnais.** Les deux leaders vendent du *contrôle* : spec → plan → approbation → exécution vérifiée → preuve. Les modèles sont une commodité.
2. **Le point d'entrée gagnant, c'est la lecture du code** (rétro-ingénierie / documentation / audit), pas l'écriture : moins risqué, valeur immédiate, et ça construit le contexte qui sert ensuite à écrire.
3. **La preuve est le livrable vendu aux RSSI et aux auditeurs** : qui a approuvé quoi, avec quel modèle, quels tests ont tourné.
4. **Le trou du marché** : entre Copilot/Claude Code (outils individuels, pas de gouvernance) et Blitzy/Solario (projets à 6 ou 7 chiffres). Le mid-market européen n'est pas servi.
