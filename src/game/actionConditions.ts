import type { BattleUnit } from "../types/battle";
import type { ConditionalActionConditions } from "../types/skill";
import { hasStatusEffect } from "./statusEffects";

function hasConditionValues<T>(values: T[] | undefined): values is T[] {
  return Array.isArray(values) && values.length > 0;
}

export function matchesConditionalActionConditions(
  target: BattleUnit,
  conditions: ConditionalActionConditions,
): boolean {
  if (
    hasConditionValues(conditions.genders) &&
    !conditions.genders.includes(target.definition.gender)
  ) {
    return false;
  }

  if (
    hasConditionValues(conditions.attributes) &&
    !conditions.attributes.includes(target.definition.attribute)
  ) {
    return false;
  }

  if (
    hasConditionValues(conditions.species) &&
    !conditions.species.includes(target.definition.species)
  ) {
    return false;
  }

  if (
    hasConditionValues(conditions.statusEffectIds) &&
    !conditions.statusEffectIds.some((statusEffectId) => {
      return hasStatusEffect(target, statusEffectId);
    })
  ) {
    return false;
  }

  return true;
}
