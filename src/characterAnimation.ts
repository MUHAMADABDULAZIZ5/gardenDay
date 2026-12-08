import type { ToolSlot } from './types';

export type WorkAction =
  | 'hoe'
  | 'plant'
  | 'water'
  | 'harvest'
  | 'treat'
  | 'collect'
  | 'feed'
  | 'inspect';

export type EmoteAction =
  | 'wave'
  | 'cheer'
  | 'thumbs'
  | 'think'
  | 'clap'
  | 'dance'
  | 'bow'
  | 'stretch';

export type CharacterAnimation =
  | { kind: 'work'; action: WorkAction; tool?: ToolSlot; elapsed: number; duration: number }
  | { kind: 'emote'; action: EmoteAction; elapsed: number; duration: number };

export interface CharacterActionPose {
  weight: number;
  armRX: number;
  armRZ: number;
  armLX: number;
  armLZ: number;
  torsoRX: number;
  torsoRY: number;
  torsoRZ: number;
  headRX: number;
  headRY: number;
  headRZ: number;
  bodyY: number;
  legLX: number;
  legRX: number;
}

export const WORK_ANIMATION_DURATIONS: Record<WorkAction, number> = {
  hoe: 0.96,
  plant: 1.04,
  water: 1.24,
  harvest: 0.92,
  treat: 1.06,
  collect: 0.78,
  feed: 1.0,
  inspect: 0.86,
};

export const EMOTE_ANIMATION_DURATIONS: Record<EmoteAction, number> = {
  wave: 1.65,
  cheer: 1.35,
  thumbs: 1.15,
  think: 1.55,
  clap: 1.45,
  dance: 2.1,
  bow: 1.25,
  stretch: 1.65,
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function pulse(progress: number, start: number, end: number): number {
  if (progress <= start || progress >= end) return 0;
  return Math.sin(((progress - start) / (end - start)) * Math.PI);
}

function doublePulse(progress: number, aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  return pulse(progress, aStart, aEnd) + 0.85 * pulse(progress, bStart, bEnd);
}

export function getCharacterActionPose(
  animation: CharacterAnimation,
  progress: number,
  elapsed: number
): CharacterActionPose {
  const p = clamp01(progress);
  const weight = Math.min(smoothstep(p / 0.14), smoothstep((1 - p) / 0.18));
  const neutral: CharacterActionPose = {
    weight,
    armRX: -0.68,
    armRZ: -0.18,
    armLX: -0.06,
    armLZ: 0.1,
    torsoRX: 0,
    torsoRY: 0,
    torsoRZ: 0,
    headRX: 0,
    headRY: 0,
    headRZ: 0,
    bodyY: 0,
    legLX: 0,
    legRX: 0,
  };

  if (animation.kind === 'emote') {
    switch (animation.action) {
      case 'wave': {
        // Right arm raised high & outward (-Z is outward for Arm_R) waving warmly
        const waveCycle = Math.sin(elapsed * 13);
        const headBob = Math.sin(elapsed * 6.5) * 0.05;
        return {
          ...neutral,
          armRX: -0.46,
          armRZ: -1.92 + waveCycle * 0.24,
          armLX: -0.12,
          armLZ: 0.16,
          torsoRX: -0.04,
          torsoRY: 0.08 + waveCycle * 0.04,
          torsoRZ: 0.05,
          headRX: -0.06,
          headRY: -0.06,
          headRZ: -0.1 + headBob,
        };
      }
      case 'cheer': {
        // Joyful double-hop with both arms raised in a clean V above shoulders
        const hopPhase = Math.sin(p * Math.PI * 2);
        const hop = Math.max(0, Math.abs(hopPhase)) ** 1.15 * 0.075;
        const armPump = Math.sin(elapsed * 12) * 0.16;
        return {
          ...neutral,
          armRX: -0.32 - armPump * 0.3,
          armRZ: -2.25 + armPump,
          armLX: -0.32 - armPump * 0.3,
          armLZ: 2.25 - armPump,
          torsoRX: -0.1,
          headRX: -0.14,
          bodyY: hop,
          legLX: -hop * 1.6,
          legRX: hop * 1.6,
        };
      }
      case 'thumbs': {
        // Confident right arm forward-up thumbs up + friendly nod
        const nod = pulse(p, 0.25, 0.72) * 0.12;
        return {
          ...neutral,
          armRX: -1.32,
          armRZ: -0.22,
          armLX: 0.1,
          armLZ: 0.16,
          torsoRX: -0.04,
          torsoRY: -0.1,
          headRX: -0.06 + nod,
          headRZ: -0.06,
        };
      }
      case 'think': {
        // Right hand forward near chin without clipping chest, head tilted thoughtfully
        const sway = Math.sin(elapsed * 3.5) * 0.04;
        return {
          ...neutral,
          armRX: -1.62,
          armRZ: 0.16,
          armLX: -0.32,
          armLZ: 0.18,
          torsoRX: 0.06,
          torsoRY: 0.06,
          headRX: -0.1 + sway,
          headRY: 0.12,
          headRZ: 0.18,
        };
      }
      case 'clap': {
        // Both arms forward in front of chest clapping rhythmically
        const clapWave = 0.5 + 0.5 * Math.sin(elapsed * 18);
        const bounce = clapWave * 0.022;
        return {
          ...neutral,
          armRX: -1.16,
          armRZ: 0.16 + clapWave * 0.22,
          armLX: -1.16,
          armLZ: -0.16 - clapWave * 0.22,
          torsoRX: -0.03 + bounce * 0.5,
          headRX: -0.04 + clapWave * 0.06,
          bodyY: bounce,
        };
      }
      case 'dance': {
        // Rhythmic cozy farm groove: hip/torso sway, alternating arms & knees
        const beat = Math.sin(elapsed * 9.5);
        const step = Math.sin(elapsed * 9.5 + Math.PI / 2);
        const bounce = (1 - Math.cos(elapsed * 19)) * 0.024;
        return {
          ...neutral,
          armRX: -0.78 - beat * 0.42,
          armRZ: -0.58 + beat * 0.34,
          armLX: -0.78 + beat * 0.42,
          armLZ: 0.58 + beat * 0.34,
          torsoRX: 0.04 + Math.abs(beat) * 0.06,
          torsoRY: beat * 0.22,
          torsoRZ: step * 0.12,
          headRX: Math.abs(beat) * 0.08 - 0.04,
          headRY: -beat * 0.12,
          headRZ: -step * 0.14,
          bodyY: bounce,
          legLX: -beat * 0.24,
          legRX: beat * 0.24,
        };
      }
      case 'bow': {
        // Polite forward greeting bow
        const bowCurve = smoothstep(p / 0.38) * (1 - smoothstep((p - 0.62) / 0.38));
        return {
          ...neutral,
          armRX: -0.18 - bowCurve * 0.14,
          armRZ: -0.14,
          armLX: -0.18 - bowCurve * 0.14,
          armLZ: 0.14,
          torsoRX: bowCurve * 0.56,
          headRX: bowCurve * 0.2,
          legLX: -bowCurve * 0.06,
          legRX: -bowCurve * 0.06,
        };
      }
      case 'stretch': {
        // Relaxed overhead stretch with deep breath lift
        const reach = smoothstep(p / 0.35) * (1 - smoothstep((p - 0.68) / 0.32));
        return {
          ...neutral,
          armRX: -0.35 - reach * 0.25,
          armRZ: -0.25 - reach * 1.98,
          armLX: -0.35 - reach * 0.25,
          armLZ: 0.25 + reach * 1.98,
          torsoRX: -reach * 0.16,
          headRX: -reach * 0.18,
          bodyY: reach * 0.025,
        };
      }
    }
  }

  switch (animation.action) {
    case 'hoe': {
      // Two rhythmic overhead windups and crisp downward soil strikes
      const windup = pulse(p, 0.03, 0.28) + 0.72 * pulse(p, 0.5, 0.7);
      const strike = pulse(p, 0.25, 0.5) + 0.85 * pulse(p, 0.67, 0.94);
      const stance = Math.sin(p * Math.PI);
      return {
        ...neutral,
        armRX: -0.78 - windup * 0.86 + strike * 0.52,
        armRZ: -0.26 - windup * 0.14 + strike * 0.08,
        armLX: -0.42 - windup * 0.35 + strike * 0.22,
        armLZ: 0.16,
        torsoRX: 0.12 - windup * 0.14 + strike * 0.26,
        torsoRY: windup * 0.14 - strike * 0.18,
        headRX: 0.12 + strike * 0.08,
        bodyY: -stance * 0.02,
        legLX: -stance * 0.22,
        legRX: stance * 0.22,
      };
    }
    case 'plant': {
      // Crouched stance with left hand placing seedling and right hand holding bag clear of torso
      const kneel = Math.sin(p * Math.PI);
      const placeSeed = doublePulse(p, 0.25, 0.55, 0.58, 0.85);
      return {
        ...neutral,
        armRX: -0.78 - placeSeed * 0.16,
        armRZ: -0.22,
        armLX: -0.58 - kneel * 0.45 + placeSeed * 0.14,
        armLZ: 0.08,
        torsoRX: 0.18 + kneel * 0.26,
        torsoRY: 0.1,
        headRX: 0.14 + kneel * 0.12,
        bodyY: -kneel * 0.028,
        legLX: -kneel * 0.3,
        legRX: kneel * 0.3,
      };
    }
    case 'water': {
      // Hold watering can forward, lean slightly, pour with gentle side-to-side sweep
      const pour = smoothstep((p - 0.14) / 0.22) * (1 - smoothstep((p - 0.78) / 0.2));
      const sweep = Math.sin(p * Math.PI * 3) * 0.12 * pour;
      return {
        ...neutral,
        armRX: -0.78 + pour * 0.42,
        armRZ: -0.22 - pour * 0.08 + sweep * 0.3,
        armLX: 0.08 + pour * 0.1,
        armLZ: 0.18,
        torsoRX: 0.1 + pour * 0.14,
        torsoRY: sweep,
        headRX: 0.1 + pour * 0.08,
        legLX: -pour * 0.1,
        legRX: pour * 0.1,
      };
    }
    case 'harvest': {
      // Reach forward, double snip with shears, then lift harvest up happily
      const reach = smoothstep(p / 0.28);
      const snip = doublePulse(p, 0.22, 0.48, 0.48, 0.72);
      const lift = smoothstep((p - 0.65) / 0.32);
      return {
        ...neutral,
        armRX: -0.58 - reach * 0.35 + snip * 0.24 - lift * 0.35,
        armRZ: -0.16 - snip * 0.08,
        armLX: -0.35 - reach * 0.45 + lift * 0.25,
        armLZ: 0.12,
        torsoRX: 0.12 + Math.sin(p * Math.PI) * 0.2 - lift * 0.12,
        headRX: 0.12 - lift * 0.14,
        bodyY: lift * 0.03,
        legLX: -reach * 0.14 + lift * 0.14,
        legRX: reach * 0.14 - lift * 0.14,
      };
    }
    case 'treat': {
      // Differentiated treatment motion per tool
      if (animation.tool === 'shears') {
        const snip = doublePulse(p, 0.18, 0.48, 0.52, 0.84);
        return {
          ...neutral,
          armRX: -0.82 - snip * 0.24,
          armRZ: -0.18,
          armLX: -0.52 - snip * 0.18,
          armLZ: 0.14,
          torsoRX: 0.14 + snip * 0.08,
          headRX: 0.12,
        };
      }
      if (animation.tool === 'fertilizer') {
        const scatter = doublePulse(p, 0.2, 0.5, 0.52, 0.84);
        return {
          ...neutral,
          armRX: -0.74 - scatter * 0.16,
          armRZ: -0.22 - scatter * 0.08,
          armLX: -0.78 - scatter * 0.32,
          armLZ: 0.12,
          torsoRX: 0.16 + scatter * 0.08,
          torsoRY: Math.sin(p * Math.PI * 2) * 0.12,
          headRX: 0.14,
        };
      }
      // Sprayer (fungicide / insecticide): aim nozzle forward and sweep across leaves
      const spray = smoothstep((p - 0.12) / 0.2) * (1 - smoothstep((p - 0.8) / 0.2));
      const sweep = Math.sin(p * Math.PI * 4) * 0.16 * spray;
      return {
        ...neutral,
        armRX: -0.92 + spray * 0.2,
        armRZ: -0.22 + sweep * 0.3,
        armLX: -0.2,
        armLZ: 0.16,
        torsoRX: 0.12 + spray * 0.08,
        torsoRY: sweep,
        headRX: 0.08,
      };
    }
    case 'collect': {
      const reach = Math.sin(p * Math.PI);
      const lift = smoothstep((p - 0.48) / 0.38);
      return {
        ...neutral,
        armRX: -0.34 - reach * 0.56 + lift * 0.24,
        armRZ: -0.18,
        armLX: -0.28 - reach * 0.42 + lift * 0.2,
        armLZ: 0.12,
        torsoRX: 0.12 + reach * 0.18,
        headRX: 0.1,
        bodyY: lift * 0.025,
      };
    }
    case 'feed': {
      const reach = Math.sin(p * Math.PI);
      const scatter = doublePulse(p, 0.22, 0.5, 0.54, 0.82);
      return {
        ...neutral,
        armRX: -0.48 - reach * 0.42 + scatter * 0.24,
        armRZ: -0.2,
        armLX: -0.35 - reach * 0.32,
        armLZ: 0.14,
        torsoRX: 0.1 + reach * 0.14,
        torsoRY: Math.sin(p * Math.PI * 2) * 0.1,
        headRX: 0.08,
      };
    }
    case 'inspect': {
      // Lean forward carefully, peering at crop with right hand raised near eye level
      const lean = Math.sin(p * Math.PI);
      const look = Math.sin(p * Math.PI * 2) * 0.12;
      return {
        ...neutral,
        armRX: -1.18 - lean * 0.25,
        armRZ: -0.14,
        armLX: -0.24,
        armLZ: 0.16,
        torsoRX: 0.22 * lean,
        torsoRY: look * 0.4,
        headRX: 0.16 * lean,
        headRY: look,
      };
    }
  }
}
