import { describe, expect, it } from 'vitest';
import {
  EMOTE_ANIMATION_DURATIONS,
  getCharacterActionPose,
  WORK_ANIMATION_DURATIONS,
  type EmoteAction,
  type WorkAction,
} from './characterAnimation';

describe('characterAnimation', () => {
  const workActions: WorkAction[] = [
    'hoe',
    'plant',
    'water',
    'harvest',
    'treat',
    'collect',
    'feed',
    'inspect',
  ];
  const emoteActions: EmoteAction[] = [
    'wave',
    'cheer',
    'thumbs',
    'think',
    'clap',
    'dance',
    'bow',
    'stretch',
  ];

  it('produces smooth finite poses with eased entry and exit weights for all work actions', () => {
    for (const action of workActions) {
      const duration = WORK_ANIMATION_DURATIONS[action];
      const start = getCharacterActionPose({ kind: 'work', action, elapsed: 0, duration }, 0, 0);
      const mid = getCharacterActionPose(
        { kind: 'work', action, tool: 'fungicide', elapsed: duration * 0.5, duration },
        0.5,
        duration * 0.5
      );
      const end = getCharacterActionPose(
        { kind: 'work', action, elapsed: duration, duration },
        1,
        duration
      );

      expect(start.weight).toBe(0);
      expect(mid.weight).toBe(1);
      expect(end.weight).toBe(0);
      for (const value of Object.values(mid)) {
        expect(Number.isFinite(value)).toBe(true);
      }
    }
  });

  it('raises wave and cheer arms outward without crossing inward into the torso', () => {
    const wave = getCharacterActionPose(
      { kind: 'emote', action: 'wave', elapsed: 0.6, duration: EMOTE_ANIMATION_DURATIONS.wave },
      0.5,
      0.6
    );
    const cheer = getCharacterActionPose(
      { kind: 'emote', action: 'cheer', elapsed: 0.6, duration: EMOTE_ANIMATION_DURATIONS.cheer },
      0.5,
      0.6
    );

    // Negative Z rotates Pivot_Arm_R outward (-X), positive Z rotates Pivot_Arm_L outward (+X).
    expect(wave.armRZ).toBeLessThan(-1.4);
    expect(cheer.armRZ).toBeLessThan(-1.8);
    expect(cheer.armLZ).toBeGreaterThan(1.8);
  });

  it('returns valid finite poses for all emote actions', () => {
    for (const action of emoteActions) {
      const duration = EMOTE_ANIMATION_DURATIONS[action];
      const mid = getCharacterActionPose(
        { kind: 'emote', action, elapsed: duration * 0.5, duration },
        0.5,
        duration * 0.5
      );
      expect(mid.weight).toBe(1);
      for (const value of Object.values(mid)) {
        expect(Number.isFinite(value)).toBe(true);
      }
    }
  });
});
