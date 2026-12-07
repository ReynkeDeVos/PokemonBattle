import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { createRosterLoader } from './roster.js';

export function createApp(loadRoster = createRosterLoader()) {
  const app = express();
  app.use(cors());

  const withRoster = (handler) => async (req, res) => {
    let roster;
    try {
      roster = await loadRoster();
    } catch (err) {
      console.error(`PokéAPI is down: ${err.message}`);
      return res.status(503).send({ error: 'The PokéAPI is down at the moment. Please try again later.' });
    }
    handler(req, res, roster);
  };

  app.get(
    '/pokemon',
    withRoster((req, res, roster) => {
      res.send(roster.search(req.query));
    }),
  );

  app.get(
    '/pokemon/random',
    withRoster((req, res, roster) => {
      res.send(roster.random());
    }),
  );

  app.get(
    '/pokemon/:id',
    withRoster((req, res, roster) => {
      if (!/^\d+$/.test(req.params.id)) return res.status(400).send({ error: 'Invalid Pokémon id' });
      const pokemon = roster.byId(Number(req.params.id));
      if (!pokemon) return res.status(404).send({ error: 'Pokémon not found' });
      res.send(pokemon);
    }),
  );

  app.get(
    '/types',
    withRoster((req, res, roster) => {
      res.send({ types: roster.types });
    }),
  );

  return app;
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const PORT = process.env.PORT || 3000;
  createApp().listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}
