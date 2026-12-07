import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { PROBLEM_JSON_CONTENT_TYPE, problemDetails, problemDetailsHandler } from 'hono-problem-details';
import { createRosterLoader } from './roster.js';

export function createApp(loadRoster = createRosterLoader()) {
  const app = new Hono();
  app.use('*', cors());

  app.onError(
    problemDetailsHandler({
      autoInstance: true,
      onUnhandledError: (err) => console.error(err),
    }),
  );

  app.notFound((c) => {
    const err = problemDetails({ status: 404, detail: 'Route not found', instance: c.req.path });
    return c.json(err.problemDetails, 404, { 'Content-Type': PROBLEM_JSON_CONTENT_TYPE });
  });

  const withRoster = (handler) => async (c) => {
    let roster;
    try {
      roster = await loadRoster();
    } catch (err) {
      console.error(`PokéAPI is down: ${err.message}`);
      throw problemDetails({ status: 503, detail: 'The PokéAPI is down at the moment. Please try again later.' });
    }
    return handler(c, roster);
  };

  app.get(
    '/pokemon',
    withRoster((c, roster) => c.json(roster.search(c.req.query()))),
  );

  app.get(
    '/pokemon/random',
    withRoster((c, roster) => c.json(roster.random())),
  );

  app.get(
    '/pokemon/:id',
    withRoster((c, roster) => {
      const id = c.req.param('id');
      if (!/^\d+$/.test(id)) throw problemDetails({ status: 400, detail: 'Invalid Pokémon id' });
      const pokemon = roster.byId(Number(id));
      if (!pokemon) throw problemDetails({ status: 404, detail: 'Pokémon not found' });
      return c.json(pokemon);
    }),
  );

  app.get(
    '/types',
    withRoster((c, roster) => c.json({ types: roster.types })),
  );

  return app;
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  serve({ fetch: createApp().fetch, port }, (info) => {
    console.log(`Server is running on port ${info.port}`);
  });
}
