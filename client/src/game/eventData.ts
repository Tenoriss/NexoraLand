import { CharacterConfig } from '../lib/api';
import { getRegionLayout } from './Island';
import { getRegionContent } from './regions';
import { OrbItem, ZoneQuizQuestion } from './multiplayerTypes';

export interface BotProfile {
  id: string;
  name: string;
  school: string;
  config: CharacterConfig;
}

export const BOT_PROFILES: BotProfile[] = [
  {
    id: 'bot-sari',
    name: 'Sari (Bot)',
    school: 'Bot Penjelajah',
    config: {
      gender: 'girl',
      style: 'scholar',
      spriteId: 'female2-0',
      hairStyle: 'ponytail',
      hatStyle: 'headband',
      skin: '#E0A882',
      shirt: '#00A7C4',
      pants: '#003641',
      hair: '#2B2118',
      hat: true,
    },
  },
  {
    id: 'bot-raka',
    name: 'Raka (Bot)',
    school: 'Bot Penjelajah',
    config: {
      gender: 'boy',
      style: 'ranger',
      spriteId: 'male3-0',
      hairStyle: 'spiky',
      hatStyle: 'explorer',
      skin: '#C98D64',
      shirt: '#4F8A3D',
      pants: '#3E3328',
      hair: '#1F1B18',
      hat: true,
    },
  },
  {
    id: 'bot-nina',
    name: 'Nina (Bot)',
    school: 'Bot Penjelajah',
    config: {
      gender: 'girl',
      style: 'cyber',
      spriteId: 'female1-3',
      hairStyle: 'pigtails',
      hatStyle: 'none',
      skin: '#F1C29B',
      shirt: '#6B4E8C',
      pants: '#1E293B',
      hair: '#4A2C2A',
      hat: false,
    },
  },
];

export const ZONE_QUIZ_BANK: ZoneQuizQuestion[] = [
  {
    question: 'Bagian sistem informasi yang mengolah data mentah menjadi informasi berguna disebut…',
    options: ['Input', 'Process', 'Output', 'Storage'],
    answer: 1,
  },
  {
    question: 'Contoh perangkat atau tindakan yang termasuk tahap INPUT adalah…',
    options: ['Mencetak struk', 'Menampilkan grafik', 'Memindai QR Code', 'Menyimpan arsip'],
    answer: 2,
  },
  {
    question: 'Jika menerima tautan hadiah mencurigakan lewat chat, tindakan paling aman adalah…',
    options: ['Klik dan isi data', 'Sebarkan ke grup', 'Abaikan & hapus pesan', 'Kirim OTP dulu'],
    answer: 2,
  },
  {
    question: 'Kunci kombinasi yang paling kuat untuk akun penting adalah…',
    options: ['12345678', 'Tanggal lahir', 'Nama panggilan', 'Huruf, angka & simbol unik'],
    answer: 3,
  },
  {
    question: 'Kode OTP (One-Time Password) yang masuk lewat SMS sebaiknya…',
    options: ['Dibagikan ke admin', 'Dirahasiakan sendiri', 'Diposting ke story', 'Dipakai bersama teman'],
    answer: 1,
  },
  {
    question: 'Energi terbarukan yang memanfaatkan uap panas dari dalam bumi adalah…',
    options: ['Panas bumi', 'Batu bara', 'Minyak bumi', 'Gas alam'],
    answer: 0,
  },
  {
    question: 'Dalam ekosistem hutan, peran utama jamur adalah sebagai…',
    options: ['Predator puncak', 'Pengurai sisa organisme', 'Penghasil logam', 'Penghalang angin'],
    answer: 1,
  },
  {
    question: 'Saat benda padat dipanaskan hingga melewati titik lelehnya, benda akan…',
    options: ['Membeku', 'Mencair', 'Menyublim', 'Mengembun'],
    answer: 1,
  },
  {
    question: 'Protokol web yang mengenkripsi komunikasi antara browser dan server adalah…',
    options: ['HTTP', 'FTP', 'HTTPS', 'SMTP'],
    answer: 2,
  },
  {
    question: 'Perubahan ukuran data menjadi ringkasan/grafik agar mudah dibaca pimpinan termasuk…',
    options: ['Output informasi', 'Perusakan data', 'Phishing', 'Reset perangkat'],
    answer: 0,
  },
];

function getObstacles(regionId: string): Array<{ x: number; z: number; r: number }> {
  const layout = getRegionLayout(regionId);
  const region = getRegionContent(regionId);
  return [
    { x: layout.infoCenter.pos[0], z: layout.infoCenter.pos[1], r: 2.5 },
    { x: layout.dataCrystal[0], z: layout.dataCrystal[1], r: 1.4 },
    { x: layout.ipo.input[0], z: layout.ipo.input[1], r: 1.5 },
    { x: layout.ipo.process[0], z: layout.ipo.process[1], r: 1.5 },
    { x: layout.ipo.output[0], z: layout.ipo.output[1], r: 1.5 },
    { x: layout.cyber[0], z: layout.cyber[1], r: 3.1 },
    { x: layout.landmark.pos[0], z: layout.landmark.pos[1], r: 2.6 },
    { x: region.discoveryPosition[0], z: region.discoveryPosition[1], r: 1.5 },
    ...layout.props.map((item) => ({ x: item.pos[0], z: item.pos[1], r: 0.9 * item.scale })),
    ...layout.rocks.map((rock) => ({ x: rock.pos[0], z: rock.pos[1], r: 1.1 * rock.scale })),
  ];
}

function isWalkable(x: number, z: number, obstacles: Array<{ x: number; z: number; r: number }>, pad = 0.7) {
  if (Math.hypot(x, z) > 15.2) return false;
  for (const obs of obstacles) {
    if (Math.hypot(x - obs.x, z - obs.z) < obs.r + pad) return false;
  }
  return true;
}

function findNearestClearSpot(
  targetX: number,
  targetZ: number,
  obstacles: Array<{ x: number; z: number; r: number }>,
  pad = 1.4,
): [number, number] {
  if (isWalkable(targetX, targetZ, obstacles, pad)) return [targetX, targetZ];
  for (let radius = 1; radius <= 7; radius += 1) {
    for (let step = 0; step < 12; step += 1) {
      const angle = (step / 12) * Math.PI * 2;
      const nx = Number((targetX + Math.cos(angle) * radius).toFixed(2));
      const nz = Number((targetZ + Math.sin(angle) * radius).toFixed(2));
      if (isWalkable(nx, nz, obstacles, pad)) return [nx, nz];
    }
  }
  return [targetX, targetZ];
}

export function getZoneQuizPads(regionId: string): Array<{ label: 'A' | 'B' | 'C' | 'D'; index: number; pos: [number, number]; color: string }> {
  const obstacles = getObstacles(regionId);
  const anchors: Array<{ label: 'A' | 'B' | 'C' | 'D'; index: number; target: [number, number]; color: string }> = [
    { label: 'A', index: 0, target: [-6.2, -5.8], color: '#00A7C4' },
    { label: 'B', index: 1, target: [6.2, -5.8], color: '#84CC16' },
    { label: 'C', index: 2, target: [-6.2, 5.8], color: '#F59E0B' },
    { label: 'D', index: 3, target: [6.2, 5.8], color: '#EC4899' },
  ];
  return anchors.map((item) => ({
    label: item.label,
    index: item.index,
    pos: findNearestClearSpot(item.target[0], item.target[1], obstacles, 1.45),
    color: item.color,
  }));
}

export function generateOrbs(regionId: string, seed = 1): OrbItem[] {
  const obstacles = getObstacles(regionId);
  const orbs: OrbItem[] = [];
  let cursor = Math.abs(seed) % 997 + 1;
  const nextRand = () => {
    cursor = (cursor * 16807) % 2147483647;
    return (cursor - 1) / 2147483646;
  };

  let attempts = 0;
  while (orbs.length < 15 && attempts < 240) {
    attempts += 1;
    const angle = nextRand() * Math.PI * 2;
    const dist = 2.4 + nextRand() * 12.6;
    const x = Number((Math.cos(angle) * dist).toFixed(2));
    const z = Number((Math.sin(angle) * dist).toFixed(2));
    if (!isWalkable(x, z, obstacles, 0.85)) continue;
    if (orbs.some((o) => Math.hypot(o.x - x, o.z - z) < 2.5)) continue;
    const gold = orbs.length < 3;
    orbs.push({
      id: `orb-${seed}-${orbs.length}`,
      x,
      z,
      value: gold ? 3 : 1,
      gold,
      collectedBy: null,
    });
  }
  return orbs;
}

export function pickZoneQuizQuestions(seed = 1, count = 3): ZoneQuizQuestion[] {
  const pool = [...ZONE_QUIZ_BANK];
  const picked: ZoneQuizQuestion[] = [];
  let idx = Math.abs(seed);
  while (picked.length < count && pool.length > 0) {
    idx = (idx * 7 + 3) % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}
