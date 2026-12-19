# Crumbspire Kingdom

A mobile-first 2.5D cookie RPG built with React, TypeScript, and Vite.

## Run locally

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

## GitHub Pages deployment

This repository includes a GitHub Actions workflow at `.github/workflows/deploy.yml`.

1. Push the project to the `main` branch of `Lucinexon/arlaive`.
2. In the repository, open **Settings → Pages** and select **GitHub Actions** as the build and deployment source.
3. The workflow installs dependencies, runs the Vite production build, and deploys `dist/` whenever `main` is updated. It can also be started manually from **Actions**.

After the first successful deployment, the project site URL should be:

`https://lucinexon.github.io/arlaive/`

The Vite configuration uses a relative asset base (`./`) so the app can load from a project-site subpath.
