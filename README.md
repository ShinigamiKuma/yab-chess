# YAB Chess: Crown Run

Open [index.html](index.html) in Edge or another modern browser. It runs offline with no install, except for online play. This folder is separate from the earlier builds in `Chess` and `Chess-Claude`, and nothing here changes them. To go back, open the old one. To remove this version, delete this folder.

## Modes

- **Crown Run.** Ten original opponents across four arenas, each with a portrait, a voice and a way of playing. Beating one unlocks the next. Bosses unlock piece sets. Wins are graded S, A, B or C.
- **Dojo Trials.** Twenty puzzles in four belts, starting with mate in 1 and ending with mate in 3. The original Royal Fork is Trial 6. A wrong move explains itself.
- **Quick Match.** Four sparring levels plus every opponent you have beaten, either side, optional clock.
- **Play a Friend.** Online on two devices with an invite link, or on one screen.
- **Chaos Mode.** The reflex duels from the earlier build, available in Quick Match and one-screen games.
- **Fight Cam concepts.** Three animated previews of a fighting-game style for captures. They are not in matches yet.

**How to play** on the title screen explains every mode and piece.

## How it works

Captures, checks and forks build a combo, a score and **hype**. In the Crown Run, hype pays for **Insight** (shows a strong move) and **Rewind** (takes back a turn). Both are free in Quick Match but lower the final score. None of this changes the rules of chess.

Matches save after every move, so **Continue** picks up where you left off. Progress lives in this browser only.

Settings include music, effects, calm effects (no shake, slow motion or flashes) and a flat 2D board. The flat board is used automatically if the browser has no WebGL 2. Calm effects start on when the system asks for reduced motion.

## Put it online with GitHub Pages

1. On github.com, choose **New repository**. Name it `yab-chess`, choose **Public**, and create it.
2. Choose **uploading an existing file** and drag in every file from this folder. Commit.
3. Open **Settings**, then **Pages**. Under **Branch**, choose `main` and `/ (root)`, then **Save**.
4. After a minute or two the game is at `https://YOUR-NAME.github.io/yab-chess/`.

To play online, open that address, choose **Play a Friend**, make a game and send the link.

The two browsers connect directly to each other. The free public PeerJS service introduces them, and the PeerJS library loads from jsDelivr only when someone plays online. There are no accounts, names or chat. A direct connection means each browser can learn the other's internet address, so share links only with people you know.

## Files

| File | Job |
|---|---|
| `rules.js` | Chess rules, unchanged from the earlier build |
| `engine.js` | The computer players, run in a worker so the picture never freezes |
| `cast.js`, `trials.js` | Opponents, portraits, dialogue and puzzles |
| `voxels.js`, `scene.js` | 3D models and arenas, built from code, and the renderer |
| `online.js` | Connects two browsers for online play |
| `concepts.js` | The Fight Cam previews |
| `audio.js` | Music and effects, synthesized in the browser |
| `game.js` | Menus, match flow, scoring, saves |
| `arena.js`, `chaos.js`, `clash-art.js`, `relay.js` | Sprites and duels, unchanged from the earlier build |

## Checks

Run `node benchmark.mjs` with Node 22 or newer and Microsoft Edge. It compares the engine with the rules, proves every trial has exactly one winning first move, then plays the real game in seven headless windows with mouse, touch and keyboard. It takes under a minute. Online play is checked against a stand-in friend, so it needs no internet.

The Chess Academy is not part of this version. It still runs from the `Chess` folder.
