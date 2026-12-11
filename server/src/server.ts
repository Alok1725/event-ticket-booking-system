// Process entry point: builds the real app and starts listening. Kept tiny and
// excluded from coverage; all behaviour lives in createApp, which tests use.
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 3000);

createApp().listen(port, () => {
  console.log(`API listening on http://localhost:${String(port)}`);
});
