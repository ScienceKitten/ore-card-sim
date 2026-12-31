import type { Position, SkillId, TeamSide, UnitId } from "./common";

export const DEFAULT_AUTO_BATTLE_MATCH_COUNT = 1000;
export const MAX_AUTO_BATTLE_WIN_LOGS = 10;
export const MAX_AUTO_BATTLE_TURNS = 20;

export type AutoBattleTargetPolicyMode =
  | "lowest_hp"
  | "second_lowest_hp"
  | "highest_hp"
  | "priority";

export const autoBattleTargetPolicyModeLabels: Record<
  AutoBattleTargetPolicyMode,
  string
> = {
  lowest_hp: "現在HPが最も少ない",
  second_lowest_hp: "現在HPが2番目に少ない",
  highest_hp: "現在HPが最も多い",
  priority: "優先順位",
};

export const autoBattleTargetPolicyModes: AutoBattleTargetPolicyMode[] = [
  "priority",
  "lowest_hp",
  "second_lowest_hp",
  "highest_hp",
];

export interface AutoBattleTargetPolicy {
  mode: AutoBattleTargetPolicyMode;
  priorityOrder: Position[];
}

export interface AutoBattleTargetException {
  skillId: SkillId;
  policy: AutoBattleTargetPolicy;
}

export interface AutoBattleTargetSettings {
  defaultPolicy: AutoBattleTargetPolicy;
  exceptions: AutoBattleTargetException[];
}

export interface AutoBattleTargetTeamEntry {
  position: Position;
  unitName: string;
}

export type AutoBattleTargetSide = "enemy" | "ally";

export type AutoBattleSpecialPolicyMode =
  | "always"
  | "never"
  | "when_ally_down";

export const autoBattleSpecialPolicyModeLabels: Record<
  AutoBattleSpecialPolicyMode,
  string
> = {
  always: "ゲージがあれば使う",
  never: "常に使わない",
  when_ally_down: "指定した味方が生存していなければ使う",
};

export const autoBattleSpecialPolicyModes: AutoBattleSpecialPolicyMode[] = [
  "always",
  "never",
  "when_ally_down",
];

export type AutoBattleSpecialConditionTarget = Position | "both";

export interface AutoBattleSpecialPolicy {
  mode: AutoBattleSpecialPolicyMode;
  conditionPosition: AutoBattleSpecialConditionTarget | null;
}

export interface UnitAutoBattleTactics {
  enemy: AutoBattleTargetSettings;
  ally: AutoBattleTargetSettings;
  special: AutoBattleSpecialPolicy;
}

export interface AutoBattleSlotTactics {
  unitId: UnitId;
  tactics: UnitAutoBattleTactics;
}

export type AutoBattleSideTactics = Record<Position, AutoBattleSlotTactics>;

export interface AutoBattleSummonSlot {
  /**
   * 未選択枠はnull。オート対戦では無視する。
   */
  unitId: UnitId | null;
}

export interface AutoBattleTactics {
  ally: AutoBattleSideTactics;
  enemy: AutoBattleSideTactics;
  summonSlots: Record<TeamSide, AutoBattleSummonSlot[]>;
}

export interface AutoBattleProgress {
  completedMatches: number;
  decisiveMatches: number;
  drawMatches: number;
  targetDecisiveMatches: number;
  extraMatchLimit: number;
  progressTotalMatches: number;
  maxMatches: number;
}

export interface AutoBattleSeriesResult {
  requestedDecisiveMatches: number;
  extraMatchLimit: number;
  maxMatches: number;
  completedMatches: number;
  decisiveMatches: number;
  drawMatches: number;
  allyWins: number;
  enemyWins: number;
  allyWinRate: number | null;
  enemyWinRate: number | null;
  allyWinLogs: string[][];
  enemyWinLogs: string[][];
}

export type AutoBattleMatchStatus = "ally_win" | "enemy_win" | "draw";

export interface AutoBattleMatchOutcome {
  status: AutoBattleMatchStatus;
  logs: string[];
}
