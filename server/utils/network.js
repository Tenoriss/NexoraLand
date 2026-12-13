import os from 'node:os';

export function getNetworkCandidates() {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const [name, addresses] of Object.entries(interfaces)) {
    for (const address of addresses || []) {
      if (address.family === 'IPv4' && !address.internal) {
        candidates.push({ name, address: address.address });
      }
    }
  }
  return candidates.filter(({ address }) => !address.startsWith('169.254.'));
}

export function getLanAddress() {
  const candidates = getNetworkCandidates();

  // Link-local 169.254.x.x addresses (common in containers/VMs) are not
  // reachable from a phone on the exhibition Wi-Fi.
  const usable = candidates;
  const privateAddress = usable.find(({ address }) =>
    /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address),
  );
  const namedInterface = usable.find(({ name }) => /wi-?fi|wlan|ethernet/i.test(name));

  return (privateAddress || namedInterface || usable[0])?.address || '127.0.0.1';
}

export function getPublicBaseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) return process.env.PUBLIC_BASE_URL.replace(/\/$/, '');

  const isProduction = process.env.NODE_ENV === 'production';
  const port = isProduction ? process.env.PORT || 3001 : process.env.CLIENT_PORT || 5173;
  return `http://${getLanAddress()}:${port}`;
}

export function createControllerUrl(req, sessionId, token) {
  const base = getPublicBaseUrl(req);
  return `${base}/controller?session=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(token)}`;
}
export function createUsbControllerUrl(sessionId, token, port) {
  const params = `session=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(token)}`;
  return `http://127.0.0.1:${port}/controller?${params}&via=usb-android`;
}

export function classifyUsbNetworkCandidate(name = '', address = '') {
  const label = String(name);
  if (/^(172\.20\.10\.)/.test(address)) {
    return { name, address, reason: 'Hotspot iPhone via USB' };
  }
  if (/ipheth|iphone|apple|remote\s*ndis|rndis/i.test(label)) {
    return { name, address, reason: 'Antarmuka iPhone USB' };
  }
  if (/usb/i.test(label)) {
    return { name, address, reason: 'Antarmuka jaringan USB' };
  }
  return null;
}

export function getUsbNetworkCandidates() {
  return getNetworkCandidates()
    .map(({ name, address }) => classifyUsbNetworkCandidate(name, address))
    .filter(Boolean);
}
