import { FormEvent, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  Check,
  ChevronDown,
  Compass,
  LogOut,
  Map,
  Pencil,
  School,
  Shirt,
  Trophy,
  UserRound,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { useToast } from './ui';

export function ProfileMenu({ compact = false }: { compact?: boolean }) {
  const { player, rememberMe, setRememberMe, updateProfile, logoutPlayer } = useGame();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const containerRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftSchool, setDraftSchool] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setEditing(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setEditing(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!player) return null;

  const initial = (player.player_name.trim()[0] || 'N').toUpperCase();

  function startEdit() {
    setDraftName(player!.player_name);
    setDraftSchool(player!.school_name || '');
    setEditing(true);
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (draftName.trim().length < 2) {
      notify('Nama pemain minimal 2 karakter.', 'error');
      return;
    }
    if (draftSchool.trim().length < 2) {
      notify('Asal sekolah minimal 2 karakter.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateProfile(draftName.trim(), draftSchool.trim());
      setEditing(false);
      notify('Profil diperbarui.', 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Profil gagal disimpan.', 'error');
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    setOpen(false);
    setEditing(false);
    logoutPlayer();
    notify('Keluar dari profil pemain.', 'info');
    navigate('/');
  }

  return (
    <div ref={containerRef} className="relative z-30">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`flex items-center gap-2 rounded-2xl border border-teal/15 bg-white/95 text-teal-dark shadow-soft transition hover:border-teal/35 hover:bg-white ${compact ? 'px-3 py-2' : 'px-3.5 py-2'}`}
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-teal font-sans text-xs font-bold text-white">
          {initial}
        </span>
        <span className={`truncate text-xs font-bold ${compact ? 'hidden max-w-[6.5rem] xl:inline' : 'max-w-[7.5rem]'}`}>
          {player.player_name}
        </span>
        <ChevronDown size={14} className={`text-teal/60 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-72 rounded-2xl border border-teal/15 bg-white p-4 shadow-xl"
        >
          {!editing ? (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-teal/10 pb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <UserRound size={13} className="shrink-0 text-teal" />
                    <p className="truncate font-display text-xl leading-none text-teal-dark">{player.player_name}</p>
                  </div>
                  <p className="mt-1.5 flex items-center gap-1.5 truncate text-[11px] text-teal-dark/60">
                    <School size={12} className="shrink-0 text-teal/70" />
                    <span className="truncate">{player.school_name || 'Belum diisi'}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startEdit}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-teal-mist text-teal transition hover:bg-teal hover:text-white"
                  title="Ubah nama & sekolah"
                  aria-label="Ubah profil"
                >
                  <Pencil size={13} />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-[#F4FAFA] px-3 py-2">
                  <p className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-wider text-teal-dark/50">
                    <Award size={10} className="text-teal" /> Pengalaman
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-teal">{player.total_xp} XP</p>
                </div>
                <div className="rounded-xl bg-[#FDF9EE] px-3 py-2">
                  <p className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-wider text-teal-dark/50">
                    <Trophy size={10} className="text-[#B67B2C]" /> Skor
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-teal-dark">{player.total_score}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRememberMe(!rememberMe)}
                className="mt-3 flex w-full items-center justify-between rounded-xl border border-teal/10 bg-[#F7FAFA] px-3 py-2 text-left text-xs transition hover:border-teal/30"
              >
                <span className="font-bold text-teal-dark">Ingat saya</span>
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${rememberMe ? 'bg-lime text-teal-dark' : 'bg-teal-dark/10 text-teal-dark/55'}`}>
                  {rememberMe && <Check size={10} />} {rememberMe ? 'Aktif' : 'Nonaktif'}
                </span>
              </button>

              <div className="mt-3 space-y-1 border-t border-teal/10 pt-3">
                {location.pathname !== '/studio' && (
                  <button
                    type="button"
                    onClick={() => { setOpen(false); navigate('/studio'); }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-teal-dark transition hover:bg-teal-mist/70"
                  >
                    <Shirt size={14} className="text-teal" /> Studio Karakter
                  </button>
                )}
                {location.pathname !== '/map' && (
                  <button
                    type="button"
                    onClick={() => { setOpen(false); navigate('/map'); }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-teal-dark transition hover:bg-teal-mist/70"
                  >
                    <Map size={14} className="text-teal" /> Peta Dunia
                  </button>
                )}
                {location.pathname !== '/play' && (
                  <button
                    type="button"
                    onClick={() => { setOpen(false); navigate('/play'); }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-teal-dark transition hover:bg-teal-mist/70"
                  >
                    <Compass size={14} className="text-teal" /> Masuk Pulau 3D
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-red-600 transition hover:bg-red-50"
                >
                  <LogOut size={14} /> Keluar / Ganti Pemain
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={saveEdit} className="space-y-3">
              <p className="font-display text-xl text-teal-dark">Ubah Profil</p>
              <label className="block text-[11px] font-bold text-teal-dark">
                Nama pemain
                <input
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value)}
                  maxLength={40}
                  className="mt-1 w-full rounded-xl border border-teal/15 bg-[#F7FAFA] px-3 py-2 text-xs font-normal outline-none focus:border-teal"
                />
              </label>
              <label className="block text-[11px] font-bold text-teal-dark">
                Asal sekolah
                <input
                  value={draftSchool}
                  onChange={(event) => setDraftSchool(event.target.value)}
                  maxLength={80}
                  className="mt-1 w-full rounded-xl border border-teal/15 bg-[#F7FAFA] px-3 py-2 text-xs font-normal outline-none focus:border-teal"
                />
              </label>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="flex-1 rounded-xl border border-teal/15 px-3 py-2 text-xs font-bold text-teal-dark hover:bg-[#F7FAFA]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 rounded-xl bg-teal px-3 py-2 text-xs font-bold text-white hover:bg-teal-dark disabled:opacity-50"
                >
                  {saving ? 'Menyimpan…' : 'Simpan'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
