import type {
  BattleState,
  BattleTeam,
  BattleUnit,
  PendingSummonSelection,
  UsedReelSlot,
} from "../types/battle";
import { units } from "../data/units";
import { items } from "../data/items";
import type { TeamSide, UnitId } from "../types/common";
import type { UnitDefinition } from "../types/unit";
import type { CounterEvent } from "../types/counter";
import type {
  SkillExecutionInfo,
  SkillExecutionSource,
  TargetingMode,
} from "../types/skillExecution";

import type {
  ConditionalAction,
  EffectAction,
  RandomAction,
  SkillDefinition,
  SkillEffect,
  SummonAction,
  SummonUnitConditions,
} from "../types/skill";
import { matchesConditionalActionConditions } from "./actionConditions";
import { matchesSummonUnitConditions } from "./summonConditions";
import {
  getActiveUnit,
  getBattleUnitByInstanceId,
  getOwnTeam,
  setSpecialGauge,
  getSpecialGaugeConsumption,
  getTargetTeam,
} from "./battleQueries";
import { finishActorTurn } from "./actionLifecycle";
import {
  logCounterNullify,
  recordCounterEventsForAction,
  recordDamageTargetsForAction,
  resolveCounterEvents,
  splitTargetsByCounterNullify,
} from "./counter";
import { applyEffectAction } from "./effectHandlers";
import {
  canActByStatus,
  getCannotActMessage,
  getSkillSealMessage,
  isConfused,
  isCovering,
  isSkillSealedByStatus,
  isTranced,
  resolveFrostbiteOnReelSelection,
} from "./statusEffects";
import {
  getSelectableTargets,
  hasAvailableTargets,
  isTargetSelectorAffectedByMode,
  needsManualTargetSelection,
  resolveTargetSelector,
  selectTargetsAutomatically,
} from "./targetSelectors";
import { createSkillExecutionInfo } from "./skillExecution";
import { randomChoice, rollChance } from "../utils/random";
import { finalizeDeferredPendingDefeats } from "./battleDamage";
import {
  applyItemStartStatusEffectsToUnit,
  createSummonedBattleUnit,
  resolveDynamicSummonItem,
} from "./createBattleState";
import { getEffectiveReel } from "./commandChange";
import { isPetrified } from "./battleCapability";
import { prepareTargetsForWhiteMist } from "./whiteMist";

interface SummonSelectionRequest {
  actorInstanceId: string;
  skillName: string;
  targetTeam: TeamSide;
  conditions: SummonUnitConditions;
}

type SkillExecutionGenerator = Generator<
  SummonSelectionRequest,
  void,
  UnitId | null
>;

function driveSkillExecution(
  state: BattleState,
  actor: BattleUnit,
  skills: Record<string, SkillDefinition>,
  counterEvents: CounterEvent[],
  executionInfo: SkillExecutionInfo,
  iterator: SkillExecutionGenerator,
  input: UnitId | null = null,
): void {
  let step = iterator.next(input);

  while (!step.done) {
    const request = step.value;

    const resume: PendingSummonSelection["resume"] = (selectedUnitId) => {
      if (state.pendingSummonSelection?.resume !== resume) {
        return;
      }

      state.pendingSummonSelection = null;

      driveSkillExecution(
        state,
        actor,
        skills,
        counterEvents,
        executionInfo,
        iterator,
        selectedUnitId,
      );
    };

    const pending: PendingSummonSelection = {
      actorInstanceId: request.actorInstanceId,
      skillName: request.skillName,
      targetTeam: request.targetTeam,
      conditions: request.conditions,
      resume,
    };

    state.pendingSummonSelection = pending;
    return;
  }

  if (!state.pendingTargetSelection) {
    finishSkillAndActorTurn(
      state,
      actor,
      skills,
      counterEvents,
      executionInfo,
    );
  }
}

export function executeRandomReelSkill(
  state: BattleState,
  skills: Record<string, SkillDefinition>,
): void {
  if (state.result.status !== "in_progress") return;
  if (state.pendingTargetSelection || state.pendingSummonSelection) return;

  const actor = getActiveUnit(state);

  if (!actor) {
    state.logs.unshift("行動できるユニットがいません。");
    return;
  }

  if (actor.currentHp <= 0) {
    state.logs.unshift(
      `${actor.definition.name} は倒れているため行動できません。`,
    );
    finishActorTurn(state, actor.instanceId);
    return;
  }

  if (!canActByStatus(actor)) {
    const message = getCannotActMessage(actor);

    if (message) {
      state.logs.unshift(message);
    }

    finishActorTurn(state, actor.instanceId);
    return;
  }

  const actorIsConfused = isConfused(actor);
  const actorIsTranced = isTranced(actor);

  if (actorIsConfused) {
    state.logs.unshift(`${actor.definition.name} は混乱している。`);

    const ownTeam = getOwnTeam(state, actor);

    /**
     * 必殺技ゲージが10ある場合だけ、
     * 50%で必殺技を選ぶ。
     *
     * 必殺技の消費量が10未満でも、
     * 使用条件は従来どおりゲージ10。
     */
    if (ownTeam.specialGauge >= 10 && Math.random() < 0.5) {
      executeSpecialSkill(state, skills, {
        allowWhileConfused: true,
      });

      return;
    }

    /**
     * ゲージ不足、または50%抽選で必殺技が選ばれなかった場合、
     * このまま通常のリール抽選へ進む。
     */
  }

  if (actorIsTranced) {
    state.logs.unshift(
      `${actor.definition.name} はトランス状態で言うことを聞かない！`,
    );
  }

  const reel = getEffectiveReel(actor, actor.currentReelIndex);

  if (!reel || reel.length === 0) {
    state.logs.unshift(`${actor.definition.name} のリールが空です。`);
    finishActorTurn(state, actor.instanceId);
    return;
  }

  /**
   * 混乱中はスイッチがオンでも偏りを適用しない。
   */
  const useProbabilityBias =
    state.reelProbabilityBiasEnabled && !actorIsConfused && !actorIsTranced;

  const slotIndex = selectReelSlotIndex(reel.length, useProbabilityBias);
  const skillId = reel[slotIndex];

  const usedReelSlot: UsedReelSlot = {
    actorInstanceId: actor.instanceId,
    reelIndex: actor.currentReelIndex,
    slotIndex,
    skillId,
  };

  state.lastRolledReelSlot = usedReelSlot;
  //凍傷の処理
  const frostbiteActivated = resolveFrostbiteOnReelSelection(
    state,
    actor,
    slotIndex,
  );

  if (frostbiteActivated) {
    finishActorTurn(state, actor.instanceId);

    return;
  }
  const skill = skills[skillId];
  if (!skill) {
    state.logs.unshift(`技ID "${skillId}" が見つかりません。`);
    finishActorTurn(state, actor.instanceId);
    return;
  }

  if (isSkillSealedByStatus(actor, skill)) {
    const message = getSkillSealMessage(actor, skill);

    if (message) {
      state.logs.unshift(message);
    }

    finishActorTurn(state, actor.instanceId);
    return;
  }

  executeSkill(state, skill, skills, usedReelSlot, "reel");
}

export function executeSpecialSkill(
  state: BattleState,
  skills: Record<string, SkillDefinition>,
  options: ExecuteSpecialSkillOptions = {},
): void {
  if (state.result.status !== "in_progress") return;
  if (state.pendingTargetSelection || state.pendingSummonSelection) return;

  const actor = getActiveUnit(state);

  if (!actor) {
    state.logs.unshift("行動ユニットが見つかりません。");
    return;
  }

  /**
   * 通常の必殺技ボタンからは、混乱中に必殺技を使えない。
   *
   * ただし、技ボタンの混乱抽選によって必殺技が選ばれた場合は
   * allowWhileConfusedがtrueなので実行できる。
   */
  if (isConfused(actor) && !options.allowWhileConfused) {
    state.logs.unshift(
      `${actor.definition.name} は混乱しているため必殺技を選べない。`,
    );
    return;
  }
  /**
   * トランス中は必殺技ボタンから必殺技を使用できない。
   *
   * トランス中は混乱の必殺技暴発も発生しないため、
   * トランスを迂回するオプションは設けない。
   */
  if (isTranced(actor)) {
    state.logs.unshift(
      `${actor.definition.name} はトランス状態のため必殺技を選べない。`,
    );

    return;
  }

  if (!actor) {
    state.logs.unshift("行動ユニットが見つかりません。");
    return;
  }

  if (actor.currentHp <= 0) {
    state.logs.unshift(
      `${actor.definition.name} は倒れているため必殺技を使えません。`,
    );
    finishActorTurn(state, actor.instanceId);
    return;
  }

  if (!canActByStatus(actor)) {
    const message = getCannotActMessage(actor);

    if (message) {
      state.logs.unshift(message);
    }

    finishActorTurn(state, actor.instanceId);
    return;
  }

  const ownTeam = getOwnTeam(state, actor);

  if (ownTeam.specialGauge < 10) {
    state.logs.unshift("必殺技ゲージが足りません。");
    return;
  }

  const skillId = actor.definition.specialSkillId;
  const skill = skills[skillId];

  if (!skill) {
    state.logs.unshift(`必殺技ID "${skillId}" が見つかりません。`);
    return;
  }

  const gaugeConsumption = getSpecialGaugeConsumption(actor);

  const gaugeBeforeConsumption = ownTeam.specialGauge;

  setSpecialGauge(ownTeam, ownTeam.specialGauge - gaugeConsumption);

  const actualGaugeConsumption = gaugeBeforeConsumption - ownTeam.specialGauge;

  state.logs.unshift(
    `${actor.definition.name} は必殺技ゲージを ${actualGaugeConsumption} 消費した。`,
  );

  state.lastRolledReelSlot = null;

  if (isSkillSealedByStatus(actor, skill)) {
    const message = getSkillSealMessage(actor, skill);

    if (message) {
      state.logs.unshift(message);
    }

    finishActorTurn(state, actor.instanceId);
    return;
  }

  state.logs.unshift(
    `${actor.definition.name} は必殺技「${skill.name}」を発動した！`,
  );

  executeSkillBody(state, actor, skill, skills, null, "special");
}

export function executeSkill(
  state: BattleState,
  skill: SkillDefinition,
  skills: Record<string, SkillDefinition>,
  usedReelSlot: UsedReelSlot | null = null,
  source: SkillExecutionSource = "other",
): void {
  if (state.result.status !== "in_progress") return;
  if (state.pendingTargetSelection || state.pendingSummonSelection) return;

  const actor = getActiveUnit(state);

  if (!actor) {
    state.logs.unshift("行動ユニットが見つかりません。");
    return;
  }

  state.logs.unshift(`${actor.definition.name} は「${skill.name}」を使った。`);

  executeSkillBody(state, actor, skill, skills, usedReelSlot, source);
}

function executeSkillBody(
  state: BattleState,
  actor: BattleUnit,
  skill: SkillDefinition,
  skills: Record<string, SkillDefinition>,
  usedReelSlot: UsedReelSlot | null,
  source: SkillExecutionSource,
): void {
  const counterEvents: CounterEvent[] = [];

  const executionInfo = createSkillExecutionInfo(state, actor, source);

  driveSkillExecution(
    state,
    actor,
    skills,
    counterEvents,
    executionInfo,
    executeEffectsFromIndex(
      state,
      actor,
      skill,
      skills,
      0,
      usedReelSlot,
      counterEvents,
      executionInfo,
    ),
  );
}

function* executeEffectsFromIndex(
  state: BattleState,
  actor: BattleUnit,
  skill: SkillDefinition,
  skills: Record<string, SkillDefinition>,
  startEffectIndex: number,
  usedReelSlot: UsedReelSlot | null,
  counterEvents: CounterEvent[],
  executionInfo: SkillExecutionInfo,
): SkillExecutionGenerator {
  for (
    let effectIndex = startEffectIndex;
    effectIndex < skill.effects.length;
    effectIndex++
  ) {
    const effect = skill.effects[effectIndex];

    /**
     * 現在の実行情報をもとに、
     * このエフェクトで使う対象選択を決定する。
     */
    let effectiveTargetingMode = getEffectiveTargetingMode(executionInfo);

    let effectiveTargetSelector = resolveTargetSelector(
      effect.target,
      effectiveTargetingMode,
    );

    /**
     * 対象不在時の70%・30%抽選は、
     * 技の最初のエフェクトに対してだけ行う。
     *
     * 対象選択待ちから再開した場合は
     * startEffectIndexが1以上になることがあるが、
     * targetFallbackResolvedが保持されているため
     * 再抽選は起きない。
     */
    if (effectIndex === 0 && !executionInfo.targetFallbackResolved) {
      executionInfo.targetFallbackResolved = true;

      const isAffectedByTargetingMode = isTargetSelectorAffectedByMode(
        effect.target,
        executionInfo.targetingMode,
      );

      /**
       * 混乱によって対象選択が変更され、
       * 変更後の候補がいない場合だけ特殊抽選を行う。
       *
       * self、none、random_all_unitsなど、
       * 対象選択が変化しないものでは抽選しない。
       */
      if (
        executionInfo.targetingMode === "reverse_team" &&
        isAffectedByTargetingMode &&
        !hasAvailableTargets(
          state,
          actor,
          effectiveTargetSelector,
          effect.canTargetPetrified === true,
        )
      ) {
        const confusionSuccess = Math.random() < 0.3;

        if (!confusionSuccess) {
          state.logs.unshift("しかし、対象がいなかった。");

          finishSkillAndActorTurn(
            state,
            actor,
            skills,
            counterEvents,
            executionInfo,
          );

          return;
        }

        /**
         * 30%救済に成功した場合、
         * この技の全エフェクトを元の対象選択で実行する。
         */
        executionInfo.useOriginalTargetingForWholeSkill = true;

        state.logs.unshift(`混乱していたが、「${skill.name}」は成功した！`);

        effectiveTargetingMode = "normal";

        effectiveTargetSelector = resolveTargetSelector(
          effect.target,
          effectiveTargetingMode,
        );
      }
    }

    /**
     * 手動対象選択が必要な対象選択。
     *
     * 混乱でsingle_enemyがrandom_alliesへ変換された場合は
     * 自動選択になるため、この分岐には入らない。
     *
     * 30%救済成功で元のsingle_enemyへ戻った場合は、
     * 通常どおり対象選択UIへ進む。
     */
    if (needsManualTargetSelection(effectiveTargetSelector)) {
      const selectableTargets = getSelectableTargets(
        state,
        actor,
        effectiveTargetSelector,
        effect.canTargetPetrified === true,
      );

      if (selectableTargets.length === 0) {
        state.logs.unshift(`「${skill.name}」の効果には対象がいなかった。`);

        /**
         * 現在のSkillEffectだけを不発にし、
         * 次のSkillEffectへ進む。
         *
         * ここで技終了処理は行わない。
         */
        continue;
      }

      /**
       * 選択候補が1体しかいない場合は、
       * 従来どおり自動的にその対象を選ぶ。
       */
      if (selectableTargets.length === 1) {
        yield* applySkillEffect(
          state,
          actor,
          skill,
          effect,
          selectableTargets,
          usedReelSlot,
          counterEvents,
          executionInfo,
        );

        continue;
      }

      state.pendingTargetSelection = {
        actorInstanceId: actor.instanceId,
        skill,
        effectIndex,
        selectableTargetInstanceIds: selectableTargets.map((unit) => {
          return unit.instanceId;
        }),
        usedReelSlot,
        counterEvents,
        executionInfo,
      };

      state.logs.unshift("対象を選択してください。");

      return;
    }

    /**
     * 自動対象選択。
     */
    const targets = selectTargetsAutomatically(
      state,
      actor,
      effectiveTargetSelector,
      effect.canTargetPetrified === true,
    );

    /**
     * 2つ目以降のエフェクトで対象がいなかった場合、
     * 救済抽選は行わず通常どおり失敗する。
     *
     * 最初のエフェクトでも、
     * 30%救済成功後の元対象に対象がいなければ
     * 通常どおり失敗する。
     */
    if (effectiveTargetSelector.type !== "none" && targets.length === 0) {
      state.logs.unshift(`「${skill.name}」の効果には対象がいなかった。`);

      /**
       * 対象がいない現在のSkillEffectだけを
       * スキップする。
       *
       * 後続のSkillEffectは通常どおり実行する。
       */
      continue;
    }

    yield* applySkillEffect(
      state,
      actor,
      skill,
      effect,
      targets,
      usedReelSlot,
      counterEvents,
      executionInfo,
    );
  }
}

export function continueSkillWithSelectedTarget(
  state: BattleState,
  selectedTargetInstanceId: string,
  skills: Record<string, SkillDefinition>,
): void {
  const pending = state.pendingTargetSelection;

  if (!pending) return;

  if (!pending.selectableTargetInstanceIds.includes(selectedTargetInstanceId)) {
    state.logs.unshift("その対象は選択できません。");
    return;
  }

  const actor = getBattleUnitByInstanceId(state, pending.actorInstanceId);
  const target = getBattleUnitByInstanceId(state, selectedTargetInstanceId);

  if (!actor || !target) {
    state.logs.unshift("対象選択の情報が不正です。");
    state.pendingTargetSelection = null;
    return;
  }

  const skill = pending.skill;
  const effect = skill.effects[pending.effectIndex];

  state.pendingTargetSelection = null;

  const continuation = (function* (): SkillExecutionGenerator {
    yield* applySkillEffect(
      state,
      actor,
      skill,
      effect,
      [target],
      pending.usedReelSlot,
      pending.counterEvents,
      pending.executionInfo,
    );

    yield* executeEffectsFromIndex(
      state,
      actor,
      skill,
      skills,
      pending.effectIndex + 1,
      pending.usedReelSlot,
      pending.counterEvents,
      pending.executionInfo,
    );
  })();

  driveSkillExecution(
    state,
    actor,
    skills,
    pending.counterEvents,
    pending.executionInfo,
    continuation,
  );
}

export function continueSkillWithSelectedSummon(
  state: BattleState,
  selectedUnitId: UnitId | null,
): boolean {
  const pending = state.pendingSummonSelection;

  if (!pending) {
    return false;
  }

  if (selectedUnitId !== null) {
    const unitDefinition = units.find((candidate) => {
      return candidate.id === selectedUnitId;
    });

    if (
      !unitDefinition ||
      !matchesSummonUnitConditions(unitDefinition, pending.conditions)
    ) {
      state.logs.unshift("そのユニットは選択できません。");
      return false;
    }
  }

  pending.resume(selectedUnitId);
  return true;
}

function* applySkillEffect(
  state: BattleState,
  actor: BattleUnit,
  skill: SkillDefinition,
  effect: SkillEffect,
  targets: BattleUnit[],
  usedReelSlot: UsedReelSlot | null,
  counterEvents: CounterEvent[],
  executionInfo: SkillExecutionInfo,
): SkillExecutionGenerator {
  const isTargetless = effect.target.type === "none";

  /**
   * 対象なし効果には、
   * かばうを適用しない。
   *
   * 召喚やTargetTeamによる
   * チーム対象効果も変更しない。
   */
  const resolvedTargets = isTargetless
    ? targets
    : resolveCoverTargets(state, actor, targets, executionInfo);

  /**
   * ホワイトミストの抽選に成功したユニットは、
   * damageを含む効果の対象から除外する。
   */
  const appliedTargets = isTargetless
    ? resolvedTargets
    : prepareTargetsForWhiteMist(
        state,
        skill,
        resolvedTargets,
        effect.actions,
        executionInfo,
      );

  /**
   * 同じSkillEffect内のすべてのactionへ、
   * 同一の変換後対象を渡す。
   *
   * これにより、「対象選択」の置き換えとして
   * 一貫した挙動になる。
   */
  for (const action of effect.actions) {
    yield* applySkillAction(
      state,
      actor,
      skill,
      action,
      appliedTargets,
      usedReelSlot,
      counterEvents,
      executionInfo,
      isTargetless,
    );
  }
}

function* applySkillAction(
  state: BattleState,
  actor: BattleUnit,
  skill: SkillDefinition,
  action: EffectAction,
  targets: BattleUnit[],
  usedReelSlot: UsedReelSlot | null,
  counterEvents: CounterEvent[],
  executionInfo: SkillExecutionInfo,
  isTargetless: boolean,
): SkillExecutionGenerator {
  const activeTargets = isTargetless
    ? targets
    : prepareTargetsForWhiteMist(
        state,
        skill,
        targets,
        [action],
        executionInfo,
      );

  if (action.type === "random_action") {
    if (!isTargetless && activeTargets.length === 0) {
      return;
    }

    yield* applyRandomAction(
      state,
      actor,
      skill,
      action,
      activeTargets,
      usedReelSlot,
      counterEvents,
      executionInfo,
      isTargetless,
    );

    return;
  }
  if (action.type === "summon") {
    yield* applySummonAction(
      state,
      actor,
      skill,
      action,
      usedReelSlot,
      counterEvents,
      executionInfo,
    );
    return;
  }

  /**
   * 条件分岐を対象ごとに展開する。
   */
  if (action.type === "conditional_action") {
    if (!isTargetless && activeTargets.length === 0) {
      return;
    }

    yield* applyConditionalAction(
      state,
      actor,
      skill,
      action,
      activeTargets,
      usedReelSlot,
      counterEvents,
      executionInfo,
      isTargetless,
    );

    return;
  }

  if (isTargetless) {
    applyEffectAction(action, [], {
      state,
      actor,
      skill,
      origin: {
        type: "skill",
      },
      usedReelSlot,
      damageResolution: executionInfo.damageResolution,

      /**
       * 混乱の30%救済が有効になった場合はnormal、
       * それ以外は技開始時に確定したモードを使用する。
       */
      targetingMode: getEffectiveTargetingMode(executionInfo),
    });

    return;
  }

  if (activeTargets.length === 0) {
    return;
  }

  recordDamageTargetsForAction(action, activeTargets, executionInfo);

  recordCounterEventsForAction(
    state,
    actor,
    skill,
    action,
    activeTargets,
    counterEvents,
    executionInfo,
  );

  const { appliedTargets, nullifiedTargets } = splitTargetsByCounterNullify(
    actor,
    skill,
    activeTargets,
    executionInfo,
  );

  if (nullifiedTargets.length > 0) {
    logCounterNullify(state, nullifiedTargets, skill);
  }

  if (appliedTargets.length === 0) {
    return;
  }

  applyEffectAction(action, appliedTargets, {
    state,
    actor,
    skill,
    origin: {
      type: "skill",
    },
    usedReelSlot,
    damageResolution: executionInfo.damageResolution,
    targetingMode: getEffectiveTargetingMode(executionInfo),
  });
}

function finishSkillAndActorTurn(
  state: BattleState,
  actor: BattleUnit,
  skills: Record<string, SkillDefinition>,
  counterEvents: CounterEvent[],
  executionInfo: SkillExecutionInfo,
): void {
  /**
   * メイン技とカウンターの死亡保留は、
   * すべてのカウンターを処理した後にまとめて確定する。
   */
  const pendingDefeatUnitInstanceIds = new Set(
    executionInfo.damageResolution.pendingDefeatUnitInstanceIds,
  );
  const defeatGaugeEligibleUnitInstanceIds = new Set(
    executionInfo.damageResolution.defeatGaugeEligibleUnitInstanceIds,
  );

  executionInfo.damageResolution.pendingDefeatUnitInstanceIds.clear();
  executionInfo.damageResolution.defeatGaugeEligibleUnitInstanceIds.clear();

  resolveCounterEvents(
    state,
    counterEvents,
    skills,
    pendingDefeatUnitInstanceIds,
    defeatGaugeEligibleUnitInstanceIds,
    executionInfo,
  );

  finalizeDeferredPendingDefeats(
    state,
    pendingDefeatUnitInstanceIds,
    defeatGaugeEligibleUnitInstanceIds,
  );

  finishActorTurn(state, actor.instanceId);
}

/**
 * 現在の技実行情報から、実際に使う対象選択モードを取得する。
 *
 * 混乱時の30%救済に成功した場合は、
 * 技全体で元の対象選択を使用する。
 */
function getEffectiveTargetingMode(
  executionInfo: SkillExecutionInfo,
): TargetingMode {
  if (executionInfo.useOriginalTargetingForWholeSkill) {
    return "normal";
  }

  return executionInfo.targetingMode;
}

interface ExecuteSpecialSkillOptions {
  /**
   * trueの場合、混乱中でも必殺技を実行できる。
   *
   * 混乱中の技ボタンから50%で必殺技が選ばれた場合に使用する。
   * 通常の必殺技ボタンからの実行ではfalse。
   */
  allowWhileConfused?: boolean;
}
function* applyRandomAction(
  state: BattleState,
  actor: BattleUnit,
  skill: SkillDefinition,
  action: RandomAction,
  targets: BattleUnit[],
  usedReelSlot: UsedReelSlot | null,
  counterEvents: CounterEvent[],
  executionInfo: SkillExecutionInfo,
  isTargetless: boolean,
): SkillExecutionGenerator {
  /**
   * まずrandom_action自体の発生確率を判定する。
   *
   * この判定は候補抽選より前に1回だけ行う。
   */
  if (!rollChance(action.chance ?? 1)) {
    state.logs.unshift("しかし、ランダム効果は発生しなかった。");

    return;
  }

  if (action.actions.length === 0) {
    state.logs.unshift("しかし、ランダム効果の候補がなかった。");

    return;
  }

  /**
   * 対象なしエフェクトの場合は、
   * 候補を1回だけ抽選する。
   */
  if (isTargetless) {
    const selectedAction = randomChoice(action.actions);

    yield* applySkillAction(
      state,
      actor,
      skill,
      selectedAction,
      [],
      usedReelSlot,
      counterEvents,
      executionInfo,
      true,
    );

    return;
  }

  /**
   * 対象がいる場合は、対象ごとに候補を個別抽選する。
   *
   * 同じユニットがtargetsへ複数回入っている場合も、
   * 1回ごとに別々の抽選を行う。
   */
  for (const target of targets) {
    const selectedAction = randomChoice(action.actions);

    yield* applySkillAction(
      state,
      actor,
      skill,
      selectedAction,
      [target],
      usedReelSlot,
      counterEvents,
      executionInfo,
      false,
    );
  }
}

/**
 * 技リールから使用する枠を選ぶ。
 *
 * 偏りあり、かつ6枠リールの場合:
 *   0～2番目のグループ: 合計36%
 *   3～5番目のグループ: 合計64%
 *
 * グループ内は均等確率。
 *
 * 混乱中は呼び出し側からuseProbabilityBias=falseが渡され、
 * 通常の均等抽選になる。
 */
function selectReelSlotIndex(
  reelLength: number,
  useProbabilityBias: boolean,
): number {
  if (reelLength <= 0) {
    throw new Error("空の技リールから技を選択することはできません。");
  }

  /**
   * 現在のゲームデータではリールは6枠。
   * 6枠でない場合は安全のため均等抽選へ戻す。
   */
  if (!useProbabilityBias || reelLength !== 6) {
    return Math.floor(Math.random() * reelLength);
  }

  /**
   * 前半グループを36%、後半グループを64%で選ぶ。
   */
  const selectFirstHalf = Math.random() < 0.36;

  if (selectFirstHalf) {
    /**
     * 0、1、2から均等に選ぶ。
     * 各枠は12%。
     */
    return Math.floor(Math.random() * 3);
  }

  /**
   * 3、4、5から均等に選ぶ。
   * 各枠は約21.33%。
   */
  return 3 + Math.floor(Math.random() * 3);
}

function* applyConditionalAction(
  state: BattleState,
  actor: BattleUnit,
  skill: SkillDefinition,
  action: ConditionalAction,
  targets: BattleUnit[],
  usedReelSlot: UsedReelSlot | null,
  counterEvents: CounterEvent[],
  executionInfo: SkillExecutionInfo,
  isTargetless: boolean,
): SkillExecutionGenerator {
  /**
   * conditional_action自体のchanceは
   * 対象ごとの判定より前に1回だけ判定する。
   */
  if (!rollChance(action.chance ?? 1)) {
    state.logs.unshift("しかし、分岐効果は発生しなかった。");

    return;
  }

  /**
   * 対象なしエフェクトでは、
   * 判定対象となるユニットが存在しない。
   *
   * 現在の仕様では使用者を判定対象にせず、
   * 条件不一致としてunmatchedActionsを実行する。
   */
  if (isTargetless) {
    for (const selectedAction of action.unmatchedActions) {
      yield* applySkillAction(
        state,
        actor,
        skill,
        selectedAction,
        [],
        usedReelSlot,
        counterEvents,
        executionInfo,
        true,
      );
    }

    return;
  }

  /**
   * 対象ごとに条件を判定し、
   * 一致・不一致の分岐を個別に実行する。
   */
  for (const target of targets) {
    const matched = matchesConditionalActionConditions(
      target,
      action.conditions,
    );

    const selectedActions = matched
      ? action.matchedActions
      : action.unmatchedActions;

    const appliedTargets = prepareTargetsForWhiteMist(
      state,
      skill,
      [target],
      selectedActions,
      executionInfo,
    );

    if (appliedTargets.length === 0) {
      continue;
    }

    for (const selectedAction of selectedActions) {
      yield* applySkillAction(
        state,
        actor,
        skill,
        selectedAction,
        [target],
        usedReelSlot,
        counterEvents,
        executionInfo,
        false,
      );
    }
  }
}

function createSummonedUnitInstanceId(
  state: BattleState,
  side: BattleUnit["side"],
  position: BattleUnit["position"],
  unitId: string,
): string {
  const serial = state.nextSummonSerial;

  state.nextSummonSerial += 1;

  return `${side}-${position}-${unitId}-summon-${serial}`;
}

function* applySummonAction(
  state: BattleState,
  actor: BattleUnit,
  skill: SkillDefinition,
  action: SummonAction,
  usedReelSlot: UsedReelSlot | null,
  counterEvents: CounterEvent[],
  executionInfo: SkillExecutionInfo,
): SkillExecutionGenerator {
  /**
   * chanceは召喚処理全体に対して
   * 1回だけ判定する。
   *
   * 失敗時は枠の検索も追加効果も行わない。
   */
  if (!rollChance(action.chance ?? 1)) {
    state.logs.unshift("しかし、召喚は発生しなかった。");
    return;
  }

  const targetTeam = getTargetTeam(
    state,
    actor,
    action.targetTeam,
    getEffectiveTargetingMode(executionInfo),
  );

  const conditions: SummonUnitConditions = {
    species: action.species,
    rank: action.rank,
    genders: action.genders,
    attributes: action.attributes,
  };

  let unitDefinition: UnitDefinition | undefined;
  let summonSlot: ReturnType<typeof findSummonSlot> = null;

  if (action.unitId !== undefined) {
    unitDefinition = units.find((candidate) => {
      return candidate.id === action.unitId;
    });

    if (!unitDefinition) {
      state.logs.unshift(
        `召喚するユニットID "${action.unitId}" が見つかりません。`,
      );
      return;
    }

    summonSlot = findSummonSlot(targetTeam, executionInfo);

    if (!summonSlot) {
      state.logs.unshift("しかし、召喚できる戦闘不能枠がなかった。");
      return;
    }
  } else {
    if (!findSummonSlot(targetTeam, executionInfo)) {
      state.logs.unshift("しかし、召喚できる戦闘不能枠がなかった。");
      return;
    }

    const selectedUnitId = yield {
      actorInstanceId: actor.instanceId,
      skillName: skill.name,
      targetTeam: targetTeam.side,
      conditions,
    };

    if (selectedUnitId === null) {
      return;
    }

    unitDefinition = units.find((candidate) => {
      return candidate.id === selectedUnitId;
    });

    if (
      !unitDefinition ||
      !matchesSummonUnitConditions(unitDefinition, conditions)
    ) {
      state.logs.unshift(
        `召喚するユニットID "${selectedUnitId}" は選択できません。`,
      );
      return;
    }

    summonSlot = findSummonSlot(targetTeam, executionInfo);

    if (!summonSlot) {
      state.logs.unshift("しかし、召喚できる戦闘不能枠がなかった。");
      return;
    }
  }

  if (!unitDefinition || !summonSlot) {
    return;
  }

  const position = summonSlot.unit.position;

  const instanceId = createSummonedUnitInstanceId(
    state,
    targetTeam.side,
    position,
    unitDefinition.id,
  );

  const summonItem =
    action.unitId === undefined
      ? resolveDynamicSummonItem(unitDefinition, items)
      : null;

  const summonedUnit = createSummonedBattleUnit(
    unitDefinition,
    targetTeam.side,
    position,
    instanceId,
    summonItem,
  );

  /**
   * 元の戦闘不能ユニットがいた配列位置を
   * 新しい召喚ユニットへ置き換える。
   *
   * 配列順も維持される。
   */
  targetTeam.units[summonSlot.index] = summonedUnit;

  /**
   * 召喚されたターンには
   * 行動できない。
   */
  if (!state.actedUnitInstanceIds.includes(summonedUnit.instanceId)) {
    state.actedUnitInstanceIds.push(summonedUnit.instanceId);
  }

  /**
   * 現在の技処理開始時には
   * 召喚ユニットが存在していなかったため、
   * initiallyAlive集合へ追加する。
   *
   * これにより、召喚後のactionsに含まれる
   * damageを召喚ユニットへ
   * 正常に適用できる。
   */
  executionInfo.damageResolution.initiallyAliveUnitInstanceIds.add(
    summonedUnit.instanceId,
  );

  state.logs.unshift(
    `${actor.definition.name} は${summonedUnit.definition.name}を召喚した！`,
  );

  if (summonItem) {
    applyItemStartStatusEffectsToUnit(state, summonedUnit, summonItem);
  }

  const followUpActions = action.actions ?? [];

  /**
   * 追加効果がなければ、
   * 召喚成功だけで終了する。
   */
  if (followUpActions.length === 0) {
    return;
  }

  /**
   * 追加効果は、召喚ユニット1体を
   * 対象として配列順に実行する。
   *
   * 使用者は元の技使用者actorのまま。
   * 技情報も元のskillを維持する。
   */
  for (const followUpAction of followUpActions) {
    yield* applySkillAction(
      state,
      actor,
      skill,
      followUpAction,
      [summonedUnit],
      usedReelSlot,
      counterEvents,
      executionInfo,

      /**
       * 召喚後の追加効果には
       * 明示的な対象が存在するのでfalse。
       */
      false,
    );
  }
}

const summonPositionPriority = ["leader", "left", "right"] as const;

/**
 * 召喚先として利用できる戦闘不能枠を取得する。
 *
 * 死亡保留中のユニットは、
 * まだ現在の技処理が終わっていないため
 * 召喚対象にしない。
 */
function findSummonSlot(
  targetTeam: BattleTeam,
  executionInfo: SkillExecutionInfo,
): {
  index: number;
  unit: BattleUnit;
} | null {
  for (const position of summonPositionPriority) {
    const index = targetTeam.units.findIndex((unit) => {
      return (
        unit.position === position &&
        unit.currentHp <= 0 &&
        !isPetrified(unit) &&
        !executionInfo.damageResolution.pendingDefeatUnitInstanceIds.has(
          unit.instanceId,
        )
      );
    });

    if (index === -1) {
      continue;
    }

    return {
      index,
      unit: targetTeam.units[index],
    };
  }

  return null;
}

/**
 * 指定されたユニットと同じチームにいる、
 * かばう状態のユニットを取得する。
 *
 * 現在の技処理開始時に生存していたユニットは、
 * 技の途中でHP0になっていても候補に残す。
 *
 * これにより、1回目の効果でかばうユニットが
 * HP0になっても、その技の残りの対象をかばえる。
 */
function getCoveringUnits(
  state: BattleState,
  protectedTarget: BattleUnit,
  executionInfo: SkillExecutionInfo,
): BattleUnit[] {
  const team =
    protectedTarget.side === "ally" ? state.allyTeam : state.enemyTeam;

  return team.units.filter((unit) => {
    return (
      executionInfo.damageResolution.initiallyAliveUnitInstanceIds.has(
        unit.instanceId,
      ) && isCovering(unit)
    );
  });
}

/**
 * 相手チームの技による対象を、
 * かばう状態のユニットへ置き換える。
 *
 * 配列の要素数と重複は維持する。
 */
function resolveCoverTargets(
  state: BattleState,
  actor: BattleUnit,
  targets: BattleUnit[],
  executionInfo: SkillExecutionInfo,
): BattleUnit[] {
  return targets.map((originalTarget) => {
    /**
     * 味方チームの技はかばわない。
     *
     * actorと対象が同じチームなら、
     * 元の対象をそのまま返す。
     */
    if (originalTarget.side === actor.side) {
      return originalTarget;
    }

    /**
     * かばう状態のユニット自身への効果は、
     * 別のユニットがかばわない。
     */
    if (isCovering(originalTarget)) {
      return originalTarget;
    }

    const coveringUnits = getCoveringUnits(
      state,
      originalTarget,
      executionInfo,
    );

    /**
     * かばうユニットがいなければ、
     * 元の対象をそのまま使用する。
     */
    if (coveringUnits.length === 0) {
      return originalTarget;
    }

    /**
     * 複数いる場合は、
     * 対象1件ごとにランダムで選ぶ。
     */
    const coveringUnit = randomChoice(coveringUnits);

    state.logs.unshift(
      `${coveringUnit.definition.name} は${originalTarget.definition.name}をかばった！`,
    );

    return coveringUnit;
  });
}
