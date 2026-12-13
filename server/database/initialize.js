import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { db, now } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const missionSeeds = [
  {
    code: 'data-explorer',
    title: 'Data Explorer',
    description: 'Jelajahi Pusat Informasi dan temukan bagaimana data mentah menjadi informasi yang berguna.',
    location: 'Pusat Informasi',
    reward: 100,
  },
  {
    code: 'input-process-output',
    title: 'Input · Process · Output',
    description: 'Temukan tiga stasiun IPO dan pelajari bagaimana sistem informasi mengubah masukan menjadi keluaran.',
    location: 'Hutan Inovasi',
    reward: 150,
  },
  {
    code: 'cyber-guardian',
    title: 'Cyber Guardian',
    description: 'Uji insting keamanan siber di Zona Siber dan jadilah warga digital yang lebih aman.',
    location: 'Zona Siber',
    reward: 200,
  },
];

const itemSeeds = [
  ['explorer-backpack', 'Ransel Penjelajah', 'Gear', 'Ransel tangguh untuk setiap ekspedisi di pulau.', 'backpack', 0],
  ['compass', 'Kompas Penunjuk Arah', 'Gear', 'Pakai untuk menjaga arah selama menjelajah.', 'compass', 0],
  ['coconut-water', 'Air Kelapa', 'Consumables', 'Minuman segar. Memberikan 20 XP saat digunakan.', 'cup-soda', 20],
  ['star-fruit', 'Buah Belimbing', 'Consumables', 'Camilan manis khas pulau. Memberikan 10 XP saat digunakan.', 'apple', 10],
  ['data-crystal', 'Kristal Data', 'Relics', 'Serpihan mengkristal dari basis data pertama di pulau.', 'gem', 0],
  ['ancient-circuit', 'Sirkuit Kuno', 'Relics', 'Relik misterius yang berdengung dengan kekuatan pemrosesan.', 'cpu', 0],
];

export function initializeDatabase({ resetAdmin = false } = {}) {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);

  const insertMission = db.prepare(
    `INSERT OR IGNORE INTO missions (mission_code, title, description, location, reward_xp, is_active)
     VALUES (@code, @title, @description, @location, @reward, 1)`,
  );
  const insertItem = db.prepare(
    `INSERT OR IGNORE INTO inventory_items
      (item_code, item_name, category, description, icon, effect_value)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );

  db.transaction(() => {
    missionSeeds.forEach((mission) => insertMission.run(mission));
    itemSeeds.forEach((item) => insertItem.run(...item));
  })();

  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'nexora2026';
  const existing = db.prepare('SELECT id FROM admins WHERE username = ?').get(username);

  if (!existing) {
    db.prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)').run(
      username,
      bcrypt.hashSync(password, 12),
    );
    console.log(`[database] Local admin "${username}" initialized.`);
  } else if (resetAdmin) {
    db.prepare('UPDATE admins SET password_hash = ? WHERE username = ?').run(
      bcrypt.hashSync(password, 12),
      username,
    );
    console.log(`[database] Password for admin "${username}" reset.`);
  }

  db.prepare('UPDATE game_sessions SET status = ?, controller_connected = 0 WHERE status != ?').run(
    'ended',
    'ended',
  );
  console.log('[database] NEXORA database ready.');
}

export function grantStarterInventory(playerId) {
  const starterItems = ['explorer-backpack', 'compass', 'coconut-water', 'star-fruit'];
  const findItem = db.prepare('SELECT id FROM inventory_items WHERE item_code = ?');
  const insert = db.prepare(
    `INSERT OR IGNORE INTO player_inventory (player_id, item_id, quantity, is_equipped)
     VALUES (?, ?, ?, ?)`,
  );
  db.transaction(() => {
    starterItems.forEach((code, index) => {
      const item = findItem.get(code);
      if (item) insert.run(playerId, item.id, code === 'coconut-water' || code === 'star-fruit' ? 2 : 1, index === 0 ? 1 : 0);
    });
  })();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  initializeDatabase({ resetAdmin: process.argv.includes('--reset-admin') });
  db.close();
}