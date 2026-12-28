# Root Winners

A small app that keeps track of who won your games of
[Root](https://ledergames.com), and with which faction.

- Record a win: the winner's name and the winning faction
- See every result, newest first, and edit or delete one
- Standings for players and for factions

It is an app for [AppFold](https://appfold.ai), which runs it and gives it its database.

## Running your own

The app only runs inside AppFold, so there is no local server. You can check and build it on your computer:

```bash
npm install
npm run typecheck
npm run build
```

To use it, make a new app in AppFold, copy these files into its repository and release it. The table it needs is in `migrations/001_init.sql`.

## Faction pictures

This repository has no Root artwork, because it belongs to Leder Games. Without pictures, each faction shows its initial.

If you have pictures you may use, add them to `art/factions/` as WebP files with these names: `marquise`, `eyrie`, `woodland`, `vagabond`, `riverfolk`, `cult`, `duchy`, `corvid`, `warlord`, `keepers`, `diaspora`, `council`, `knaves` (for example `eyrie.webp`). Git ignores them here, so they stay out of the repository.

## Where things are

| | |
|---|---|
| `components/Home.tsx` | the results list and the first screen |
| `components/ResultDrawer.tsx` | recording, editing and deleting a win |
| `components/Standings.tsx` | the standings |
| `components/factions.tsx` | the factions |
| `components/ui/` | interface parts, from AppFold and [shadcn/ui](https://ui.shadcn.com) (MIT) |

## Credits

This is an unofficial fan project, not made or endorsed by Leder Games. Root is a game by Leder Games, with art by Kyle Ferrin.

The fonts Almendra, DM Sans and Fraunces are under the SIL Open Font License; the licences are in `fonts/`.

## Licence

The code is under the [MIT licence](LICENSE). It does not cover the fonts, which have their own, or anything belonging to Leder Games.
