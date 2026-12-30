import type { BattleState } from "../types/battle";
import { getBattleUnitByInstanceId, updateBattleResult } from "./battleQueries";
import { markUnitAsActed, proceedTurnIfNeeded } from "./turnManager";
import {
  canActByStatus,
  getCannotActMessage,
} from "./statusEffects";
import { applyActionEndStatusEffects } from "./actionEndEffects";
import { isBattleCapable, isPetrified } from "./battleCapability";

/**
 * 行動終了共通処理。
 * 通常行動、必殺技、麻痺による行動不能、すべてここを通す。
 */
export function finishActorTurn(
  state: BattleState,
  actorInstanceId: string,
): void {
  state.pendingTargetSelection = null;
  state.pendingSummonSelection = null;

  const actor = getBattleUnitByInstanceId(state, actorInstanceId);

  if (state.result.status !== "in_progress") {
    return;
  }

  if (actor && isPetrified(actor)) {
    state.extraActionQueue = state.extraActionQueue.filter((queuedId) => {
      return queuedId !== actorInstanceId;
    });
  }

  const extraActionIndex = state.extraActionQueue.indexOf(actorInstanceId);

  // 再行動予約がある場合は、再行動の前に勝敗を判定する。
  // 決着していれば再行動せず、行動終了時処理も行わない。
  if (extraActionIndex !== -1) {
    updateBattleResult(state);

    if (state.result.status !== "in_progress") {
      return;
    }

    // 予約を1つ消費して同じユニットを再度行動中にする。
    // この場合、毒ダメージ・状態異常ターン消費などの「行動終了時処理」は行わない。
    state.extraActionQueue.splice(extraActionIndex, 1);

    if (actor && isBattleCapable(actor)) {
      state.activeUnitInstanceId = actorInstanceId;

      state.logs.unshift(`${actor.definition.name} は続けて行動する！`);

      resolveUnableToActActiveUnits(state);
      return;
    }

    // 再行動予約があっても、本人が倒れている場合は再行動できない。
    // 残っている同一ユニットの再行動予約も掃除しておく。
    state.extraActionQueue = state.extraActionQueue.filter(
      (queuedInstanceId) => queuedInstanceId !== actorInstanceId,
    );
  }

  // ここまで来た場合だけ、正式な行動終了として扱う。
  // 再行動が残っていない最後の行動後、または再行動できない場合に実行される。
  if (actor && !isPetrified(actor)) {
    applyActionEndStatusEffects(state, actor);
  }

  updateBattleResult(state);

  if (state.result.status !== "in_progress") {
    return;
  }

  markUnitAsActed(state, actorInstanceId);

  proceedTurnIfNeeded(state);

  resolveUnableToActActiveUnits(state);
}

/**
 * activeUnit が麻痺などで行動できない場合、自動で行動終了させる。
 * 連続で麻痺しているユニットが並ぶ可能性があるので while にする。
 */
export function resolveUnableToActActiveUnits(state: BattleState): void {
  while (state.result.status === "in_progress") {
    if (!state.activeUnitInstanceId) return;

    const actor = getBattleUnitByInstanceId(state, state.activeUnitInstanceId);

    if (!actor) return;
    if (actor.currentHp <= 0) return;

    if (isPetrified(actor)) {
      updateBattleResult(state);

      if (state.result.status !== "in_progress") {
        return;
      }

      proceedTurnIfNeeded(state);
      continue;
    }

    if (canActByStatus(actor)) {
      return;
    }

    const message = getCannotActMessage(actor);

    if (message) {
      state.logs.unshift(message);
    }

    finishActorTurn(state, actor.instanceId);
  }
}
