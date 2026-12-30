import type { BattleState, BattleUnit } from "../types/battle";
import type { EffectAction, SkillDefinition } from "../types/skill";
import type { SkillExecutionInfo } from "../types/skillExecution";
import { getWhiteMistStatusEffect } from "./statusEffects";
import { rollChance } from "../utils/random";

export function rollWhiteMistForSkill(
  state: BattleState,
): Map<string, boolean> {
  const results = new Map<string, boolean>();
  const allUnits = [...state.allyTeam.units, ...state.enemyTeam.units];

  for (const unit of allUnits) {
    const whiteMist = getWhiteMistStatusEffect(unit);

    if (!whiteMist) {
      continue;
    }

    results.set(
      unit.instanceId,
      rollChance(whiteMist.params.evasionRate),
    );
  }

  return results;
}

function containsDamageAction(
  action: EffectAction,
  includeNestedSelections: boolean,
): boolean {
  if (action.type === "damage") {
    return true;
  }

  if (action.type === "summon") {
    return (action.actions ?? []).some((nextAction) => {
      return containsDamageAction(nextAction, true);
    });
  }

  if (!includeNestedSelections) {
    return false;
  }

  if (action.type === "random_action") {
    return action.actions.some((nextAction) => {
      return containsDamageAction(nextAction, true);
    });
  }

  if (action.type === "conditional_action") {
    return (
      action.matchedActions.some((nextAction) => {
        return containsDamageAction(nextAction, true);
      }) ||
      action.unmatchedActions.some((nextAction) => {
        return containsDamageAction(nextAction, true);
      })
    );
  }

  return false;
}

export function branchContainsDamage(actions: EffectAction[]): boolean {
  return actions.some((action) => {
    return containsDamageAction(action, false);
  });
}

export function prepareTargetsForWhiteMist(
  state: BattleState,
  skill: SkillDefinition,
  targets: BattleUnit[],
  actions: EffectAction[],
  executionInfo: SkillExecutionInfo,
): BattleUnit[] {
  const activeTargets = targets.filter((target) => {
    return !executionInfo.whiteMistNullifiedUnitInstanceIds.has(
      target.instanceId,
    );
  });

  if (!branchContainsDamage(actions)) {
    return activeTargets;
  }

  const appliedTargets: BattleUnit[] = [];

  for (const target of activeTargets) {
    const succeeded =
      executionInfo.whiteMistSuccessResults.get(target.instanceId) === true;

    if (!succeeded) {
      appliedTargets.push(target);
      continue;
    }

    executionInfo.whiteMistNullifiedUnitInstanceIds.add(target.instanceId);

    state.logs.unshift(
      `${target.definition.name} はホワイトミストで「${skill.name}」の効果を無効化した！`,
    );
  }

  return appliedTargets;
}
