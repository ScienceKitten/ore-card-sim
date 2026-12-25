import type { BattleUnit } from "../types/battle";

export function isPetrified(unit: BattleUnit): boolean {
  return unit.statusEffects.some((statusEffect) => {
    return statusEffect.id === "petrification";
  });
}

/**
 * 勝利判定・行動順・洗脳条件などで、戦闘可能なユニットとして扱うか。
 */
export function isBattleCapable(unit: BattleUnit): boolean {
  return unit.currentHp > 0 && !isPetrified(unit);
}

/**
 * 技の対象選択で候補にできるか判定する。
 *
 * 石化中ユニットは、そのエフェクトが許可した場合だけ候補になる。
 */
export function isTargetableUnit(
  unit: BattleUnit,
  canTargetPetrified = false,
): boolean {
  if (unit.currentHp <= 0) {
    return false;
  }

  return canTargetPetrified || !isPetrified(unit);
}
