# Sunayana Yakkala — Portfolio (local dev notes)

This repository contains a Vite + React portfolio.

Local development

1. Install dependencies:

```bash
npm install
```

2. Start dev server:

```bash
npm run dev
```

Build for production

```bash
npm run build
```

Deployment

This project is compatible with Vercel or any static host that serves the Vite build output. If you add static files that must be served at the site root (for example verification files), place them in the `public/` folder so they are included in the deployed output.

Auto-sync from GitHub

- Tag any repo you want shown in the portfolio with the `portfolio` topic.
- The GitHub Action in `.github/workflows/sync-github-projects.yml` fetches matching public repos and updates `src/data/projects.generated.ts`.
- Vercel then rebuilds this portfolio automatically because `npm run build` already includes prerendering.

Tech stack

- Vite
- React
- TypeScript
- Tailwind CSS

# ./tailwind-plus folder:

The `tailwind-plus` folder contains Tailwind components and themes used as inspiration for the project. Do not remove it unless you intend to.
