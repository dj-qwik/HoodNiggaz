# Hood Niggaz

Every Hood Niggaz level in one game. Play solo against bots or online with up to ten people,
pick a single level, or run a tournament through all of them for the crown.

## Modes

- **Level select:** pick one level and play it.
- **Tournament:** every level back to back in a random order, always finishing on
  **Puff Puff Don't Pass**. Each level gives points by finishing place, and the most points at
  the end wins.

| Place | 1st | 2nd | 3rd | 4th | 5th | 6th | 7th | 8th | 9th–10th |
|---|---|---|---|---|---|---|---|---|---|
| Points | 10 | 8 | 6 | 5 | 4 | 3 | 2 | 1 | 0 |

Players tied for first (when the clock runs out with several still standing, or on equal scores) all get first-place points.
Bots keep the same names through a tournament, so they collect points too.

## Levels

| Level | File | Based on |
|---|---|---|
| Droppin' Bricks | `public/bricks.html` | Hood Niggaz (HexFall) |
| Eight Ball Grind | `public/grind.html` | Hood Niggas 2 |
| Sunday Drive-By | `public/driveby.html` | new: on-rails passenger-window shooter, highest score wins (built from `levels-src/driveby/`) |
| Black Friday | `public/blackfriday.html` | new: looting riot, cart physics and riot events, most money banked wins (built from `levels-src/blackfriday/`) |
| Puff Puff Don't Pass | `public/puff.html` | Hood Niggaz 3 |

## How it fits together

- `public/index.html` is the menu: title, room, level select, tournament, scoreboard and champion.
  It owns the online room (the Claude artifact's room feature, or the WebSocket at `/ws` on Render).
- Each level is its own page, loaded full-screen in a frame. The menu passes it its settings in the
  address (`#hn=...`): role, who is seated, everyone's names, the bot names, and the music setting.
- The level talks to the room **through the menu** (`makeBridgeRooms` in the level, `FRAME` in the menu),
  in a room of its own for each level played. The level host starts once everyone has loaded in,
  and reports the finishing order to the menu when the round ends (`result`), then again when its
  ending is over (`done`). The menu host scores it and moves everyone on.
- Opened on its own (no `#hn=`), a level page still works as a normal standalone game.

## Adding a level

1. Build the level as a normal standalone game (same template as the others).
2. Add the collection hooks to it. `tools/embed.py` shows the exact changes; they are small:
   - `EMB` settings from `#hn=`, `makeBridgeRooms()` used in place of the room when `EMB` is set,
     and `netEnter('embd', EMB.role)` once the room is ready;
   - `sid: EMB.sid` in the level's presence; hide the lobby with the `html.embed` CSS;
   - `embTick` (auto-start), `embNames` (names from the menu) and `embResult(order)` in `endRound`;
   - post `{ t: 'done' }` instead of going back to its own lobby.
3. Save it as `public/<id>.html`, put its songs in `public/music/` (unique file names) and its sounds in `public/sfx/`.
4. Add one line to `LEVELS` at the top of the menu script in `public/index.html`:
   `{ id, file, name, tag, blurb, c1, c2 }`. Add `last: true` to keep it at the end of every tournament.
5. Publish the artifact with the new files and push to this repo.

## Running it

- Render: New → Blueprint → this repo → Apply. `server.js` has no dependencies.
- Locally: `node server.js`, then open http://localhost:3000.
