import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'nexora-usb-test-'));
const adbLog = path.join(temporaryDirectory, 'adb-calls.jsonl');
const fakeAdb = path.join(temporaryDirectory, 'fake-adb');

fs.writeFileSync(fakeAdb, `#!/usr/bin/env node
const fs = require('fs');
const args = process.argv.slice(2);
if (process.env.NEXORA_FAKE_ADB_LOG) {
  fs.appendFileSync(process.env.NEXORA_FAKE_ADB_LOG, JSON.stringify(args) + '\\n');
}
if (args[0] === 'devices') {
  process.stdout.write(process.env.NEXORA_FAKE_ADB_DEVICES || 'List of devices attached\\n');
} else if (args.includes('reverse')) {
  process.stdout.write('');
}
`);
fs.chmodSync(fakeAdb, 0o755);

process.env.DATABASE_PATH = path.join(temporaryDirectory, 'nexora-usb-test.db');
process.env.ADMIN_USERNAME = 'usbtest';
process.env.ADMIN_PASSWORD = 'usb-test-password';
process.env.ADB_PATH = fakeAdb;
process.env.NEXORA_FAKE_ADB_LOG = adbLog;
process.env.NEXORA_FAKE_ADB_DEVICES = 'List of devices attached\nNEXORA123\tdevice\n';

const { initializeDatabase } = await import('../database/initialize.js');
const { createApp } = await import('../app.js');
const { db } = await import('../database/db.js');
const { controllerPort, parseAdbDevices } = await import('../utils/usb.js');
const { classifyUsbNetworkCandidate } = await import('../utils/network.js');

initializeDatabase();
const server = http.createServer(createApp());
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
const api = `http://127.0.0.1:${address.port}/api`;

async function json(url, options) {
  const response = await fetch(url, options);
  return { response, body: await response.json() };
}

function post(body) {
  return { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}

function adbCalls() {
  if (!fs.existsSync(adbLog)) return [];
  return fs.readFileSync(adbLog, 'utf8').trim().split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
}

test('USB controller pairing uses a real adb reverse tunnel and validates the session', async (t) => {
  await t.test('parses adb device states', () => {
    assert.deepEqual(parseAdbDevices('List of devices attached\nABC\tdevice\nDEF\tunauthorized\n'), [
      { serial: 'ABC', state: 'device' },
      { serial: 'DEF', state: 'unauthorized' },
    ]);
  });

  await t.test('recognizes iPhone USB tethering interfaces', async () => {
    assert.deepEqual(classifyUsbNetworkCandidate('en7', '172.20.10.2'), {
      name: 'en7', address: '172.20.10.2', reason: 'Hotspot iPhone via USB',
    });
    assert.deepEqual(classifyUsbNetworkCandidate('Apple Mobile Device Ethernet', '192.168.55.2'), {
      name: 'Apple Mobile Device Ethernet', address: '192.168.55.2', reason: 'Antarmuka iPhone USB',
    });
    assert.equal(classifyUsbNetworkCandidate('Wi-Fi', '192.168.1.20'), null);

    const network = await json(`${api}/network`);
    assert.equal(network.response.status, 200);
    assert.ok(Array.isArray(network.body.usbNetworkCandidates));
    assert.ok(network.body.usbPort > 0);
  });

  const registered = await json(`${api}/players/register`, post({ playerName: 'USB Explorer', schoolName: 'Lab Kabel' }));
  const sessionResponse = await json(`${api}/sessions`, post({ playerId: registered.body.player.id }));
  const session = sessionResponse.body.session;

  await t.test('rejects an invalid token without invoking adb', async () => {
    const before = adbCalls().length;
    const result = await json(`${api}/sessions/${session.id}/usb`, post({ token: 'wrong-token' }));
    assert.equal(result.response.status, 403);
    assert.equal(result.body.code, 'INVALID_SESSION');
    assert.equal(adbCalls().length, before);
  });

  await t.test('creates an adb reverse tunnel and loopback controller URL', async () => {
    const result = await json(`${api}/sessions/${session.id}/usb`, post({ token: session.token }));
    assert.equal(result.response.status, 200);
    assert.equal(result.body.ok, true);
    assert.equal(result.body.code, 'USB_READY');
    assert.equal(result.body.device, 'NEXORA123');
    assert.equal(result.body.opened, true);
    assert.equal(result.body.port, controllerPort());
    assert.equal(result.body.command, `adb reverse tcp:${controllerPort()} tcp:${controllerPort()}`);

    const controllerUrl = new URL(result.body.controllerUrl);
    assert.equal(controllerUrl.hostname, '127.0.0.1');
    assert.equal(Number(controllerUrl.port), controllerPort());
    assert.equal(controllerUrl.pathname, '/controller');
    assert.equal(controllerUrl.searchParams.get('session'), session.id);
    assert.equal(controllerUrl.searchParams.get('token'), session.token);
    assert.equal(controllerUrl.searchParams.get('via'), 'usb-android');

    const reverseCall = adbCalls().find((args) => args.includes('reverse'));
    assert.deepEqual(reverseCall, [
      '-s', 'NEXORA123', 'reverse', `tcp:${controllerPort()}`, `tcp:${controllerPort()}`,
    ]);
    const openCall = adbCalls().find((args) => args.includes('shell'));
    assert.deepEqual(openCall.slice(0, 8), [
      '-s', 'NEXORA123', 'shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d',
    ]);
    assert.match(openCall[8], /^'http:\/\/127\.0\.0\.1:/);
    assert.match(openCall[8], /&token=/);

    const activity = db.prepare("SELECT * FROM activity_logs WHERE activity_type = 'controller_usb_ready'").get();
    assert.ok(activity);
    assert.equal(activity.session_id, session.id);
  });

  await t.test('reports unauthorized and multiple devices without guessing', async () => {
    process.env.NEXORA_FAKE_ADB_DEVICES = 'List of devices attached\nLOCKED1\tunauthorized\n';
    const unauthorized = await json(`${api}/sessions/${session.id}/usb`, post({ token: session.token }));
    assert.equal(unauthorized.response.status, 409);
    assert.equal(unauthorized.body.code, 'UNAUTHORIZED');
    assert.match(unauthorized.body.error, /Izinkan debugging USB/);

    process.env.NEXORA_FAKE_ADB_DEVICES = 'List of devices attached\nPHONE1\tdevice\nPHONE2\tdevice\n';
    const multiple = await json(`${api}/sessions/${session.id}/usb`, post({ token: session.token }));
    assert.equal(multiple.response.status, 409);
    assert.equal(multiple.body.code, 'MULTIPLE_DEVICES');
    assert.deepEqual(multiple.body.devices, [
      { serial: 'PHONE1', state: 'device' },
      { serial: 'PHONE2', state: 'device' },
    ]);
  });

  await t.test('returns an actionable error when adb is unavailable', async () => {
    process.env.ADB_PATH = path.join(temporaryDirectory, 'missing-adb');
    const result = await json(`${api}/sessions/${session.id}/usb`, post({ token: session.token }));
    assert.equal(result.response.status, 503);
    assert.equal(result.body.code, 'ADB_NOT_FOUND');
    assert.match(result.body.error, /Platform-Tools/);
    process.env.ADB_PATH = fakeAdb;
  });
});

test.after(() => {
  server.close();
  db.close();
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
});
