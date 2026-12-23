import type { BattleState, BattleUnit } from "../types/battle";
import type {
  EffectAction,
  RandomAction,
  ConditionalAction,
  SkillDefinition,
} from "../types/skill";
import type {
  PursuitBattleStatusEffect,
  PursuitSourceSnapshot,
} from "../types/statusEffect";
import { skills } from "../data/skills";
import { randomChoice, rollChance } from "../utils/random";
import { getBattleUnitByInstanceId } from "./battleQueries";
import {
  createDamageResolutionState,
  finalizePendingDefeats,
} from "./battleDamage";
import { applyEffectAction, type EffectContext } from "./effectHandlers";
import {
  getPursuitStatusEffects,
  getStatusEffectName,
} from "./statusEffects";
import { matchesConditionalActionConditions } from "./actionConditions";

function createSnapshotUnit(
  statusEffect: PursuitBattleStatusEffect,
  snapshot: PursuitSourceSnapshot,
): BattleUnit {
  return {
    instanceId: statusEffect.sourceUnitInstanceId,
    definition: snapshot.definition,
    side: snapshot.side,
    position: snapshot.position,
    itemId: snapshot.itemId,
    maxHp: snapshot.maxHp,
    attack: snapshot.attack,
    speed: snapshot.speed,
    currentHp: 0,
    currentReelIndex: 0,
    reels: [],
    statusEffects: [],
  };
}

function resolvePursuitSourceUnit(
  state: BattleState,
  statusEffect: PursuitBattleStatusEffect,
): BattleUnit | null {
  const liveSource = getBattleUnitByInstanceId(
    state,
    statusEffect.sourceUnitInstanceId,
  );

  if (liveSource) {
    return liveSource;
  }

  const snapshot = statusEffect.params.sourceSnapshot;

  if (!snapshot) {
    return null;
  }

  return createSnapshotUnit(statusEffect, snapshot);
}

function createPursuitSkill(
  statusEffect: PursuitBattleStatusEffect,
): SkillDefinition {
  const baseSkill = skills[statusEffect.sourceSkillId];
  const attributes =
    statusEffect.params.attributes !== undefined
      ? [...statusEffect.params.attributes]
      : statusEffect.params.resolvedAttributes !== undefined
        ? [...statusEffect.params.resolvedAttributes]
        : baseSkill
          ? [...baseSkill.attributes]
          : [];

  return {
    id: statusEffect.sourceSkillId,
    name: baseSkill?.name ?? getStatusEffectName("pursuit"),
    attributes,
    category: baseSkill?.category ?? "none",
    effects: baseSkill?.effects ?? [],
  };
}

function applyPursuitRandomAction(
  action: RandomAction,
  targets: BattleUnit[],
  context: EffectContext,
): void {
  if (!rollChance(action.chance ?? 1)) {
    context.state.logs.unshift("しかし、ランダム効果は発生しなかった。");
    return;
  }

  if (action.actions.length === 0) {
    context.state.logs.unshift("しかし、ランダム効果の候補がなかった。");
    return;
  }

  if (targets.length === 0) {
    applyPursuitAction(randomChoice(action.actions), [], context);
    return;
  }

  for (const target of targets) {
    applyPursuitAction(randomChoice(action.actions), [target], context);
  }
}

function applyPursuitConditionalAction(
  action: ConditionalAction,
  targets: BattleUnit[],
  context: EffectContext,
): void {
  if (!rollChance(action.chance ?? 1)) {
    context.state.logs.unshift("しかし、分岐効果は発生しなかった。");
    return;
  }

  if (targets.length === 0) {
    applyPursuitActions(action.unmatchedActions, [], context);
    return;
  }

  for (const target of targets) {
    const matched = matchesConditionalActionConditions(
      target,
      action.conditions,
    );
    const selectedActions = matched
      ? action.matchedActions
      : action.unmatchedActions;

    applyPursuitActions(selectedActions, [target], context);
  }
}

function applyPursuitAction(
  action: EffectAction,
  targets: BattleUnit[],
  context: EffectContext,
): void {
  if (action.type === "random_action") {
    applyPursuitRandomAction(action, targets, context);
    return;
  }

  if (action.type === "conditional_action") {
    applyPursuitConditionalAction(action, targets, context);
    return;
  }

  if (action.type === "summon") {
    context.state.logs.unshift("追撃では召喚効果を実行できない。");
    return;
  }

  if (action.type === "extra_action") {
    context.state.logs.unshift("追撃では再行動効果を実行できない。");
    return;
  }

  if (action.type === "replace_used_skill") {
    context.state.logs.unshift("追撃では使用技変更効果を実行できない。");
    return;
  }

  applyEffectAction(action, targets, context);
}

function applyPursuitActions(
  actions: EffectAction[],
  targets: BattleUnit[],
  context: EffectContext,
): void {
  for (const action of actions) {
    applyPursuitAction(action, targets, context);
  }
}

export function applyPursuitAtActionEnd(
  state: BattleState,
  unit: BattleUnit,
): void {
  if (unit.currentHp <= 0) {
    return;
  }

  const pursuitStatusEffects = getPursuitStatusEffects(unit);

  if (pursuitStatusEffects.length === 0) {
    return;
  }

  const damageResolution = createDamageResolutionState(state);

  for (const statusEffect of pursuitStatusEffects) {
    if (unit.currentHp <= 0) {
      break;
    }

    const sourceUnit = resolvePursuitSourceUnit(state, statusEffect);

    if (!sourceUnit) {
      state.logs.unshift(
        `${unit.definition.name} の追撃を実行する付与者が見つからなかった。`,
      );
      continue;
    }

    state.logs.unshift(`${unit.definition.name} の追撃が発動した！`);

    applyPursuitActions(statusEffect.params.actions, [unit], {
      state,
      actor: sourceUnit,
      skill: createPursuitSkill(statusEffect),
      origin: {
        type: "direct",
        source: "pursuit",
      },
      usedReelSlot: null,
      damageResolution,
      targetingMode: "normal",
      grantsInstantDeathSuccessGauge: false,
    });
  }

  finalizePendingDefeats(state, damageResolution);
}
