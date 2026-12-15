import type { BattleUnit } from "../types/battle";
import type { Attribute } from "../types/common";
import type { DamageAction, SkillDefinition } from "../types/skill";
import {
  ATTRIBUTE_EFFECTIVENESS_DEFAULT,
  attributeChart,
} from "../data/attributeChart";
import { randomVariance } from "../utils/random";
import type { EffectOrigin } from "../types/effectExecution";
import { getDefenseDamageMultiplier, getEffectiveAttack } from "./statChanges";
import {
  createDamageFormulaVariables,
  evaluateDamageMultiplier,
} from "./damageFormula";
import type { TeamAliveCounts } from "./damageFormula";

const DAMAGE_MIN = 1;
const DAMAGE_MAX = 999;

export interface DamageCalculationInput {
  attacker: BattleUnit;
  defender: BattleUnit;
  skill: SkillDefinition;
  action: DamageAction;
  origin: EffectOrigin;

  /**
   * 処理解決開始時点のチーム別生存数。
   * multiplier式のチーム残存数変数に使う。
   */
  aliveUnitCounts: TeamAliveCounts;
}

export interface DamageCalculationResult {
  damage: number;
  baseDamage: number;
  attackValue: number;
  multiplier: number;
  variance: number;
  attributeMultiplier: number;

  /**
   * 技由来ダメージに適用された
   * 防御変化倍率の積。
   *
   * 技を介さないダメージでは1。
   */
  defenseChangeMultiplier: number;

  finalMultiplier: number;
  skillAttributes: Attribute[];
  defenderAttribute: Attribute;

  /**
   * アンデッドに対する技カテゴリ補正。
   */
  undeadCategoryMultiplier: number;

  /**
   * multiplier式の評価に失敗した場合のエラー内容。
   * 失敗時はmultiplierを0として計算する。
   */
  multiplierFormulaError: string | null;
}

/**
 * 技属性と防御側属性から属性倍率を計算する。
 *
 * 複数属性技の場合は、各属性倍率を掛け合わせる。
 * 例:
 *   fire x1.5
 *   thunder x0.5
 *   => 0.75
 */
export function calculateAttributeMultiplier(
  skillAttributes: Attribute[],
  defenderAttribute: Attribute,
): number {
  const effectiveAttributes: Attribute[] =
    skillAttributes.length > 0 ? skillAttributes : ["none"];

  return effectiveAttributes.reduce((total, attackAttribute) => {
    const multiplier =
      attributeChart[attackAttribute]?.[defenderAttribute] ??
      ATTRIBUTE_EFFECTIVENESS_DEFAULT;

    return total * multiplier;
  }, 1);
}

/**
 * ダメージ計算本体。
 *
 * 現時点では、
 *   攻撃者の攻撃力 × 技倍率 × 属性倍率 × ランダム幅
 * で計算する。
 *
 * 将来的にここへ以下を追加できる:
 * - 状態異常による攻撃倍率
 * - 状態異常による被ダメージ倍率
 * - 技カテゴリ耐性
 * - 種族特効
 * - 防御力
 */
export function calculateDamage(
  input: DamageCalculationInput,
): DamageCalculationResult {
  const variance = input.action.variance ?? 0.05;

  const multiplierResult = calculateActionMultiplier(input);

  const multiplier = multiplierResult.value;

  const attackValue = getEffectiveAttack(input.attacker);

  const attributeMultiplier = calculateAttributeMultiplier(
    input.skill.attributes,
    input.defender.definition.attribute,
  );

  const undeadCategoryMultiplier = calculateUndeadSkillCategoryMultiplier(
    input.defender,
    input.skill,
    input.origin,
  );

  const defenseChangeMultiplier = calculateDefenseChangeMultiplier(
    input.defender,
    input.origin,
  );

  /**
   * 防御変化倍率とアンデッド倍率は
   * 互いに独立して乗算する。
   */
  const finalMultiplier =
    multiplier *
    attributeMultiplier *
    undeadCategoryMultiplier *
    defenseChangeMultiplier;

  const baseDamage = attackValue * finalMultiplier;

  const variedDamage = randomVariance(baseDamage, variance);

  const rawDamage = Math.round(variedDamage);

  const damage = Math.min(DAMAGE_MAX, Math.max(DAMAGE_MIN, rawDamage));

  return {
    damage,
    baseDamage,
    attackValue,
    multiplier,
    variance,
    attributeMultiplier,
    undeadCategoryMultiplier,
    defenseChangeMultiplier,
    finalMultiplier,
    skillAttributes: input.skill.attributes,
    defenderAttribute: input.defender.definition.attribute,
    multiplierFormulaError: multiplierResult.error,
  };
}

function calculateActionMultiplier(input: DamageCalculationInput): {
  value: number;
  error: string | null;
} {
  try {
    const variables = createDamageFormulaVariables(
      input.attacker,
      input.defender,
      input.aliveUnitCounts,
    );

    return {
      value: evaluateDamageMultiplier(input.action.multiplier, variables),
      error: null,
    };
  } catch (error) {
    return {
      value: 0,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function getAttributeEffectivenessText(
  attributeMultiplier: number,
): string {
  if (attributeMultiplier > 1) {
    return "効果は抜群だ！";
  }

  if (attributeMultiplier < 1) {
    return "効果はいまひとつだ。";
  }

  return "";
}

/**
 * 技によるアンデッド対象へのカテゴリ補正を返す。
 *
 * 技を介さない直接効果には適用しない。
 */
export function calculateUndeadSkillCategoryMultiplier(
  defender: BattleUnit,
  skill: SkillDefinition,
  origin: EffectOrigin,
): number {
  /**
   * カウンターやターン終了時効果など、
   * 技を介さない実行効果には適用しない。
   */
  if (origin.type !== "skill") {
    return 1;
  }

  if (defender.definition.species !== "undead") {
    return 1;
  }

  switch (skill.category) {
    case "physical":
      return 0.8;

    case "magic":
      return 1.2;

    default:
      return 1;
  }
}

/**
 * 技由来のダメージへ適用する
 * 防御変化倍率を返す。
 *
 * カウンター、毒、猛毒、凍傷、
 * ダメージチェーンなど、
 * 技を介さないダメージには適用しない。
 */
export function calculateDefenseChangeMultiplier(
  defender: BattleUnit,
  origin: EffectOrigin,
): number {
  if (origin.type !== "skill") {
    return 1;
  }

  return getDefenseDamageMultiplier(defender);
}
