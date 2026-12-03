import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, CharacterConfig, GameSession, Player } from '../lib/api';

interface GameContextValue {
  player: Player | null;
  session: GameSession | null;
  loading: boolean;
  register: (playerName: string, schoolName: string) => Promise<void>;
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

  useEffect(() => {
    const playerId = localStorage.getItem('nexora_player_id');
    const savedSession = localStorage.getItem('nexora_session');
    if (savedSession) {
      try {
        setSession(JSON.parse(savedSession));
      } catch {
        localStorage.removeItem('nexora_session');
      }
    }
    if (!playerId) {
      setLoading(false);
      return;
    }
    api
      .getPlayer(playerId)
      .then(({ player: loaded }) => setPlayer(loaded))
      .catch(() => localStorage.removeItem('nexora_player_id'))
      .finally(() => setLoading(false));
  }, []);

  const persistSession = useCallback((next: GameSession | null) => {
    setSession(next);
    if (next) localStorage.setItem('nexora_session', JSON.stringify(next));
    else localStorage.removeItem('nexora_session');
  }, []);

  const createSession = useCallback(
    async (playerId: string) => {
      const { session: created } = await api.createSession(playerId);
      persistSession(created);
      return created;
    },
    [persistSession],
  );

  const register = useCallback(
    async (playerName: string, schoolName: string) => {
      const { player: created } = await api.register(playerName, schoolName);
      localStorage.setItem('nexora_player_id', created.id);
      setPlayer(created);
      await createSession(created.id);
    },
    [createSession],
  );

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
    () => ({ player, session, loading, register, refreshPlayer, saveCharacter, ensureSession, renewSession, setPlayer }),
    [player, session, loading, register, refreshPlayer, saveCharacter, ensureSession, renewSession],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) throw new Error('useGame harus digunakan di dalam GameProvider.');
  return context;
}