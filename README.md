# YAB Chess: Crown Run

Open [index.html](index.html) in Edge or another modern browser. It runs offline with no install, except for online play. On the website, **Download** on the main menu gets you a copy. This is a test version: expect some bugs.

Contact: YAB Collective, contact_YABCollective@proton.me

## Thanks

To the makers of [pixelfx](https://github.com/patch-gg/pixelfx), Patch, Hugo Duprez and rehan-remade, whose pixel effects inspired ours.

## Modes

- **Crown Run.** Ten original opponents across four arenas, each with a portrait, a voice and a way of playing. Beating one unlocks the next. Bosses unlock piece sets. Wins are graded S, A, B or C.
- **Crown Quest.** A real-time side-scrolling adventure. Your knight fights through World 1: three stages, a chest locked by a mate in 2, and a boss. Stages give XP and gear. Gear never changes a chess match.
- **Story: Crown World.** A 3D world with waves of rivals, levels up to 25, gear in grades from D to SS, a skill tree, typed combos and two star sign bosses: Sagittarius, and an early look at Taurus, the last boss. Name, coins and save are shared with chess.
- **Dojo Trials.** Twenty puzzles in four belts, starting with mate in 1 and ending with mate in 3. The original Royal Fork is Trial 6. A wrong move explains itself.
- **Quick Match.** Four sparring levels plus every opponent you have beaten, either side, optional clock.
- **Play a Friend.** Online on two devices with an invite link, or on one screen.
- **Chaos Mode.** Mixes reflex duels in with the fights, in Quick Match and one-screen games.
- **Fight Training.** Practice the capture fights and replay the two cutscenes.

**How to play** on the title screen explains every mode and piece.

## Fight Cam

A capture cuts to two stone pieces that crack open, and the fighters inside brawl. Both sides get the same row of arrows and shapes, and whoever enters it first lands that piece's super move. Combos start at 3 to 5 symbols and grow with the opponent, up to 8 to 10 against the last boss. Between two people they grow as the match goes on. A wrong press costs a moment, and the third one breaks the combo and hands over the fight. The capture always stands: a defender who wins the fight earns the crowd points, then leaves the board anyway. A promotion and a checkmate get their own scenes.

Press the buttons on screen, or play the keyboard like a controller: W, A, S, D with the left hand and the arrow keys with the right. The combo shows the exact keys to press. **Settings** can change all eight keys, and Crown Quest uses the same ones. Two people on one keyboard use W, A, S, D with T, F, G, H for White, and the arrows with I, J, K, L for Black. Game controllers work too. Online, each device times its own race and the faster time wins, so a slow connection is not a disadvantage. The host's setting decides how often fights happen online.

**Settings** offers every capture, skip pawns, or off. Trials never have fights.

## Crown Quest

Touch: slide the pad on the left to move, then HIT, JUMP and three skills on the right. Keyboard: A and D move, W or Space jumps, Left arrow hits, the other arrows use skills, P pauses. Game controllers work too.

Damage is Attack × 100 ÷ (100 + Defense). A boss drops a common item 60% of the time, uncommon 28%, epic 10% and a Crown Relic 2%. Luck raises the relic chance, and the 40th boss without a relic always drops one. A second copy of an item makes it 10% stronger, up to level 5. `loot.js` holds every number.

## Crown World controls

W A S D walk, Space jumps, Enter or Shift rolls. Arrows: left is the sword, up lifts, down blocks, right is Checkmate when the golden bar is full. 1, 2 and 3 are powers, Tab opens the hero, ? shows the keys, Escape goes back. Combos are directions, then a hit. On a phone, everything is on the screen. A beaten boss falls to his knees: finish him with Checkmate. They say taunting him is worth the risk.

## Your player

Everyone starts with a random character and a made-up nickname. **Your player** on the title screen changes both. The character is your portrait, stands at the ringside in capture fights and is what a friend sees online. It is saved in this browser only. **Save my game** locks a player with a nickname and a password, and makes a save file to carry to another device. Nobody can bring back a forgotten password.

Some nicknames are reserved. Each has a lock in `reserved.js` that opens with its owner's code, which is not in these files. Online, the owner's browser signs a fresh challenge, so a changed copy of the game cannot use the name. Other nicknames are not unique: two people can pick the same one.

## Taunts and the crowd

The Taunt button sends one of eight silly faces. The computer answers back, two players on one screen each have a button, and online only a number from 0 to 7 is sent. Rival taunts can be muted.

The crowd splits at random each match, from even to nearly one-sided. Fans hold signs with the names of the two sides, eat, drink, nap, film and chat.

## Views

- **2D.** A flat, quiet board. Used automatically if the browser has no WebGL 2.
- **3D.** Blocky arcade pieces that lean toward you, the easiest 3D view to read.
- **Deluxe 3D.** Sculpted, reflective pieces, a marble board, a lower moving camera and bigger fire. Needs the most graphics power, and lowers its resolution by itself on slow devices.

## How it works

Captures, checks and forks build a combo, a score and **hype**. In the Crown Run, hype pays for **Insight** (shows a strong move) and **Rewind** (takes back a turn). Both are free in Quick Match but lower the final score. None of this changes the rules of chess.

Matches save after every move, so **Continue** picks up where you left off. Clearing the browser deletes progress, so make a save file now and then.

Settings also include music, effects and calm effects (no shake, slow motion or flashes). Calm effects start on when the system asks for reduced motion.

## Put it online with GitHub Pages

1. On github.com, choose **New repository**. Name it `yab-chess`, choose **Public**, and create it.
2. Choose **uploading an existing file** and drag in every file and the `Crown-World` folder. Commit.
3. Open **Settings**, then **Pages**. Under **Branch**, choose `main` and `/ (root)`, then **Save**.
4. After a minute or two the game is at `https://YOUR-NAME.github.io/yab-chess/`.

To play online, open that address, choose **Play a Friend**, make a game and send the link.

The two browsers connect directly to each other. The free public PeerJS service introduces them, and the PeerJS library loads from jsDelivr only when someone plays online. There are no accounts and no chat. Your friend sees your nickname and character, so do not use your real name. A direct connection means each browser can learn the other's internet address, so share links only with people you know.

## Files

| File | Job |
|---|---|
| `rules.js` | Chess rules, unchanged from the earlier build |
| `engine.js` | The computer players, run in a worker so the picture never freezes |
| `cast.js`, `trials.js` | Opponents, portraits, dialogue and puzzles |
| `voxels.js`, `scene.js` | 3D models and arenas, built from code, and the renderer |
| `online.js` | Connects two browsers for online play |
| `Crown-World` | The 3D world, in a folder of its own |
| `story.js`, `vault.js`, `backup.js` | The Story button, players with passwords, and save files |
| `fullscreen.js` | The Full screen button (top right). Works in Firefox and Chrome on desktop and Android. Hidden on iPhone, where Add to Home Screen is the way |
| `sculpt.js` | The Deluxe 3D pieces |
| `fight.js`, `fighters.js` | The capture fights: the race, and the drawing |
| `quest.js`, `loot.js` | Crown Quest: the map, gear and action stages, and all of its numbers |
| `taunts.js` | The taunt faces, buttons and rules |
| `controls.js` | The eight fight keys, how they are shown, and the window that changes them |
| `people.js` | Random player characters |
| `names.js`, `reserved.js` | Nicknames, and the locks on reserved ones |
| `family.js` | Four pixel portraits for the owners of reserved names. All four sometimes visit a fight |
| `audio.js` | Music and effects, synthesized in the browser |
| `game.js` | Menus, match flow, scoring, saves |
| `arena.js`, `chaos.js`, `clash-art.js`, `relay.js` | Sprites and duels from the earlier build |

## Checks

Run `node benchmark.mjs` with Node 22 or newer and Microsoft Edge. It compares the engine with the rules, proves every trial and the quest chest have exactly one winning first move, checks the loot odds, then plays the real game in ten headless windows with mouse, touch and keyboard. It takes under a minute. Online play is checked against a stand-in friend, so it needs no internet.

The Chess Academy is not part of this version. It still runs from the `Chess` folder.

- **Mini game: Missile Launch.** Hide your king, find theirs in three rounds. Computer, one screen, or online with a link.
