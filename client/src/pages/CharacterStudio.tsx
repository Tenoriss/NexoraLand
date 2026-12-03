import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { ArrowLeft, ArrowRight, Check, Dices, Rotate3D, Save, Shirt, Sparkles, UserRound } from 'lucide-react';
import { Badge, Button, Logo, Panel } from '../components/ui';
import { useToast } from '../components/ui';
import { useGame } from '../context/GameContext';
import { CharacterConfig } from '../lib/api';
import { CharacterModel } from '../game/CharacterModel';

const styles = [
  { id: 'trailblazer', name: 'Pelopor', description: 'Sabuk kompas & pin emas', color: '#00A7C4' },
  { id: 'scholar', name: 'Cendekia Pulau', description: 'Kacamata & dasi kupu-kupu', color: '#426905' },
  { id: 'ranger', name: 'Penjaga Alam', description: 'Syal hangat & sabuk hutan', color: '#B65D65' },
  { id: 'cyber', name: 'Penjaga Siber', description: 'Visor AR & lencana siber', color: '#6C5CE7' },
  { id: 'navigator', name: 'Navigator Laut', description: 'Epaulet bahu & kerah pelaut', color: '#E09B3D' },
  { id: 'creator', name: 'Kreator Pulau', description: 'Headphone clay & pin bintang', color: '#D96B98' },
];

const hairStyles = [
  { id: 'classic', name: 'Klasik' },
  { id: 'curly', name: 'Keriting' },
  { id: 'spiky', name: 'Landak' },
  { id: 'bun', name: 'Cepol' },
  { id: 'bob', name: 'Bob' },
  { id: 'ponytail', name: 'Kuncir' },
  { id: 'pigtails', name: 'Kuncir Dua' },
];

const genders: { id: 'boy' | 'girl'; name: string }[] = [
  { id: 'boy', name: 'Laki-laki' },
  { id: 'girl', name: 'Perempuan' },
];

const hatStyles = [
  { id: 'explorer', name: 'Petualang' },
  { id: 'beanie', name: 'Kupluk' },
  { id: 'cap', name: 'Topi Santai' },
  { id: 'headband', name: 'Ikat Kepala' },
  { id: 'none', name: 'Tanpa Topi' },
];

const skins = ['#F2C9A5', '#DDA174', '#C98D64', '#9C6547', '#684333'];
const shirts = ['#00A7C4', '#00687A', '#B65D65', '#8A6BBE', '#E09B3D', '#426905', '#D96B98', '#3B82F6'];
const pants = ['#003641', '#2C3A47', '#684333', '#5B6370'];
const hairs = ['#2B2118', '#6A4025', '#C48B45', '#D9D2C5', '#8A4B32'];

function Swatches({ values, selected, onChange, label }: { values: string[]; selected: string; onChange: (value: string) => void; label: string }) {
  return (
    <div>
      <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-teal-dark/50">{label}</p>
      <div className="flex flex-wrap gap-2">
        {values.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`${label} ${color}`}
            onClick={() => onChange(color)}
            className={`grid h-9 w-9 place-items-center rounded-xl border-2 transition hover:scale-105 ${selected === color ? 'border-teal-dark ring-2 ring-teal-bright/30' : 'border-white shadow-sm'}`}
            style={{ backgroundColor: color }}
          >
            {selected === color && <Check size={16} className="text-white drop-shadow" />}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function CharacterStudio() {
  const { player, saveCharacter } = useGame();
  const [config, setConfig] = useState<CharacterConfig>(() => ({
    gender: 'boy',
    hairStyle: 'classic',
    hatStyle: 'explorer',
    ...player!.character_config,
  }));
  const [saving, setSaving] = useState(false);
  const { notify } = useToast();
  const navigate = useNavigate();

  const update = (key: keyof CharacterConfig, value: string | boolean) => setConfig((current) => ({ ...current, [key]: value }));
  const activeGender = config.gender === 'girl' ? 'girl' : 'boy';
  const activeHatStyle = config.hat ? config.hatStyle || 'explorer' : 'none';
  const activeHairStyle = config.hairStyle || 'classic';

  function selectGender(nextGender: 'boy' | 'girl') {
    setConfig((current) => {
      const currentHair = current.hairStyle || 'classic';
      const nextHair =
        nextGender === 'girl' && currentHair === 'classic'
          ? 'ponytail'
          : nextGender === 'boy' && (currentHair === 'ponytail' || currentHair === 'pigtails')
            ? 'classic'
            : currentHair;
      return { ...current, gender: nextGender, hairStyle: nextHair };
    });
  }

  function selectHatStyle(id: string) {
    if (id === 'none') {
      setConfig((current) => ({ ...current, hat: false, hatStyle: 'none' }));
    } else {
      setConfig((current) => ({ ...current, hat: true, hatStyle: id }));
    }
  }

  function randomize() {
    const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];
    const chosenGender = pick(['boy', 'girl'] as const);
    const chosenHat = pick(hatStyles).id;
    setConfig({
      gender: chosenGender,
      style: pick(styles).id,
      hairStyle: pick(hairStyles).id,
      hatStyle: chosenHat,
      hat: chosenHat !== 'none',
      skin: pick(skins),
      shirt: pick(shirts),
      pants: pick(pants),
      hair: pick(hairs),
    });
  }

  async function save(andContinue = false) {
    setSaving(true);
    try {
      await saveCharacter(config);
      notify('Karakter tersimpan. Penampilanmu keren, Penjelajah!', 'success');
      if (andContinue) navigate('/map');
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
          <Badge className="hidden md:inline-flex"><UserRound size={12} /> {player!.player_name}</Badge>
          <Button variant="secondary" size="sm" onClick={() => navigate('/')}><ArrowLeft size={15} /> Kembali</Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 pb-12 sm:px-8">
        <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[.28em] text-teal-bright">Tahap 2 dari 3 · Studio Karakter</p>
            <h1 className="font-display mt-1 text-5xl text-teal-dark">Pilih penjelajah clay-mu.</h1>
            <p className="mt-2 text-sm text-teal-dark/55">Pilih style karakter, gaya rambut, dan topi favoritmu. Karakter yang disimpan akan muncul di pulau 3D.</p>
          </div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
            <span className="rounded-full bg-teal px-3 py-2 text-white">1 Pemain</span>
            <span className="h-px w-5 bg-teal/25" />
            <span className="rounded-full bg-lime px-3 py-2 text-teal-dark">2 Karakter</span>
            <span className="h-px w-5 bg-teal/25" />
            <span className="rounded-full bg-white px-3 py-2 text-teal-dark/40">3 Peta</span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.05fr_.95fr]">
          <Panel className="relative min-h-[540px] overflow-hidden bg-[radial-gradient(circle_at_28%_18%,#F3E8FF_0%,#DDF4F6_48%,#F4E8C8_100%)]">
            <div className="absolute left-5 top-5 z-10 flex items-center gap-2 rounded-full bg-white/95 px-3 py-2 text-[10px] text-teal shadow-sm">
              <Rotate3D size={14} /> Geser untuk memutar · Gulir untuk zum
            </div>
            <div className="absolute right-5 top-5 z-10 flex items-center gap-2">
              <Badge className="bg-white/90">Edisi claymorphism</Badge>
              <Badge>{styles.find((style) => style.id === config.style)?.name || 'Pelopor'}</Badge>
            </div>
            <Canvas
              shadows={{ type: THREE.PCFShadowMap }}
              camera={{ position: [3.4, 2.6, 4.7], fov: 40 }}
              dpr={[1, 1.25]}
              gl={{ antialias: true, powerPreference: 'high-performance' }}
            >
              <ambientLight intensity={1.55} />
              <directionalLight castShadow position={[4, 7, 5]} intensity={1.9} color="#FFF4E2" shadow-mapSize={[512, 512]} />
              <directionalLight position={[-4, 3, -3]} intensity={0.45} color="#DCD2FF" />
              <group position={[0, -1.05, 0]}>
                <CharacterModel config={config} />
              </group>
              <mesh receiveShadow position={[0, -1.18, 0]}>
                <cylinderGeometry args={[1.6, 1.72, 0.25, 36]} />
                <meshStandardMaterial color="#B7A7D9" roughness={1} metalness={0} />
              </mesh>
              <ContactShadows
                key={`${activeGender}-${config.style}-${activeHairStyle}-${activeHatStyle}`}
                frames={1}
                resolution={256}
                position={[0, -1.05, 0]}
                opacity={0.28}
                scale={7}
                blur={2.8}
                far={4}
                color="#66557F"
              />
              <OrbitControls
                enablePan={false}
                enableDamping
                dampingFactor={0.08}
                minDistance={3.5}
                maxDistance={7}
                minPolarAngle={Math.PI / 4}
                maxPolarAngle={Math.PI / 1.85}
                autoRotate
                autoRotateSpeed={1.0}
                target={[0, 0.75, 0]}
              />
            </Canvas>
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-teal-dark/92 px-5 py-2 text-center text-white shadow-soft">
              <p className="font-display text-xl leading-none">{player!.player_name}</p>
              <p className="mt-1 font-mono text-[8px] uppercase tracking-[.25em] text-lime">Siap berpetualang</p>
            </div>
          </Panel>

          <Panel className="p-6 sm:p-7">
            <div className="mb-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-teal-mist text-teal"><Shirt size={21} /></span>
                <div>
                  <h2 className="font-display text-3xl text-teal-dark">Style & pakaian</h2>
                  <p className="text-xs text-teal-dark/45">Setiap karakter punya aksesori clay unik.</p>
                </div>
              </div>
              <button onClick={randomize} className="flex items-center gap-2 rounded-xl bg-sand px-3 py-2 text-xs font-bold text-teal-dark transition hover:bg-[#EBD9A7]" title="Acak karakter">
                <Dices size={16} /> Acak
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-teal-dark/50">Karakter</p>
                <div className="grid grid-cols-2 gap-2">
                  {genders.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectGender(item.id)}
                      className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-2.5 text-xs font-bold transition ${activeGender === item.id ? 'border-teal bg-teal text-white' : 'border-teal/10 bg-white text-teal-dark hover:border-teal/35'}`}
                    >
                      <UserRound size={15} /> {item.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-teal-dark/50">
                  <Sparkles size={11} className="text-teal" /> Style karakter
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {styles.map((style) => (
                    <button key={style.id} type="button" onClick={() => update('style', style.id)} className={`rounded-2xl border-2 p-3 text-left transition ${config.style === style.id ? 'border-teal bg-teal-mist' : 'border-teal/10 bg-white hover:border-teal/35'}`}>
                      <span className="mb-2 block h-2.5 w-8 rounded-full" style={{ background: style.color }} />
                      <span className="block text-xs font-bold text-teal-dark">{style.name}</span>
                      <span className="mt-1 block text-[9px] leading-3 text-teal-dark/45">{style.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-teal-dark/50">Gaya rambut</p>
                  <div className="flex flex-wrap gap-1.5">
                    {hairStyles.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => update('hairStyle', item.id)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${activeHairStyle === item.id ? 'border-teal bg-teal text-white' : 'border-teal/15 bg-white text-teal-dark hover:border-teal/40'}`}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-teal-dark/50">Model topi</p>
                  <div className="flex flex-wrap gap-1.5">
                    {hatStyles.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectHatStyle(item.id)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${activeHatStyle === item.id ? 'border-teal bg-teal text-white' : 'border-teal/15 bg-white text-teal-dark hover:border-teal/40'}`}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <Swatches label="Warna kulit" values={skins} selected={config.skin} onChange={(value) => update('skin', value)} />
              <Swatches label="Warna baju" values={shirts} selected={config.shirt} onChange={(value) => update('shirt', value)} />
              <div className="grid gap-5 sm:grid-cols-2">
                <Swatches label={activeGender === 'girl' ? 'Rok & sepatu' : 'Celana'} values={pants} selected={config.pants} onChange={(value) => update('pants', value)} />
                <Swatches label="Rambut" values={hairs} selected={config.hair} onChange={(value) => update('hair', value)} />
              </div>
            </div>

            <div className="mt-7 flex flex-col gap-3 border-t border-teal/10 pt-5 sm:flex-row">
              <Button variant="secondary" onClick={() => save(false)} disabled={saving}><Save size={17} /> Simpan penampilan</Button>
              <Button className="flex-1" size="lg" onClick={() => save(true)} disabled={saving}>
                {saving ? 'Menyimpan penjelajah…' : <>Simpan & Pilih Peta <ArrowRight size={18} /></>}
              </Button>
            </div>
          </Panel>
        </div>
      </main>
    </div>
  );
}