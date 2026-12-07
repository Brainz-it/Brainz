# Image du worker Brainz : la même image tourne en SaaS (chez nous) et chez le client (hybride / on-premise).
# Elle contient les chaînes d'outils Java, JS/TS et Python pour reproduire le build du client.
FROM eclipse-temurin:21-jdk-jammy

ARG NODE_MAJOR=22
ARG MAVEN_VERSION=3.9.9
ARG GRADLE_VERSION=8.14.3
# Version épinglée d'osv-scanner : à mettre à jour avec sa somme SHA-256 publiée.
ARG OSV_SCANNER_VERSION=2.2.4

ENV DEBIAN_FRONTEND=noninteractive \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    CDXGEN_NO_BANNER=true \
    PATH=/opt/maven/bin:/opt/gradle/bin:/root/.local/bin:$PATH

RUN apt-get update && apt-get install -y --no-install-recommends \
      git ca-certificates curl unzip python3 python3-venv python3-pip pipx \
  && curl -fsSL https://deb.nodesource.com/setup_${NODE_MAJOR}.x | bash - \
  && apt-get install -y --no-install-recommends nodejs \
  && rm -rf /var/lib/apt/lists/*

# Java : Maven et Gradle (les projets avec mvnw/gradlew utilisent leur propre wrapper)
RUN curl -fsSL https://archive.apache.org/dist/maven/maven-3/${MAVEN_VERSION}/binaries/apache-maven-${MAVEN_VERSION}-bin.tar.gz | tar -xz -C /opt \
  && mv /opt/apache-maven-${MAVEN_VERSION} /opt/maven \
  && curl -fsSL -o /tmp/gradle.zip https://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip \
  && unzip -q /tmp/gradle.zip -d /opt && mv /opt/gradle-${GRADLE_VERSION} /opt/gradle && rm /tmp/gradle.zip

# JS/TS : yarn et pnpm via corepack ; cdxgen pour les SBOM CycloneDX
RUN corepack enable && npm install -g @cyclonedx/cdxgen && npm cache clean --force

# Python : Poetry, uv, Pipenv
RUN pipx install poetry && pipx install uv && pipx install pipenv

# Scanner de vulnérabilités (base OSV : GitHub Advisories, PyPA, NVD…)
RUN curl -fsSL -o /usr/local/bin/osv-scanner \
      https://github.com/google/osv-scanner/releases/download/v${OSV_SCANNER_VERSION}/osv-scanner_linux_amd64 \
  && chmod +x /usr/local/bin/osv-scanner

WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --no-audit --no-fund
COPY src ./src
RUN npm run build && npm prune --omit=dev

# Utilisateur non root : le code du client et les builds tournent sans privilèges
RUN useradd -m -u 10001 brainz && mkdir -p /work && chown brainz /work
USER brainz
ENV PATH=/home/brainz/.local/bin:/root/.local/bin:$PATH
WORKDIR /work

ENTRYPOINT ["node", "/app/dist/cli.js"]
