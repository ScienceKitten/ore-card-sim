import type { BattleState, BattleUnit } from "../types/battle";
import type { EffectOrigin } from "../types/effectExecution";
import type { DamageResolutionState } from "../types/skillExecution";
import {
  addSpecialGauge,
  getAllBattleUnits,
  getBattleUnitByInstanceId,
  getOwnTeam,
} from "./battleQueries";
import {
  getChargedAttackStatusEffect,
  removeStatusEffectInstance,
} from "./statusEffects";
import { isBattleCapable } from "./battleCapability";

export interface ApplyBattleDamageInput {
  state: BattleState;
  target: BattleUnit;
  amount: number;
  origin: EffectOrigin;

  /**
   * この処理解決単位で共有する死亡保留情報。
   */
  damageResolution: DamageResolutionState;

  /**
   * 技由来のダメージで、
   * 被ダメージ側の必殺技ゲージ増加を許可するか。
   *
   * originがdirectの場合はこの値にかかわらず増加しない。
   */
  grantsSpecialGauge: boolean;

  damageMessage?: ((damage: number) => string) | null;
}

export interface AppliedBattleDamageResult {
  target: BattleUnit;
  calculatedDamage: number;
  actualDamage: number;
  beforeHp: number;
  afterHp: number;
  newlyReachedZeroHp: boolean;
}

/**
 * 生存状態からHP0になったユニットを死亡保留へ登録する。
 *
 * 技由来の効果でHP0になった場合は、
 * 死亡確定時の撃破時ゲージ付与対象にも登録する。
 */
export function registerPendingDefeatUnit(
  damageResolution: DamageResolutionState,
  unitInstanceId: string,
  origin: EffectOrigin,
): void {
  damageResolution.pendingDefeatUnitInstanceIds.add(unitInstanceId);

  if (origin.type === "skill") {
    damageResolution.defeatGaugeEligibleUnitInstanceIds.add(unitInstanceId);
  }
}

export function applyBattleDamage(
  input: ApplyBattleDamageInput,
): AppliedBattleDamageResult {
  const calculatedDamage = Math.max(0, Math.floor(input.amount));

  const beforeHp = input.target.currentHp;

  /**
   * 処理解決開始時点で戦闘不能だったユニットには
   * ダメージを適用しない。
   */
  if (
    !canReceiveDeferredDamage(input.target, input.damageResolution) ||
    calculatedDamage <= 0
  ) {
    return {
      target: input.target,
      calculatedDamage,
      actualDamage: 0,
      beforeHp,
      afterHp: input.target.currentHp,
      newlyReachedZeroHp: false,
    };
  }

  input.target.currentHp = Math.max(
    0,
    input.target.currentHp - calculatedDamage,
  );

  const actualDamage = beforeHp - input.target.currentHp;

  /**
   * HP0の対象への追加ヒットでもログを出す。
   *
   * actualDamageは0でも、calculatedDamageは
   * 通常の計算結果を保持する。
   */
  if (input.damageMessage) {
    input.state.logs.unshift(input.damageMessage(calculatedDamage));
  }

  /**
   * 被ダメージゲージは技由来のダメージでのみ増加させる。
   *
   * HP0後の追加ヒットでも増加する。
   */
  if (input.grantsSpecialGauge && input.origin.type === "skill") {
    addSpecialGauge(getOwnTeam(input.state, input.target), 1);
  }

  /**
   * すべてのダメージでチャージ攻撃解除を判定する。
   */
  cancelChargedAttackByDamage(input.state, input.target, calculatedDamage);

  const newlyReachedZeroHp = beforeHp > 0 && input.target.currentHp === 0;

  if (newlyReachedZeroHp) {
    registerPendingDefeatUnit(
      input.damageResolution,
      input.target.instanceId,
      input.origin,
    );
  }

  /**
   * ダメージチェーンは通常技によるダメージだけで発動。
   *
   * HP0後の追加ヒットでも発動する。
   */
  if (input.origin.type === "skill") {
    propagateDamageChain(
      input.state,
      input.target,
      calculatedDamage,
      input.damageResolution,
    );
  }

  return {
    target: input.target,
    calculatedDamage,
    actualDamage,
    beforeHp,
    afterHp: input.target.currentHp,
    newlyReachedZeroHp,
  };
}

function cancelChargedAttackByDamage(
  state: BattleState,
  target: BattleUnit,
  damage: number,
): void {
  const chargedAttack = getChargedAttackStatusEffect(target);

  if (!chargedAttack) {
    return;
  }

  const cancelDamage = chargedAttack.params.cancelDamage ?? 0;

  if (cancelDamage <= 0) {
    return;
  }

  /**
   * 「超える」場合だけ解除する。
   */
  if (damage <= cancelDamage) {
    return;
  }

  removeStatusEffectInstance(target, chargedAttack);

  state.logs.unshift(
    `${target.definition.name} のチャージ攻撃はダメージにより解除された。`,
  );
}

function getDamageChainStatusEffect(target: BattleUnit) {
  return target.statusEffects.find((statusEffect) => {
    return (
      statusEffect.id === "damage_chain" &&
      statusEffect.params?.type === "damage_chain"
    );
  });
}

function propagateDamageChain(
  state: BattleState,
  damagedUnit: BattleUnit,
  sourceCalculatedDamage: number,
  damageResolution: DamageResolutionState,
): void {
  const damageChain = getDamageChainStatusEffect(damagedUnit);

  const damageChainParams = damageChain?.params;

  /**
   * ダメージチェーン状態がない、
   * paramsがない、または別種類のparamsなら終了する。
   *
   * この判定後、damageChainParamsは
   * DamageChainStatusParams型に絞り込まれる。
   */
  if (!damageChainParams || damageChainParams.type !== "damage_chain") {
    return;
  }

  const multiplier = Math.max(0, damageChainParams.multiplier);

  const chainDamage = Math.floor(sourceCalculatedDamage * multiplier);

  if (chainDamage <= 0) {
    return;
  }

  const ownTeam = getOwnTeam(state, damagedUnit);

  const chainedTargets = ownTeam.units.filter((unit) => {
    return (
      unit.instanceId !== damagedUnit.instanceId &&
      damageResolution.initiallyAliveUnitInstanceIds.has(unit.instanceId)
    );
  });

  if (chainedTargets.length === 0) {
    return;
  }

  state.logs.unshift(
    `${damagedUnit.definition.name} のダメージチェーンが発動した。`,
  );

  for (const target of chainedTargets) {
    applyBattleDamage({
      state,
      target,
      amount: chainDamage,

      origin: {
        type: "direct",
        source: "status_effect",
      },

      damageResolution,

      grantsSpecialGauge: false,

      damageMessage: (damage) => {
        return `${target.definition.name} はダメージチェーンで ${damage} ダメージを受けた。`;
      },
    });
  }
}

export function createDamageResolutionState(
  state: BattleState,
): DamageResolutionState {
  const initiallyAliveUnits = getAllBattleUnits(state).filter((unit) => {
    return unit.currentHp > 0;
  });

  const initiallyAliveUnitInstanceIds = new Set(
    initiallyAliveUnits.map((unit) => {
      return unit.instanceId;
    }),
  );

  return {
    initiallyAliveUnitInstanceIds,
    /**
     * 倍率式の残存数には、石化中ユニットを含めない。
     * 一方、直接効果の対象になり得るHP>0集合には含める。
     */
    initiallyAliveUnitCounts: {
      ally: initiallyAliveUnits.filter((unit) => {
        return unit.side === "ally" && isBattleCapable(unit);
      }).length,
      enemy: initiallyAliveUnits.filter((unit) => {
        return unit.side === "enemy" && isBattleCapable(unit);
      }).length,
    },
    pendingDefeatUnitInstanceIds: new Set<string>(),
    defeatGaugeEligibleUnitInstanceIds: new Set<string>(),
    defeatGaugeAwardedUnitInstanceIds: new Set<string>(),
  };
}

export function canReceiveDeferredDamage(
  target: BattleUnit,
  damageResolution: DamageResolutionState,
): boolean {
  return damageResolution.initiallyAliveUnitInstanceIds.has(target.instanceId);
}

export function finalizePendingDefeats(
  state: BattleState,
  damageResolution: DamageResolutionState,
): void {
  finalizePendingDefeatUnits(
    state,
    damageResolution.pendingDefeatUnitInstanceIds,
    damageResolution.defeatGaugeEligibleUnitInstanceIds,
    damageResolution.defeatGaugeAwardedUnitInstanceIds,
  );

  damageResolution.pendingDefeatUnitInstanceIds.clear();
  damageResolution.defeatGaugeEligibleUnitInstanceIds.clear();
}

export function finalizeDeferredPendingDefeats(
  state: BattleState,
  pendingDefeatUnitInstanceIds: Set<string>,
  defeatGaugeEligibleUnitInstanceIds: Set<string>,
): void {
  finalizePendingDefeatUnits(
    state,
    pendingDefeatUnitInstanceIds,
    defeatGaugeEligibleUnitInstanceIds,
    new Set<string>(),
  );

  pendingDefeatUnitInstanceIds.clear();
  defeatGaugeEligibleUnitInstanceIds.clear();
}

function finalizePendingDefeatUnits(
  state: BattleState,
  pendingDefeatUnitInstanceIds: Set<string>,
  defeatGaugeEligibleUnitInstanceIds: Set<string>,
  defeatGaugeAwardedUnitInstanceIds: Set<string>,
): void {
  for (const unitInstanceId of pendingDefeatUnitInstanceIds) {
    const unit = getBattleUnitByInstanceId(state, unitInstanceId);

    if (!unit) {
      continue;
    }

    /**
     * 技やカウンターの処理途中で回復し、
     * HPが1以上へ戻った場合は死亡を確定しない。
     *
     * この場合、状態異常も解除しない。
     */
    if (unit.currentHp > 0) {
      continue;
    }

    state.logs.unshift(`${unit.definition.name} は倒れた。`);

    /**
     * 死亡時の必殺技ゲージ増加は、
     * 技由来の効果による死亡に対して
     * ユニットごとに1回だけ行う。
     */
    if (
      defeatGaugeEligibleUnitInstanceIds.has(unit.instanceId) &&
      !defeatGaugeAwardedUnitInstanceIds.has(unit.instanceId)
    ) {
      addSpecialGauge(getOwnTeam(state, unit), 1);

      defeatGaugeAwardedUnitInstanceIds.add(unit.instanceId);
    }

    /**
     * 死亡が確定したユニットが持つ
     * すべての状態異常を解除する。
     *
     * harmful、benefit、neutral、exceptの
     * 分類を問わず、すべて削除する。
     */
    unit.statusEffects = [];
  }
}
