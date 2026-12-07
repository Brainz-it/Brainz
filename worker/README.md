# Brainz — worker de remédiation

Le **worker** est le moteur de la plateforme. Pour un dépôt donné, il :

1. **détecte** les projets Java, JavaScript/TypeScript et Python (monorepos compris) ;
2. **génère un SBOM** CycloneDX 1.6 par projet (cdxgen) ;
3. **scanne** les dépendances (osv-scanner : GitHub Advisories, PyPA, NVD…) ;
4. **analyse le code source** avec Claude (option `--sast`, outils en lecture seule) ;
5. **corrige** chaque problème sur sa propre branche :
   - **étage 1, déterministe et sans IA** : montée vers la plus petite version corrigée (même majeure si possible) ;
   - **étage 2, Claude** (Agent SDK) : montées majeures, adaptation du code, dépendances transitives complexes, failles SAST ;
6. **vérifie** : installation + build + tests, puis nouveau SBOM et nouveau scan. Un correctif non vérifié est jeté ;
7. **ouvre une PR brouillon** (GitHub / GitHub Enterprise) avec les CVE, ce qui a été fait, les vérifications et les points à relire.

La même image Docker sert en **SaaS**, en **hybride** (worker chez le client) et en **on-premise**.

## Langages et outils supportés

| Langage | Gestionnaires | Correction déterministe | Vérification |
|---|---|---|---|
| Java / Kotlin | Maven, Gradle (Groovy, Kotlin DSL, `libs.versions.toml`) | `<version>`, propriétés `${…}`, `<dependencyManagement>` pour les transitives ; notations Gradle compacte, map et catalogue | `mvn verify` / `./gradlew build` |
| JavaScript / TypeScript | npm, yarn, pnpm | contrainte dans `package.json` (préfixe conservé) ; `overrides` / `resolutions` / `pnpm.overrides` pour les transitives ; lockfile régénéré | install figé, `build`, `test` (ou `tsc --noEmit`) |
| Python | pip (`requirements*.txt`), Poetry, uv, Pipenv | `requirements*.txt`, `pyproject.toml` (PEP 621 et Poetry) ; lockfile régénéré | venv isolé ou outil du projet, `pytest` (ou contrôle de syntaxe) |

Ce que l'étage déterministe ne sait pas faire de façon sûre (transitives Gradle/Poetry/uv, montées qui cassent le build, absence de version corrigée) passe à Claude.

## Utilisation

```bash
npm ci && npm run build

# Dépôt local, sans rien pousser (corps de PR écrits dans brainz-out/)
node dist/cli.js --repo-dir ../mon-projet --dry-run

# Dépôt GitHub : clone, correctifs, PR brouillon, avec revue du code par Claude
GITHUB_TOKEN=… ANTHROPIC_API_KEY=… \
  node dist/cli.js --git-url https://github.com/acme/app.git --sast --min-severity HIGH --max-prs 5

# Mode isolé (sans IA) : SBOM, scan et corrections déterministes uniquement
node dist/cli.js --repo-dir ../mon-projet --no-ai
```

Avec Docker :

```bash
docker build -t brainz-worker .
docker run --rm -e GITHUB_TOKEN -e ANTHROPIC_API_KEY brainz-worker --git-url https://github.com/acme/app.git
```

**Fournisseur du modèle.** Clé API Anthropic (`ANTHROPIC_API_KEY`), ou modèle hébergé dans le cloud du client : `CLAUDE_CODE_USE_BEDROCK=1` (AWS) ou `CLAUDE_CODE_USE_VERTEX=1` (Google Cloud), avec les identifiants cloud habituels.

Sorties dans `--out` (défaut `brainz-out/`) : `sbom/*.cdx.json`, `report.json`, `report.md` et, en `--dry-run`, un fichier Markdown par PR.

## Sécurité

- Le dépôt client est traité comme **non fiable** : l'agent n'en charge aucun réglage (`settingSources: []`, donc pas de hooks ni de `.claude/settings.json` du client) et a pour consigne d'ignorer toute instruction trouvée dans le code.
- Outils de l'agent restreints : lecture/écriture de fichiers et **seulement** les binaires de build de l'écosystème (`npm`, `mvn`, `poetry`…). Pas de web, pas de `git`, pas de `curl`. Tout le reste est refusé (`permissionMode: "dontAsk"`).
- Budget maximal par agent (`--budget-usd`) et nombre maximal de PR par exécution (`--max-prs`).
- L'agent ne pousse jamais : c'est le worker qui committe, vérifie, puis pousse. Le token git passe par un en-tête HTTP, jamais par `.git/config`.
- Les PR sont des **brouillons** : la fusion reste humaine.
- Conteneur non root. En production, prévoir un conteneur jetable par job (gVisor/Firecracker) et un réseau limité aux registres de paquets et à l'API du modèle.

## Tests

```bash
npm test                                   # tests unitaires (éditeurs de manifestes, versions, scan, plan)
BRAINZ_E2E=1 npx vitest run test/e2e.test.ts   # bout en bout : vrai git + npm + pip + Maven (réseau requis)
```

Le test de bout en bout crée un dépôt avec un projet npm, un projet pip et un projet Maven vulnérables. Il fait tourner le pipeline sans IA et vérifie les branches, les commits, les lockfiles, les builds et les rapports. cdxgen et osv-scanner y sont remplacés par des stubs déterministes (`test/stubs/`).

## Reste à faire

- Étage Claude : à valider sur un corpus de vrais dépôts vulnérables (taux de PR vertes, coût moyen par correctif).
- Mode service : file de jobs (pg-boss) alimentée par la console Wasp et les webhooks GitHub App, au lieu de la CLI.
- GitLab / Azure DevOps / Bitbucket ; VEX ; suivi continu des SBOM (Dependency-Track).
