import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const execFileAsync = promisify(execFile);

export function controllerPort() {
  return Number(
    process.env.NODE_ENV === 'production'
      ? process.env.PORT || 3001
      : process.env.CLIENT_PORT || 5173,
  );
}

function resolveAdbExecutable() {
  if (process.env.ADB_PATH?.trim()) return process.env.ADB_PATH.trim();

  const executable = process.platform === 'win32' ? 'adb.exe' : 'adb';
  const sdkRoots = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT].filter(Boolean);
  const candidates = [
    ...sdkRoots.map((root) => path.join(root, 'platform-tools', executable)),
    path.join(os.homedir(), 'Library', 'Android', 'sdk', 'platform-tools', executable),
    path.join(os.homedir(), 'Android', 'Sdk', 'platform-tools', executable),
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk', 'platform-tools', executable) : '',
  ].filter(Boolean);

  return candidates.find((candidate) => fs.existsSync(candidate)) || executable;
}

export function parseAdbDevices(output = '') {
  return String(output)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^List of devices attached/i.test(line) && !line.startsWith('*'))
    .map((line) => line.split(/\s+/))
    .filter((parts) => parts.length >= 2)
    .map(([serial, state]) => ({ serial, state }));
}

function adbFailure(error, fallback) {
  if (error?.code === 'ENOENT') {
    return {
      ok: false,
      code: 'ADB_NOT_FOUND',
      error: 'Android Platform-Tools (adb) belum terpasang atau belum masuk PATH laptop.',
    };
  }

  const detail = String(error?.stderr || error?.stdout || error?.message || '')
    .trim()
    .split(/\r?\n/)
    .slice(-2)
    .join(' ')
    .slice(0, 280);

  return {
    ok: false,
    code: 'ADB_ERROR',
    error: fallback,
    detail: detail || undefined,
  };
}

/**
 * Makes the laptop's local NEXORA port available on an Android device as
 * http://127.0.0.1:<port>. This is a real USB tunnel through ADB; no Wi-Fi
 * or internet connection is needed after the controller page has loaded.
 */
export async function enableUsbController({ port = controllerPort(), serial = '', openUrl = '' } = {}) {
  const adb = resolveAdbExecutable();
  const run = (args) => execFileAsync(adb, args, {
    timeout: 10000,
    windowsHide: true,
    maxBuffer: 1024 * 1024,
  });

  let output;
  try {
    const result = await run(['devices']);
    output = result.stdout;
  } catch (error) {
    return { ...adbFailure(error, 'Perintah adb tidak dapat dijalankan.'), port };
  }

  const devices = parseAdbDevices(output);
  const authorized = devices.filter((device) => device.state === 'device');
  const unauthorized = devices.filter((device) => device.state === 'unauthorized');
  const offline = devices.filter((device) => device.state === 'offline');

  if (serial && !devices.some((device) => device.serial === serial)) {
    return {
      ok: false,
      code: 'DEVICE_NOT_FOUND',
      error: 'Perangkat USB yang dipilih tidak ditemukan. Cabut dan pasang kembali kabelnya.',
      devices,
      port,
    };
  }

  if (!authorized.length) {
    if (unauthorized.length) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'Buka kunci HP lalu ketuk “Izinkan debugging USB”. Jika tidak muncul, cabut dan pasang kembali kabel USB.',
        devices,
        port,
      };
    }
    if (offline.length) {
      return {
        ok: false,
        code: 'OFFLINE',
        error: 'HP terdeteksi tetapi statusnya offline. Cabut kabel, buka kunci HP, lalu hubungkan kembali.',
        devices,
        port,
      };
    }
    return {
      ok: false,
      code: 'NO_DEVICE',
      error: 'Belum ada HP Android yang terdeteksi. Sambungkan kabel data, aktifkan Debugging USB, lalu coba lagi.',
      devices,
      port,
    };
  }

  if (!serial && authorized.length > 1) {
    return {
      ok: false,
      code: 'MULTIPLE_DEVICES',
      error: 'Lebih dari satu HP terdeteksi. Pilih HP yang akan digunakan.',
      devices: authorized,
      port,
    };
  }

  const selected = serial
    ? authorized.find((device) => device.serial === serial)
    : authorized[0];

  if (!selected) {
    return {
      ok: false,
      code: 'UNAUTHORIZED',
      error: 'HP yang dipilih belum mengizinkan Debugging USB.',
      devices,
      port,
    };
  }

  const safeUrl = openUrl.startsWith(`http://127.0.0.1:${port}/controller?`) ? openUrl : '';

  try {
    await run(['-s', selected.serial, 'reverse', `tcp:${port}`, `tcp:${port}`]);

    // Open the controller directly on the phone when possible. ADB shell
    // parses its command on-device, so quote the URL to keep both query
    // parameters together. Failure here is non-fatal: the QR remains usable.
    let opened = false;
    if (safeUrl) {
      try {
        await run([
          '-s', selected.serial, 'shell', 'am', 'start',
          '-a', 'android.intent.action.VIEW',
          '-d', `'${safeUrl}'`,
        ]);
        opened = true;
      } catch {
        opened = false;
      }
    }

    return {
      ok: true,
      code: 'USB_READY',
      device: selected.serial,
      port,
      opened,
      message: `Terowongan USB aktif untuk ${selected.serial}.`,
    };
  } catch (error) {
    return {
      ...adbFailure(error, 'Gagal membuat terowongan USB. Periksa kabel, izin debugging, dan versi Android (minimal Android 5).'),
      devices,
      port,
    };
  }
}
