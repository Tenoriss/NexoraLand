import http from 'node:http';
import { createApp } from './app.js';
import { initializeDatabase } from './database/initialize.js';
import { attachSocketServer } from './socket/index.js';
import { getLanAddress } from './utils/network.js';
import { db } from './database/db.js';

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';

initializeDatabase();
const app = createApp();
const httpServer = http.createServer(app);
attachSocketServer(httpServer, true);

httpServer.listen(PORT, HOST, () => {
  const lan = getLanAddress();
  console.log('\n  NEXORA: Smart Island server');
  console.log(`  API:       http://localhost:${PORT}/api`);
  console.log(`  Network:   http://${lan}:${PORT}/api`);
  console.log(`  Client:    http://${lan}:${process.env.CLIENT_PORT || 5173}`);
  console.log('  USB:       Pair phone > Kabel USB (Android ADB / iPhone hotspot)');
  console.log('  Press Ctrl+C to stop.\n');
});

function shutdown() {
  httpServer.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);