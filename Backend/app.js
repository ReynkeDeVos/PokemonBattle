import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { createRosterLoader } from './roster.js';

export function createApp(loadRoster = createRosterLoader()) {
  const app = express();
  app.use(cors());

  app.get('/pokemon', async (req, res) => {
    try {
      res.send(await loadRoster());
    } catch (err) {
      console.error(`PokéAPI is down: ${err.message}`);
      res.status(503).send({ error: 'The PokéAPI is down at the moment. Please try again later.' });
    }
  });

  return app;
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const PORT = process.env.PORT || 3000;
  createApp().listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}
