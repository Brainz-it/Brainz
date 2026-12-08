# Brainz Forge — software factory IA gouvernée

> Nom de travail. Projet : lancer notre propre plateforme dans la lignée de Solario (gouvernance, audit) et de Blitzy (autonomie sur gros code existant), pour le mid-market européen.

| Dossier | Contenu |
|---|---|
| [`docs/product/01-analyse-concurrentielle.md`](docs/product/01-analyse-concurrentielle.md) | Analyse de Solario et de Blitzy, comparaison, enseignements |
| [`docs/product/02-vision-produit.md`](docs/product/02-vision-produit.md) | Positionnement, ICP, MVP, pricing, go-to-market, risques |
| [`docs/product/03-architecture.md`](docs/product/03-architecture.md) | Architecture technique, agents, modèle de données, sécurité |
| [`docs/product/04-roadmap.md`](docs/product/04-roadmap.md) | Plan sur 12 semaines, équipe, budget |
| [`docs/product/05-developpement-plateforme.md`](docs/product/05-developpement-plateforme.md) | Comment développer la plateforme : greenfield et brownfield, briques, sprints |
| [`docs/design/dossier-conception.html`](docs/design/dossier-conception.html) | **Dossier de conception v0.2 (référence)** : spec fonctionnelle, parcours, wireframes, design UI, architecture, harnais Claude Code et gouvernance, sécurité, conformité, exploitation, hébergement, économie, timeline |
| [`forge-core/`](forge-core/) | Prototype du moteur de gouvernance. Désormais maintenu dans `Brainz-it/brainz-core` (`packages/governance`) |
| `Brainz-it/brainz-core` (privé) | Code commun Security et Forge : plugin-sdk, schema, ai, agent, governance, runner |
| `Brainz-it/brainz-forge` (privé) | Produit Brainz Forge, avec `core/` intégré par git subtree |
| [`app/`](app/) | Console SaaS (template Open SaaS : Wasp, React, Stripe) |
| [`blog/`](blog/) | Site, documentation et blog (Astro) |

---

## Welcome to your new SaaS App! 🎉
<a href="https://www.producthunt.com/posts/open-saas?utm_source=badge-featured&utm_medium=badge&utm_souce=badge-open&#0045;saas" target="_blank"><img src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=436467&theme=light" alt="Open&#0032;SaaS - Open&#0045;source&#0032;&#0038;&#0032;100&#0037;&#0032;free&#0032;React&#0032;&#0038;&#0032;Node&#0046;js&#0032;SaaS&#0032;starter&#0033; | Product Hunt" style="width: 250px; height: 54px;" width="250" height="54" /></a>

https://github.com/wasp-lang/open-saas/assets/70215737/5ff289b1-12b9-4b46-aa90-a6a3122de93e

You've decided to build a SaaS app with the Open SaaS template. Great choice! 

This template is:

1. fully open-source
2. completely free to use and distribute
3. comes with a ton of features out of the box!
4. focused on free, open-source services, where possible

🧑‍💻 Check it out in action here: [OpenSaaS.sh](https://opensaas.sh)  
📚 Check out the Docs here: [Open SaaS Docs](https://docs.opensaas.sh)

## What's inside?

The template itself is built on top of some very powerful tools and frameworks, including:

- 🐝 [Wasp](https://wasp-lang.dev) - a full-stack React, NodeJS, Prisma framework with superpowers
- 🚀 [Astro](https://starlight.astro.build/) - Astro's lightweight "Starlight" template for documentation and blog
- 💸 [Stripe](https://stripe.com) - for products and payments
- 📈 [Plausible](https://plausible.io) or [Google](https://analytics.google.com/) Analytics
- 🤖 [OpenAI](https://openai.com) - OpenAI API integrated into the app or [Replicate](https://replicate.com/) (coming soon 👀)
- 📦 [AWS S3](https://aws.amazon.com/s3/) - for file uploads
- 📧 [SendGrid](https://sendgrid.com), [MailGun](https://mailgun.com), or SMTP - for email sending
- 💅 [TailwindCSS](https://tailwindcss.com) - for styling
- 🧑‍💼 [TailAdmin](https://tailadmin.com/) - admin dashboard & components for TailwindCSS

Because we're using Wasp as the full-stack framework, we can leverage a lot of its features to build our SaaS in record time, including:

- 🔐 [Full-stack Authentication](https://wasp-lang.dev/docs/auth/overview) - Email verified + social Auth in a few lines of code.
- ⛑ [End-to-end Type Safety](https://wasp-lang.dev/docs/data-model/operations/overview) - Type your backend functions and get inferred types on the front-end automatically, without the need to install or configure any third-party libraries. Oh, and type-safe Links, too!
- 🤖 [Jobs](https://wasp-lang.dev/docs/advanced/jobs) - Run cron jobs in the background or set up queues simply by defining a function in the config file.
- 🚀 [One-command Deploy](https://wasp-lang.dev/docs/advanced/deployment/overview) - Easily deploy via the CLI to [Fly.io](https://fly.io), or to other providers like [Railway](https://railway.app) and [Netlify](https://netlify.com).

You also get access to Wasp's diverse, helpful community if you get stuck or need help.
- 🤝 [Wasp Discord](https://discord.gg/aCamt5wCpS)


Note that we've tried to get as many of the core features of a SaaS app into this template as possible, but there still might be some missing features or functionality.

We could always use some help tying up loose ends, so consider [contributing](https://github.com/wasp-lang/open-saas/blob/main/CONTRIBUTING.md)!
