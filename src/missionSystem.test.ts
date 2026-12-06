import { describe, expect, it } from 'vitest';
import { getUnclaimedMissionRewards } from './missionSystem';

describe('getUnclaimedMissionRewards', () => {
  it('returns only completed rewards that have not been claimed', () => {
    const result = getUnclaimedMissionRewards(
      { inspected: true },
      [
        { id: 'inspected', done: true, reward: 35 },
        { id: 'diagnosed', done: false, reward: 45 },
        { id: 'harvested', done: true, reward: 20 },
      ]
    );

    expect(result.missions.map(({ id }) => id)).toEqual(['harvested']);
    expect(result.total).toBe(20);
  });

  it('does not offer a reward again after it is marked claimed', () => {
    const result = getUnclaimedMissionRewards(
      { planted: true },
      [{ id: 'planted', done: true, reward: 20 }]
    );

    expect(result.missions).toEqual([]);
    expect(result.total).toBe(0);
  });
});
