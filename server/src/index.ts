// Vercel entry point. Vercel looks for an Express app default-exported from a
// few fixed paths; this is the only one of them in the project (see
// src/main.ts for local runs). Kept tiny and excluded from coverage: the
// building is done, and tested, in composeApp.
import type { Express } from 'express';
import { composeApp } from './compose.js';

const app: Express = composeApp(process.env).app;

export default app;
