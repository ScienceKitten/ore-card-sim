import type {
  BattleState,
  BattleStatusEffect,
  BattleUnit,
} from "../types/battle";
import type { Attribute, SkillId } from "../types/common";
import type {
  BlessingBattleStatusEffect,
  BlessingStatusParams,
  ChargedAttackStatusParams,
  CommandChangeStatusParams,
  CounterBattleStatusEffect,
  CounterStatusParams,
  DamageChainStatusParams,
  DefenseChangeStatusParams,
  FrostbiteStatusParams,
  PursuitBattleStatusEffect,
  PursuitSourceSnapshot,
  PursuitStatusParams,
  StatChangeStatusParams,
  StatusEffectCategory,
  StatusEffectId,
  StatusEffectParams,
  WhiteMistBattleStatusEffect,
  WhiteMistStatusParams,
} from "../types/statusEffect";
import { statusEffectDefinitions } from "../data/statusEffects";
import { getBattleUnitByInstanceId, getOwnTeam } from "./battleQueries";
import { isBattleCapable, isPetrified } from "./battleCapability";
import type {
  EffectAction,
  SkillCategory,
  SkillDefinition,
} from "../types/skill";
import type { TargetingMode } from "../types/skillExecution";
import {
  applyBattleDamage,
  createDamageResolutionState,
  finalizePendingDefeats,
} from "./battleDamage";
import { applyHealing } from "./healing";
import { getEffectiveAttack } from "./statChanges";
import {
  cloneCommandChangeStatusParams,
  createCommandChangeSlots,
} from "./commandChange";
import { skills } from "../data/skills";

export function getStatusEffectName(id: StatusEffectId): string {
  return statusEffectDefinitions[id].name;
}

export function getDefaultStatusDuration(id: StatusEffectId): number {
  return statusEffectDefinitions[id].defaultDuration;
}

export function hasStatusEffect(
  unit: BattleUnit,
  statusEffectId: StatusEffectId,
): boolean {
  return unit.statusEffects.some((effect) => effect.id === statusEffectId);
}

export function isConfused(unit: BattleUnit): boolean {
  return hasStatusEffect(unit, "confusion");
}
export function isTranced(unit: BattleUnit): boolean {
  return hasStatusEffect(unit, "trance");
}
export function isBrainwashed(unit: BattleUnit): boolean {
  return hasStatusEffect(unit, "brainwash");
}

export function canActByStatus(unit: BattleUnit): boolean {
  return !hasStatusEffect(unit, "paralysis");
}

export function getCannotActMessage(unit: BattleUnit): string | null {
  if (hasStatusEffect(unit, "paralysis")) {
    return `${unit.definition.name} は麻痺している。`;
  }

  return null;
}

export interface AddStatusEffectInput {
  target: BattleUnit;
  statusEffectId: StatusEffectId;
  duration?: number;

  /**
   * この付与で適用する状態異常分類。
   *
   * 未指定の場合は定義側の分類を使う。
   */
  category?: StatusEffectCategory;

  params?: StatusEffectParams;
  sourceUnitInstanceId: string;
  sourceSkillId: SkillId;
  state: BattleState;

  /**
   * 付与元技の実行時属性。
   *
   * カウンターの属性上書きなど、状態異常パラメータだけでは
   * 復元できない実効属性を追撃へ引き継ぐために使う。
   */
  sourceSkillAttributes?: Attribute[];
}

/**
 * 同じ状態異常がすでにある場合は、残りターン数が長い方を採用する。
 */
export function addStatusEffect(input: AddStatusEffectInput): void {
  /**
   * 石化中は、既に石化している場合も含めて
   * 新たな状態異常を付与しない。
   */
  if (isPetrified(input.target)) {
    input.state.logs.unshift(
      input.statusEffectId === "petrification"
        ? `${input.target.definition.name} はすでに石化している。`
        : `${input.target.definition.name} は石化しているため、${getStatusEffectName(input.statusEffectId)}にならなかった。`,
    );

    return;
  }

  if (input.statusEffectId === "petrification") {
    addPetrificationStatusEffect(input);
    return;
  }

  /**
   * 加護をアンデッドへ付与する場合、
   * 継続2ターンの呪いへ変換する。
   *
   * 変換後の呪いには再度種族変換を適用しない。
   */
  if (
    input.statusEffectId === "blessing" &&
    input.target.definition.species === "undead"
  ) {
    addCurseStatusEffect({
      ...input,
      statusEffectId: "curse",
      duration: 2,
      category: undefined,
      params: undefined,
    });
    input.state.logs.unshift(
      `${input.target.definition.name} はアンデッドのため、加護が呪いに変化した。`,
    );
    return;
  }
  /**
   * 呪いをアンデッドへ付与する場合、
   * 対象自身の攻撃力50%の加護へ変換する。
   *
   * 変換後の加護には再度種族変換を適用しない。
   */
  if (
    input.statusEffectId === "curse" &&
    input.target.definition.species === "undead"
  ) {
    const healAmount = Math.max(
      0,
      Math.floor(getEffectiveAttack(input.target) * 0.5),
    );
    addBlessingStatusEffect({
      ...input,
      statusEffectId: "blessing",
      /**
       * 変換後の加護はデフォルト99ターン。
       */
      duration: getDefaultStatusDuration("blessing"),
      /**
       * 変換後は加護のデフォルト分類benefit。
       */
      category: undefined,
      params: {
        type: "blessing",
        healAmount,
      },
    });
    input.state.logs.unshift(
      `${input.target.definition.name} はアンデッドのため、呪いが加護に変化した。`,
    );
    return;
  }
  const canApplyStatusEffect = resolveIncompatibleStatusEffects(input);
  if (!canApplyStatusEffect) {
    return;
  }
  if (input.statusEffectId === "white_mist") {
    addWhiteMistStatusEffect(input);
    return;
  }
  if (input.statusEffectId === "blessing") {
    addBlessingStatusEffect(input);
    return;
  }
  if (input.statusEffectId === "curse") {
    addCurseStatusEffect(input);
    return;
  }
  if (input.statusEffectId === "frostbite") {
    addFrostbiteStatusEffect(input);
    return;
  }
  if (input.statusEffectId === "command_change") {
    addCommandChangeStatusEffect(input);
    return;
  }
  if (input.statusEffectId === "pursuit") {
    addPursuitStatusEffect(input);
    return;
  }

  if (
    input.statusEffectId === "attack_change" ||
    input.statusEffectId === "speed_change"
  ) {
    addStatChangeStatusEffect(input);
    return;
  }
  if (input.statusEffectId === "defense_change") {
    addDefenseChangeStatusEffect(input);
    return;
  }

  const duration =
    input.duration ?? getDefaultStatusDuration(input.statusEffectId);

  const category = resolveAppliedStatusEffectCategory(
    input.statusEffectId,
    input.category,
  );

  const existing = input.target.statusEffects.find((effect) => {
    return effect.id === input.statusEffectId;
  });

  if (existing) {
    const before = existing.remainingTurns;

    if (duration > existing.remainingTurns) {
      existing.remainingTurns = duration;

      existing.sourceUnitInstanceId = input.sourceUnitInstanceId;

      existing.sourceSkillId = input.sourceSkillId;

      /**
       * 継続ターンが更新される場合は、
       * 新しく付与した技の分類も反映する。
       */
      existing.category = category;

      existing.params = cloneStatusEffectParams(input.params);

      input.state.logs.unshift(
        `${input.target.definition.name} の${getStatusEffectName(input.statusEffectId)}の継続ターンが ${before} から ${duration} に更新された。`,
      );
    } else {
      input.state.logs.unshift(
        `${input.target.definition.name} はすでに${getStatusEffectName(input.statusEffectId)}になっている。`,
      );
    }

    return;
  }

  input.target.statusEffects.push({
    id: input.statusEffectId,
    remainingTurns: duration,
    sourceUnitInstanceId: input.sourceUnitInstanceId,
    sourceSkillId: input.sourceSkillId,
    category,
    params: cloneStatusEffectParams(input.params),
  });

  input.state.logs.unshift(
    `${input.target.definition.name} は${getStatusEffectName(input.statusEffectId)}になった。`,
  );

  /**
   * 洗脳を新たに付与した場合、
   * そのターンにすでに行動済みでも未行動に戻す。
   *
   * 再付与はresolveIncompatibleStatusEffectsで
   * 拒否されるため、ここでは新規付与時だけ通る。
   */
  if (input.statusEffectId === "brainwash") {
    input.state.actedUnitInstanceIds =
      input.state.actedUnitInstanceIds.filter((unitInstanceId) => {
        return unitInstanceId !== input.target.instanceId;
      });
  }
}

function addPetrificationStatusEffect(input: AddStatusEffectInput): void {
  const target = input.target;

  const duration =
    input.duration ?? getDefaultStatusDuration("petrification");

  const category = resolveAppliedStatusEffectCategory(
    "petrification",
    input.category,
  );

  const hadOtherStatusEffects = target.statusEffects.length > 0;

  /**
   * 石化時は、分類を問わず既存の状態異常をすべて解除する。
   *
   * 呪いの期限切れなど、解除に伴う効果は発生させない。
   */
  target.statusEffects = [];

  target.statusEffects.push({
    id: "petrification",
    remainingTurns: duration,
    sourceUnitInstanceId: input.sourceUnitInstanceId,
    sourceSkillId: input.sourceSkillId,
    category,
    params: undefined,
  });

  /**
   * 石化した時点で未実行の再行動予約は破棄する。
   */
  input.state.extraActionQueue = input.state.extraActionQueue.filter(
    (unitInstanceId) => {
      return unitInstanceId !== target.instanceId;
    },
  );

  if (hadOtherStatusEffects) {
    input.state.logs.unshift(
      `${target.definition.name} のほかの状態異常は石化により解除された。`,
    );
  }

  input.state.logs.unshift(`${target.definition.name} は石化した。`);
}

function isWhiteMistStatusParams(
  params: StatusEffectParams | undefined,
): params is WhiteMistStatusParams {
  return (
    params?.type === "white_mist" && typeof params.evasionRate === "number"
  );
}

function isWhiteMistStatusEffect(
  statusEffect: BattleStatusEffect,
): statusEffect is WhiteMistBattleStatusEffect {
  return (
    statusEffect.id === "white_mist" &&
    isWhiteMistStatusParams(statusEffect.params)
  );
}

export function getWhiteMistStatusEffect(
  unit: BattleUnit,
): WhiteMistBattleStatusEffect | null {
  return unit.statusEffects.find(isWhiteMistStatusEffect) ?? null;
}

function cloneWhiteMistStatusParams(
  params: WhiteMistStatusParams,
): WhiteMistStatusParams {
  return {
    type: "white_mist",
    evasionRate: params.evasionRate,
  };
}

function addWhiteMistStatusEffect(input: AddStatusEffectInput): void {
  if (
    !isWhiteMistStatusParams(input.params) ||
    !Number.isFinite(input.params.evasionRate)
  ) {
    input.state.logs.unshift(
      `${input.target.definition.name} へのホワイトミスト付与に必要な回避率が設定されていません。`,
    );

    return;
  }

  const duration = Math.max(
    0,
    Math.trunc(
      input.duration ?? getDefaultStatusDuration("white_mist"),
    ),
  );

  const category = resolveAppliedStatusEffectCategory(
    "white_mist",
    input.category,
  );

  const incomingParams = cloneWhiteMistStatusParams(input.params);
  const existing = getWhiteMistStatusEffect(input.target);

  if (!existing) {
    input.target.statusEffects.push({
      id: "white_mist",
      remainingTurns: duration,
      sourceUnitInstanceId: input.sourceUnitInstanceId,
      sourceSkillId: input.sourceSkillId,
      category,
      params: incomingParams,
    });

    input.state.logs.unshift(
      `${input.target.definition.name} は回避率${incomingParams.evasionRate}のホワイトミストになった。`,
    );

    return;
  }

  const beforeDuration = existing.remainingTurns;
  const beforeEvasionRate = existing.params.evasionRate;

  existing.remainingTurns = Math.max(existing.remainingTurns, duration);
  existing.sourceUnitInstanceId = input.sourceUnitInstanceId;
  existing.sourceSkillId = input.sourceSkillId;
  existing.category = category;
  existing.params = incomingParams;

  input.state.logs.unshift(
    `${input.target.definition.name} のホワイトミストが回避率${beforeEvasionRate}・${beforeDuration}ターンから、回避率${incomingParams.evasionRate}・${existing.remainingTurns}ターンに更新された。`,
  );
}

function applyPoisonLikeEffect(
  state: BattleState,
  unit: BattleUnit,
  hpRate: number,
  statusName: string,
): void {
  if (unit.currentHp <= 0) {
    return;
  }

  const amount = Math.max(1, Math.floor(unit.currentHp * hpRate));

  /*
   * アンデッドは毒・猛毒でダメージを受けず、
   * 同じ量だけ回復する。
   */
  if (unit.definition.species === "undead") {
    applyPoisonLikeHealing(state, unit, amount, statusName);

    return;
  }

  applyPoisonLikeDamage(state, unit, amount, statusName);
}

function applyPoisonLikeDamage(
  state: BattleState,
  unit: BattleUnit,
  amount: number,
  statusName: string,
): void {
  const damageResolution = createDamageResolutionState(state);

  applyBattleDamage({
    state,
    target: unit,
    amount,

    origin: {
      type: "direct",
      source: "status_effect",
    },

    damageResolution,

    /*
     * 毒・猛毒では被ダメージゲージも
     * 撃破時ゲージも増やさない。
     */
    grantsSpecialGauge: false,

    damageMessage: (damage) => {
      return `${unit.definition.name} は${statusName}で ${damage} ダメージを受けた。`;
    },
  });

  finalizePendingDefeats(state, damageResolution);
}

function applyPoisonLikeHealing(
  state: BattleState,
  unit: BattleUnit,
  amount: number,
  statusName: string,
): void {
  const healingResult = applyHealing({
    state,
    healer: unit,
    target: unit,
    amount,
    sourceType: "status_effect",
  });

  if (healingResult.invalidTarget) {
    return;
  }

  if (healingResult.blocked) {
    state.logs.unshift(
      `${unit.definition.name} は回復無効により${statusName}の効果でHPを回復できなかった。`,
    );

    return;
  }

  if (healingResult.actualAmount <= 0) {
    state.logs.unshift(
      `${unit.definition.name} は${statusName}の効果を受けたが、HPは回復しなかった。`,
    );

    return;
  }

  state.logs.unshift(
    `${unit.definition.name} は${statusName}の効果でHPが ${healingResult.actualAmount} 回復した。`,
  );
}

export function decrementStatusDurations(
  state: BattleState,
  unit: BattleUnit,
): void {
  const removedNames: string[] = [];
  const hasImmunity = hasStatusEffect(unit, "immunity");

  let curseExpired = false;

  for (const statusEffect of unit.statusEffects) {
    statusEffect.remainingTurns -= 1;

    if (statusEffect.id === "curse" && statusEffect.remainingTurns <= 0) {
      curseExpired = true;
    }
  }

  unit.statusEffects = unit.statusEffects.filter((statusEffect) => {
    /**
     * 免疫所持者は、継続ターンを減らすこのタイミングで、
     * harmfulかつ呪い以外の状態異常を残りターンに関わらず削除する。
     * 毒・猛毒のダメージはこの処理より前に適用済み。
     */
    if (
      hasImmunity &&
      statusEffect.id !== "curse" &&
      getAppliedStatusEffectCategory(statusEffect) === "harmful"
    ) {
      removedNames.push(getStatusEffectName(statusEffect.id));

      return false;
    }

    if (statusEffect.remainingTurns > 0) {
      return true;
    }

    /**
     * 呪いは専用ログを出すため、
     * 通常の解除ログには含めない。
     */
    if (statusEffect.id !== "curse") {
      removedNames.push(getStatusEffectName(statusEffect.id));
    }

    return false;
  });

  for (const name of removedNames) {
    state.logs.unshift(`${unit.definition.name} の${name}が解けた。`);
  }

  /**
   * 呪いはダメージではなく即死。
   *
   * ゲージ増加、チャージ解除、
   * ダメージチェーンなどは発生しない。
   */
  if (curseExpired && unit.currentHp > 0) {
    unit.currentHp = 0;

    state.logs.unshift(`${unit.definition.name} は呪いにより命を失った。`);

    /**
     * 呪いによる死亡時も、
     * 分類を問わずすべての状態異常を削除する。
     */
    unit.statusEffects = [];
  }
}

const sealedCategoryByStatusEffect: Partial<
  Record<StatusEffectId, SkillCategory>
> = {
  seal_physical: "physical",
  seal_magic: "magic",
  seal_breath: "breath",
  seal_change_reel: "change_reel",
};

export function getSealedSkillCategories(unit: BattleUnit): SkillCategory[] {
  return unit.statusEffects
    .map((statusEffect) => sealedCategoryByStatusEffect[statusEffect.id])
    .filter((category): category is SkillCategory => category !== undefined);
}

export function isSkillSealedByStatus(
  unit: BattleUnit,
  skill: SkillDefinition,
): boolean {
  const sealedCategories = getSealedSkillCategories(unit);

  return sealedCategories.includes(skill.category);
}

export function getSkillSealMessage(
  unit: BattleUnit,
  skill: SkillDefinition,
): string | null {
  if (!isSkillSealedByStatus(unit, skill)) {
    return null;
  }

  return `${skill.name}は封印されている。`;
}

export function getCounterStatusEffect(
  unit: BattleUnit,
): CounterBattleStatusEffect | null {
  const statusEffect = unit.statusEffects.find((effect) => {
    return effect.id === "counter" && effect.params?.type === "counter";
  });

  return (statusEffect as CounterBattleStatusEffect | undefined) ?? null;
}

export function consumeCounterCount(unit: BattleUnit): void {
  const counterStatus = getCounterStatusEffect(unit);

  if (!counterStatus) return;

  const params = counterStatus.params;
  const remainingCounterCount = getRemainingCounterCount(params);

  // null は回数無制限
  if (remainingCounterCount === null) {
    params.remainingCounterCount = null;
    return;
  }

  const nextCount = remainingCounterCount - 1;
  params.remainingCounterCount = nextCount;

  if (nextCount <= 0) {
    unit.statusEffects = unit.statusEffects.filter((effect) => {
      return effect !== counterStatus;
    });
  }
}

function cloneStatusEffectParams(
  params: StatusEffectParams | undefined,
): StatusEffectParams | undefined {
  if (!params) return undefined;

  switch (params.type) {
    case "counter":
      return cloneCounterStatusParams(params);

    case "charged_attack":
      return cloneChargedAttackStatusParams(params);

    case "frostbite":
      return cloneFrostbiteStatusParams(params);

    case "damage_chain":
      return cloneDamageChainStatusParams(params);

    case "blessing":
      return cloneBlessingStatusParams(params);

    case "attack_change":
    case "speed_change":
      return cloneStatChangeStatusParams(params);
    case "defense_change":
      return cloneDefenseChangeStatusParams(params);
    case "command_change":
      return cloneCommandChangeStatusParams(params);
    case "pursuit":
      return clonePursuitStatusParams(params);
    case "white_mist":
      return cloneWhiteMistStatusParams(params);
  }
}

function cloneCounterStatusParams(
  params: CounterStatusParams,
): CounterStatusParams {
  const maxCounterCount = params.maxCounterCount;

  return {
    type: "counter",
    successRate: params.successRate,
    attributes:
      params.attributes !== undefined ? [...params.attributes] : undefined,
    requireDamage: params.requireDamage,
    canCounterOnDeath: params.canCounterOnDeath,
    nullifyCategories: [...params.nullifyCategories],
    counterCategories: [...params.counterCategories],
    maxCounterCount,
    remainingCounterCount:
      params.remainingCounterCount !== undefined
        ? params.remainingCounterCount
        : maxCounterCount,

    counterActionsToAttacker: params.counterActionsToAttacker.map((action) => ({
      ...action,
    })),
    counterActionsToSelf: params.counterActionsToSelf.map((action) => ({
      ...action,
    })),
  };
}

export function getRemainingCounterCount(
  params: CounterStatusParams,
): number | null {
  return params.remainingCounterCount !== undefined
    ? params.remainingCounterCount
    : params.maxCounterCount;
}

export function getStatusEffectCategory(
  id: StatusEffectId,
): StatusEffectCategory {
  return statusEffectDefinitions[id].category;
}

export interface RemoveStatusEffectCondition {
  statusEffectIds?: StatusEffectId[];
  categories?: StatusEffectCategory[];
  sourceSkillIds?: SkillId[];
}

function hasFilter<T>(items: T[] | undefined): items is T[] {
  return Array.isArray(items) && items.length > 0;
}

function matchesRemoveStatusEffectCondition(
  statusEffect: BattleStatusEffect,
  condition: RemoveStatusEffectCondition,
): boolean {
  if (
    hasFilter(condition.statusEffectIds) &&
    !condition.statusEffectIds.includes(statusEffect.id)
  ) {
    return false;
  }

  const category = getAppliedStatusEffectCategory(statusEffect);

  if (
    hasFilter(condition.categories) &&
    !condition.categories.includes(category)
  ) {
    return false;
  }

  if (
    hasFilter(condition.sourceSkillIds) &&
    !condition.sourceSkillIds.includes(statusEffect.sourceSkillId)
  ) {
    return false;
  }

  return true;
}

export function removeStatusEffectsByCondition(
  unit: BattleUnit,
  condition: RemoveStatusEffectCondition,
): BattleStatusEffect[] {
  const removed: BattleStatusEffect[] = [];

  unit.statusEffects = unit.statusEffects.filter((statusEffect) => {
    const shouldRemove = matchesRemoveStatusEffectCondition(
      statusEffect,
      condition,
    );

    if (shouldRemove) {
      removed.push(statusEffect);
      return false;
    }

    return true;
  });

  return removed;
}

export type ChargedAttackBattleStatusEffect = BattleStatusEffect & {
  id: "charged_attack";
  params: ChargedAttackStatusParams;
};

export function getChargedAttackStatusEffect(
  unit: BattleUnit,
): ChargedAttackBattleStatusEffect | null {
  const statusEffect = unit.statusEffects.find((effect) => {
    return (
      effect.id === "charged_attack" && effect.params?.type === "charged_attack"
    );
  });

  return (statusEffect as ChargedAttackBattleStatusEffect | undefined) ?? null;
}

export function removeStatusEffectInstance(
  unit: BattleUnit,
  statusEffect: BattleStatusEffect,
): void {
  unit.statusEffects = unit.statusEffects.filter((effect) => {
    return effect !== statusEffect;
  });
}

function cloneChargedAttackStatusParams(
  params: ChargedAttackStatusParams,
): ChargedAttackStatusParams {
  return {
    type: "charged_attack",
    skillId: params.skillId,
    canMoveWhileCharge: params.canMoveWhileCharge,
    cancelDamage: params.cancelDamage,
  };
}

/**
 * 技実行開始時の対象選択モードを、
 * 使用者の現在の状態異常から決定する。
 *
 * 状態異常の具体的な判定をexecuteSkill.tsへ
 * 直接書かないための窓口。
 */
export function getTargetingModeByStatus(unit: BattleUnit): TargetingMode {
  /**
   * トランス・混乱・洗脳は同時に存在しない仕様だが、
   * 不正な戦闘データや将来の変更に備え、
   * トランス > 混乱 > 洗脳の順に優先する。
   */
  if (hasStatusEffect(unit, "trance")) {
    return "randomize_single";
  }
  if (hasStatusEffect(unit, "confusion")) {
    return "reverse_team";
  }
  if (hasStatusEffect(unit, "brainwash")) {
    return "brainwash";
  }
  return "normal";
}

/**
 * 新しい状態異常を付与する前に、
 * 同時に存在できない状態異常を処理する。
 *
 * 戻り値:
 * true:
 *   新しい状態異常の付与処理を続ける
 *
 * false:
 *   新しい状態異常を付与せず終了する
 */
function resolveIncompatibleStatusEffects(
  input: AddStatusEffectInput,
): boolean {
  const target = input.target;

  /**
   * 混乱・洗脳・麻痺中のユニットには、
   * かばうを付与できない。
   */
  if (
    input.statusEffectId === "cover" &&
    (hasStatusEffect(target, "confusion") ||
      hasStatusEffect(target, "brainwash") ||
      hasStatusEffect(target, "paralysis"))
  ) {
    input.state.logs.unshift(
      `${target.definition.name} は混乱・洗脳・麻痺のいずれかのため、かばう状態になれなかった。`,
    );

    return false;
  }

  /**
   * 洗脳の付与条件。
   *
   * 洗脳中のユニットは他者を洗脳できない。
   * アイテム由来（sourceSkillIdが item:）は対象外。
   *
   * 付与後に味方が倒れて唯一になっても
   * 洗脳は解除しないため、ここでは付与時点の
   * 生存者だけを確認する。
   */
  if (input.statusEffectId === "brainwash") {
    if (hasBlockingBrainwashCaster(input)) {
      return false;
    }

    if (hasStatusEffect(target, "brainwash")) {
      input.state.logs.unshift(
        `${target.definition.name} はすでに洗脳されている。`,
      );

      return false;
    }

    if (hasStatusEffect(target, "trance")) {
      input.state.logs.unshift(
        `${target.definition.name} はトランス状態のため洗脳されなかった。`,
      );

      return false;
    }

    if (hasStatusEffect(target, "confusion")) {
      input.state.logs.unshift(
        `${target.definition.name} は混乱しているため洗脳されなかった。`,
      );

      return false;
    }

    if (!hasOtherAliveTeammate(input.state, target)) {
      input.state.logs.unshift(
        `${target.definition.name} はチームに他の生存者がいないため洗脳されなかった。`,
      );

      return false;
    }

    const hadCover = hasStatusEffect(target, "cover");

    if (hadCover) {
      target.statusEffects = target.statusEffects.filter((statusEffect) => {
        return statusEffect.id !== "cover";
      });

      input.state.logs.unshift(
        `${target.definition.name} のかばうは洗脳により解除された。`,
      );
    }

    const hadChargedAttack = hasStatusEffect(target, "charged_attack");

    if (hadChargedAttack) {
      target.statusEffects = target.statusEffects.filter((statusEffect) => {
        return statusEffect.id !== "charged_attack";
      });

      input.state.logs.unshift(
        `${target.definition.name} のチャージ攻撃は洗脳により解除された。`,
      );
    }

    return true;
  }

  /**
   * トランス中に混乱を付与しようとした場合、
   * 混乱は付与せず、トランスを維持する。
   *
   * 混乱によるチャージ攻撃解除より先に判定する。
   */
  if (
    input.statusEffectId === "confusion" &&
    hasStatusEffect(target, "trance")
  ) {
    input.state.logs.unshift(
      `${target.definition.name} はトランス状態のため混乱しなかった。`,
    );

    return false;
  }

  /**
   * トランスを付与するとき、
   * 既存の混乱と洗脳を即座に解除する。
   */
  if (input.statusEffectId === "trance") {
    const hadConfusion = hasStatusEffect(target, "confusion");
    const hadBrainwash = hasStatusEffect(target, "brainwash");

    if (hadConfusion) {
      target.statusEffects = target.statusEffects.filter((statusEffect) => {
        return statusEffect.id !== "confusion";
      });

      input.state.logs.unshift(
        `${target.definition.name} の混乱はトランスにより解除された。`,
      );
    }

    if (hadBrainwash) {
      target.statusEffects = target.statusEffects.filter((statusEffect) => {
        return statusEffect.id !== "brainwash";
      });

      input.state.logs.unshift(
        `${target.definition.name} の洗脳はトランスにより解除された。`,
      );
    }

    return true;
  }

  /*
   * 既存の混乱・チャージ攻撃の排他処理
   */
  if (input.statusEffectId === "confusion") {
    /**
     * 洗脳中のユニットには混乱を付与できない。
     */
    if (hasStatusEffect(target, "brainwash")) {
      input.state.logs.unshift(
        `${target.definition.name} は洗脳状態のため混乱しなかった。`,
      );

      return false;
    }

    const hadCover = hasStatusEffect(target, "cover");

    if (hadCover) {
      target.statusEffects = target.statusEffects.filter((statusEffect) => {
        return statusEffect.id !== "cover";
      });

      input.state.logs.unshift(
        `${target.definition.name} のかばうは混乱により解除された。`,
      );
    }

    const hasChargedAttack = target.statusEffects.some((statusEffect) => {
      return statusEffect.id === "charged_attack";
    });

    if (hasChargedAttack) {
      target.statusEffects = target.statusEffects.filter((statusEffect) => {
        return statusEffect.id !== "charged_attack";
      });

      input.state.logs.unshift(
        `${target.definition.name} のチャージ攻撃は混乱により解除された。`,
      );
    }

    return true;
  }

  if (
    input.statusEffectId === "charged_attack" &&
    (hasStatusEffect(target, "confusion") ||
      hasStatusEffect(target, "brainwash"))
  ) {
    input.state.logs.unshift(
      `${target.definition.name} は混乱または洗脳状態のためチャージ攻撃状態になれなかった。`,
    );

    return false;
  }

  if (input.statusEffectId === "paralysis") {
    const hadCover = hasStatusEffect(target, "cover");

    if (hadCover) {
      target.statusEffects = target.statusEffects.filter((statusEffect) => {
        return statusEffect.id !== "cover";
      });

      input.state.logs.unshift(
        `${target.definition.name} のかばうは麻痺により解除された。`,
      );
    }
  }

  /*
   * 猛毒を付与するときは、既存の毒を解除する。
   */
  if (input.statusEffectId === "strong_poison") {
    const hadPoison = hasStatusEffect(target, "poison");

    if (hadPoison) {
      target.statusEffects = target.statusEffects.filter((statusEffect) => {
        return statusEffect.id !== "poison";
      });

      input.state.logs.unshift(
        `${target.definition.name} の毒が猛毒に上書きされた。`,
      );
    }

    return true;
  }

  /*
   * 猛毒を持つユニットには、
   * 通常の毒を付与できない。
   */
  if (
    input.statusEffectId === "poison" &&
    hasStatusEffect(target, "strong_poison")
  ) {
    input.state.logs.unshift(
      `${target.definition.name} は猛毒状態のため、毒にはならなかった。`,
    );

    return false;
  }

  return true;
}

/**
 * 洗脳を付与しようとしている発動者が、
 * 現在洗脳されているか判定する。
 *
 * アイテム由来は発動者をユニットとして扱わない。
 * HP0（死亡・死亡保留中）の発動者は生存扱いしない。
 */
function hasBlockingBrainwashCaster(
  input: AddStatusEffectInput,
): boolean {
  if (input.sourceSkillId.startsWith("item:")) {
    return false;
  }

  const sourceUnit = getBattleUnitByInstanceId(
    input.state,
    input.sourceUnitInstanceId,
  );

  if (!sourceUnit || sourceUnit.currentHp <= 0 || !isBrainwashed(sourceUnit)) {
    return false;
  }

  input.state.logs.unshift(
    `${sourceUnit.definition.name} は洗脳されているため、他者を洗脳できなかった。`,
  );

  return true;
}

/**
 * 対象のチームに、対象以外の生存ユニットがいるか判定する。
 *
 * 死亡保留中（HP0）は生存扱いしない。
 */
function hasOtherAliveTeammate(
  state: BattleState,
  target: BattleUnit,
): boolean {
  return getOwnTeam(state, target).units.some((unit) => {
    return unit.instanceId !== target.instanceId && isBattleCapable(unit);
  });
}

export type FrostbiteBattleStatusEffect = BattleStatusEffect & {
  id: "frostbite";
  params: FrostbiteStatusParams & {
    level: number;
    freezingReelNums: number[];
  };
};

export function getFrostbiteStatusEffect(
  unit: BattleUnit,
): FrostbiteBattleStatusEffect | null {
  const statusEffect = unit.statusEffects.find((effect) => {
    return effect.id === "frostbite" && effect.params?.type === "frostbite";
  });

  return (statusEffect as FrostbiteBattleStatusEffect | undefined) ?? null;
}

function normalizeFrostbiteLevel(level: number | undefined): number {
  const integerLevel = Math.trunc(level ?? 1);

  return Math.min(3, Math.max(1, integerLevel));
}

function createFreezingReelNums(level: number): number[] {
  const reelSlotIndexes = [0, 1, 2, 3, 4, 5];

  /**
   * Fisher-Yates方式でシャッフルする。
   */
  for (let index = reelSlotIndexes.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1));

    [reelSlotIndexes[index], reelSlotIndexes[randomIndex]] = [
      reelSlotIndexes[randomIndex],
      reelSlotIndexes[index],
    ];
  }

  return reelSlotIndexes.slice(0, level * 2).sort((a, b) => a - b);
}

function cloneFrostbiteStatusParams(
  params: FrostbiteStatusParams,
): FrostbiteStatusParams {
  const level = normalizeFrostbiteLevel(params.level);

  return {
    type: "frostbite",
    level,
    freezingReelNums: params.freezingReelNums
      ? [...params.freezingReelNums]
      : createFreezingReelNums(level),
  };
}

function addFrostbiteStatusEffect(input: AddStatusEffectInput): void {
  const duration = input.duration ?? getDefaultStatusDuration("frostbite");

  const category = resolveAppliedStatusEffectCategory(
    "frostbite",
    input.category,
  );

  const incomingParams =
    input.params?.type === "frostbite" ? input.params : undefined;

  const incomingLevel = normalizeFrostbiteLevel(incomingParams?.level);

  const existing = getFrostbiteStatusEffect(input.target);

  if (!existing) {
    const freezingReelNums = createFreezingReelNums(incomingLevel);

    input.target.statusEffects.push({
      id: "frostbite",
      remainingTurns: duration,
      sourceUnitInstanceId: input.sourceUnitInstanceId,
      sourceSkillId: input.sourceSkillId,
      category,
      params: {
        type: "frostbite",
        level: incomingLevel,
        freezingReelNums,
      },
    });

    input.state.logs.unshift(
      `${input.target.definition.name} はレベル${incomingLevel}の凍傷になった。`,
    );

    return;
  }

  const beforeLevel = existing.params.level;

  const nextLevel = Math.min(3, beforeLevel + incomingLevel);

  const beforeDuration = existing.remainingTurns;

  const nextDuration = Math.max(existing.remainingTurns, duration);

  const nextFreezingReelNums = createFreezingReelNums(nextLevel);

  existing.remainingTurns = nextDuration;

  existing.sourceUnitInstanceId = input.sourceUnitInstanceId;

  existing.sourceSkillId = input.sourceSkillId;

  /**
   * 凍傷は再付与が必ず有効なので、
   * 新しく付与された分類へ更新する。
   */
  existing.category = category;

  existing.params = {
    type: "frostbite",
    level: nextLevel,
    freezingReelNums: nextFreezingReelNums,
  };

  input.state.logs.unshift(
    `${input.target.definition.name} の凍傷がレベル${beforeLevel}からレベル${nextLevel}に強化された。`,
  );

  if (beforeDuration !== nextDuration) {
    input.state.logs.unshift(
      `${input.target.definition.name} の凍傷の継続ターンが ${beforeDuration} から ${nextDuration} に更新された。`,
    );
  }
}

export function resolveFrostbiteOnReelSelection(
  state: BattleState,
  unit: BattleUnit,
  slotIndex: number,
): boolean {
  const frostbite = getFrostbiteStatusEffect(unit);

  if (!frostbite) {
    return false;
  }

  const isFrozenSlot = frostbite.params.freezingReelNums.includes(slotIndex);

  if (!isFrozenSlot) {
    return false;
  }

  const level = frostbite.params.level;

  const damage = Math.max(1, Math.floor(unit.maxHp * 0.2 * level));

  const damageResolution = createDamageResolutionState(state);

  applyBattleDamage({
    state,
    target: unit,
    amount: damage,

    origin: {
      type: "direct",
      source: "status_effect",
    },

    damageResolution,

    grantsSpecialGauge: false,

    damageMessage: null,
  });

  removeStatusEffectInstance(unit, frostbite);

  state.logs.unshift(
    `${unit.definition.name} は凍傷で行動に失敗し、${damage}ダメージを受けた。`,
  );

  finalizePendingDefeats(state, damageResolution);

  return true;
}

export function getDefaultStatusEffectCategory(
  id: StatusEffectId,
): StatusEffectCategory {
  return statusEffectDefinitions[id].category;
}

/**
 * 状態異常付与時に使う最終的な分類を決定する。
 *
 * 技側のcategoryが指定されていればそれを優先し、
 * 未指定なら状態異常定義側のcategoryを使う。
 */
function resolveAppliedStatusEffectCategory(
  statusEffectId: StatusEffectId,
  category: StatusEffectCategory | undefined,
): StatusEffectCategory {
  return category ?? getDefaultStatusEffectCategory(statusEffectId);
}

/**
 * 戦闘中の状態異常に実際に適用されている分類を返す。
 *
 * categoryが保存されていない古いデータでは、
 * 状態異常定義側の分類へフォールバックする。
 */
export function getAppliedStatusEffectCategory(
  statusEffect: BattleStatusEffect,
): StatusEffectCategory {
  return (
    statusEffect.category ?? getDefaultStatusEffectCategory(statusEffect.id)
  );
}

function cloneDamageChainStatusParams(
  params: DamageChainStatusParams,
): DamageChainStatusParams {
  return {
    type: "damage_chain",
    multiplier: params.multiplier,
  };
}

function isBlessingStatusEffect(
  statusEffect: BattleStatusEffect,
): statusEffect is BlessingBattleStatusEffect {
  return (
    statusEffect.id === "blessing" &&
    statusEffect.params?.type === "blessing" &&
    typeof statusEffect.params.healAmount === "number"
  );
}

export function getBlessingStatusEffect(
  unit: BattleUnit,
): BlessingBattleStatusEffect | null {
  return unit.statusEffects.find(isBlessingStatusEffect) ?? null;
}

function cloneBlessingStatusParams(
  params: BlessingStatusParams,
): BlessingStatusParams {
  if (params.healAmount !== undefined) {
    return {
      type: "blessing",
      healAmount: params.healAmount,
    };
  }

  return {
    type: "blessing",
    attackMultiplier: params.attackMultiplier,
  };
}

function resolveBlessingHealAmount(input: AddStatusEffectInput): number | null {
  const params = input.params?.type === "blessing" ? input.params : undefined;

  if (!params) {
    input.state.logs.unshift(
      `${input.target.definition.name} への加護付与に必要な回復量が設定されていません。`,
    );

    return null;
  }

  /**
   * 固定回復量。
   */
  if (params.healAmount !== undefined) {
    return Math.max(0, Math.floor(params.healAmount));
  }

  /**
   * アイテム由来では倍率指定を禁止する。
   */
  if (input.sourceSkillId.startsWith("item:")) {
    input.state.logs.unshift(
      "アイテムによる加護にはattackMultiplierを指定できません。",
    );

    return null;
  }

  const sourceUnit = getBattleUnitByInstanceId(
    input.state,
    input.sourceUnitInstanceId,
  );

  if (!sourceUnit) {
    input.state.logs.unshift("加護の回復量を計算する付与者が見つかりません。");

    return null;
  }

  return Math.max(
    0,
    Math.floor(getEffectiveAttack(sourceUnit) * params.attackMultiplier),
  );
}

function addBlessingStatusEffect(input: AddStatusEffectInput): void {
  const duration = input.duration ?? getDefaultStatusDuration("blessing");

  const category = resolveAppliedStatusEffectCategory(
    "blessing",
    input.category,
  );

  const healAmount = resolveBlessingHealAmount(input);

  if (healAmount === null) {
    return;
  }

  const existing = getBlessingStatusEffect(input.target);

  if (!existing) {
    input.target.statusEffects.push({
      id: "blessing",
      remainingTurns: duration,
      sourceUnitInstanceId: input.sourceUnitInstanceId,
      sourceSkillId: input.sourceSkillId,
      category,
      params: {
        type: "blessing",
        healAmount,
      },
    });

    input.state.logs.unshift(
      `${input.target.definition.name} は回復量${healAmount}の加護を得た。`,
    );

    return;
  }

  const existingHealAmount = existing.params.healAmount;

  const shouldReplace =
    healAmount > existingHealAmount ||
    (healAmount === existingHealAmount && duration > existing.remainingTurns);

  if (!shouldReplace) {
    input.state.logs.unshift(
      `${input.target.definition.name} の既存の加護は新しい加護より強かった。`,
    );

    return;
  }

  const beforeHealAmount = existingHealAmount;

  const beforeDuration = existing.remainingTurns;

  existing.remainingTurns = duration;

  existing.sourceUnitInstanceId = input.sourceUnitInstanceId;

  existing.sourceSkillId = input.sourceSkillId;

  existing.category = category;

  existing.params = {
    type: "blessing",
    healAmount,
  };

  input.state.logs.unshift(
    `${input.target.definition.name} の加護が回復量${beforeHealAmount}・${beforeDuration}ターンから、回復量${healAmount}・${duration}ターンに更新された。`,
  );
}

function addCurseStatusEffect(input: AddStatusEffectInput): void {
  const duration = input.duration ?? getDefaultStatusDuration("curse");

  const normalizedDuration = Math.max(0, Math.floor(duration));

  const category = resolveAppliedStatusEffectCategory("curse", input.category);

  const existing = input.target.statusEffects.find((statusEffect) => {
    return statusEffect.id === "curse";
  });

  if (!existing) {
    input.target.statusEffects.push({
      id: "curse",
      remainingTurns: normalizedDuration,
      sourceUnitInstanceId: input.sourceUnitInstanceId,
      sourceSkillId: input.sourceSkillId,
      category,
      params: undefined,
    });

    input.state.logs.unshift(
      `${input.target.definition.name} は呪いを受けた。`,
    );

    return;
  }

  /**
   * 呪いは短い継続ターンを優先する。
   */
  if (normalizedDuration >= existing.remainingTurns) {
    input.state.logs.unshift(
      `${input.target.definition.name} はすでにより強い呪いを受けている。`,
    );

    return;
  }

  const beforeDuration = existing.remainingTurns;

  existing.remainingTurns = normalizedDuration;

  existing.sourceUnitInstanceId = input.sourceUnitInstanceId;

  existing.sourceSkillId = input.sourceSkillId;

  existing.category = category;

  input.state.logs.unshift(
    `${input.target.definition.name} の呪いの残りターンが ${beforeDuration} から ${normalizedDuration} に短縮された。`,
  );
}

export function applyBlessingAtActionEnd(
  state: BattleState,
  unit: BattleUnit,
): void {
  const blessing = getBlessingStatusEffect(unit);

  if (!blessing) {
    return;
  }

  const healingResult = applyHealing({
    state,
    healer: unit,
    target: unit,
    amount: blessing.params.healAmount,
    sourceType: "status_effect",
  });

  if (healingResult.invalidTarget) {
    return;
  }

  if (healingResult.blocked) {
    state.logs.unshift(
      `${unit.definition.name} は回復無効により加護の効果でHPを回復できなかった。`,
    );

    return;
  }

  if (healingResult.actualAmount <= 0) {
    state.logs.unshift(
      `${unit.definition.name} は加護の効果を受けたが、HPは回復しなかった。`,
    );

    return;
  }

  state.logs.unshift(
    `${unit.definition.name} は加護の効果でHPが ${healingResult.actualAmount} 回復した。`,
  );
}

export function applyPoisonStatusAtActionEnd(
  state: BattleState,
  unit: BattleUnit,
): void {
  if (hasStatusEffect(unit, "strong_poison")) {
    applyPoisonLikeEffect(state, unit, 0.2, "猛毒");

    return;
  }

  if (hasStatusEffect(unit, "poison")) {
    applyPoisonLikeEffect(state, unit, 0.1, "毒");
  }
}

function isMatchingStatChangeParams(
  statusEffectId: "attack_change" | "speed_change",
  params: StatusEffectParams | undefined,
): params is StatChangeStatusParams {
  return params?.type === statusEffectId;
}

function cloneStatChangeStatusParams(
  params: StatChangeStatusParams,
): StatChangeStatusParams {
  return {
    type: params.type,
    change: {
      kind: params.change.kind,
      value: params.change.value,
    },
    stackingMode: params.stackingMode ?? "same_skill",
  };
}

function cloneDefenseChangeStatusParams(
  params: DefenseChangeStatusParams,
): DefenseChangeStatusParams {
  return {
    type: "defense_change",
    multiplier: params.multiplier,
    stackingMode: params.stackingMode ?? "same_skill",
  };
}

function getStatChangeLogValue(params: StatChangeStatusParams): string {
  if (params.change.kind === "flat") {
    return params.change.value >= 0
      ? `+${params.change.value}`
      : `${params.change.value}`;
  }

  return `×${params.change.value}`;
}

function addStatChangeStatusEffect(input: AddStatusEffectInput): void {
  if (
    input.statusEffectId !== "attack_change" &&
    input.statusEffectId !== "speed_change"
  ) {
    return;
  }

  if (!isMatchingStatChangeParams(input.statusEffectId, input.params)) {
    input.state.logs.unshift(
      `${input.target.definition.name} への${getStatusEffectName(
        input.statusEffectId,
      )}付与に必要な変化量が設定されていません。`,
    );
    return;
  }

  if (!Number.isFinite(input.params.change.value)) {
    input.state.logs.unshift(
      `${input.target.definition.name} への${getStatusEffectName(
        input.statusEffectId,
      )}の変化量が不正です。`,
    );
    return;
  }

  const duration =
    input.duration ?? getDefaultStatusDuration(input.statusEffectId);

  const normalizedDuration = Math.max(0, Math.trunc(duration));

  const category = resolveAppliedStatusEffectCategory(
    input.statusEffectId,
    input.category,
  );

  const incomingParams = cloneStatChangeStatusParams(input.params);

  const stackingMode = incomingParams.stackingMode ?? "same_skill";

  /**
   * always_stackでは既存状態を一切検索せず、
   * 必ず新しいインスタンスとして末尾へ追加する。
   */
  if (stackingMode === "always_stack") {
    input.target.statusEffects.push({
      id: input.statusEffectId,
      remainingTurns: normalizedDuration,
      sourceUnitInstanceId: input.sourceUnitInstanceId,
      sourceSkillId: input.sourceSkillId,
      category,
      params: incomingParams,
    });

    input.state.logs.unshift(
      `${input.target.definition.name} に${getStatusEffectName(
        input.statusEffectId,
      )}${getStatChangeLogValue(incomingParams)}が付与された。`,
    );

    return;
  }

  /**
   * same_skillでは、
   * 同じ状態異常IDかつ同じ付与元技IDのものだけ
   * 更新対象とする。
   *
   * always_stackによって同じ技IDの状態が複数ある場合も
   * 考えられるが、same_skillによる再付与では
   * 最初に見つかったものを更新する。
   */
  const existing = input.target.statusEffects.find((statusEffect) => {
    return (
      statusEffect.id === input.statusEffectId &&
      statusEffect.sourceSkillId === input.sourceSkillId
    );
  });

  if (!existing) {
    input.target.statusEffects.push({
      id: input.statusEffectId,
      remainingTurns: normalizedDuration,
      sourceUnitInstanceId: input.sourceUnitInstanceId,
      sourceSkillId: input.sourceSkillId,
      category,
      params: incomingParams,
    });

    input.state.logs.unshift(
      `${input.target.definition.name} に${getStatusEffectName(
        input.statusEffectId,
      )}${getStatChangeLogValue(incomingParams)}が付与された。`,
    );

    return;
  }

  const beforeDuration = existing.remainingTurns;

  const beforeValue =
    existing.params &&
    isMatchingStatChangeParams(input.statusEffectId, existing.params)
      ? getStatChangeLogValue(existing.params)
      : "未設定";

  /**
   * 継続ターンは長い方を採用する。
   */
  existing.remainingTurns = Math.max(
    existing.remainingTurns,
    normalizedDuration,
  );

  /**
   * 変化量、分類、付与者は新しい付与内容へ更新する。
   *
   * statusEffects配列内の位置は変えないため、
   * 最初に付与された計算順が維持される。
   */
  existing.sourceUnitInstanceId = input.sourceUnitInstanceId;
  existing.category = category;
  existing.params = incomingParams;

  /**
   * sourceSkillIdは一致しているが、
   * 新しい値を明示的に再代入しておく。
   */
  existing.sourceSkillId = input.sourceSkillId;

  input.state.logs.unshift(
    `${input.target.definition.name} の${getStatusEffectName(
      input.statusEffectId,
    )}が${beforeValue}・${beforeDuration}ターンから、${getStatChangeLogValue(
      incomingParams,
    )}・${existing.remainingTurns}ターンに更新された。`,
  );
}

function isDefenseChangeStatusParams(
  params: StatusEffectParams | undefined,
): params is DefenseChangeStatusParams {
  return params?.type === "defense_change";
}

function getDefenseChangeLogValue(params: DefenseChangeStatusParams): string {
  return `×${params.multiplier}`;
}

/**
 * 防御変化を付与する。
 *
 * same_skill:
 *   同じ技IDから付与された既存の防御変化を更新する。
 *
 * always_stack:
 *   同じ技IDでも必ず別の状態異常として追加する。
 */
function addDefenseChangeStatusEffect(input: AddStatusEffectInput): void {
  if (input.statusEffectId !== "defense_change") {
    return;
  }

  if (!isDefenseChangeStatusParams(input.params)) {
    input.state.logs.unshift(
      `${input.target.definition.name} への防御変化付与に必要な倍率が設定されていません。`,
    );
    return;
  }

  /**
   * NaN、Infinity、負倍率は無効。
   *
   * ×0は許可する。
   * ただし通常の技ダメージには最低1の制限があるため、
   * 最終的な技ダメージは1になる。
   */
  if (
    !Number.isFinite(input.params.multiplier) ||
    input.params.multiplier < 0
  ) {
    input.state.logs.unshift(
      `${input.target.definition.name} への防御変化の倍率が不正です。`,
    );
    return;
  }

  const duration = input.duration ?? getDefaultStatusDuration("defense_change");

  const normalizedDuration = Math.max(0, Math.trunc(duration));

  const category = resolveAppliedStatusEffectCategory(
    "defense_change",
    input.category,
  );

  const incomingParams = cloneDefenseChangeStatusParams(input.params);

  const stackingMode = incomingParams.stackingMode ?? "same_skill";

  /**
   * always_stackでは、
   * 既存状態を検索せず必ず追加する。
   */
  if (stackingMode === "always_stack") {
    input.target.statusEffects.push({
      id: "defense_change",
      remainingTurns: normalizedDuration,
      sourceUnitInstanceId: input.sourceUnitInstanceId,
      sourceSkillId: input.sourceSkillId,
      category,
      params: incomingParams,
    });

    input.state.logs.unshift(
      `${input.target.definition.name} に防御変化${getDefenseChangeLogValue(
        incomingParams,
      )}が付与された。`,
    );

    return;
  }

  /**
   * same_skillでは、
   * 同じ状態異常IDかつ同じ技IDの
   * 最初の既存状態を更新する。
   */
  const existing = input.target.statusEffects.find((statusEffect) => {
    return (
      statusEffect.id === "defense_change" &&
      statusEffect.sourceSkillId === input.sourceSkillId
    );
  });

  if (!existing) {
    input.target.statusEffects.push({
      id: "defense_change",
      remainingTurns: normalizedDuration,
      sourceUnitInstanceId: input.sourceUnitInstanceId,
      sourceSkillId: input.sourceSkillId,
      category,
      params: incomingParams,
    });

    input.state.logs.unshift(
      `${input.target.definition.name} に防御変化${getDefenseChangeLogValue(
        incomingParams,
      )}が付与された。`,
    );

    return;
  }

  const beforeDuration = existing.remainingTurns;

  const beforeValue = isDefenseChangeStatusParams(existing.params)
    ? getDefenseChangeLogValue(existing.params)
    : "未設定";

  /**
   * 継続ターンは長い方を採用する。
   */
  existing.remainingTurns = Math.max(
    existing.remainingTurns,
    normalizedDuration,
  );

  /**
   * 倍率は新しく付与された値へ更新する。
   *
   * 配列上の位置は変更しない。
   */
  existing.sourceUnitInstanceId = input.sourceUnitInstanceId;
  existing.sourceSkillId = input.sourceSkillId;
  existing.category = category;
  existing.params = incomingParams;

  input.state.logs.unshift(
    `${input.target.definition.name} の防御変化が${beforeValue}・${beforeDuration}ターンから、${getDefenseChangeLogValue(
      incomingParams,
    )}・${existing.remainingTurns}ターンに更新された。`,
  );
}

/**
 * ユニットが「かばう」状態かを返す。
 */
export function isCovering(unit: BattleUnit): boolean {
  return hasStatusEffect(unit, "cover");
}

function isCommandChangeStatusParams(
  params: StatusEffectParams | undefined,
): params is CommandChangeStatusParams {
  return params?.type === "command_change";
}

function addCommandChangeStatusEffect(input: AddStatusEffectInput): void {
  if (input.statusEffectId !== "command_change") {
    return;
  }

  if (!isCommandChangeStatusParams(input.params)) {
    input.state.logs.unshift(
      `${input.target.definition.name} へのコマンド変化に必要な技IDと個数が設定されていません。`,
    );
    return;
  }

  /**
   * 指定技が技マスターデータに
   * 存在することを確認する。
   */
  if (!skills[input.params.skillId]) {
    input.state.logs.unshift(
      `コマンド変化に指定された技ID「${input.params.skillId}」が見つかりません。`,
    );
    return;
  }

  const normalizedCount = Math.max(0, Math.trunc(input.params.count));

  if (normalizedCount === 0) {
    input.state.logs.unshift(
      "しかし、変更できるコマンド数が指定されていなかった。",
    );
    return;
  }

  /**
   * 現在の基礎リールから、
   * 一時上書きする枠を選ぶ。
   *
   * 既存のコマンド変化は参照しない。
   */
  const changedSlots = createCommandChangeSlots(
    input.target,
    input.params.skillId,
    normalizedCount,
  );

  /**
   * すべての基礎リールが
   * すでに指定技だけで構成されている場合など。
   */
  if (changedSlots.length === 0) {
    input.state.logs.unshift(
      `${input.target.definition.name} には変更できるコマンドがなかった。`,
    );
    return;
  }

  /**
   * コマンド変化は同時に1件だけ保持する。
   *
   * 既存状態は単に削除する。
   * 基礎リールは変更されていないため、
   * 復元処理は不要。
   */
  input.target.statusEffects = input.target.statusEffects.filter(
    (statusEffect) => {
      return statusEffect.id !== "command_change";
    },
  );

  const duration = input.duration ?? getDefaultStatusDuration("command_change");

  const normalizedDuration = Math.max(0, Math.trunc(duration));

  const category = resolveAppliedStatusEffectCategory(
    "command_change",
    input.category,
  );

  const params: CommandChangeStatusParams = {
    type: "command_change",
    skillId: input.params.skillId,
    count: normalizedCount,
    changedSlots,
  };

  input.target.statusEffects.push({
    id: "command_change",
    remainingTurns: normalizedDuration,
    sourceUnitInstanceId: input.sourceUnitInstanceId,
    sourceSkillId: input.sourceSkillId,
    category,
    params,
  });

  input.state.logs.unshift(
    `${input.target.definition.name} のコマンドが変化した。`,
  );
}

function isPursuitStatusParams(
  params: StatusEffectParams | undefined,
): params is PursuitStatusParams {
  return params?.type === "pursuit" && Array.isArray(params.actions);
}

function isPursuitStatusEffect(
  statusEffect: BattleStatusEffect,
): statusEffect is PursuitBattleStatusEffect {
  return statusEffect.id === "pursuit" && isPursuitStatusParams(statusEffect.params);
}

export function getPursuitStatusEffects(
  unit: BattleUnit,
): PursuitBattleStatusEffect[] {
  return unit.statusEffects.filter(isPursuitStatusEffect);
}

function clonePursuitStatusParams(
  params: PursuitStatusParams,
): PursuitStatusParams {
  return {
    type: "pursuit",
    actions: params.actions.map(cloneEffectAction),
    attributes:
      params.attributes !== undefined ? [...params.attributes] : undefined,
    stackingMode: params.stackingMode ?? "same_skill",
    resolvedAttributes:
      params.resolvedAttributes !== undefined
        ? [...params.resolvedAttributes]
        : undefined,
    sourceSnapshot: params.sourceSnapshot
      ? { ...params.sourceSnapshot }
      : undefined,
  };
}

function cloneEffectAction(action: EffectAction): EffectAction {
  switch (action.type) {
    case "random_action":
      return {
        ...action,
        actions: action.actions.map(cloneEffectAction),
      };
    case "conditional_action":
      return {
        ...action,
        conditions: {
          ...action.conditions,
          genders: action.conditions.genders
            ? [...action.conditions.genders]
            : undefined,
          attributes: action.conditions.attributes
            ? [...action.conditions.attributes]
            : undefined,
          species: action.conditions.species
            ? [...action.conditions.species]
            : undefined,
          statusEffectIds: action.conditions.statusEffectIds
            ? [...action.conditions.statusEffectIds]
            : undefined,
        },
        matchedActions: action.matchedActions.map(cloneEffectAction),
        unmatchedActions: action.unmatchedActions.map(cloneEffectAction),
      };
    case "summon":
      return {
        ...action,
        actions: action.actions?.map(cloneEffectAction),
      };
    case "apply_status_effect":
      return {
        ...action,
        params: cloneStatusEffectParams(action.params),
      };
    default:
      return { ...action };
  }
}

function createPursuitStatusEffect(
  input: AddStatusEffectInput,
  params: PursuitStatusParams,
  duration: number,
  category: StatusEffectCategory,
): BattleStatusEffect {
  return {
    id: "pursuit",
    remainingTurns: duration,
    sourceUnitInstanceId: input.sourceUnitInstanceId,
    sourceSkillId: input.sourceSkillId,
    category,
    params,
  };
}

function addPursuitStatusEffect(input: AddStatusEffectInput): void {
  if (input.sourceSkillId.startsWith("item:")) {
    input.state.logs.unshift(
      `${input.target.definition.name} への追撃付与はアイテムからは行えない。`,
    );
    return;
  }

  if (!isPursuitStatusParams(input.params)) {
    input.state.logs.unshift(
      `${input.target.definition.name} への追撃付与に必要な実行効果が設定されていません。`,
    );
    return;
  }

  const sourceUnit = getBattleUnitByInstanceId(
    input.state,
    input.sourceUnitInstanceId,
  );

  if (!sourceUnit) {
    input.state.logs.unshift("追撃を付与する実行者が見つかりません。");
    return;
  }

  const duration = Math.max(
    0,
    Math.trunc(input.duration ?? getDefaultStatusDuration("pursuit")),
  );
  const category = resolveAppliedStatusEffectCategory(
    "pursuit",
    input.category,
  );
  const stackingMode = input.params.stackingMode ?? "same_skill";
  const resolvedAttributes =
    input.sourceSkillAttributes !== undefined
      ? [...input.sourceSkillAttributes]
      : skills[input.sourceSkillId]
        ? [...skills[input.sourceSkillId].attributes]
        : [];
  const sourceSnapshot: PursuitSourceSnapshot = {
    definition: sourceUnit.definition,
    side: sourceUnit.side,
    position: sourceUnit.position,
    itemId: sourceUnit.itemId,
    maxHp: sourceUnit.maxHp,
    attack: sourceUnit.attack,
    speed: sourceUnit.speed,
  };
  const params: PursuitStatusParams = {
    type: "pursuit",
    actions: input.params.actions.map(cloneEffectAction),
    attributes:
      input.params.attributes !== undefined
        ? [...input.params.attributes]
        : undefined,
    stackingMode,
    resolvedAttributes,
    sourceSnapshot,
  };

  if (stackingMode === "always_stack") {
    input.target.statusEffects.push(
      createPursuitStatusEffect(input, params, duration, category),
    );
    input.state.logs.unshift(
      `${input.target.definition.name} に追撃が追加された。`,
    );
    return;
  }

  const existing = input.target.statusEffects.find(
    (statusEffect): statusEffect is PursuitBattleStatusEffect => {
      return (
        isPursuitStatusEffect(statusEffect) &&
        statusEffect.sourceSkillId === input.sourceSkillId
      );
    },
  );

  if (!existing) {
    input.target.statusEffects.push(
      createPursuitStatusEffect(input, params, duration, category),
    );
    input.state.logs.unshift(
      `${input.target.definition.name} は追撃を受けた。`,
    );
    return;
  }

  if (duration > existing.remainingTurns) {
    const before = existing.remainingTurns;

    existing.remainingTurns = duration;

    input.state.logs.unshift(
      `${input.target.definition.name} の追撃の継続ターンが ${before} から ${duration} に更新された。`,
    );
    return;
  }

  input.state.logs.unshift(
    `${input.target.definition.name} はすでに追撃を受けている。`,
  );
}
