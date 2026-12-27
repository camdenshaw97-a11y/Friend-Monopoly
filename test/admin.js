'use strict';
/* The admin panel, pausing, the captain's settings and the recap, over real connections. Part of `npm test`. */
process.env.ADMIN_PIN = '2468';
const LAYOUT = require('../boards').LAYOUT;
const assert = require('assert');
const WebSocket = require('ws');
const { server, rooms, packRoom, restoreRoom, pushAll } = require('../server');
let checks = 0;
const ok = (v, what) => { checks++; assert.ok(v, what); };
const wait = ms => new Promise(r => setTimeout(r, ms));
function client(port, first) {
  return new Promise(res => {
    const ws = new WebSocket('ws://localhost:' + port + '/ws'), c = { ws, all: [], s: null, last: t => c.all.filter(m => m.t === t).pop() };
    c.send = async m => { ws.send(JSON.stringify(m)); await wait(40); };
    ws.on('message', d => { const m = JSON.parse(d); c.all.push(m); if (m.t === 'state') c.s = m.s; });
    ws.on('open', async () => { await c.send(first); res(c); });
  });
}
(async () => {
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;
  const tv = await client(port, { t: 'create' }), code = tv.last('created').code, room = rooms.get(code);
  const a = await client(port, { t: 'join', code, name: 'ANN' }), b = await client(port, { t: 'join', code, name: 'BOB' }), c = await client(port, { t: 'join', code, name: 'CAT' });
  const id = x => x.s.me.id, todo = () => c.s.adm.controls.map(x => x.a), act = x => c.send({ t: 'a_do', a: x });

  // the lobby: the captain's phone sets up the game, nobody else's does
  await b.send({ t: 'h', a: 'settings', turnSecs: 60 }); ok(room.settings.turnSecs !== 60, 'only the captain sets the game');
  await a.send({ t: 'h', a: 'settings', turnSecs: 60, theme: 'vegas', mode: 'timer', minutes: 25 }); ok(tv.s.settings.turnSecs === 60 && tv.s.settings.minutes === 25, 'the captain can');
  await a.send({ t: 'h', a: 'addBot' }); const bot = a.s.players.find(p => p.bot); ok(bot, 'and add a bot');
  await a.send({ t: 'h', a: 'botLevel', id: bot.id, level: 5 }); ok(a.s.players.find(p => p.bot).level === 5, 'and set how good it is');
  await a.send({ t: 'h', a: 'removeBot', id: bot.id }); ok(!a.s.players.some(p => p.bot), 'and send it home');

  // locked until the PIN is right
  await b.send({ t: 'a_kick', id: id(a) }); ok(room.players.has(id(a)) && !b.s.adm.on, 'no PIN, no powers');
  await c.send({ t: 'adminPin', pin: '1111' }); ok(c.last('adminNo') && !c.s.adm.on, 'wrong PIN');
  await c.send({ t: 'adminPin', pin: '2468' }); ok(c.last('adminOk') && c.s.adm.on, 'the right PIN unlocks');
  ok(!JSON.stringify(tv.s).includes('2468') && !('adm' in tv.s) && !b.s.adm.on, 'and nobody else');
  await c.send({ t: 'a_host', id: id(b) }); ok(b.s.me.isCaptain && !a.s.me.isCaptain, 'hand the captaincy over');

  // a game under way, set to a known spot: Ann to roll
  await act('start'); const g = room.game; ok(g && c.s.phase === 'rolloff', 'start');
  g.clock = null; g.rolloff = null; g.phase = 'turn'; g.cur = id(a); g.roll = { n: 0 };
  room.game.clock = { what: 'auto', at: Date.now() + 60000, len: 60000, show: true }; clearTimeout(room.timer); pushAll(room); await wait(40);

  // pause: both clocks stand still, taps do nothing, resume carries on
  await a.send({ t: 'pause', on: true }); ok(!a.s.paused, 'players can’t pause');
  await b.send({ t: 'pause', on: true }); const left = a.s.game.clock.left, time = a.s.game.timeLeft;
  ok(a.s.paused && tv.s.paused && !room.timer && !room.endTimer, 'the captain can');
  await wait(250); await a.send({ t: 'roll' }); await b.send({ t: 'h', a: 'start' }); ok(g.phase === 'turn' && !g.roll.d1, 'taps wait while paused');
  await a.send({ t: 'chat', to: id(b), text: 'brb' }); ok(Math.abs(a.s.game.clock.left - left) < 2 && Math.abs(a.s.game.timeLeft - time) < 2, 'the turn clock and the game clock hold');
  { // a paused game comes back paused
    const blob = packRoom(room), token = room.adminToken; rooms.delete(code);
    const back = restoreRoom(blob, code, token, 0); ok(back && back.paused && back.players.get(id(c)).admin && back.leader === id(b), 'a restart keeps it paused');
    ok(Math.abs(back.game.endsAt - back.paused.at - time) < 5, 'with the same time left');
    clearTimeout(back.tidyTimer); rooms.set(code, room);
  }
  await act('time'); ok(Math.abs(c.s.game.timeLeft - time - 600000) < 5, 'time can be added while paused');
  await b.send({ t: 'pause', on: false }); ok(!a.s.paused && a.s.game.clock.left > left - 400 && a.s.game.timeLeft > time + 599000 && room.timer && room.endTimer, 'and it picks up where it was');

  // the buttons follow the moment
  ok(todo().includes('auto') && !todo().includes('hammer'), 'a turn can be played for someone');
  await act('auto'); ok(g.roll.d1 > 0, 'roll for them');
  clearTimeout(room.timer); g.phase = 'auction'; g.auction = { space: 19, bid: 60, bidder: id(b), passed: [] }; g.clock = null; pushAll(room); await wait(40);
  ok(todo().includes('hammer'), 'an auction can be ended'); const was = g.players[id(b)].cash;
  await act('hammer'); ok(g.props[19].owner === id(b) && g.players[id(b)].cash === was - 60, 'sold to the high bidder');
  g.players[id(a)].jail = true; pushAll(room); await wait(40); await act('free:' + id(a)); ok(!g.players[id(a)].jail, 'let someone out of jail');
  const cash = g.players[id(a)].cash;
  await c.send({ t: 'a_score', id: id(a), d: 100 }); ok(a.s.me.cash === cash + 100, 'add cash');
  await c.send({ t: 'a_score', id: id(a), d: 7 }); ok(a.s.me.cash === cash + 100, 'only the steps on the panel');
  g.players[id(a)].cash = 40; await c.send({ t: 'a_score', id: id(a), d: -100 }); ok(a.s.me.cash === 0, 'never below zero'); g.players[id(a)].cash = 900;
  ok(!('scores' in b.s.adm), 'players don’t see the panel');

  // the big moments are kept
  clearTimeout(room.timer); g.debts = []; g.props[37] = { owner: id(b), h: 0, m: false }; g.props[39] = { owner: id(b), h: 3, m: false };
  const { land } = require('../server')._t; g.cur = id(a); g.players[id(a)].cash = 3000; g.players[id(a)].pos = 39; g.landing = { pid: id(a) }; g.phase = 'moving'; g.clock = null; land(room); pushAll(room); await wait(40);
  ok(c.s.game.moments.some(m => m.kind === 'rent' && m.text.includes('$1,400')), 'a monster rent'); ok(LAYOUT[39].rent[3] === 1400, 'at the right price');

  // rename, kick, block, let back in
  await c.send({ t: 'a_rename', id: id(a), name: 'annie' }); ok(a.s.me.name === 'ANNIE', 'rename');
  await c.send({ t: 'a_rename', id: id(a), name: 'bob' }); ok(a.s.me.name === 'ANNIE' && c.last('adminSay'), 'not to a name in use');
  const key = a.last('joined').token;
  await c.send({ t: 'a_kick', id: id(a), block: true }); ok(a.last('left').kicked && c.s.adm.blocked.length === 1 && !c.s.adm.players.some(p => p.name === 'ANNIE') && g.players[id(a)].bankrupt, 'kick and block');
  const again = await client(port, { t: 'rejoin', code, token: key }); ok(!again.s, 'the old phone can’t walk back in');
  await again.send({ t: 'join', code, name: 'Annie' }); ok(!again.s, 'or join by name');
  await c.send({ t: 'a_unblock', name: 'annie' }); await again.send({ t: 'join', code, name: 'Annie' }); ok(again.s && again.s.me.bankrupt, 'until they’re let back in, to watch');

  // stop here
  await b.send({ t: 'pause', on: true }); await act('finish'); ok(c.s.phase === 'gameOver' && !c.s.paused && c.s.game.why === 'early', 'call it, even while paused');
  ok(c.s.game.worth.length > 0 && c.s.game.worth[0].by[id(b)] > 0, 'net worth is in the recap');
  ok(!todo().includes('pause') && c.s.adm.scores === null, 'nothing to pause at the end');
  await act('end'); ok(c.s.phase === 'lobby', 'back to the lobby');
  await c.send({ t: 'adminOff' }); ok(!c.s.adm.on, 'lock it again');
  console.log(checks + ' admin checks passed');
  process.exit(0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
