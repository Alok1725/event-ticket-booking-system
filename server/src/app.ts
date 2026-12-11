import express, { type Express } from 'express';

export function createApp(): Express {
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Registered after every route, so it only runs when nothing else matched.
  app.use((req, res) => {
    res.status(404).json({
      error: { code: 'ROUTE_NOT_FOUND', message: `Route ${req.method} ${req.path} not found` },
    });
  });

  return app;
}
