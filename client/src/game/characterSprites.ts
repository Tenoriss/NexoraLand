import { CharacterConfig } from '../lib/api';

export type SpriteSheetName = 'Male1' | 'Male2' | 'Male3' | 'Male4' | 'Female1' | 'Female2';

export interface SpriteCharacter {
  id: string;
  sheet: SpriteSheetName;
  /** 0..3 character slot vertically inside the 256x576 sheet (each slot = 3 rows of 48px) */
  slot: 0 | 1 | 2 | 3;
  gender: 'boy' | 'girl';
  name: string;
  role: string;
}

export const SPRITE_CHARACTERS: SpriteCharacter[] = [
  // Male1
  { id: 'male1-0', sheet: 'Male1', slot: 0, gender: 'boy', name: 'Rimba', role: 'Rompi Hijau' },
  { id: 'male1-1', sheet: 'Male1', slot: 1, gender: 'boy', name: 'Samudra', role: 'Jaket Teal' },
  { id: 'male1-2', sheet: 'Male1', slot: 2, gender: 'boy', name: 'Bara', role: 'Pengembara Cokelat' },
  { id: 'male1-3', sheet: 'Male1', slot: 3, gender: 'boy', name: 'Karsa', role: 'Teknisi Kacamata' },

  // Male2
  { id: 'male2-0', sheet: 'Male2', slot: 0, gender: 'boy', name: 'Tegar', role: 'Mantel Merah' },
  { id: 'male2-1', sheet: 'Male2', slot: 1, gender: 'boy', name: 'Wira', role: 'Penjaga Hutan' },
  { id: 'male2-2', sheet: 'Male2', slot: 2, gender: 'boy', name: 'Dharma', role: 'Kemeja Violet' },
  { id: 'male2-3', sheet: 'Male2', slot: 3, gender: 'boy', name: 'Siber', role: 'Pengintai Malam' },

  // Male3
  { id: 'male3-0', sheet: 'Male3', slot: 0, gender: 'boy', name: 'Pram', role: 'Topi Petualang' },
  { id: 'male3-1', sheet: 'Male3', slot: 1, gender: 'boy', name: 'Nusa', role: 'Pilot Kacamata' },
  { id: 'male3-2', sheet: 'Male3', slot: 2, gender: 'boy', name: 'Surya', role: 'Tetua Emas' },
  { id: 'male3-3', sheet: 'Male3', slot: 3, gender: 'boy', name: 'Candra', role: 'Tetua Zamrud' },

  // Male4
  { id: 'male4-0', sheet: 'Male4', slot: 0, gender: 'boy', name: 'Bima', role: 'Pelopor Teal' },
  { id: 'male4-1', sheet: 'Male4', slot: 1, gender: 'boy', name: 'Bagas', role: 'Penjelajah Rimba' },
  { id: 'male4-2', sheet: 'Male4', slot: 2, gender: 'boy', name: 'Zaki', role: 'Rambut Siber' },
  { id: 'male4-3', sheet: 'Male4', slot: 3, gender: 'boy', name: 'Arka', role: 'Kapten Muda' },

  // Female1
  { id: 'female1-0', sheet: 'Female1', slot: 0, gender: 'girl', name: 'Luna', role: 'Rambut Zamrud' },
  { id: 'female1-1', sheet: 'Female1', slot: 1, gender: 'girl', name: 'Nadia', role: 'Pita Merah' },
  { id: 'female1-2', sheet: 'Female1', slot: 2, gender: 'girl', name: 'Kirana', role: 'Gaun Violet' },
  { id: 'female1-3', sheet: 'Female1', slot: 3, gender: 'girl', name: 'Astra', role: 'Antena Siber' },

  // Female2
  { id: 'female2-0', sheet: 'Female2', slot: 0, gender: 'girl', name: 'Sari', role: 'Klasik Merah' },
  { id: 'female2-1', sheet: 'Female2', slot: 1, gender: 'girl', name: 'Rani', role: 'Gaun Hijau' },
  { id: 'female2-2', sheet: 'Female2', slot: 2, gender: 'girl', name: 'Mira', role: 'Cendekia Teal' },
  { id: 'female2-3', sheet: 'Female2', slot: 3, gender: 'girl', name: 'Vira', role: 'Visor Siber' },
];

export function getSpriteSheetUrl(sheet: SpriteSheetName): string {
  return `/sprites/characters/${sheet}.png`;
}

export function resolveSpriteCharacter(config?: Partial<CharacterConfig> | null): SpriteCharacter {
  if (config?.spriteId) {
    const found = SPRITE_CHARACTERS.find((c) => c.id === config.spriteId);
    if (found) return found;
  }

  const isGirl = config?.gender === 'girl';
  const pool = SPRITE_CHARACTERS.filter((c) => c.gender === (isGirl ? 'girl' : 'boy'));
  const styleKey = config?.style || 'trailblazer';
  const styleOrder = ['trailblazer', 'scholar', 'ranger', 'cyber', 'navigator', 'creator'];
  const idx = Math.max(0, styleOrder.indexOf(styleKey));
  return pool[idx % pool.length] || SPRITE_CHARACTERS[0];
}
