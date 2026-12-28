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
trials.forEach((trial, i) => {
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
console.log('All ' + trials.length + ' trials proven.');

// --- The real game in a browser ---
const browserPath = process.argv[2] || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const page = new URL('./index.html', import.meta.url).href;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function session(width, height, touch, script) {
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
    await send('Runtime.enable'); await send('Page.enable');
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
  await until(`$('result').open`);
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
  await tap('#go-friend'); await tap('#go-local'); await tap('#chaos'); await js(`$('spin').click()`); await tap('#setup-form button[type=submit]');
  await until(`document.body.dataset.screen==='hud'`); await sleep(1100);
  await move('e2', 'e4'); await until(`viewSide==='b'`); await sleep(1300); await move('d7', 'd5'); await until(`viewSide==='w'`); await sleep(1300); await move('e4', 'd5');
  await until(`$('clash').open`); assert.equal(await js('state.board[27]'), 'P', 'The capture stands before the duel'); await tap('#clash-skip');
  await until(`!$('clash').open&&viewSide==='b'`);
  const set = fen => js(`matchId++;state=Chess.position('${fen}');moves=Chess.legal(state);past=[];played=[];result='';lastMove=null;$('record').replaceChildren();match.chaos=match.spin=match.busy=false;Scene.sync(state.board);look('w',true);paint()`);
  await set('4k3/P7/8/8/8/8/8/R3K2R w KQ - 0 1'); await sleep(200); await move('a7', 'a8'); await until(`$('promotion').open`); await tap('#promotion button[value=n]'); await sleep(200);
  assert.equal(await js('state.board[0]'), 'N', 'Promotion choice');
  await set('4k3/8/8/3pP3/8/8/8/R3K2R w KQ d6 0 1'); await sleep(200); await move('e5', 'd6'); await sleep(800);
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
  await js(`hands.data({t:'resign'})`); await until(`$('result').open`); assert.equal(await js('result'), 'Black resigns');
  await tap('#result-next'); await js(`hands.data({t:'rematch'})`); await until(`!$('result').open&&match.human==='b'&&!played.length`);
  await js('title()'); assert.equal(await js(`location.hash===''&&sent.at(-1).t==='bye'`), true, 'Leaving says goodbye');
}

// Pieces can be told apart, the crowd really splits, and every menu page fits a small phone.
async function menusAndCrowd({ js, tap, until }) {
  const shapes = await js(`[...'pnbrqk'].map(k=>{const c=document.createElement('canvas');paintIcon(c,k);const d=c.getContext('2d').getImageData(0,0,17,22).data;return Array.from({length:374},(_,i)=>d[i*4+3]?1:0)})`);
  for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) { const both = shapes[a].filter((v, i) => v && shapes[b][i]).length, any = shapes[a].filter((v, i) => v || shapes[b][i]).length; assert.ok(both / any < .84, 'Outlines differ: ' + 'pnbrqk'[a] + 'pnbrqk'[b] + ' ' + (both / any).toFixed(2)); }
  const splits = await js(`Array.from({length:12},()=>{Scene.setArena('dojo');return Scene.backing('w')})`);
  assert.ok(new Set(splits).size > 6 && splits.every(v => v > .15 && v < .85), 'The crowd splits differently each match');
  for (const [button, page] of [['#go-guide', 'guide'], ['#go-concepts', 'concepts'], ['#go-friend', 'friend'], ['#go-quick', 'setup'], ['#go-run', 'run'], ['#go-trials', 'trials']]) {
    await tap(button); await until(`document.body.dataset.screen==='${page}'`);
    assert.equal(await js(`$('${page}').scrollWidth<=$('${page}').clientWidth`), true, page + ' fits a small phone');
    if (page === 'concepts') for (let i = 0; i < 3; i++) await js(`(()=>{for(let t=0;t<Concepts.scenes[${i}].length;t+=.1)Concepts.still(${i},t)})()`);
    await js(`document.querySelector('#${page} [data-back]').click()`); await until(`document.body.dataset.screen==='title'`);
  }
}

async function computerAndKeyboard({ js, until, send }) {
  await js(`progress.settings.flat=true;applySettings()`);
  // A fast mover must never make the computer reply twice.
  await js(`begin({mode:'quick',foe:sparring[0],human:'w',arena:'neon',again:true})`); await until(`document.body.dataset.screen==='hud'`, 6000);
  const steady = await js(`(async()=>{let turns=0;const end=performance.now()+6000;while(performance.now()<end&&!result&&turns<8){if(state.side==='w'){play(moves[0]);turns++}await new Promise(r=>setTimeout(r,5))}await new Promise(r=>setTimeout(r,700));return {turns,played:played.length,mode:state.side}})()`);
  assert.ok(steady.turns > 3 && steady.played >= steady.turns, 'The computer keeps answering');
  assert.equal(await js(`past.every((p,i)=>p.side===(i%2?'b':'w'))`), true, 'Sides always alternate');
  await js(`begin({mode:'local',foe:null,human:'both',arena:'dojo',again:true})`); await sleep(400);
  await js('cells[52].focus()');
  for (const key of ['Enter', 'ArrowUp', 'ArrowUp', 'Enter']) for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: { Enter: 13, ArrowUp: 38 }[key], text: key === 'Enter' && type === 'keyDown' ? '\r' : undefined });
  await sleep(200);
  assert.equal(await js('played.map(code).join()'), 'e2e4', 'Keyboard play');
  assert.match(await js(`cells[36].getAttribute('aria-label')`), /^e4, White pawn/);
}

const [desktop, phone] = await Promise.all([
  session(1366, 768, false, crownRun), session(390, 844, true, crownRun),
  session(360, 640, true, dojoTrials), session(844, 390, true, twoPlayers), session(1100, 760, false, computerAndKeyboard),
  session(1000, 700, false, onlineRules), session(320, 568, true, menusAndCrowd)
]);
for (const sample of [desktop, phone]) assert.ok(sample.medianFrameMs < 40, 'Captures stay smooth: ' + sample.medianFrameMs + ' ms');
console.log('Crown Run, trials, two players, duels, special moves, clocks, saves, keyboard, online rules, menus and crowd passed.');
console.log(JSON.stringify({ desktop, phone }));
