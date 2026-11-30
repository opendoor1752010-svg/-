export type SystemSoundKind =
  | 'click'
  | 'nav'
  | 'toggle'
  | 'primary'
  | 'stat'
  | 'verified'
  | 'success'
  | 'warning'
  | 'rejected'
  | 'penalty'
  | 'burnout'
  | 'level_up'
  | 'overdrive'
  | 'observation'
  | 'shadow_record';

interface SoundNote {
  freq: number;
  endFreq?: number;
  delay: number;
  dur: number;
  type: 'sine' | 'triangle';
  gain: number;
  cutoff?: number;
}

const DEFAULT_VOLUME = 0.7;

let sharedAudioCtx: AudioContext | null = null;
let masterFilter: BiquadFilterNode | null = null;
let masterGainNode: GainNode | null = null;

let prefEnabled = true;
let prefVolume = DEFAULT_VOLUME;
let lastSoundTimestamp = 0;

function clampVolume(vol: number): number {
  if (!Number.isFinite(vol)) return DEFAULT_VOLUME;
  return Math.max(0, Math.min(1, vol));
}

export function setSoundPreferences(enabled: boolean, volume: number): void {
  prefEnabled = enabled;
  prefVolume = clampVolume(volume);
  if (masterGainNode && sharedAudioCtx) {
    try {
      const target = prefEnabled ? prefVolume * 0.85 : 0;
      masterGainNode.gain.setTargetAtTime(
        target,
        sharedAudioCtx.currentTime,
        0.015
      );
    } catch {
      // Ignore audio state errors
    }
  }
}

function ensureAudioGraph(): {
  ctx: AudioContext;
  filter: BiquadFilterNode;
  masterGain: GainNode;
} | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }

  if (!masterFilter || !masterGainNode) {
    masterFilter = sharedAudioCtx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.setValueAtTime(2400, sharedAudioCtx.currentTime);
    masterFilter.Q.setValueAtTime(0.65, sharedAudioCtx.currentTime);

    masterGainNode = sharedAudioCtx.createGain();
    masterGainNode.gain.setValueAtTime(
      prefEnabled ? prefVolume * 0.85 : 0,
      sharedAudioCtx.currentTime
    );

    masterFilter.connect(masterGainNode);
    masterGainNode.connect(sharedAudioCtx.destination);
  }

  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }

  return {
    ctx: sharedAudioCtx,
    filter: masterFilter,
    masterGain: masterGainNode,
  };
}

export function unlockAudioContext(): void {
  try {
    const graph = ensureAudioGraph();
    if (!graph) return;
    if (graph.ctx.state === 'suspended') {
      graph.ctx.resume().catch(() => {});
    }
  } catch {
    // Gracefully ignore browser audio policies
  }
}

const SOUND_RECIPES: Record<SystemSoundKind, SoundNote[]> = {
  click: [
    {
      freq: 540,
      endFreq: 430,
      delay: 0,
      dur: 0.042,
      type: 'sine',
      gain: 0.05,
      cutoff: 1900,
    },
  ],
  nav: [
    {
      freq: 580,
      endFreq: 740,
      delay: 0,
      dur: 0.055,
      type: 'sine',
      gain: 0.055,
      cutoff: 2200,
    },
  ],
  toggle: [
    {
      freq: 490,
      endFreq: 660,
      delay: 0,
      dur: 0.052,
      type: 'triangle',
      gain: 0.048,
      cutoff: 2000,
    },
  ],
  primary: [
    {
      freq: 523.25,
      delay: 0,
      dur: 0.055,
      type: 'sine',
      gain: 0.058,
      cutoff: 2300,
    },
    {
      freq: 659.25,
      delay: 0.04,
      dur: 0.07,
      type: 'sine',
      gain: 0.06,
      cutoff: 2400,
    },
  ],
  stat: [
    {
      freq: 659.25,
      delay: 0,
      dur: 0.06,
      type: 'triangle',
      gain: 0.058,
      cutoff: 2500,
    },
    {
      freq: 987.77,
      delay: 0.045,
      dur: 0.095,
      type: 'sine',
      gain: 0.065,
      cutoff: 2600,
    },
  ],
  verified: [
    {
      freq: 587.33,
      delay: 0,
      dur: 0.08,
      type: 'sine',
      gain: 0.065,
      cutoff: 2400,
    },
    {
      freq: 739.99,
      delay: 0.06,
      dur: 0.09,
      type: 'sine',
      gain: 0.065,
      cutoff: 2400,
    },
    {
      freq: 880,
      delay: 0.12,
      dur: 0.15,
      type: 'triangle',
      gain: 0.07,
      cutoff: 2500,
    },
  ],
  success: [
    {
      freq: 523.25,
      delay: 0,
      dur: 0.07,
      type: 'sine',
      gain: 0.06,
      cutoff: 2300,
    },
    {
      freq: 783.99,
      delay: 0.06,
      dur: 0.13,
      type: 'sine',
      gain: 0.065,
      cutoff: 2400,
    },
  ],
  warning: [
    {
      freq: 349.23,
      endFreq: 293.66,
      delay: 0,
      dur: 0.085,
      type: 'sine',
      gain: 0.06,
      cutoff: 1200,
    },
    {
      freq: 293.66,
      endFreq: 246.94,
      delay: 0.08,
      dur: 0.11,
      type: 'triangle',
      gain: 0.055,
      cutoff: 1100,
    },
  ],
  rejected: [
    {
      freq: 329.63,
      endFreq: 261.63,
      delay: 0,
      dur: 0.09,
      type: 'sine',
      gain: 0.06,
      cutoff: 1150,
    },
    {
      freq: 246.94,
      endFreq: 220,
      delay: 0.085,
      dur: 0.12,
      type: 'sine',
      gain: 0.06,
      cutoff: 1050,
    },
  ],
  penalty: [
    {
      freq: 293.66,
      endFreq: 220,
      delay: 0,
      dur: 0.13,
      type: 'triangle',
      gain: 0.07,
      cutoff: 950,
    },
    {
      freq: 220,
      endFreq: 174.61,
      delay: 0.11,
      dur: 0.18,
      type: 'sine',
      gain: 0.075,
      cutoff: 900,
    },
  ],
  burnout: [
    {
      freq: 261.63,
      endFreq: 196,
      delay: 0,
      dur: 0.14,
      type: 'triangle',
      gain: 0.07,
      cutoff: 900,
    },
    {
      freq: 196,
      endFreq: 164.81,
      delay: 0.12,
      dur: 0.2,
      type: 'sine',
      gain: 0.075,
      cutoff: 850,
    },
  ],
  level_up: [
    {
      freq: 440,
      delay: 0,
      dur: 0.1,
      type: 'sine',
      gain: 0.07,
      cutoff: 2500,
    },
    {
      freq: 554.37,
      delay: 0.075,
      dur: 0.11,
      type: 'sine',
      gain: 0.07,
      cutoff: 2600,
    },
    {
      freq: 659.25,
      delay: 0.15,
      dur: 0.12,
      type: 'triangle',
      gain: 0.072,
      cutoff: 2700,
    },
    {
      freq: 880,
      delay: 0.225,
      dur: 0.24,
      type: 'sine',
      gain: 0.08,
      cutoff: 2800,
    },
  ],
  overdrive: [
    {
      freq: 523.25,
      delay: 0,
      dur: 0.11,
      type: 'triangle',
      gain: 0.07,
      cutoff: 2600,
    },
    {
      freq: 659.25,
      delay: 0.07,
      dur: 0.12,
      type: 'triangle',
      gain: 0.072,
      cutoff: 2700,
    },
    {
      freq: 783.99,
      delay: 0.14,
      dur: 0.14,
      type: 'sine',
      gain: 0.075,
      cutoff: 2800,
    },
    {
      freq: 1046.5,
      delay: 0.21,
      dur: 0.26,
      type: 'sine',
      gain: 0.08,
      cutoff: 2900,
    },
  ],
  observation: [
    {
      freq: 440,
      endFreq: 523.25,
      delay: 0,
      dur: 0.09,
      type: 'sine',
      gain: 0.032,
      cutoff: 1400,
    },
    {
      freq: 659.25,
      delay: 0.08,
      dur: 0.12,
      type: 'sine',
      gain: 0.028,
      cutoff: 1500,
    },
  ],
  shadow_record: [
    {
      freq: 523.25,
      delay: 0,
      dur: 0.08,
      type: 'triangle',
      gain: 0.06,
      cutoff: 2400,
    },
    {
      freq: 783.99,
      delay: 0.065,
      dur: 0.1,
      type: 'sine',
      gain: 0.065,
      cutoff: 2600,
    },
    {
      freq: 1046.5,
      delay: 0.13,
      dur: 0.2,
      type: 'sine',
      gain: 0.07,
      cutoff: 2800,
    },
  ],
};

export function playSystemSound(
  kind: SystemSoundKind,
  soundEnabledOverride?: boolean,
  volumeOverride?: number
): void {
  const enabled =
    soundEnabledOverride !== undefined ? soundEnabledOverride : prefEnabled;
  const volume =
    volumeOverride !== undefined ? clampVolume(volumeOverride) : prefVolume;

  if (!enabled || volume <= 0.005) return;

  try {
    const graph = ensureAudioGraph();
    if (!graph) return;
    const { ctx, filter, masterGain } = graph;

    lastSoundTimestamp = performance.now();
    const now = ctx.currentTime;
    const notes = SOUND_RECIPES[kind] ?? SOUND_RECIPES.click;

    masterGain.gain.setTargetAtTime(volume * 0.85, now, 0.01);

    for (const n of notes) {
      const startTime = now + n.delay;
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();

      if (n.cutoff) {
        filter.frequency.setValueAtTime(n.cutoff, startTime);
      }

      osc.type = n.type;
      osc.frequency.setValueAtTime(n.freq, startTime);
      if (n.endFreq && n.endFreq !== n.freq) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(40, n.endFreq),
          startTime + n.dur
        );
      }

      const attack = Math.min(0.014, n.dur * 0.25);
      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(n.gain, startTime + attack);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + n.dur);

      osc.connect(noteGain);
      noteGain.connect(filter);

      osc.start(startTime);
      osc.stop(startTime + n.dur + 0.025);
    }
  } catch {
    // Gracefully ignore audio context restrictions
  }
}

function classifyElementSound(el: HTMLElement): SystemSoundKind | 'none' {
  const explicit = el.getAttribute('data-sound');
  if (explicit === 'none') return 'none';
  if (explicit && explicit in SOUND_RECIPES) {
    return explicit as SystemSoundKind;
  }

  if (el.closest('nav')) return 'nav';

  if (
    el instanceof HTMLButtonElement &&
    el.type === 'submit'
  ) {
    return 'primary';
  }

  const cls = typeof el.className === 'string' ? el.className : '';
  if (cls.includes('bg-sky-600') || cls.includes('bg-violet-600') || cls.includes('bg-amber-500')) {
    return 'primary';
  }

  return 'click';
}

export function installGlobalUiSoundEngine(): () => void {
  if (typeof document === 'undefined') return () => {};

  const handleFirstGesture = () => {
    unlockAudioContext();
  };

  const handleGlobalClick = (e: MouseEvent) => {
    unlockAudioContext();
    if (!prefEnabled || prefVolume <= 0.005) return;

    // Skip if a specific semantic sound already played in this interaction
    if (performance.now() - lastSoundTimestamp < 45) return;

    const target = e.target as HTMLElement | null;
    if (!target) return;

    const interactive = target.closest(
      'button, [role="button"], a[href], summary, label[for], label'
    ) as HTMLElement | null;

    if (!interactive) return;

    // Avoid firing on plain form field labels that don't wrap file/radio/checkbox inputs
    if (interactive.tagName === 'LABEL') {
      const hasFileOrChoice = interactive.querySelector(
        'input[type="file"], input[type="checkbox"], input[type="radio"]'
      );
      if (!hasFileOrChoice) return;
    }

    if (
      (interactive as HTMLButtonElement).disabled ||
      interactive.getAttribute('aria-disabled') === 'true'
    ) {
      return;
    }

    const kind = classifyElementSound(interactive);
    if (kind === 'none') return;
    playSystemSound(kind);
  };

  let lastRangeSoundAt = 0;
  const handleGlobalChange = (e: Event) => {
    unlockAudioContext();
    if (!prefEnabled || prefVolume <= 0.005) return;
    if (performance.now() - lastSoundTimestamp < 45) return;

    const target = e.target as HTMLElement | null;
    if (!target) return;

    const explicit = target.getAttribute('data-sound');
    if (explicit === 'none') return;

    if (target instanceof HTMLSelectElement) {
      playSystemSound('toggle');
    } else if (target instanceof HTMLInputElement) {
      if (target.type === 'checkbox' || target.type === 'radio') {
        playSystemSound('toggle');
      } else if (target.type === 'range') {
        const now = performance.now();
        if (now - lastRangeSoundAt > 90) {
          lastRangeSoundAt = now;
          playSystemSound('click');
        }
      }
    }
  };

  document.addEventListener('pointerdown', handleFirstGesture, {
    capture: true,
    passive: true,
  });
  document.addEventListener('keydown', handleFirstGesture, {
    capture: true,
    passive: true,
  });
  document.addEventListener('click', handleGlobalClick, false);
  document.addEventListener('change', handleGlobalChange, false);

  return () => {
    document.removeEventListener('pointerdown', handleFirstGesture, true);
    document.removeEventListener('keydown', handleFirstGesture, true);
    document.removeEventListener('click', handleGlobalClick, false);
    document.removeEventListener('change', handleGlobalChange, false);
  };
}
