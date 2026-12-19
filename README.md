# Crumbspire Kingdom RPG

A mobile-first 2.5D cookie RPG built with React, TypeScript, and Vite.

## One-time source import

The GitHub Pages workflow is configured. Upload the supplied `crumbspire-source.tar.gz` file to the repository root. On that push, GitHub Actions will expand the source files into the repository, install dependencies, build the production site, and deploy it to GitHub Pages.

## Run locally after import

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

After a successful deployment, the site will be available at:

https://lucinexon.github.io/arlaive/

The Vite configuration uses a relative asset base so the game works from the GitHub Pages project subpath.
