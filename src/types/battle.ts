import type { ItemId, Position, SkillId, TeamSide, UnitId } from "./common";
import type { UnitDefinition } from "./unit";
import type { SkillDefinition, SummonUnitConditions } from "./skill";
import type { TeamBonusResult } from "./teamBonus";
import type {
  StatusEffectCategory,
  StatusEffectId,
  StatusEffectParams,
} from "./statusEffect";
import type { CounterEvent } from "./counter";
import type { SkillExecutionInfo } from "./skillExecution";

export interface BattleUnit {
  instanceId: string;
  definition: UnitDefinition;
  side: TeamSide;
  position: Position;

  /**
   * 戦闘開始時に選択されたアイテム。
   * nullはアイテムなし。
   */
  itemId: ItemId | null;

  maxHp: number;
  attack: number;
  speed: number;

  currentHp: number;
  currentReelIndex: number;
  reels: SkillId[][];

  statusEffects: BattleStatusEffect[];
}

export interface UsedReelSlot {
  actorInstanceId: string;
  reelIndex: number;
  slotIndex: number;
  skillId: SkillId;
}

export interface BattleStatusEffect {
  id: StatusEffectId;
  remainingTurns: number;
  sourceUnitInstanceId: string;
  sourceSkillId: SkillId;

  /**
   * この状態異常に実際に適用されている分類。
   *
   * 未指定の場合はstatusEffectDefinitionsの分類を使う。
   * 古い戦闘データとの互換性のため任意項目にしている。
   */
  category?: StatusEffectCategory;

  /**
   * カウンター状態など、
   * 追加設定が必要な状態異常用。
   */
  params?: StatusEffectParams;
}

export interface BattleTeam {
  side: TeamSide;
  units: BattleUnit[];
  specialGauge: number;
  teamBonuses: TeamBonusResult[];
}

export interface PendingTargetSelection {
  actorInstanceId: string;
  skill: SkillDefinition;
  effectIndex: number;
  selectableTargetInstanceIds: string[];
  usedReelSlot: UsedReelSlot | null;

  /**
   * 対象選択で技処理が一時停止した時点までに記録されたカウンター候補。
   */
  counterEvents: CounterEvent[];
  executionInfo: SkillExecutionInfo;
}

export interface PendingSummonSelection {
  actorInstanceId: string;
  skillName: string;

  /**
   * 実際の召喚先チーム（混乱などによる反転後）。
   */
  targetTeam: TeamSide;
  conditions: SummonUnitConditions;

  /**
   * 選択結果（nullは選択なし）で技の続きを再開する。
   */
  resume: (selectedUnitId: UnitId | null) => void;
}

export interface BattleState {
  allyTeam: BattleTeam;
  enemyTeam: BattleTeam;

  turn: number;
  activeUnitInstanceId: string | null;
  actedUnitInstanceIds: string[];

  pendingTargetSelection: PendingTargetSelection | null;
  pendingSummonSelection: PendingSummonSelection | null;
  lastRolledReelSlot: UsedReelSlot | null;
  extraActionQueue: string[];

  /**
   * 召喚ユニットのinstanceIdを
   * 戦闘中で一意にするための連番。
   */
  nextSummonSerial: number;
  reelProbabilityBiasEnabled: boolean;

  logs: string[];

  result: BattleResult;
}

export type BattleResult =
  | { status: "in_progress" }
  | { status: "ally_win" }
  | { status: "enemy_win" }
  | { status: "draw" };

export interface LastRolledReelSlot {
  actorInstanceId: string;
  reelIndex: number;
  slotIndex: number;
  skillId: string;
}
