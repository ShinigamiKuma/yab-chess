// node benchmark.mjs [path to Edge or Chrome]
// Proves the rules, the engine and every trial, then plays the real game with a mouse and with touch.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import chess from './rules.js';
import engineModule from './engine.js';
import trialModule from './trials.js';
import Loot from './loot.js';

const engine = engineModule.buildEngine(), { trials } = trialModule;
const code = move => chess.name(move.from) + chess.name(move.to) + (move.promotion || '');
const count = (state, depth) => depth ? chess.legal(state).reduce((sum, move) => sum + count(chess.apply(state, move), depth - 1), 0) : 1;

// --- Rules and engine agree ---
const kiwipete = chess.position('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
assert.deepEqual([1, 2, 3].map(depth => count(chess.position(), depth)), [20, 400, 8902]);
assert.deepEqual([1, 2, 3].map(depth => count(kiwipete, depth)), [48, 2039, 97862]);
assert.deepEqual([1, 2, 3, 4].map(depth => engine.perft(chess.position(), depth)), [20, 400, 8902, 197281]);
assert.deepEqual([1, 2, 3, 4].map(depth => engine.perft(kiwipete, depth)), [48, 2039, 97862, 4085603]);
let seed = 7;
const random = () => { seed = (seed + 0x6D2B79F5) | 0; let bits = Math.imul(seed ^ seed >>> 15, 1 | seed); bits ^= bits + Math.imul(bits ^ bits >>> 7, 61 | bits); return ((bits ^ bits >>> 14) >>> 0) / 4294967296; };
let compared = 0;
for (let game = 0; game < 12; game++) {
  let state = chess.position();
  for (let ply = 0; ply < 120; ply++) {
    const moves = chess.legal(state);
    if (chess.outcome(state, moves, 0)) break;
    assert.equal(engine.perft(state, 2), count(state, 2), 'Engine and rules agree');
    compared++;
    state = chess.apply(state, moves[Math.floor(random() * moves.length)]);
  }
}
const stalemate = chess.position('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1');
assert.equal(chess.outcome(stalemate, chess.legal(stalemate), 1), 'stalemate');
for (const fen of ['4k3/3q4/8/8/8/3K4/8/8 b - - 0 1', '4k3/3r4/8/8/8/2K5/8/8 b - - 0 1']) {
  let state = chess.position(fen), done = '';
  const past = [];
  for (let ply = 0; ply < 120 && !done; ply++) {
    const moves = chess.legal(state);
    done = chess.outcome(state, moves, 1);
    if (done) break;
    const reply = state.side === 'b' ? engine.best(state, { depth: 8, time: 60, past }) : null;
    const move = reply ? moves.find(option => option.from === reply.from && option.to === reply.to) : moves[Math.floor(random() * moves.length)];
    past.push(state);
    state = chess.apply(state, move);
  }
  assert.equal(done, 'checkmate', 'Engine wins a basic ending: ' + fen);
}
console.log('Rules and engine agree on ' + compared + ' random positions and the standard move counts.');

// --- Every trial has exactly one winning first move, and it works ---
[...trials, Loot.chest].forEach((trial, i) => {
  const state = chess.position(trial.fen), label = 'Trial ' + (i + 1);
  if (trial.belt !== 'green') {
    assert.equal(engine.mateIn(state, trial.count), trial.count, label + ' is mate in ' + trial.count);
    const good = chess.legal(state).filter(move => {
      const after = chess.apply(state, move), replies = chess.legal(after);
      return replies.length ? trial.count > 1 && replies.every(reply => engine.mateIn(chess.apply(after, reply), trial.count - 1)) : chess.checked(after);
    });
    assert.equal(good.length, 1, label + ' has one solution');
    return;
  }
  const ranked = engine.rank(state, { depth: 5, time: 4000 });
  assert.equal(code(ranked[0]), trial.line[0], label + ' starts with the strongest move');
  assert.ok(ranked[0].score - ranked[1].score >= 150, label + ' has one clear answer: ' + (ranked[0].score - ranked[1].score));
  let at = state, last;
  for (const step of trial.line) { last = [at, chess.legal(at).find(move => code(move) === step)]; assert.ok(last[1], label + ' line is legal'); at = chess.apply(at, last[1]); }
  assert.equal(last[0].board[last[1].capture], trial.take, label + ' wins the promised piece');
});
console.log('All ' + trials.length + ' trials and the quest chest proven.');

// --- Crown Quest's numbers ---
{
  const seen = { common: 0, uncommon: 0, epic: 0, relic: 0 }, rolls = 40000, near = (got, want, name) => assert.ok(Math.abs(got / rolls - want) < .012, name + ' drops as promised: ' + got / rolls);
  for (let i = 0; i < rolls; i++) { const hero = Loot.fresh(); hero.bosses = 5; seen[Loot.items[Loot.roll(hero, true, random)].tier]++; }
  near(seen.common, .6, 'Common'); near(seen.uncommon, .28, 'Uncommon'); near(seen.epic, .1, 'Epic'); near(seen.relic, .02, 'Relic');
  for (const luck of [0, 45, 5000]) assert.ok(Math.abs(Object.values(Loot.odds(luck)).reduce((a, b) => a + b) - 1) < 1e-9, 'The odds add up');
  const unlucky = Loot.fresh(), drops = Array.from({ length: Loot.promise }, () => Loot.items[Loot.roll(unlucky, true, () => .1)].tier);
  assert.equal(drops.at(-1), 'relic', 'A relic is certain by boss ' + Loot.promise); assert.ok(!drops.slice(0, -1).includes('relic')); assert.equal(drops[0], 'uncommon', 'The first boss never drops a common');
  assert.equal(Loot.hit(20, 100), 10, '100 defense halves damage');
  assert.equal(Object.keys(Loot.items).length, 15); for (const item of Object.values(Loot.items)) assert.ok(item.art.split('|').length <= 12 && item.art.split('|').every(row => row.length === 12), item.name + ' art is the right size');
  const hero = Loot.fresh(); for (let i = 0; i < 7; i++) Loot.take(hero, 'splinter'); assert.deepEqual([hero.own.splinter, hero.worn.weapon], [5, 'splinter'], 'Copies stop at the best level');
  for (const junk of [null, 5, { level: 'x', own: { splinter: 99, hack: 1 }, worn: { weapon: 'crown', armor: 'padding' }, stars: { alley: 9 } }]) assert.deepEqual(Loot.load(junk), Loot.fresh(), 'A damaged save falls back safely');
  assert.deepEqual(Loot.load(JSON.parse(JSON.stringify(hero))), hero, 'A good save comes back the same');
}
console.log('Loot odds, damage and saves proven.');

// --- The real game in a browser ---
const browserPath = process.argv[2] || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const page = new URL('./index.html', import.meta.url).href;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Ten windows at once by default. On a busy computer, set WINDOWS=3 to run the same checks a few at a time.
let free = Number(process.env.WINDOWS) || 10; const line = [];
async function session(...plan) {
  if (free > 0) free--; else await new Promise(go => line.push(go));
  try { return await visit(...plan); } finally { if (line.length) line.shift()(); else free++; }
}
async function visit(width, height, touch, script) {
  const profile = await mkdtemp(join(tmpdir(), 'yab-ultimate-'));
  const browser = spawn(browserPath, ['--headless=new', '--no-first-run', '--mute-audio', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore', windowsHide: true });
  let socket;
  try {
    let port;
    for (let i = 0; i < 150 && !port; i++) { await sleep(100); port = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').then(text => text.split('\n')[0], () => 0); }
    const target = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).find(item => item.type === 'page');
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise(resolve => { socket.onopen = resolve; });
    let id = 0;
    const waiting = new Map(), errors = [];
    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.id) { waiting.get(message.id)(message); waiting.delete(message.id); }
      else if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => { waiting.set(++id, message => message.error ? reject(new Error(message.error.message)) : resolve(message.result)); socket.send(JSON.stringify({ id, method, params })); });
    const js = async expression => { const reply = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (reply.exceptionDetails) throw new Error(expression.slice(0, 100) + ': ' + reply.exceptionDetails.exception?.description); return reply.result.value; };
    const press = async (x, y) => {
      if (touch) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
      else for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      await sleep(60);
    };
    const until = async (expression, limit = 15000) => { const end = Date.now() + limit; while (Date.now() < end) { if (await js(expression)) return; await sleep(50); } throw new Error('Timed out: ' + expression); };
    const tap = async selector => {
      const find = `(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);return e===t||e.contains(t)?[x,y]:null})()`;
      await until(find + '!==null', 4000);
      await press(...await js(find));
    };
    const square = async name => { const index = (8 - name[1]) * 8 + 'abcdefgh'.indexOf(name[0]); await press(...await js(`Scene.project(${index},state.board[${index}]==='.'?.02:.4)`)); };
    const move = async (from, to) => { await square(from); await square(to); };
    await send('Runtime.enable'); await send('Page.enable'); setInterval(() => socket.readyState === 1 && send('Page.bringToFront').catch(() => {}), 1000).unref();
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: touch ? 2 : 1, mobile: touch });
    if (touch) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await send('Page.navigate', { url: page });
    await until('document.readyState==="complete"&&typeof match!=="undefined"');
    const result = await script({ js, tap, move, square, until, send });
    assert.deepEqual(errors, [], 'No page errors');
    return result;
  } catch (error) { throw new Error(width + 'x' + height + ': ' + error.message, { cause: error }); }
  finally {
    socket?.close(); browser.kill(); await sleep(400);
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
  }
}

// Every square and piece must be picked where it is drawn. In the 3D view the king's cross covers the feet
// of the pawn behind him, so only its body is checked there.
const mispicked = heights => `(()=>{const bad=[];for(let i=0;i<64;i++)for(const h of state.board[i]==='.'?[.02]:[${heights}]){const g=Scene.pick(...Scene.project(i,h)),got=g.piece<0?g.square:g.piece;if(got!==i)bad.push([i,h,got])}return bad})()`;
// The next symbol a side has to press.
const nextSign = (side, size) => `Fight.sequence(seedFrom(played.map(code).join()),${size})[document.querySelectorAll('#fight-${side} .inputs .done').length]`;

// The whole board, with standing pieces, must sit between the panels.
const boardFits = `(()=>{const p=['foe-panel','my-panel','log-panel'].map(i=>$(i).getBoundingClientRect()).filter(r=>r.width),c=[0,7,56,63].flatMap(s=>[Scene.project(s,0),Scene.project(s,1.3)]);
  return c.every(([x,y])=>x>=0&&y>=0&&x<=innerWidth&&y<=innerHeight&&!p.some(r=>x>r.left&&x<r.right&&y>r.top&&y<r.bottom))&&document.documentElement.scrollWidth<=innerWidth})()`;

async function crownRun({ js, tap, move, until }) {
  assert.equal(await js('Scene.ready'), true, '3D view starts');
  assert.equal(await js('Engine.threaded()'), true, 'The engine runs off the page');
  await tap('#go-run'); await tap('#tower .next'); await tap('#versus');
  await until(`document.body.dataset.screen==='hud'`); await sleep(1500);
  assert.equal(await js(boardFits), true, 'Board fits between the panels');
  await move('e2', 'e4');
  await until(`played.length===2&&state.side==='w'`); await sleep(500);
  assert.equal(await js('code(played[0])'), 'e2e4');
  await js('match.hype=100;paint()'); await tap('#rewind');
  assert.deepEqual(await js('[played.length,match.hype,state.side]'), [0, 55, 'w'], 'Rewind takes back a full turn for hype');
  await move('d2', 'd4'); await until(`played.length===2&&state.side==='w'`);
  await tap('#pause'); await tap('#paused button[value=quit]');
  const saved = await js('played.map(code).join()');
  await js('location.reload()'); await sleep(800); await until('document.readyState==="complete"&&typeof match!=="undefined"');
  await tap('#go-continue'); await until(`match&&match.mode==='run'`);
  assert.equal(await js('played.map(code).join()'), saved, 'A saved match resumes');
  await sleep(700);
  // Finish the match by force, through the same path as a real mate.
  await js(`matchId++;rebuild(['e2e4','e7e5','f1c4','b8c6','d1h5','g8f6']);Scene.sync(state.board);paint()`);
  await sleep(300); await move('h5', 'f7');
  await until('Fight.open'); await until('!Fight.open', 25000); await until(`$('result').open`);
  assert.equal(await js('result'), 'White wins · checkmate');
  assert.deepEqual(await js('[progress.beaten,progress.best.pip.grade,progress.match]'), [1, 'S', null], 'A win unlocks the next opponent');
  // Frame rate while pieces are breaking apart.
  await js(`$('result').close()`);
  await js(`(async()=>{for(const [a,b] of [['4k3/8/8/3q4/8/4N3/8/4K3','e3d5'],['4k3/8/8/3r4/8/8/8/3QK3','d1d5']]){const s=Chess.position(a+' w - - 0 1'),m=Chess.legal(s).find(x=>code(x)===b);await Scene.playMove(s.board,m)}})()`);
  return js(`(async()=>{const f=[];let l=performance.now();for(let i=0;i<60;i++){await new Promise(requestAnimationFrame);const n=performance.now();f.push(n-l);l=n}f.sort((a,b)=>a-b);return {medianFrameMs:+f[30].toFixed(1),slowFrameMs:+f[56].toFixed(1),quality:Scene.stats().quality}})()`);
}

async function dojoTrials({ js, tap, move, until }) {
  await tap('#go-trials'); await tap('.trial-row button[aria-label^="Trial 6,"]'); await sleep(1300);
  assert.equal(await js(boardFits), true, 'Trial board fits');
  assert.equal(await js(`$('foe-title').textContent`), 'The Royal Fork: win the queen', 'Goal is visible before the first move');
  await move('d5', 'f6'); await until(`result&&$('bubble').textContent.includes('Try again')`);
  await tap('#retry'); await sleep(300);
  await move('d5', 'e7'); await until('played.length===2'); await sleep(700);
  await move('e7', 'c6'); await until(`result==='Solved'&&progress.stars[5]`);
  assert.equal(await js('progress.stars[5]'), 2, 'One miss costs one star');
  // Every other trial through the game's own judge, on the flat board for speed.
  const outcomes = await js(`(async()=>{progress.settings.flat=true;applySettings();const out=[];for(let i=0;i<trials.length;i++){startTrial(i);let n=0;while(!result&&n<200){n++;if(state.side==='w')play(solutions(state,match.trial,match.step)[0]);await new Promise(r=>setTimeout(r,30))}out.push(result)}progress.settings.flat=false;applySettings();return out})()`);
  assert.ok(outcomes.every(text => text === 'Solved'), 'Every trial can be solved: ' + outcomes);
}

async function twoPlayers({ js, tap, move, until }) {
  await tap('#go-friend'); await tap('#go-local'); await tap('#chaos'); await js(`$('spin').click();document.querySelectorAll('#duels input').forEach(i=>i.checked=i.value==='parry')`); await tap('#setup-form button[type=submit]');
  await until(`document.body.dataset.screen==='hud'`); await sleep(1100);
  await move('e2', 'e4'); await until(`viewSide==='b'`); await sleep(1300); await move('d7', 'd5'); await until(`viewSide==='w'`); await sleep(1300); await move('e4', 'd5');
  await until(`$('clash').open`); assert.equal(await js('state.board[27]'), 'P', 'The capture stands before the duel'); await tap('#clash-skip');
  await until(`!$('clash').open&&viewSide==='b'`);
  const set = fen => js(`matchId++;state=Chess.position('${fen}');moves=Chess.legal(state);past=[];played=[];result='';lastMove=null;$('record').replaceChildren();match.chaos=match.spin=match.busy=false;Scene.sync(state.board);look('w',true);paint()`);
  await set('4k3/P7/8/8/8/8/8/R3K2R w KQ - 0 1'); await sleep(200); await move('a7', 'a8'); await until(`$('promotion').open`); await tap('#promotion button[value=n]'); await sleep(200);
  assert.equal(await js('state.board[0]'), 'N', 'Promotion choice'); await until('Fight.open'); await sleep(500); await tap('#fight-view'); await until('!Fight.open');
  await set('4k3/8/8/3pP3/8/8/8/R3K2R w KQ d6 0 1'); await sleep(200); await move('e5', 'd6'); await until(`$('fight').open&&$('fight').dataset.phase==='race'`);
  // Two people, one phone: a wrong press stuns Black, then Black still finishes first.
  assert.equal(await js(`[...document.querySelectorAll('#fight .pad button')].every(b=>{const r=b.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.width>=36&&b.contains(t)})`), true, 'Both pads are reachable');
  const wrong = await js(`Object.keys(Fight.signs).find(s=>s!==${nextSign('b', 3)})`); await tap(`#fight-b [data-sign=${wrong}]`); await until(`$('fight-b').classList.contains('stunned')`); await until(`!$('fight-b').classList.contains('stunned')`);
  for (let i = 0; i < 3; i++) await tap(`#fight-b [data-sign=${await js(nextSign('b', 3))}]`);
  await until(`$('fight').dataset.phase==='super'`, 1000); assert.equal(await js('state.board[19]'), 'P', 'The capture stands when the defender wins');
  await until('!Fight.open'); await until('!match.busy'); assert.deepEqual(await js('match.wins'), { w: 0, b: 1 }, 'The faster side wins the fight'); await sleep(500);
  assert.deepEqual(await js('[state.board[27],Scene.stats().pieces]'), ['.', 5], 'En passant removes the pawn on screen too');
  await set('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1'); await sleep(200); await move('e1', 'g1'); await sleep(200);
  assert.equal(await js(`state.board.slice(60).join('')`), '.RK.', 'Castling');
  // A flagged clock, then a claimed draw.
  await js(`match.clock=180;remaining={w:180000,b:50};anchor=performance.now()`); await until('result');
  assert.equal(await js('result'), 'White wins on time');
  await until(`$('result').open`); await js(`$('result').close();begin({mode:'local',foe:null,human:'both',arena:'clock',again:true})`); await sleep(400);
  await js(`progress.settings.flat=true;applySettings();for(const m of ['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','f6g8'])play(moves.find(x=>code(x)===m))`);
  assert.equal(await js(`$('claim').hidden`), false, 'Repetition can be claimed'); await tap('#claim');
  assert.equal(await js('result'), 'Draw · threefold repetition');
}

// The other device is played by a stand-in here, so this needs no internet.
async function onlineRules({ js, until, tap }) {
  await js(`(()=>{window.sent=[];window.hands={};const link={open:true,metadata:{guest:'GUEST'},on(n,f){hands[n]=f;if(n==='open')setTimeout(f,0)},send(m){sent.push(m)},close(){this.open=false}};window.link=link;
    window.Peer=class{constructor(id){this.id=id;this.on=(n,f)=>{if(n==='open')setTimeout(f,0);if(n==='connection')window.knock=f}}destroy(){}reconnect(){}}})()`);
  await tap('#go-friend'); await js(`document.querySelector('[name=friend-side][value=w]').click()`); await tap('#online-form button[type=submit]');
  await until(`$('friend-status').textContent.startsWith('Waiting')`);
  await js('knock(link)'); await sleep(100); await js(`hands.data({t:'hello',moves:[]})`);
  await until(`document.body.dataset.screen==='versus'`); await tap('#versus'); await until(`document.body.dataset.screen==='hud'`); await sleep(400);
  assert.deepEqual(await js(`(({side,moves})=>({side,moves}))(sent.find(m=>m.t==='start'))`), { side: 'b', moves: [] }, 'The friend is dealt the other side');
  assert.equal(await js(`$('insight').hidden&&$('rewind').hidden&&$('momentum').hidden`), true, 'No engine help online');
  await js(`hands.data({t:'move',n:0,move:'e2e4'})`); assert.equal(await js('played.length'), 0, 'A friend cannot move your pieces');
  await js(`play(moves.find(m=>code(m)==='e2e4'))`); assert.equal(await js(`sent.some(m=>m.t==='move'&&m.move==='e2e4'&&m.n===0)`), true, 'Your move is sent');
  for (const move of ['e7e4', 'e2e4', '<b>', 'e7e5q']) await js(`hands.data({t:'move',n:1,move:${JSON.stringify(move)}})`);
  assert.equal(await js('played.length'), 1, 'Illegal moves are refused');
  await js(`hands.data({t:'move',n:1,move:'e7e5'})`); assert.equal(await js('played.map(code).join()'), 'e2e4,e7e5', 'A legal reply is played');
  await js(`play(moves.find(m=>code(m)==='g1f3'))`); await js(`hands.data({t:'hello',moves:['e2e4','e7e5','g1f3','b8c6']})`);
  assert.equal(await js('played.length'), 4, 'A move made while disconnected is kept');
  // Taunts travel as a number. Anything else is ignored, and so is everything while muted.
  await tap('#taunt'); await tap('#taunts button:nth-child(5)'); assert.deepEqual(await js(`[sent.filter(m=>m.t==='taunt').map(m=>m.i),document.querySelectorAll('.emote.mine').length,$('taunt').disabled]`), [[4], 1, true], 'A taunt is shown and sent once');
  for (const junk of ['"<b>"', '99', '-1', '1.5', 'null']) await js(`hands.data({t:'taunt',i:${junk}})`); assert.equal(await js(`document.querySelectorAll('.emote.theirs').length`), 0, 'Junk taunts are ignored');
  await js(`hands.data({t:'taunt',i:3});hands.data({t:'taunt',i:4})`); assert.equal(await js(`document.querySelector('.emote.theirs b').textContent+document.querySelectorAll('.emote.theirs').length`), 'HONK!1', 'A friend cannot flood taunts');
  await sleep(2300); await js(`progress.settings.taunts=false;hands.data({t:'taunt',i:3})`); assert.equal(await js(`document.querySelectorAll('.emote.theirs').length`), 0, 'Muting works'); await js('progress.settings.taunts=true');
  // Who is who. A free name is shown, junk is refused, and a reserved name needs a fresh signature.
  assert.equal(await js(`sent.filter(m=>m.t==='who'&&/^[0-9a-f]{32}$/.test(m.q)).length`), 1, 'The friend is asked who they are');
  const met = async card => { await js(`hands.data(${JSON.stringify({ t: 'card', ...card })})`); await sleep(120); return js(`[$('foe-name').textContent,match.foe.id]`); }, look = 'p' + '1'.repeat(10);
  assert.deepEqual(await met({ name: 'NICE PAL', look }), ['NICE PAL', look], 'A friend has a name and a character');
  assert.deepEqual(await met({ name: '<b>x</b>'.repeat(9), look: 'p99' }), ['BXBBXBBXBBXBBX', 'b'], 'Junk is cleaned');
  assert.deepEqual(await met({ name: 7, look: ['p1'], face: 1 }), ['FRIEND', 'b'], 'Odd data is refused');
  await js(`(async()=>{window.made=await Names.make('TEST HERO');reserved.push(made.entry);window.key=await Names.open(made.entry,made.code);window.oathNow=()=>oath('guest',online.question,'TEST HERO');window.good=await Names.prove(key,oathNow());window.other=await Names.make('TEST HERO');window.fake=await Names.prove(await Names.open(other.entry,other.code),oathNow());return 1})()`);
  const [good, fake] = await js('[good,fake]');
  for (const proof of [undefined, '', 'AAAA', fake, good.slice(4)]) assert.deepEqual(await met({ name: 'TEST HERO', look, face: 1, proof }), ['FRIEND', look], 'A copied name is refused');
  for (const name of ['TEST-HERO', 'T3ST HER0', 'THE TEST HERO']) assert.equal((await met({ name, look, face: 1, proof: good }))[0], 'FRIEND', 'A lookalike is refused');
  assert.deepEqual(await met({ name: 'TEST HERO', look, face: 1, proof: good }), ['TEST HERO', 'f1'], 'The real owner is recognised');
  await js(`hands.data({t:'who',q:'${'ab'.repeat(16)}'})`); await sleep(100); assert.deepEqual(await js(`(({name,look,face,proof})=>[name===progress.name,look===progress.look,face,proof])(sent.find(m=>m.t==='card'))`), [true, true, null, ''], 'Your card is sent');
  await js('hands.open?.();online.question="0".repeat(32)'); assert.equal((await met({ name: 'TEST HERO', look, face: 1, proof: good }))[0], 'FRIEND', 'An old signature cannot be used again');
  assert.deepEqual(await js('[0,3,4,-1,1.5,"1",null].map(faceOf)'), ['f0', 'f3', '', '', '', '', ''], 'Only real portraits are accepted');
  // A capture online: the faster time wins, and a reply that arrives during the fight waits its turn.
  assert.equal(await js(`sent.find(m=>m.t==='start').fights`), 'all', 'The host decides about fights');
  await sleep(300); await js(`play(moves.find(m=>code(m)==='f3e5'))`); await until(`Fight.open`);
  for (const junk of [{ n: 'x', i: 1 }, { n: 5, i: 99 }, { n: 5 }]) await js(`hands.data(${JSON.stringify({ t: 'fight', ...junk })})`);
  await js(`hands.data({t:'fight',n:5,i:3,done:700,out:false});hands.data({t:'move',n:5,move:'c6e5'})`);
  assert.equal(await js('played.length'), 5, 'The early reply is held');
  await until(`$('fight').dataset.phase==='super'`); assert.equal(await js(`sent.some(m=>m.t==='fight'&&m.n===5&&m.out)`), true, 'Losing is reported');
  await tap('#fight-skip'); await until('played.length===6&&Fight.open'); assert.deepEqual(await js('match.wins'), { w: 0, b: 1 });
  await until(`$('fight').dataset.phase==='race'`);
  // Wait until each press shows on screen, or a busy computer reads the row too early.
  for (let i = 0; i < 4; i++) { await tap(`#fight-w [data-sign=${await js(nextSign('w', 4))}]`); await until(`document.querySelectorAll('#fight-w .inputs .done').length===${i + 1}||$('fight').dataset.phase!=='race'`); }
  assert.equal(await js(`sent.filter(m=>m.t==='fight'&&m.n===6&&m.done).length`), 1, 'My time is sent once');
  await js(`hands.data({t:'fight',n:6,i:2,done:null,out:true})`); await until(`$('fight').dataset.phase==='super'`, 1000); await tap('#fight-skip'); await until('!match.busy');
  assert.deepEqual(await js('match.wins'), { w: 1, b: 1 }, 'The faster time wins online');
  await js(`hands.data({t:'resign'})`); await until(`$('result').open`); assert.equal(await js('result'), 'Black resigns');
  await tap('#result-next'); await js(`hands.data({t:'rematch'})`); await until(`!$('result').open&&match.human==='b'&&!played.length`);
  await js('title()'); assert.equal(await js(`location.hash===''&&sent.at(-1).t==='bye'`), true, 'Leaving says goodbye');
}

// Pieces can be told apart, the crowd really splits, and every menu page fits a small phone.
async function menusAndCrowd({ js, tap, until }) {
  const shapes = await js(`[...'pnbrqk'].map(k=>{const c=document.createElement('canvas');paintIcon(c,k);const d=c.getContext('2d').getImageData(0,0,17,22).data;return Array.from({length:374},(_,i)=>d[i*4+3]?1:0)})`);
  for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) { const both = shapes[a].filter((v, i) => v && shapes[b][i]).length, any = shapes[a].filter((v, i) => v || shapes[b][i]).length; assert.ok(both / any < .84, 'Outlines differ: ' + 'pnbrqk'[a] + 'pnbrqk'[b] + ' ' + (both / any).toFixed(2)); }
  const splits = await js(`Array.from({length:12},()=>{Scene.setArena('dojo');return Scene.backing('w')})`);
  assert.ok(new Set(splits).size > 6 && splits.every(v => v > 0 && v < 1) && Math.max(...splits) - Math.min(...splits) > .15, 'The crowd splits differently each match');
  await tap('#go-quest'); await sleep(300); await tap('#go-gear'); assert.equal(await js(`$('gear').scrollWidth<=$('gear').clientWidth`), true, 'Gear fits a small phone'); await tap('#gear-back'); await js(`document.querySelector('#quest [data-back]').click()`);
  for (const [button, page] of [['#go-guide', 'guide'], ['#go-training', 'training'], ['#go-friend', 'friend'], ['#go-quick', 'setup'], ['#go-run', 'run'], ['#go-trials', 'trials'], ['#go-quest', 'quest'], ['#go-player', 'player']]) {
    if (page === 'training') { await tap('#go-games'); await until("document.body.dataset.screen==='games'"); }
    await tap(button); await until(`document.body.dataset.screen==='${page}'`);
    assert.equal(await js(`$('${page}').scrollWidth<=$('${page}').clientWidth`), true, page + ' fits a small phone');
    await js(`document.querySelector('#${page} [data-back]').click()`); if (page === 'training') { await until("document.body.dataset.screen!=='training'"); await js('title()'); } await until(`document.body.dataset.screen==='title'`);
  }
  // Random characters are always valid, differ, and stay after a reload. Broken codes are refused.
  assert.deepEqual(await js(`(()=>{const all=Array.from({length:400},People.roll),c=document.createElement('canvas').getContext('2d');all.forEach((p,i)=>People.draw(c,p,30,60,i*.1,i%3===0));return [all.every(People.valid),new Set(all).size>395,['p','p99','q1111111111','p1111111119',null,5,'p11111111111'].some(People.valid),People.valid(progress.look)]})()`), [true, true, false, true], 'Characters');
  await tap('#go-player'); const before = await js('progress.look'); await tap('#player-roll'); assert.notEqual(await js('progress.look'), before, 'Randomize changes the character'); await tap('#player-back'); assert.equal(await js('progress.look'), before, 'The last one can come back');
  const type = async (name, code = '') => { await js(`$('player-name').value=${JSON.stringify(name)};$('player-name').dispatchEvent(new Event('input'));$('player-code').value=${JSON.stringify(code)};$('player-form').requestSubmit()`); await sleep(100); await until(`$('player-note').textContent!=='Checking…'`); return js('progress.name'); };
  assert.equal(await type('  cool   cat! '), 'COOL CAT', 'A free nickname is saved');
  // The names in reserved.js, and one made here to try a right code.
  for (const name of await js('reserved.map(e=>e.name)')) for (const copy of [name, name.toLowerCase(), name.replace(/ /g, ''), name.replace(/O/g, '0').replace(/I/g, '1'), name.slice(0, 12) + ' 2']) assert.equal(await type(copy, 'AAAA-AAAA-AAAA'), 'COOL CAT', copy + ' is protected');
  assert.equal(await js(`$('family-only').hidden`), true, 'Family portraits need a family name');
  await js(`(async()=>{window.made=await Names.make('TEST HERO');reserved.push(made.entry);return 1})()`); assert.equal(await type('test hero', 'wrong'), 'COOL CAT', 'A wrong code fails');
  assert.equal(await type('test hero', await js('made.code.toLowerCase()')), 'TEST HERO', 'The right code works'); await tap('#pick-me label:nth-child(4)');
  assert.deepEqual(await js(`[progress.me,$('player-face').width,myFace(),JSON.parse(localStorage.getItem('yab-movement-room')).name]`), [2, 40, 'f2', 'TEST HERO'], 'A family portrait can be picked');
  assert.equal(await type('cool cat'), 'COOL CAT'); assert.equal(await js('[progress.me,progress.code,nameKey].every(v=>v==null)&&myFace()===progress.look'), true, 'Giving up the name gives up the portrait');
}

// The three views, and a capture fight against the computer with keys.
async function viewsAndFights({ js, until, tap, move, send }) {
  const press = async key => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 }[key] || key.toUpperCase().charCodeAt(0) }); };
  const board = `matchId++;rebuild(['e2e4','d7d5']);match.busy=false;Scene.sync(state.board);paint()`;
  await js(`progress.fought=true;begin({mode:'quick',foe:sparring[0],human:'w',arena:'neon',again:true})`); await until(`document.body.dataset.screen==='hud'`, 6000); await js('openSettings()');
  for (const [view, flat] of [['flat', true], ['voxel', false], ['fine', false]]) {
    await tap(`#pick-view [value=${view}]`); await sleep(1300);
    assert.equal(await js(`document.body.classList.contains('flat')`), flat, view + ' view is on');
    if (!flat) { assert.deepEqual(await js(mispicked(view === 'fine' ? [.15, .4] : [.4])), [], view + ' picks the square under the pointer'); await js(`$('settings').close()`); assert.equal(await js(boardFits), true, view + ' board fits'); await js('openSettings()'); }
  }
  assert.equal(await js(`JSON.parse(localStorage.getItem('yab-movement-room')).settings.fine`), true, 'The view is remembered');
  await tap('#pick-fights [value=big]'); await js(`$('settings').close();${board}`); await sleep(900);
  await move('e4', 'd5'); await sleep(300); assert.equal(await js('played.length>2&&!Fight.open'), true, 'Pawn fights can be skipped');
  await js(`progress.settings.fights='all';${board}`); await sleep(900); await move('e4', 'd5'); await until(`$('fight').dataset.phase==='race'`);
  const keyFor = { U: 'w', D: 's', L: 'a', R: 'd', T: 'ArrowUp', X: 'ArrowDown', S: 'ArrowLeft', O: 'ArrowRight' }, score = await js('match.score');
  for (let i = 0; i < 3; i++) await press(keyFor[await js(nextSign('w', 3))]);
  await until(`$('fight').dataset.phase==='super'`, 1000); assert.equal(await js('played.length'), 3, 'The computer waits for the fight'); await until('!Fight.open');
  assert.ok(await js('match.score') >= score + 100, 'Winning a fight scores'); await until('played.length===4');
  await until('!match.busy||Fight.open'); if (await js('Fight.open')) await tap('#fight-skip');
  // Combos grow from the first opponent to the last boss.
  const sizes = await js(`(()=>{const real=match;const out=cast.map(foe=>{match={mode:'run',foe,human:'w'};return [comboSize('p'),comboSize('q')]});match=real;return out})()`);
  assert.deepEqual([sizes[0], sizes.at(-1)], [[3, 5], [8, 10]], 'Combo lengths'); assert.ok(sizes.every((pair, i) => !i || pair[0] >= sizes[i - 1][0] - 1), 'Combos never drop by more than one');
  // Three mistakes break the combo and hand over the fight.
  await until('!Fight.open'); await js(`window.lost=null;Fight.start({attacker:'w',piece:'N',taken:'p',you:'w',arena:'dojo',seed:5,size:9,skill:0}).then(r=>lost=r.winner);1`); await until(`$('fight').dataset.phase==='race'`);
  assert.equal(await js(`document.querySelectorAll('#fight-w .inputs li').length===9&&[...document.querySelectorAll('#fight-w .inputs li')].every(li=>{const r=li.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})`), true, 'A long combo fits');
  for (let i = 0; i < 3; i++) { const right = await js(`Fight.sequence(5,9)[document.querySelectorAll('#fight-w .inputs .done').length]`); await press(keyFor[Object.keys(keyFor).find(sign => sign !== right)]); await sleep(450); }
  assert.equal(await js(`document.querySelector('#fight-w .tries').textContent`), '♡♡♡', 'All tries are used'); await until(`$('fight').dataset.phase==='super'`, 2500); await tap('#fight-skip'); assert.equal(await js('lost'), 'b', 'A broken combo loses');
  // Keys can be changed, clashes swap, and the choice is saved.
  await js('openSettings()'); await tap('#settings [data-open-keys]'); await tap('[data-key=S]'); await press('w'); assert.deepEqual(await js('[Controls.keys().S,Controls.keys().U,Controls.sign("ArrowLeft"),JSON.parse(localStorage.getItem("yab-movement-room")).keys.S]'), ['w', 'arrowleft', 'U', 'w'], 'Keys can be remapped');
  await tap('[data-preset=wasd]'); assert.equal(await js('Controls.sign("ArrowLeft")'), 'S'); await js(`$('keys').close();$('settings').close()`);
  // Every guest is cut out and ready.
  assert.deepEqual(await js('family.map(one=>[one.cut.split(" ").every(row=>row.split(",").every(s=>{const [a,b]=s.split("-").map(Number);return a>=0&&b<40&&a<=b})),one.image.naturalWidth,Boolean(one.figure())])'), Array(4).fill([true, 40, true]), 'All four guests are ready');
  await js(`(()=>{Fighters.setVisit(true);const v=document.createElement('canvas');for(let t=0;t<4;t+=.2)Fighters.paint(v,0,t,false,()=>{Fighters.kit.guests(t,'w');return 0})})()`);
  // Every fighter, super and exit draws, in every arena.
  await js(`(()=>{const v=document.createElement('canvas');let n=0;for(const hero of 'PNBRQKpnbrqk')for(const clean of [true,false]){const foe=hero<'a'?'pnbrq'[n%5]:'PNBRQ'[n%5],s={hero,foe,clean,mirror:n%2>0,quick:n%3===0,arena:['dojo','neon','clock','void'][n%4],seed:n++,edge:n%2*40};for(let t=0;t<Fighters.superTime(s);t+=.15)Fighters.paint(v,s.edge,t,n%4===0,()=>Fighters.superMove(s,t))}})()`);
  return js(`(async()=>{const s=Chess.position('4k3/8/8/3q4/8/4N3/8/4K3 w - - 0 1'),m=Chess.legal(s).find(x=>code(x)==='e3d5');Scene.playMove(s.board,m);const f=[];let l=performance.now();for(let i=0;i<60;i++){await new Promise(requestAnimationFrame);const n=performance.now();f.push(n-l);l=n}f.sort((a,b)=>a-b);return {medianFrameMs:+f[30].toFixed(1),slowFrameMs:+f[56].toFixed(1),quality:Scene.stats().quality}})()`);
}

// The quest from the first stage to the boss. The player here is a script that uses the same inputs as a person.
async function crownQuest({ js, tap, move, until, send }) {
  await js(`window.think=(g,s)=>{const i=Quest.input,m=g.me;i.dir=0;i.hit=false;if(g.phase!=='play')return;const f=g.foes.filter(x=>!x.gone&&x.t>=0).sort((a,b)=>Math.abs(a.x-m.x)-Math.abs(b.x-m.x))[0];
    if(!f){i.dir=1;return}const d=f.x-m.x;if(f.mode==='charge'&&Math.abs(d)<85&&Math.random()<s)i.want.jump=.1;if(Math.abs(d)>36)i.dir=Math.sign(d);else{if(Math.random()<.35)i.want.hit=.1;for(let k=0;k<3;k++)if(g.skills[k]&&m.wait[k]<=0&&Math.random()<.1)i.want['skill'+k]=.1}};
    window.playStage=index=>{for(let a=0;a<10;a++){Quest.start(index);const g=Quest.game;g.auto=true;g.paused=true;let n=0;while(Quest.game===g&&n<36000){if(n%6===0)think(g,.5);Quest.step(1/90);n++}if(Quest.game===g)return 'stuck in '+g.stage.id+' '+JSON.stringify(g.foes);if(g.phase==='won')return a+1;$('reward').close()}return 'lost'}`);
  await tap('#go-quest'); await until(`document.body.dataset.screen==='quest'`); await sleep(300);
  await tap('#stops button:nth-child(3)'); assert.equal(await js(`$('stop-go').disabled`), true, 'Later stages start locked');
  await tap('#stops button:nth-child(1)'); await tap('#stop-go'); await until(`Quest.game.phase==='play'`);
  await tap('[data-act=hit]'); assert.equal(await js('Quest.game.me.act'), 'jab', 'HIT fights'); await sleep(500);
  await tap('[data-act=jump]'); await until('Quest.game.me.up>20', 1000); await until('!Quest.game.me.up', 2000);
  await tap('[data-act=skill0]'); assert.equal(await js('Quest.game.me.act+(Quest.game.me.wait[0]>4)'), 'leaptrue', 'The leap has a cooldown');
  const from = await js('Quest.game.me.x'); for (const type of ['keyDown', 'keyUp']) { await send('Input.dispatchKeyEvent', { type, key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 }); await sleep(900); } assert.ok(await js('Quest.game.me.x') > from + 20, 'The D key moves');
  await tap('#brawl-stop'); assert.equal(await js('Quest.game.paused'), true); await tap('#brawl-leave'); await until(`document.body.dataset.screen==='quest'&&!$('brawl').open`);
  for (const index of [0, 1]) { assert.equal(typeof await js(`playStage(${index})`), 'number', 'A stage can be won'); await until(`$('reward').open`); await tap('#reward-map'); }
  assert.deepEqual(await js('[Quest.hero.worn.weapon!=="",Quest.hero.own.forkcard,Quest.hero.level>1]'), [true, 1, true], 'Stages give gear and levels');
  // The chest is opened on the real chess board.
  await tap('#stops button:nth-child(3)'); await tap('#stop-go'); await until(`document.body.dataset.screen==='hud'`); await sleep(1300);
  await move('c4', 'g8'); await until('played.length===2'); await sleep(900); await move('h6', 'f7'); await until(`$('reward').open`);
  assert.deepEqual(await js('[Quest.hero.own.charge,Object.keys(progress.stars).length]'), [1, 0], 'The chest pays out and leaves the trials alone'); await tap('#reward-gear');
  await tap('[data-item=charge]'); assert.equal(await js(`Object.values(Quest.hero.worn).includes('charge')`), false, 'Gear comes off'); await tap('[data-item=charge]');
  const kept = await js('JSON.stringify(Quest.hero)'); await js('location.reload()'); await sleep(800); await until('document.readyState==="complete"&&typeof Quest!=="undefined"'); assert.equal(await js('JSON.stringify(Quest.hero)'), kept, 'The quest is saved');
  return true;
}
async function questBoss({ js, until }) {
  await js(`window.think=(g,s)=>{const i=Quest.input,m=g.me;i.dir=0;if(g.phase!=='play')return;const f=g.foes.filter(x=>!x.gone&&x.t>=0).sort((a,b)=>Math.abs(a.x-m.x)-Math.abs(b.x-m.x))[0];if(!f){i.dir=1;return}const d=f.x-m.x;if(Math.abs(d)>36)i.dir=Math.sign(d);else{if(Math.random()<.35)i.want.hit=.1;for(let k=0;k<3;k++)if(g.skills[k]&&m.wait[k]<=0&&Math.random()<.1)i.want['skill'+k]=.1}};
    Object.assign(Quest.hero,Loot.load({level:4,own:{splinter:1,forkcard:1,charge:1,padding:1},worn:{weapon:'splinter',armor:'padding',card1:'forkcard',card2:'charge'},stars:{alley:1,bridge:1,chest:3}}))`);
  const play = index => js(`(()=>{for(let a=0;a<12;a++){Quest.start(${index});const g=Quest.game;g.auto=true;g.paused=true;let n=0;while(Quest.game===g&&n<36000){if(n%6===0)think(g);Quest.step(1/90);n++}if(Quest.game===g)return 'stuck '+g.stage.id;if(g.phase==='won')return 'won';$('reward').close()}return 'lost'})()`);
  for (const index of [3, 4]) { assert.equal(await play(index), 'won', 'Stage ' + index + ' can be won'); await until(`$('reward').open`); await js(`$('reward').close()`); }
  assert.equal(await js('Object.keys(Quest.hero.stars).length'), 5, 'World 1 can be finished');
  // Drawing time of a busy fight.
  await js(`Quest.start(3)`); await until(`Quest.game.phase==='play'`); await js('Quest.game.me.x=170;Quest.game.me.inv=99');
  return js(`(async()=>{const f=[];let l=performance.now();for(let i=0;i<90;i++){await new Promise(requestAnimationFrame);const n=performance.now();f.push(n-l);l=n}f.sort((a,b)=>a-b);return {medianFrameMs:+f[45].toFixed(1),slowFrameMs:+f[85].toFixed(1)}})()`);
}

async function computerAndKeyboard({ js, until, send }) {
  await js(`progress.settings.flat=true;progress.settings.fights='off';applySettings()`);
  // A fast mover must never make the computer reply twice.
  await js(`begin({mode:'quick',foe:sparring[0],human:'w',arena:'neon',again:true})`); await until(`document.body.dataset.screen==='hud'`, 6000);
  const steady = await js(`(async()=>{let turns=0;const end=performance.now()+6000;while(performance.now()<end&&!result&&turns<8){if(state.side==='w'){play(moves[0]);turns++}await new Promise(r=>setTimeout(r,5))}await new Promise(r=>setTimeout(r,700));return {turns,played:played.length,mode:state.side}})()`);
  assert.ok(steady.turns > 3 && steady.played >= steady.turns, 'The computer keeps answering');
  assert.equal(await js(`past.every((p,i)=>p.side===(i%2?'b':'w'))`), true, 'Sides always alternate');
  await js(`begin({mode:'local',foe:null,human:'both',arena:'dojo',again:true})`); 
  // On a busy computer the board can take a moment to appear, and a hidden square cannot be focused.
  await until(`match?.mode==='local'&&document.body.dataset.screen==='hud'&&(cells[52].focus(),document.activeElement===cells[52])`);
  for (const key of ['Enter', 'ArrowUp', 'ArrowUp', 'Enter']) for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: { Enter: 13, ArrowUp: 38 }[key], text: key === 'Enter' && type === 'keyDown' ? '\r' : undefined });
  await sleep(200);
  assert.equal(await js('played.map(code).join()'), 'e2e4', 'Keyboard play');
  assert.match(await js(`cells[36].getAttribute('aria-label')`), /^e4, White pawn/);
}

// World 1 has new moves here, so look-world.mjs and look-zodiac.mjs in Game-Kit play it instead of questBoss and crownQuest.
const [desktop, phone, deluxe] = await Promise.all([
  session(1366, 768, false, crownRun), session(390, 844, true, crownRun), session(1280, 720, false, viewsAndFights),
  session(360, 640, true, dojoTrials), session(844, 390, true, twoPlayers), session(1100, 760, false, computerAndKeyboard),
  session(1000, 700, false, onlineRules), session(320, 568, true, menusAndCrowd)
]);
for (const sample of [desktop, phone, deluxe]) assert.ok(sample.medianFrameMs < 40, 'Captures stay smooth: ' + sample.medianFrameMs + ' ms');
console.log('Crown Run, taunts, trials, two players, views, fights, duels, special moves, clocks, saves, keyboard, online rules, menus and crowd passed.');
console.log(JSON.stringify({ desktop, phone, deluxe }));
