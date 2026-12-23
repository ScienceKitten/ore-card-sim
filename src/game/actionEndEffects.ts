import type { BattleState, BattleUnit } from "../types/battle";
import {
  applyBlessingAtActionEnd,
  applyPoisonStatusAtActionEnd,
  decrementStatusDurations,
} from "./statusEffects";
import { applyPursuitAtActionEnd } from "./pursuit";

interface ActionEndEffectHandler {
  id: string;
  apply: (state: BattleState, unit: BattleUnit) => void;
}

const actionEndEffectHandlers: ActionEndEffectHandler[] = [
  {
    id: "pursuit",
    apply: applyPursuitAtActionEnd,
  },
  {
    id: "blessing",
    apply: applyBlessingAtActionEnd,
  },
  {
    id: "poison",
    apply: applyPoisonStatusAtActionEnd,
  },
];

/**
 * 行動終了時の状態異常効果。
 * 麻痺で行動不能だった場合でも呼ぶ。
 */
export function applyActionEndStatusEffects(
  state: BattleState,
  unit: BattleUnit,
): void {
  if (unit.currentHp > 0) {
    for (const handler of actionEndEffectHandlers) {
      if (unit.currentHp <= 0) {
        break;
      }

      handler.apply(state, unit);
    }
  }

  decrementStatusDurations(state, unit);
}
