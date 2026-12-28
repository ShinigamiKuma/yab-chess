# YAB Chess: Crown Run

Open [index.html](index.html) in Edge or another modern browser. It runs offline with no install, except for online play. This folder is separate from the earlier builds in `Chess` and `Chess-Claude`, and nothing here changes them. To go back, open the old one. To remove this version, delete this folder.

## Modes

- **Crown Run.** Ten original opponents across four arenas, each with a portrait, a voice and a way of playing. Beating one unlocks the next. Bosses unlock piece sets. Wins are graded S, A, B or C.
- **Dojo Trials.** Twenty puzzles in four belts, starting with mate in 1 and ending with mate in 3. The original Royal Fork is Trial 6. A wrong move explains itself.
- **Quick Match.** Four sparring levels plus every opponent you have beaten, either side, optional clock.
- **Play a Friend.** Online on two devices with an invite link, or on one screen.
- **Chaos Mode.** Mixes reflex duels in with the fights, in Quick Match and one-screen games.
- **Fight Training.** Practice the capture fights and replay the two cutscenes.

**How to play** on the title screen explains every mode and piece.

## Fight Cam

A capture cuts to a brawl between the two pieces. Both sides get the same row of arrows and shapes, and whoever enters it first lands that piece's super move. The row is 3 symbols long for a pawn and 6 for a queen. A wrong press costs a moment. The capture always stands: a defender who wins the fight earns the crowd points, then leaves the board anyway. A promotion and a checkmate get their own scenes.

Press the buttons on screen, or use the arrow keys with I, J, K and L. Two people on one keyboard use W, A, S, D with T, F, G, H for White, and the arrows with I, J, K, L for Black. Game controllers work too. Online, each device times its own race and the faster time wins, so a slow connection is not a disadvantage. The host's setting decides how often fights happen online.

**Settings** offers every capture, skip pawns, or off. Trials never have fights.

## Views

- **2D.** A flat, quiet board. Used automatically if the browser has no WebGL 2.
- **3D.** Blocky arcade pieces that lean toward you, the easiest 3D view to read.
- **Deluxe 3D.** Sculpted, reflective pieces, a marble board, a lower moving camera and bigger fire. Needs the most graphics power, and lowers its resolution by itself on slow devices.

## How it works

Captures, checks and forks build a combo, a score and **hype**. In the Crown Run, hype pays for **Insight** (shows a strong move) and **Rewind** (takes back a turn). Both are free in Quick Match but lower the final score. None of this changes the rules of chess.

Matches save after every move, so **Continue** picks up where you left off. Progress lives in this browser only.

Settings also include music, effects and calm effects (no shake, slow motion or flashes). Calm effects start on when the system asks for reduced motion.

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
| `sculpt.js` | The Deluxe 3D pieces |
| `fight.js`, `fighters.js` | The capture fights: the race, and the drawing |
| `audio.js` | Music and effects, synthesized in the browser |
| `game.js` | Menus, match flow, scoring, saves |
| `arena.js`, `chaos.js`, `clash-art.js`, `relay.js` | Sprites and duels from the earlier build |

## Checks

Run `node benchmark.mjs` with Node 22 or newer and Microsoft Edge. It compares the engine with the rules, proves every trial has exactly one winning first move, then plays the real game in eight headless windows with mouse, touch and keyboard. It takes under a minute. Online play is checked against a stand-in friend, so it needs no internet.

The Chess Academy is not part of this version. It still runs from the `Chess` folder.
