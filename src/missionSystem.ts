export interface MissionRewardCandidate {
  id: string;
  done: boolean;
  reward: number;
}

export function getUnclaimedMissionRewards<T extends MissionRewardCandidate>(
  claimed: Record<string, boolean>,
  missions: readonly T[]
): { missions: T[]; total: number } {
  const completed = missions.filter((mission) => mission.done && !claimed[mission.id]);
  return {
    missions: completed,
    total: completed.reduce((sum, mission) => sum + mission.reward, 0),
  };
}
