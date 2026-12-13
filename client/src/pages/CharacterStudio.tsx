import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { ArrowLeft, ArrowRight, Check, Dices, Rotate3D, Save, Sparkles, UserRound } from 'lucide-react';
import { Badge, Button, Logo, Panel } from '../components/ui';
import { useToast } from '../components/ui';
import { useGame } from '../context/GameContext';
import { CharacterConfig } from '../lib/api';
import { CharacterModel } from '../game/CharacterModel';
import { getSpriteSheetUrl, resolveSpriteCharacter, SPRITE_CHARACTERS, SpriteCharacter } from '../game/characterSprites';
import { ProfileMenu } from '../components/ProfileMenu';

function SpriteThumb({ sprite }: { sprite: SpriteCharacter }) {
  // Each sheet is 256x576 (8 cols x 12 rows of 32x48).
  // Show Front idle frame (col = 0, row = slot * 3 + 1) scaled 1.5x -> 48x72 box!
  const row = sprite.slot * 3 + 1;
  return (
    <div
      className="mx-auto h-[66px] w-[44px] shrink-0 overflow-hidden"
      style={{
        backgroundImage: `url(${getSpriteSheetUrl(sprite.sheet)})`,
        backgroundSize: '352px 792px', // 8*44 x 12*66
        backgroundPosition: `0px -${row * 66}px`,
        backgroundRepeat: 'no-repeat',
        imageRendering: 'pixelated',
      }}
      aria-hidden="true"
    />
  );
}

export default function CharacterStudio() {
  const { player, saveCharacter } = useGame();
  const [config, setConfig] = useState<CharacterConfig>(() => {
    const base: CharacterConfig = {
      gender: 'boy',
      hairStyle: 'classic',
      hatStyle: 'explorer',
      ...player!.character_config,
    };
    const resolved = resolveSpriteCharacter(base);
    return { ...base, spriteId: resolved.id, gender: resolved.gender };
  });
  const [filter, setFilter] = useState<'all' | 'boy' | 'girl'>('all');
  const [previewMoving, setPreviewMoving] = useState(false);
  const [saving, setSaving] = useState(false);
  const { notify } = useToast();
  const navigate = useNavigate();

  const activeSprite = useMemo(() => resolveSpriteCharacter(config), [config]);
  const pendingInvite = sessionStorage.getItem('nexora_pending_invite');
  const visibleSprites = useMemo(
    () => (filter === 'all' ? SPRITE_CHARACTERS : SPRITE_CHARACTERS.filter((s) => s.gender === filter)),
    [filter],
  );

  function selectSprite(sprite: SpriteCharacter) {
    setConfig((current) => ({
      ...current,
      spriteId: sprite.id,
      gender: sprite.gender,
    }));
  }

  function randomize() {
    const pool = visibleSprites.length ? visibleSprites : SPRITE_CHARACTERS;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    selectSprite(picked);
  }

  async function save(andContinue = false) {
    setSaving(true);
    try {
      await saveCharacter(config);
      notify(`Karakter "${activeSprite.name}" tersimpan!`, 'success');
      if (andContinue) {
        if (pendingInvite) {
          sessionStorage.removeItem('nexora_pending_invite');
          navigate(pendingInvite);
        } else {
          navigate('/map');
        }
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Karakter tidak dapat disimpan.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="island-grid min-h-screen">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <div className="flex items-center gap-3">
          <ProfileMenu />
          <Button variant="secondary" size="sm" onClick={() => navigate('/')}><ArrowLeft size={15} /> Kembali</Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 pb-12 sm:px-8">
        <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[.28em] text-teal-bright">Tahap 2 dari 3 · Studio Karakter</p>
            <h1 className="font-display mt-1 text-5xl text-teal-dark">Pilih penjelajah pikselmu.</h1>
            <p className="mt-2 text-sm text-teal-dark/55">Pilih dari 24 karakter sprite HD-2D autentik. Putar pratinjau untuk melihat tampilan depan, samping, dan belakang.</p>
          </div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
            <span className="rounded-full bg-teal px-3 py-2 text-white">1 Pemain</span>
            <span className="h-px w-5 bg-teal/25" />
            <span className="rounded-full bg-lime px-3 py-2 text-teal-dark">2 Karakter</span>
            <span className="h-px w-5 bg-teal/25" />
            <span className="rounded-full bg-white px-3 py-2 text-teal-dark/40">3 Peta</span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <Panel className="relative min-h-[520px] overflow-hidden bg-[radial-gradient(circle_at_28%_18%,#F3E8FF_0%,#DDF4F6_48%,#F4E8C8_100%)]">
            <div className="absolute left-5 top-5 z-10 flex items-center gap-2 rounded-full bg-white/95 px-3 py-2 text-[10px] text-teal shadow-sm">
              <Rotate3D size={14} /> Geser untuk memutar 360°
            </div>
            <div className="absolute right-5 top-5 z-10 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewMoving((m) => !m)}
                className={`rounded-full px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider shadow-sm transition ${previewMoving ? 'bg-teal text-white' : 'bg-white/95 text-teal-dark hover:bg-white'}`}
              >
                {previewMoving ? 'Animasi: Jalan' : 'Animasi: Diam'}
              </button>
              <Badge className="bg-white/95">{activeSprite.name}</Badge>
            </div>
            <Canvas
              shadows={{ type: THREE.PCFShadowMap }}
              camera={{ position: [2.8, 1.9, 4.1], fov: 38 }}
              dpr={[1, 1.25]}
              gl={{ antialias: true, powerPreference: 'high-performance' }}
            >
              <ambientLight intensity={1.7} />
              <directionalLight castShadow position={[4, 7, 5]} intensity={1.75} color="#FFF4E2" shadow-mapSize={[512, 512]} />
              <directionalLight position={[-4, 3, -3]} intensity={0.45} color="#DCD2FF" />
              <group position={[0, -0.95, 0]}>
                <CharacterModel config={config} moving={previewMoving} />
              </group>
              <mesh receiveShadow position={[0, -1.08, 0]}>
                <cylinderGeometry args={[1.55, 1.68, 0.25, 36]} />
                <meshStandardMaterial color="#B7A7D9" roughness={1} metalness={0} />
              </mesh>
              <ContactShadows
                frames={1}
                resolution={256}
                position={[0, -0.95, 0]}
                opacity={0.28}
                scale={6}
                blur={2.4}
                far={4}
                color="#66557F"
              />
              <OrbitControls
                enablePan={false}
                enableDamping
                dampingFactor={0.08}
                minDistance={3.0}
                maxDistance={6.2}
                minPolarAngle={Math.PI / 4}
                maxPolarAngle={Math.PI / 1.88}
                autoRotate
                autoRotateSpeed={1.3}
                target={[0, 0.05, 0]}
              />
            </Canvas>
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-[#003641]/95 px-5 py-2 text-center text-white shadow-soft">
              <p className="font-display text-xl leading-none">{player!.player_name}</p>
              <p className="mt-1 font-mono text-[8px] uppercase tracking-[.22em] text-lime">
                {activeSprite.name} · {activeSprite.role}
              </p>
            </div>
          </Panel>

          <Panel className="flex flex-col p-6 sm:p-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-teal-mist text-teal"><Sparkles size={21} /></span>
                <div>
                  <h2 className="font-display text-3xl text-teal-dark">Koleksi 24 Karakter</h2>
                  <p className="text-xs text-teal-dark/45">Sprite HD-2D ringan dengan 4 arah & animasi jalan.</p>
                </div>
              </div>
              <button onClick={randomize} className="flex items-center gap-2 rounded-xl bg-sand px-3 py-2 text-xs font-bold text-teal-dark transition hover:bg-[#EBD9A7]" title="Acak karakter">
                <Dices size={16} /> Acak
              </button>
            </div>

            <div className="mb-4 flex items-center gap-2">
              {([
                { id: 'all', label: 'Semua (24)' },
                { id: 'boy', label: 'Laki-laki (16)' },
                { id: 'girl', label: 'Perempuan (8)' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${filter === tab.id ? 'border-teal bg-teal text-white' : 'border-teal/15 bg-white text-teal-dark hover:border-teal/40'}`}
                >
                  <UserRound size={13} /> {tab.label}
                </button>
              ))}
            </div>

            <div className="grid max-h-[380px] grid-cols-3 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-4">
              {visibleSprites.map((sprite) => {
                const selected = activeSprite.id === sprite.id;
                return (
                  <button
                    key={sprite.id}
                    type="button"
                    onClick={() => selectSprite(sprite)}
                    className={`relative flex flex-col items-center rounded-2xl border-2 p-2.5 text-center transition hover:-translate-y-0.5 ${
                      selected
                        ? 'border-teal bg-teal-mist/85 shadow-soft'
                        : 'border-teal/10 bg-[#FAFBFB] hover:border-teal/35 hover:bg-white'
                    }`}
                  >
                    {selected && (
                      <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-teal text-white">
                        <Check size={12} />
                      </span>
                    )}
                    <SpriteThumb sprite={sprite} />
                    <span className="mt-1.5 block text-xs font-bold text-teal-dark">{sprite.name}</span>
                    <span className="block truncate w-full text-[9px] text-teal-dark/50">{sprite.role}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-auto flex flex-col gap-3 border-t border-teal/10 pt-5 sm:flex-row">
              <Button variant="secondary" onClick={() => save(false)} disabled={saving}><Save size={17} /> Simpan penampilan</Button>
              <Button className="flex-1" size="lg" onClick={() => save(true)} disabled={saving}>
                {saving ? 'Menyimpan penjelajah…' : <>{pendingInvite ? 'Simpan & Masuk Ruang Teman' : 'Simpan & Pilih Peta'} <ArrowRight size={18} /></>}
              </Button>
            </div>
          </Panel>
        </div>
      </main>
    </div>
  );
}
