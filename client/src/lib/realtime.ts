import { io, Socket } from 'socket.io-client';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { shouldUseSupabaseRealtime, supabase } from './supabase';
import { MAX_ROOM_PLAYERS, RemotePlayerState } from '../game/multiplayerTypes';

type Handler = (...args: any[]) => void;

export interface RealtimeTransport {
  connected: boolean;
  volatile: {
    emit: (event: string, payload?: any) => void;
  };
  emit: (event: string, payload?: any, ack?: (res: any) => void) => void;
  on: (event: string, handler: Handler) => void;
  removeAllListeners: () => void;
  disconnect: () => void;
}

class SupabaseRealtimeBridge implements RealtimeTransport {
  connected = false;
  private listeners = new Map<string, Set<Handler>>();
  private ctrlChannel: RealtimeChannel | null = null;
  private roomChannel: RealtimeChannel | null = null;
  private localPlayer: RemotePlayerState | null = null;
  private claimedOrbs = new Map<string, Set<string>>();
  private sessionInfo: { sessionId: string; role: 'desktop' | 'controller' } | null = null;
  private roomPlayers: RemotePlayerState[] = [];

  volatile = {
    emit: (event: string, payload?: any) => {
      this.emit(event, payload);
    },
  };

  constructor() {
    queueMicrotask(() => {
      this.connected = true;
      this.trigger('connect');
    });
  }

  on(event: string, handler: Handler) {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler);
  }

  private trigger(event: string, ...args: any[]) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) fn(...args);
  }

  removeAllListeners() {
    this.listeners.clear();
  }

  disconnect() {
    this.connected = false;
    if (this.ctrlChannel && supabase) {
      supabase.removeChannel(this.ctrlChannel);
      this.ctrlChannel = null;
    }
    if (this.roomChannel && supabase) {
      supabase.removeChannel(this.roomChannel);
      this.roomChannel = null;
    }
  }

  emit(event: string, payload: any = {}, ack?: (res: any) => void) {
    if (!supabase) return;

    if (event === 'session:join') {
      const sessionId = String(payload.sessionId || '');
      const role = payload.role === 'controller' ? 'controller' : 'desktop';
      if (!sessionId) {
        ack?.({ ok: false, error: 'Sesi tidak valid.' });
        return;
      }
      this.sessionInfo = { sessionId, role };
      if (this.ctrlChannel) supabase.removeChannel(this.ctrlChannel);

      const channel = supabase.channel(`nexora-ctrl-${sessionId}`, {
        config: { broadcast: { self: false }, presence: { key: role } },
      });
      this.ctrlChannel = channel;

      const syncPresence = () => {
        const state = channel.presenceState();
        const desktopConnected = Boolean(state.desktop?.length);
        const controllerConnected = Boolean(state.controller?.length);
        this.trigger('session:status', {
          sessionId,
          status: desktopConnected && controllerConnected ? 'active' : 'waiting',
          desktopConnected,
          controllerConnected,
        });
        if (role === 'desktop' && controllerConnected) {
          this.trigger('session:connected', { sessionId, controllerConnected: true });
        }
      };

      channel
        .on('presence', { event: 'sync' }, syncPresence)
        .on('presence', { event: 'join' }, syncPresence)
        .on('presence', { event: 'leave' }, syncPresence)
        .on('broadcast', { event: 'controller:input' }, ({ payload: input }) => {
          if (role === 'desktop') this.trigger('controller:input', input);
        })
        .on('broadcast', { event: 'controller:ui' }, ({ payload: ui }) => {
          if (role === 'desktop') this.trigger('controller:ui', ui);
        })
        .on('broadcast', { event: 'desktop:state' }, ({ payload: state }) => {
          if (role === 'controller') this.trigger('desktop:state', state);
        })
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await channel.track({ role, joinedAt: Date.now() });
            const state = channel.presenceState();
            const desktopConnected = role === 'desktop' || Boolean(state.desktop?.length);
            const controllerConnected = role === 'controller' || Boolean(state.controller?.length);
            ack?.({
              ok: true,
              sessionId,
              playerName: 'Penjelajah',
              desktopConnected,
              controllerConnected,
            });
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            ack?.({ ok: false, error: 'Gagal terhubung ke saluran Supabase Realtime.' });
          }
        });
      return;
    }

    if (event === 'controller:input' || event === 'controller:ui' || event === 'desktop:state') {
      this.ctrlChannel?.send({ type: 'broadcast', event, payload });
      return;
    }

    if (event === 'room:join') {
      const regionId = String(payload.regionId || 'mossy').toLowerCase();
      const rawCode = String(payload.roomCode || 'public').trim().toUpperCase().slice(0, 18) || 'PUBLIC';
      const roomCode = rawCode === 'PUBLIC' ? 'PUBLIC-1' : rawCode;
      const p = payload.player || {};
      const playerState: RemotePlayerState = {
        id: String(p.id || 'player'),
        name: String(p.name || 'Penjelajah').slice(0, 40),
        school: p.school || null,
        config: p.config || {},
        x: Number(p.x) || 0,
        y: Number(p.y) || 0.85,
        z: Number(p.z) || 0,
        rotY: Number(p.rotY) || 0,
        moving: false,
        running: false,
        emote: null,
      };
      this.localPlayer = playerState;
      this.claimedOrbs.clear();

      if (this.roomChannel) supabase.removeChannel(this.roomChannel);
      const channel = supabase.channel(`nexora-room-${regionId}-${roomCode}`, {
        config: { broadcast: { self: false }, presence: { key: playerState.id } },
      });
      this.roomChannel = channel;

      const extractRoster = (): RemotePlayerState[] => {
        const presence = channel.presenceState<RemotePlayerState>();
        const list: RemotePlayerState[] = [];
        for (const entries of Object.values(presence)) {
          if (entries?.[0]) list.push(entries[0]);
        }
        return list.slice(0, MAX_ROOM_PLAYERS);
      };

      channel
        .on('presence', { event: 'sync' }, () => {
          this.roomPlayers = extractRoster();
          this.trigger('room:players', this.roomPlayers);
        })
        .on('broadcast', { event: 'room:player-state' }, ({ payload: st }) => {
          this.trigger('room:player-state', st);
        })
        .on('broadcast', { event: 'room:chat' }, ({ payload: msg }) => {
          this.trigger('room:chat', msg);
        })
        .on('broadcast', { event: 'room:event' }, ({ payload: evt }) => {
          if (evt?.id && !this.claimedOrbs.has(evt.id)) {
            this.claimedOrbs.set(evt.id, new Set());
          }
          this.trigger('room:event', evt);
        })
        .on('broadcast', { event: 'room:orb-claimed' }, ({ payload: claimed }) => {
          if (claimed?.eventId && claimed?.orbId) {
            let set = this.claimedOrbs.get(claimed.eventId);
            if (!set) {
              set = new Set();
              this.claimedOrbs.set(claimed.eventId, set);
            }
            set.add(claimed.orbId);
          }
          this.trigger('room:orb-claimed', claimed);
        })
        .on('broadcast', { event: 'room:zone-scored' }, ({ payload: scored }) => {
          this.trigger('room:zone-scored', scored);
        })
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await channel.track(playerState);
            this.roomPlayers = extractRoster();
            ack?.({
              ok: true,
              roomId: `${regionId}:${roomCode}`,
              regionId,
              roomCode,
              capacity: MAX_ROOM_PLAYERS,
              players: this.roomPlayers,
              event: null,
            });
          }
        });
      return;
    }

    if (event === 'room:state' && this.localPlayer) {
      this.roomChannel?.send({
        type: 'broadcast',
        event: 'room:player-state',
        payload: {
          id: this.localPlayer.id,
          x: payload.x,
          y: payload.y,
          z: payload.z,
          rotY: payload.rotY,
          moving: Boolean(payload.moving),
          running: Boolean(payload.running),
          emote: payload.emote || null,
        },
      });
      return;
    }

    if (event === 'room:chat' && this.localPlayer) {
      const msg = {
        playerId: this.localPlayer.id,
        name: this.localPlayer.name,
        text: String(payload.text || '').trim().slice(0, 80),
        sentAt: Date.now(),
      };
      if (!msg.text) return;
      this.roomChannel?.send({ type: 'broadcast', event: 'room:chat', payload: msg });
      this.trigger('room:chat', msg);
      return;
    }

    if (event === 'room:event') {
      const evt = payload?.event || null;
      if (evt?.id && !this.claimedOrbs.has(evt.id)) {
        this.claimedOrbs.set(evt.id, new Set());
      }
      this.roomChannel?.send({ type: 'broadcast', event: 'room:event', payload: evt });
      return;
    }

    if (event === 'room:orb-claim' && this.localPlayer) {
      const eventId = String(payload.eventId || '');
      const orbId = String(payload.orbId || '');
      if (!eventId || !orbId) return;
      let set = this.claimedOrbs.get(eventId);
      if (!set) {
        set = new Set();
        this.claimedOrbs.set(eventId, set);
      }
      if (set.has(orbId)) return;
      set.add(orbId);
      const claimed = {
        eventId,
        orbId,
        playerId: this.localPlayer.id,
        name: this.localPlayer.name,
        value: Number(payload.value) || 50,
      };
      this.roomChannel?.send({ type: 'broadcast', event: 'room:orb-claimed', payload: claimed });
      this.trigger('room:orb-claimed', claimed);
      return;
    }

    if (event === 'room:zone-score' && this.localPlayer) {
      const scored = {
        eventId: String(payload.eventId || ''),
        playerId: this.localPlayer.id,
        name: this.localPlayer.name,
        points: Number(payload.points) || 0,
      };
      this.roomChannel?.send({ type: 'broadcast', event: 'room:zone-scored', payload: scored });
      this.trigger('room:zone-scored', scored);
    }
  }
}

export function createRealtimeClient(): RealtimeTransport {
  if (shouldUseSupabaseRealtime()) {
    return new SupabaseRealtimeBridge();
  }
  const socket: Socket = io(window.location.origin, {
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 700,
    reconnectionDelayMax: 3000,
    timeout: 10000,
  });
  return socket as unknown as RealtimeTransport;
}
