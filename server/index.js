// Vercel entry point. Vercel's Express support picks the first of app, index,
// server, src/app, src/index, src/server (.js before .ts) that mentions
// 'express'; this is the only such file in the project. src/main.ts is the
// local entry.
//
// Plain JavaScript on purpose: it loads the app that `npm run build` (tsc,
// which Vercel runs first) compiled into dist/. Vercel then compiles no
// TypeScript itself. Its own type-check resolves imports without the
// ESM/CommonJS mode and fails on dual packages such as helmet.
import process from 'node:process';
import { composeApp } from './dist/src/compose.js';

/** @type {import('express').Express} */
const app = composeApp(process.env).app;

export default app;
