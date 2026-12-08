# 05 — Développer la plateforme : greenfield et brownfield

> **Note de travail.** Le document de référence pour le périmètre, la gouvernance, l'architecture et le planning est le dossier de conception v0.2 (`docs/design/dossier-conception.html`). En cas d'écart, le dossier fait foi.

## 1. Un seul moteur, deux points d'entrée

Greenfield et brownfield partagent **le même cycle gouverné** (`forge-core`). La seule différence : un projet brownfield doit d'abord **comprendre l'existant** avant qu'on accepte une demande de changement.

```
GREENFIELD                               BROWNFIELD
                                         CONTEXT  ← ingestion du repo, graphe de code,
                                            │       spec vivante validée par l'architecte
INTENT  ← besoin signé par le PO         INTENT  ← ticket, CVE, migration, dette
SPEC    ← archi + stack (golden path)    SPEC    ← spec de changement + analyse d'impact
PLAN    ← squelette + features           PLAN    ← fichiers autorisés (périmètre strict)
EXECUTE ← écrit partout dans le repo     EXECUTE ← écrit seulement dans le périmètre
VERIFY  ← build, tests, lint, SAST       VERIFY  ← + non-régression + tests de caractérisation
REVIEW  ← tech lead                      REVIEW  ← tech lead + sécurité
DELIVERED (nouveau repo + dossier)       DELIVERED (PR + dossier de preuve)
```

C'est déjà codé et testé : `new Run(id, defaultPolicy('brownfield'), { mode: 'brownfield' })` (voir `forge-core/src/policies.ts` et `test/modes.test.ts`).

| | Greenfield | Brownfield |
|---|---|---|
| Risque principal | Mauvaises fondations | Casser ce qui marche |
| Entrée | Intent du PO | Repo existant, puis ticket, CVE ou migration |
| Contexte pour les agents | Spec et templates « golden path » | **Graphe de code** et spec vivante |
| Périmètre d'écriture | Tout le nouveau repo | Fichiers listés dans le plan approuvé |
| Portes en plus | Conformité au template, IaC | Suite de tests existante, tests de caractérisation, diff minimal |
| Approbations | PO, puis architecte, puis tech lead | Architecte (contexte), PO, architecte et tech lead, puis tech lead et sécurité |
| Livrable | Repo neuf, CI, infra, doc | Petites PR successives |

## 2. Les briques à construire

### Briques communes
1. **Forge Core** (fait) : cycle de vie, harness, portes, journal d'audit.
2. **Orchestrateur d'agents** : exécute une étape avec un agent dont les outils sont bornés. Claude Agent SDK ou boucle d'outils maison, file Temporal ou BullMQ.
3. **Sandbox Runner** : conteneur éphémère par run, sans réseau sauf le registre de paquets, qui exécute build, tests et portes (`commandGate`).
4. **Model Gateway** : seuls les modèles autorisés par la politique, budget par run, journalisation de la config de modèle utilisée.
5. **Intégration Git** : GitHub App (puis GitLab) pour cloner, créer une branche, ouvrir une PR et poster le statut des portes.
6. **Console** (`app/`) : projets, runs, file d'approbations, vue du journal, export du dossier de preuve.

### Spécifique greenfield
- **Catalogue de golden paths** : templates approuvés par stack (ex. Next.js + Postgres, Spring Boot, FastAPI) avec CI, Dockerfile, IaC, conventions. L'agent ne choisit pas une stack au hasard : l'architecte choisit un template dans la SPEC.
- **Générateur de spec** : Intent → exigences, modèle de données, API, découpage en lots.
- **Agent de scaffolding** : instancie le template, puis les features **lot par lot** (un run par lot, et non un run géant).

### Spécifique brownfield (le plus dur, et la vraie valeur)
- **Indexeur** : tree-sitter (TS, Java, C#, Python, puis COBOL plus tard), extraction des symboles, appels, imports et endpoints, stockés dans Postgres avec pgvector.
- **Agent Cartographe** : produit la spec vivante (modules, flux, dépendances, zones à risque, couverture de tests). C'est aussi le **Scan gratuit** vendu en entrée.
- **Analyse d'impact** : à partir de l'Intent, interroge le graphe et sort la liste des fichiers touchés. Elle devient `allowedPaths` dans le PLAN.
- **Tests de caractérisation** : si un fichier à modifier n'est pas couvert, l'agent écrit d'abord un test qui fige le comportement actuel, puis il modifie (`characterizationGate`).
- **Connecteurs de findings** : Dependabot, Snyk, Semgrep, SonarQube, Jira. Chaque finding devient une Intent de remédiation.

## 3. Ordre de construction (brownfield d'abord)

On commence par le **brownfield** : c'est là qu'est l'argent (dette, CVE, migrations) et c'est la porte d'entrée commerciale (le Scan). Le greenfield réutilise ensuite 80 % des briques.

| Sprint (2 sem.) | Livrable | Démo de fin de sprint |
|---|---|---|
| S1 | Monorepo, Forge Core persistant (Postgres), API REST, GitHub App | Créer un projet depuis un repo GitHub |
| S2 | Indexeur tree-sitter (TS + Java), graphe en base | Requêter « qui appelle `login()` ? » |
| S3 | Agent Cartographe, état CONTEXT dans la console, validation | **Scan** : spec vivante d'un vrai repo |
| S4 | Sandbox Runner et portes (build, tests, Semgrep, gitleaks) | Une porte rouge bloque la transition |
| S5 | Agents Planificateur, Développeur et Réparateur, analyse d'impact | Correction d'une CVE de bout en bout, PR ouverte |
| S6 | Tests de caractérisation, dossier de preuve, export | **Bêta brownfield** chez le 1er design partner |
| S7 | Golden paths (2 templates), générateur de spec | Intent → repo neuf qui compile et a sa CI |
| S8 | Lots de features, déploiement preview | **Bêta greenfield** : petite app livrée en 1 jour |

## 4. Structure cible du repo
```
app/                 Console (Wasp)              ← existe
forge-core/          Moteur gouverné             ← existe
services/
  orchestrator/      Exécution des agents, files
  indexer/           tree-sitter → Postgres/pgvector
  runner/            Sandbox, portes
  gateway/           Model gateway
packages/
  cli/               `forge init | scan | run | approve | export`
  golden-paths/      Templates greenfield
docs/product/        Ce dossier
```

## 5. Comment on travaille (méthode)
1. **Dogfooding** dès le S5 : la plateforme développe ses propres tickets. C'est le meilleur test et la meilleure démo.
2. **Banc d'évaluation** maintenu dès le S2 : 20 à 30 tâches réelles (CVE, bugs, petites features) sur 5 repos open source, rejouées à chaque changement de prompt ou de modèle. On suit le taux de PR acceptables, le coût et la durée.
3. **Design partners** : un appel par semaine, et chaque sprint finit sur leur code réel.
4. **Règle d'or** : aucune fonctionnalité d'agent sans sa porte déterministe correspondante.

## 6. Équipe pour démarrer
- **Toi** : produit, design partners, vente.
- **Dev 1 (backend/infra)** : Core, Runner, Git, déploiement.
- **Dev 2 (IA/agents)** : orchestrateur, prompts, banc d'évaluation.
- **Dev 3 (full-stack, à partir du S3)** : console et CLI.
- Possible aussi avec une ESN partenaire (modèle WeScale × Solario) : elle apporte les clients et les cas réels, tu apportes le produit.
