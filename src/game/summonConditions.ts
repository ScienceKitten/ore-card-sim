import type { UnitId } from "../types/common";
import type { SummonUnitConditions } from "../types/skill";
import type { UnitDefinition } from "../types/unit";

export function matchesSummonUnitConditions(
  unit: UnitDefinition,
  conditions: SummonUnitConditions,
): boolean {
  if (
    conditions.species &&
    conditions.species.length > 0 &&
    !conditions.species.includes(unit.species)
  ) {
    return false;
  }

  if (conditions.rank !== undefined && unit.reels.length > conditions.rank) {
    return false;
  }

  if (
    conditions.genders &&
    conditions.genders.length > 0 &&
    !conditions.genders.includes(unit.gender)
  ) {
    return false;
  }

  if (
    conditions.attributes &&
    conditions.attributes.length > 0 &&
    !conditions.attributes.includes(unit.attribute)
  ) {
    return false;
  }

  return true;
}

export function filterSummonCandidateUnits(
  units: UnitDefinition[],
  conditions: SummonUnitConditions,
): UnitDefinition[] {
  return units.filter((unit) => {
    return matchesSummonUnitConditions(unit, conditions);
  });
}

export function findSummonableUnit(
  unitId: UnitId,
  conditions: SummonUnitConditions,
  units: UnitDefinition[],
): UnitDefinition | null {
  const unit = units.find((candidate) => candidate.id === unitId);

  if (!unit) {
    return null;
  }

  return matchesSummonUnitConditions(unit, conditions) ? unit : null;
}
