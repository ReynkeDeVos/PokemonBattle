# PokeBattler

A Pokémon battle game where you pick your fighter, spam the attack button, and hope RNG is on your side.

## Live Site

**[Play PokeBattler](https://pokebattler.netlify.app/)**

_Note: The backend is hosted on Render's free tier, so the first load might take ~30 seconds while Pikachu wakes up the server._

## Video Showcase

![Video Showcase](./Frontend/src/assets/videos/pokebattle.avif)

## Tech Stack

**Frontend:** React 19, React Router 8, Tailwind CSS 4, DaisyUI 5, Vite 8  
**Backend:** Node.js, Express 5  
**Deployed:** Netlify (frontend) + Render (backend)

## Running Locally

```sh
# Backend
cd Backend
pnpm install
pnpm dev

# Frontend
cd Frontend
pnpm install
pnpm dev
```

The frontend talks to the deployed backend by default. To use your local one, start it with `VITE_API_URL=http://localhost:3000 pnpm dev`.

## Project Structure

```txt
Backend/
├── app.js             # Express server + /pokemon, /pokemon/random, /pokemon/:id, /types routes
└── roster.js          # PokéAPI GraphQL loader, sprite URLs, filter/pagination + cache

Frontend/src/
├── pages/             # Login, Arena, Battle, Pokedex
├── components/        # Stadium screen, Pokemon card + retro UI bits
├── App.jsx            # Routes + active fighter matchup state
├── api.js             # Backend HTTP client
├── matchup.js         # Player vs opponent matchup state transitions
└── battle.js          # Pure battle turn, damage, and log state machine
```
