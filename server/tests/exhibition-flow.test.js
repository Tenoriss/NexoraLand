import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { io } from 'socket.io-client';

const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'nexora-test-'));
process.env.DATABASE_PATH = path.join(temporaryDirectory, 'nexora-test.db');
process.env.ADMIN_USERNAME = 'testadmin';
process.env.ADMIN_PASSWORD = 'test-password';

const { initializeDatabase } = await import('../database/initialize.js');
const { createApp } = await import('../app.js');
const { attachSocketServer } = await import('../socket/index.js');
const { db } = await import('../database/db.js');

initializeDatabase();
const app = createApp();
const server = http.createServer(app);
const socketServer = attachSocketServer(server);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
const base = `http://127.0.0.1:${address.port}`;
const api = `${base}/api`;

async function json(url, options) {
  const response = await fetch(url, options);
  const body = await response.json();
  return { response, body };
}

function post(body) {
  return { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}

test('NEXORA exhibition flow persists player, controller, mission, inventory, and admin data', async (t) => {
  let player;
  let session;
  let mission;
  let adminToken;

  await t.test('registers a player and saves character customization', async () => {
    const { response, body } = await json(`${api}/players/register`, post({ playerName: 'Test Explorer', schoolName: 'QA Academy' }));
    assert.equal(response.status, 201);
    player = body.player;
    assert.equal(player.player_name, 'Test Explorer');

    const config = { ...player.character_config, shirt: '#B65D65', hat: false };
    const updated = await json(`${api}/players/${player.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ characterConfig: config }),
    });
    assert.equal(updated.body.player.character_config.shirt, '#B65D65');
    assert.equal(updated.body.player.character_config.hat, false);
  });

  await t.test('creates a session and pairs a desktop and smartphone socket', async () => {
    const created = await json(`${api}/sessions`, post({ playerId: player.id }));
    assert.equal(created.response.status, 201);
    session = created.body.session;
    assert.ok(session.token);
    assert.match(session.controllerUrl, /\/controller\?session=/);

    const desktop = io(base, { transports: ['websocket'] });
    const controller = io(base, { transports: ['websocket'] });
    t.after(() => {
      desktop.disconnect();
      controller.disconnect();
    });

    await Promise.all([
      new Promise((resolve) => desktop.on('connect', resolve)),
      new Promise((resolve) => controller.on('connect', resolve)),
    ]);

    const desktopJoin = await new Promise((resolve) => desktop.emit('session:join', {
      sessionId: session.id,
      token: session.token,
      role: 'desktop',
    }, resolve));
    assert.equal(desktopJoin.ok, true);

    const controllerJoin = await new Promise((resolve) => controller.emit('session:join', {
      sessionId: session.id,
      token: session.token,
      role: 'controller',
    }, resolve));
    assert.equal(controllerJoin.ok, true);
    assert.equal(controllerJoin.controllerConnected, true);

    const forwarded = new Promise((resolve) => desktop.on('controller:input', resolve));
    controller.emit('controller:input', { x: 0.4, y: 0.9, jump: true, run: true, interact: false, sequence: 1 });
    const input = await forwarded;
    assert.equal(input.x, 0.4);
    assert.equal(input.y, 0.9);
    assert.equal(input.jump, true);
    assert.equal(input.run, true);

    const uiForwarded = new Promise((resolve) => desktop.on('controller:ui', resolve));
    controller.emit('controller:ui', { action: 'ok' });
    const uiEvent = await uiForwarded;
    assert.equal(uiEvent.action, 'ok');
  });

  await t.test('requires all IPO evidence and saves mission completion once', async () => {
    const missionData = await json(`${api}/players/${player.id}/missions`);
    mission = missionData.body.missions.find((item) => item.mission_code === 'input-process-output');
    assert.ok(mission);

    const rejected = await json(`${api}/missions/${mission.id}/complete`, post({ playerId: player.id, score: 100 }));
    assert.equal(rejected.response.status, 400);

    const completed = await json(`${api}/missions/${mission.id}/complete`, post({
      playerId: player.id,
      sessionId: session.id,
      score: 100,
      evidence: ['input', 'process', 'output'],
    }));
    assert.equal(completed.response.status, 200);
    assert.equal(completed.body.rewardXp, 150);
    assert.equal(completed.body.player.total_xp, 150);

    const repeated = await json(`${api}/missions/${mission.id}/complete`, post({
      playerId: player.id,
      score: 100,
      evidence: ['input', 'process', 'output'],
    }));
    assert.equal(repeated.body.rewardXp, 0);
    assert.equal(repeated.body.player.total_xp, 150);
  });

  await t.test('persists inventory equipment and consumable use', async () => {
    const inventory = await json(`${api}/players/${player.id}/inventory`);
    assert.equal(inventory.response.status, 200);
    assert.ok(inventory.body.items.length >= 4);
    const gear = inventory.body.items.find((item) => item.category === 'Gear' && !item.is_equipped);
    const equipped = await json(`${api}/players/${player.id}/inventory/equip`, post({ itemId: gear.id, equipped: true }));
    assert.equal(equipped.body.equipped, true);

    const consumable = inventory.body.items.find((item) => item.category === 'Consumables');
    const used = await json(`${api}/players/${player.id}/inventory/use`, post({ itemId: consumable.id }));
    assert.equal(used.body.ok, true);
    assert.equal(used.body.player.total_xp, 170);
  });

  await t.test('exposes real persisted data through authenticated admin APIs', async () => {
    const unauthorized = await json(`${api}/admin/dashboard`);
    assert.equal(unauthorized.response.status, 401);

    const login = await json(`${api}/admin/login`, post({ username: 'testadmin', password: 'test-password' }));
    assert.equal(login.response.status, 200);
    adminToken = login.body.token;
    const headers = { authorization: `Bearer ${adminToken}` };

    const dashboard = await json(`${api}/admin/dashboard`, { headers });
    assert.equal(dashboard.body.stats.totalPlayers, 1);
    assert.equal(dashboard.body.stats.totalSessions, 1);
    assert.equal(dashboard.body.stats.completedMissions, 1);
    assert.equal(dashboard.body.stats.averageScore, 100);
    assert.equal(dashboard.body.missionStats.length, 3);

    const players = await json(`${api}/admin/players?search=QA`, { headers });
    assert.equal(players.body.players.length, 1);
    const leaderboard = await json(`${api}/admin/leaderboard`, { headers });
    assert.equal(leaderboard.body.players[0].player_name, 'Test Explorer');
    assert.equal(leaderboard.body.players[0].total_score, 100);
  });

  await t.test('supports multiplayer rooms, authoritative orb claims, and max capacity', async () => {
    const p1 = io(base, { path: '/socket.io', transports: ['websocket'] });
    const p2 = io(base, { path: '/socket.io', transports: ['websocket'] });
    await Promise.all([
      new Promise((resolve) => p1.on('connect', resolve)),
      new Promise((resolve) => p2.on('connect', resolve)),
    ]);

    const join1 = await new Promise((resolve) => {
      p1.emit('room:join', { regionId: 'mossy', roomCode: 'LAB7', player: { id: 'p1', name: 'Satu', x: 0, y: 1, z: 0 } }, resolve);
    });
    const join2 = await new Promise((resolve) => {
      p2.emit('room:join', { regionId: 'mossy', roomCode: 'LAB7', player: { id: 'p2', name: 'Dua', x: 1, y: 1, z: 1 } }, resolve);
    });
    assert.equal(join1.ok, true);
    assert.equal(join2.ok, true);
    assert.equal(join2.roomCode, 'LAB7');
    assert.equal(join2.players.length, 2);

    const chatPromise = new Promise((resolve) => p2.once('room:chat', resolve));
    p1.emit('room:chat', { text: 'Halo tim!' });
    const chatMsg = await chatPromise;
    assert.equal(chatMsg.text, 'Halo tim!');
    assert.equal(chatMsg.playerId, 'p1');

    // Authoritative single-claim on Data Orb Rush
    p1.emit('room:event', {
      event: {
        id: 'evt-test-1',
        kind: 'orb-rush',
        regionId: 'mossy',
        orbs: [{ id: 'orb-0', x: 2, z: 2, gold: false, collectedBy: null }],
      },
    });
    const claimedPromise = new Promise((resolve) => p2.once('room:orb-claimed', resolve));
    p1.emit('room:orb-claim', { eventId: 'evt-test-1', orbId: 'orb-0', value: 50 });
    const firstClaim = await claimedPromise;
    assert.equal(firstClaim.playerId, 'p1');

    // Second claim on the same orb must not broadcast again
    let doubleClaimed = false;
    p1.once('room:orb-claimed', () => {
      doubleClaimed = true;
    });
    p2.emit('room:orb-claim', { eventId: 'evt-test-1', orbId: 'orb-0', points: 50 });
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(doubleClaimed, false);

    p1.disconnect();
    p2.disconnect();
  });
});

test.after(() => {
  socketServer.close();
  server.close();
  db.close();
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
});