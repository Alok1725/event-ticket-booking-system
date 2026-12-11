// Local entry point: builds the real app and starts listening. Kept tiny and
// excluded from coverage; the building is done (and tested) in composeApp.
import { composeApp } from './compose.js';

const { app, port } = composeApp(process.env);

app.listen(port, () => {
  console.log(`API listening on http://localhost:${String(port)}`);
});
