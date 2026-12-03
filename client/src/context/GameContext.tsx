import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, CharacterConfig, GameSession, Player } from '../lib/api';

const REMEMBER_ME_KEY = 'nexora_remember_me';
const REMEMBER_PROFILE_KEY = 'nexora_remember_profile';
const PLAYER_ID_KEY = 'nexora_player_id';
const SESSION_KEY = 'nexora_session';

export interface RememberedProfile {
  playerName: string;
  schoolName: string;
}

export function getRememberedProfile(): RememberedProfile {
  try {
    if (localStorage.getItem(REMEMBER_ME_KEY) !== '1') {
      return { playerName: '', schoolName: '' };
    }
    const raw = localStorage.getItem(REMEMBER_PROFILE_KEY);
    if (!raw) return { playerName: '', schoolName: '' };
    const parsed = JSON.parse(raw);
    return {
      playerName: typeof parsed.playerName === 'string' ? parsed.playerName : '',
      schoolName: typeof parsed.schoolName === 'string' ? parsed.schoolName : '',
    };
  } catch {
    return { playerName: '', schoolName: '' };
  }
}

function writeAuthStorage(key: string, value: string | null, remember: boolean) {
  localStorage.removeItem(key);
  sessionStorage.removeItem(key);
  if (value !== null) {
    (remember ? localStorage : sessionStorage).setItem(key, value);
  }
}

function readAuthStorage(key: string, remember: boolean) {
  return sessionStorage.getItem(key) || (remember ? localStorage.getItem(key) : null);
}

interface GameContextValue {
  player: Player | null;
  session: GameSession | null;
  loading: boolean;
  rememberMe: boolean;
  setRememberMe: (value: boolean) => void;
  register: (playerName: string, schoolName: string, remember?: boolean) => Promise<void>;
  updateProfile: (playerName: string, schoolName: string) => Promise<void>;
  logoutPlayer: () => void;
  refreshPlayer: () => Promise<Player | null>;
  saveCharacter: (config: CharacterConfig) => Promise<void>;
  ensureSession: () => Promise<GameSession>;
  renewSession: () => Promise<GameSession>;
  setPlayer: React.Dispatch<React.SetStateAction<Player | null>>;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [player, setPlayer] = useState<Player | null>(null);
  const [session, setSession] = useState<GameSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [rememberMe, setRememberMeState] = useState(
    () => localStorage.getItem(REMEMBER_ME_KEY) === '1',
  );

  useEffect(() => {
    const remembered = localStorage.getItem(REMEMBER_ME_KEY) === '1';
    if (!remembered) {
      localStorage.removeItem(PLAYER_ID_KEY);
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(REMEMBER_PROFILE_KEY);
    }
    const playerId = readAuthStorage(PLAYER_ID_KEY, remembered);
    const savedSession = readAuthStorage(SESSION_KEY, remembered);
    if (savedSession) {
      try {
        setSession(JSON.parse(savedSession));
      } catch {
        writeAuthStorage(SESSION_KEY, null, true);
      }
    }
    if (!playerId) {
      setLoading(false);
      return;
    }
    api
      .getPlayer(playerId)
      .then(({ player: loaded }) => setPlayer(loaded))
      .catch(() => writeAuthStorage(PLAYER_ID_KEY, null, true))
      .finally(() => setLoading(false));
  }, []);

  const persistSession = useCallback(
    (next: GameSession | null, remember = rememberMe) => {
      setSession(next);
      writeAuthStorage(SESSION_KEY, next ? JSON.stringify(next) : null, remember);
    },
    [rememberMe],
  );

  const setRememberMe = useCallback(
    (next: boolean) => {
      setRememberMeState(next);
      localStorage.setItem(REMEMBER_ME_KEY, next ? '1' : '0');
      if (player) {
        writeAuthStorage(PLAYER_ID_KEY, player.id, next);
        if (next) {
          localStorage.setItem(
            REMEMBER_PROFILE_KEY,
            JSON.stringify({ playerName: player.player_name, schoolName: player.school_name || '' }),
          );
        } else {
          localStorage.removeItem(REMEMBER_PROFILE_KEY);
        }
      } else if (!next) {
        localStorage.removeItem(REMEMBER_PROFILE_KEY);
      }
      if (session) {
        writeAuthStorage(SESSION_KEY, JSON.stringify(session), next);
      }
    },
    [player, session],
  );

  const createSession = useCallback(
    async (playerId: string, remember = rememberMe) => {
      const { session: created } = await api.createSession(playerId);
      persistSession(created, remember);
      return created;
    },
    [persistSession, rememberMe],
  );

  const register = useCallback(
    async (playerName: string, schoolName: string, remember = rememberMe) => {
      const { player: created } = await api.register(playerName, schoolName);
      setRememberMeState(remember);
      localStorage.setItem(REMEMBER_ME_KEY, remember ? '1' : '0');
      if (remember) {
        localStorage.setItem(
          REMEMBER_PROFILE_KEY,
          JSON.stringify({ playerName: created.player_name, schoolName: created.school_name || '' }),
        );
      } else {
        localStorage.removeItem(REMEMBER_PROFILE_KEY);
      }
      writeAuthStorage(PLAYER_ID_KEY, created.id, remember);
      setPlayer(created);
      await createSession(created.id, remember);
    },
    [createSession, rememberMe],
  );

  const updateProfile = useCallback(
    async (playerName: string, schoolName: string) => {
      if (!player) throw new Error('Daftarkan pemain terlebih dahulu.');
      const { player: updated } = await api.updatePlayer(player.id, { playerName, schoolName });
      setPlayer(updated);
      if (rememberMe) {
        localStorage.setItem(
          REMEMBER_PROFILE_KEY,
          JSON.stringify({ playerName: updated.player_name, schoolName: updated.school_name || '' }),
        );
      }
    },
    [player, rememberMe],
  );

  const logoutPlayer = useCallback(() => {
    writeAuthStorage(PLAYER_ID_KEY, null, true);
    writeAuthStorage(SESSION_KEY, null, true);
    localStorage.removeItem(REMEMBER_PROFILE_KEY);
    localStorage.setItem(REMEMBER_ME_KEY, '0');
    setRememberMeState(false);
    setPlayer(null);
    setSession(null);
  }, []);

  const refreshPlayer = useCallback(async () => {
    if (!player) return null;
    const { player: refreshed } = await api.getPlayer(player.id);
    setPlayer(refreshed);
    return refreshed;
  }, [player]);

  const saveCharacter = useCallback(
    async (config: CharacterConfig) => {
      if (!player) throw new Error('Daftarkan pemain terlebih dahulu.');
      const { player: updated } = await api.updatePlayer(player.id, { characterConfig: config });
      setPlayer(updated);
    },
    [player],
  );

  const ensureSession = useCallback(async () => {
    if (!player) throw new Error('Daftarkan pemain terlebih dahulu.');
    if (session && session.status !== 'ended') return session;
    return createSession(player.id);
  }, [createSession, player, session]);

  const renewSession = useCallback(async () => {
    if (!player) throw new Error('Daftarkan pemain terlebih dahulu.');
    return createSession(player.id);
  }, [createSession, player]);

  const value = useMemo(
    () => ({
      player,
      session,
      loading,
      rememberMe,
      setRememberMe,
      register,
      updateProfile,
      logoutPlayer,
      refreshPlayer,
      saveCharacter,
      ensureSession,
      renewSession,
      setPlayer,
    }),
    [
      player,
      session,
      loading,
      rememberMe,
      setRememberMe,
      register,
      updateProfile,
      logoutPlayer,
      refreshPlayer,
      saveCharacter,
      ensureSession,
      renewSession,
    ],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) throw new Error('useGame harus digunakan di dalam GameProvider.');
  return context;
}
