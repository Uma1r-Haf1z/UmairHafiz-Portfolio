# Umair Hafiz: portfolio

A walk through a 3D pavilion. Scrolling moves you from an overcast plaza, through a sunlit hall, to a gallery at night. A small blue bug shows the way.

Built with React, TypeScript, three.js and Vite.

## Start it

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev
```

`npm run build` checks the types and writes the finished site to `dist/`.

## Change the content

All text is in `src/content/`:

| File | Contents |
|---|---|
| `site.ts` | Name, headline, about, contact, links |
| `skills.ts` | Skill groups |
| `journey.ts` | Education and experience |
| `work.ts` | Projects, their credits and flow diagrams |
| `notes.ts` | Articles |

The 3D panels, the project pages and the printable résumé all read from these files.

## How it is built

| Folder | Contents |
|---|---|
| `src/lib/` | Building layout, scroll engine, sound |
| `src/scene/environment/` | Plaza, letters, hall, sky, floor, light |
| `src/scene/characters/` | The bug and the cartoon of Umair. `node src/scene/characters/bake/bake.mjs` rebuilds their meshes |
| `src/scene/exhibits/` | Skill clusters, banners, project screens, posters |
| `src/ui/` | Everything drawn in HTML |

The scene measures how long each frame takes and adjusts its sharpness in small steps, so it stays smooth on slower devices. If 3D is unavailable, the page still works as a normal site. Animation is reduced when the system asks for it.

## Deploy

Import the repository in [Vercel](https://vercel.com/new). It detects Vite, so there is nothing to configure.

## Credits

The idea of a portfolio as a walk through a pavilion is inspired by [krupowies.com](https://krupowies.com). The code, models and artwork here are original. Fonts are Sora and DM Mono, both under the SIL Open Font License. Projects based on other people's work name their authors on their own pages.
