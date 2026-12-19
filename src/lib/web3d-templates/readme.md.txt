# __TITLE__ — 3D Web Presentation

Interactive 16:9 3D academic web presentation (React 19 + Three.js),
generated with **JH SlideCraft**. All 3D scenes are procedural — no
external model files — and the app is offline-ready as a PWA.

## Run locally

```bash
npm install
npm run dev
```

## Deploy to Vercel

```bash
npx vercel --prod
```

Or import this folder in the Vercel dashboard — `vercel.json` is already
configured (Vite framework, SPA rewrites, asset caching, service-worker
headers). To deploy from GitHub: push this folder to a repository and
connect it in Vercel; every push redeploys automatically.

## Edit the content

Open `src/data.ts` — course info, presenters and slide content live there
as one typed object. Scenes are chosen per slide (`hero`, `layers`,
`orbit`, `field`, `wave`).
