# Chunk 01 — Scaffold

Build only the empty app shell. The seeded board starts in chunk 02.

## Prerequisites

Node.js 22 is installed. The `docs/` folder stays as it is.

## Steps

1. Create the Vite React TypeScript app in `web/`. Leave `strict` on.
2. Add a root `package.json` that starts both processes. Use Express 4, `tsx`, and `concurrently`. `npm run dev` runs the API and Vite. `npm test` runs Vitest. `npm run build` builds `web`.
3. Install Zustand in `web`. It is used next chunk.
4. Serve `GET /api/health` as `{ ok: true }` from `server/index.ts` on port 3001.
5. Proxy `/api` from Vite to `http://localhost:3001`.
6. Show an `h1` of `Task board` and the health result. No task data yet.

Add a root `tsconfig.json` with `strict` for the `server` folder, and a root `vitest.config.ts` that looks in `web/src/**/*.test.ts` and `server/**/*.test.ts`. Ignore `node_modules/` and build output.

## Check

`npm run dev` shows the heading, and `http://localhost:3001/api/health` returns `{ ok: true }`.

## Stop

Stop after that check. Do not add the store or the board routes yet.
