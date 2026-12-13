const MUTE_KEY = 'nexora_sound_muted';

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = typeof window !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';

  isMuted() {
    return this.muted;
  }

  setMuted(next: boolean) {
    this.muted = next;
    if (typeof window !== 'undefined') {
      localStorage.setItem(MUTE_KEY, next ? '1' : '0');
    }
  }

  private context(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0, slideTo?: number) {
    const ctx = this.context();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    vol.gain.setValueAtTime(0.0001, now);
    vol.gain.exponentialRampToValueAtTime(gain, now + 0.015);
    vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(vol);
    vol.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playJump() {
    this.tone(260, 0.12, 'triangle', 0.07, 0, 460);
  }

  playOrb(gold = false) {
    if (gold) {
      this.tone(660, 0.11, 'triangle', 0.08, 0);
      this.tone(880, 0.13, 'triangle', 0.08, 0.06);
      this.tone(1174, 0.16, 'sine', 0.08, 0.12);
    } else {
      this.tone(587, 0.11, 'sine', 0.07, 0, 820);
    }
  }

  playEventStart() {
    this.tone(440, 0.12, 'triangle', 0.08, 0);
    this.tone(554, 0.12, 'triangle', 0.08, 0.09);
    this.tone(659, 0.22, 'triangle', 0.09, 0.18);
  }

  playSuccess() {
    this.tone(523, 0.11, 'triangle', 0.08, 0);
    this.tone(659, 0.11, 'triangle', 0.08, 0.08);
    this.tone(784, 0.24, 'triangle', 0.09, 0.16);
  }

  playFail() {
    this.tone(280, 0.14, 'sawtooth', 0.045, 0, 190);
  }

  playChat() {
    this.tone(720, 0.06, 'sine', 0.05, 0, 920);
  }

  playInteract() {
    this.tone(520, 0.09, 'sine', 0.06, 0, 680);
  }
}

export const sound = new SoundManager();
