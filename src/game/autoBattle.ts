import type {
  AutoBattleMatchOutcome,
  AutoBattleProgress,
  AutoBattleSeriesResult,
  AutoBattleSlotTactics,
  AutoBattleSpecialConditionTarget,
  AutoBattleSpecialPolicyMode,
  AutoBattleTargetPolicy,
  AutoBattleTargetSettings,
  AutoBattleTargetSide,
  AutoBattleTactics,
  UnitAutoBattleTactics,
} from "../types/autoBattle";
import {
  DEFAULT_AUTO_BATTLE_MATCH_COUNT,
  MAX_AUTO_BATTLE_TURNS,
  MAX_AUTO_BATTLE_WIN_LOGS,
} from "../types/autoBattle";
import type { Position, TeamSide, UnitId } from "../types/common";
import type { BattleSetup, TeamSelection } from "../types/setup";
import type {
  UnitDefaultAutoBattleTargetSettings,
  UnitDefinition,
} from "../types/unit";
import type { ItemDefinition } from "../types/item";
import type {
  BattleState,
  BattleTeam,
  BattleUnit,
  PendingTargetSelection,
} from "../types/battle";
import type { SkillDefinition, TargetSelector } from "../types/skill";
import { createBattleState } from "./createBattleState";
import {
  getActiveUnit,
  getBattleUnitByInstanceId,
  getOpponentTeam,
  getOwnTeam,
} from "./battleQueries";
import { isBattleCapable } from "./battleCapability";
import {
  canActByStatus,
  isConfused,
  isSkillSealedByStatus,
  isTranced,
} from "./statusEffects";
import { finishActorTurn } from "./actionLifecycle";
import { resolveStartTurnEffects } from "./startTurnEffect";
import {
  continueSkillWithSelectedSummon,
  continueSkillWithSelectedTarget,
  executeRandomReelSkill,
  executeSpecialSkill,
} from "./executeSkill";
import { findSummonableUnit } from "./summonConditions";
import { resolveTargetSelector } from "./targetSelectors";

const positions: Position[] = ["leader", "left", "right"];

export function normalizeAutoBattlePriorityOrder(
  order: Position[] | undefined,
): Position[] {
  const result: Position[] = [];

  for (const position of order ?? []) {
    if (positions.includes(position) && !result.includes(position)) {
      result.push(position);
    }
  }

  for (const position of positions) {
    if (!result.includes(position)) {
      result.push(position);
    }
  }

  return result;
}

export function cloneAutoBattleTargetPolicy(
  policy: AutoBattleTargetPolicy,
): AutoBattleTargetPolicy {
  return {
    mode: policy.mode,
    priorityOrder: normalizeAutoBattlePriorityOrder(policy.priorityOrder),
  };
}

function cloneAutoBattleTargetSettings(
  settings: AutoBattleTargetSettings,
): AutoBattleTargetSettings {
  return {
    defaultPolicy: cloneAutoBattleTargetPolicy(settings.defaultPolicy),
    exceptions: settings.exceptions.map((exception) => {
      return {
        skillId: exception.skillId,
        policy: cloneAutoBattleTargetPolicy(exception.policy),
      };
    }),
  };
}

function normalizeSpecialConditionPosition(
  mode: AutoBattleSpecialPolicyMode,
  conditionPosition: AutoBattleSpecialConditionTarget | null,
  actorPosition: Position,
): AutoBattleSpecialConditionTarget | null {
  if (mode !== "when_ally_down") {
    return null;
  }

  if (conditionPosition === "both") {
    return "both";
  }

  if (conditionPosition && conditionPosition !== actorPosition) {
    return conditionPosition;
  }

  return positions.find((position) => position !== actorPosition) ?? null;
}

export function cloneUnitAutoBattleTactics(
  tactics: UnitAutoBattleTactics,
  actorPosition: Position,
): UnitAutoBattleTactics {
  return {
    enemy: cloneAutoBattleTargetSettings(tactics.enemy),
    ally: cloneAutoBattleTargetSettings(tactics.ally),
    special: {
      mode: tactics.special.mode,
      conditionPosition: normalizeSpecialConditionPosition(
        tactics.special.mode,
        tactics.special.conditionPosition,
        actorPosition,
      ),
    },
  };
}

function cloneSideTactics(
  tactics: AutoBattleTactics[TeamSide],
): AutoBattleTactics[TeamSide] {
  const cloneSlot = (position: Position): AutoBattleSlotTactics => {
    const slot = tactics[position];

    return {
      unitId: slot.unitId,
      tactics: cloneUnitAutoBattleTactics(slot.tactics, position),
    };
  };

  return {
    leader: cloneSlot("leader"),
    left: cloneSlot("left"),
    right: cloneSlot("right"),
  };
}

function cloneSummonSlots(
  slots: AutoBattleTactics["summonSlots"],
): AutoBattleTactics["summonSlots"] {
  return {
    ally: slots.ally.map((slot) => {
      return { unitId: slot.unitId };
    }),
    enemy: slots.enemy.map((slot) => {
      return { unitId: slot.unitId };
    }),
  };
}

export function cloneAutoBattleTactics(
  tactics: AutoBattleTactics,
): AutoBattleTactics {
  return {
    ally: cloneSideTactics(tactics.ally),
    enemy: cloneSideTactics(tactics.enemy),
    summonSlots: cloneSummonSlots(tactics.summonSlots),
  };
}

function createTargetSettingsFromUnitDefault(
  settings: UnitDefaultAutoBattleTargetSettings | undefined,
): AutoBattleTargetSettings {
  return {
    defaultPolicy: {
      mode: settings?.mode ?? "priority",
      priorityOrder: [...positions],
    },
    exceptions: (settings?.exceptions ?? []).map((exception) => {
      return {
        skillId: exception.skillId,
        policy: {
          mode: exception.mode,
          priorityOrder: [...positions],
        },
      };
    }),
  };
}

export function createDefaultUnitAutoBattleTactics(
  unitDefinition?: UnitDefinition | null,
  actorPosition?: Position,
): UnitAutoBattleTactics {
  const defaults = unitDefinition?.defaultAutoBattleTactics;

  const tactics: UnitAutoBattleTactics = {
    enemy: createTargetSettingsFromUnitDefault(defaults?.enemy),
    ally: createTargetSettingsFromUnitDefault(defaults?.ally),
    special: {
      mode: defaults?.special?.mode ?? "always",
      conditionPosition: null,
    },
  };

  if (actorPosition) {
    return cloneUnitAutoBattleTactics(tactics, actorPosition);
  }

  return tactics;
}

function findUnitDefinition(
  units: UnitDefinition[],
  unitId: UnitId,
): UnitDefinition | null {
  return units.find((unit) => unit.id === unitId) ?? null;
}

function createDefaultSideTactics(
  selection: TeamSelection,
  units: UnitDefinition[],
): AutoBattleTactics[TeamSide] {
  const createSlot = (position: Position): AutoBattleSlotTactics => {
    const unitId = selection[position];

    return {
      unitId,
      tactics: createDefaultUnitAutoBattleTactics(
        findUnitDefinition(units, unitId),
        position,
      ),
    };
  };

  return {
    leader: createSlot("leader"),
    left: createSlot("left"),
    right: createSlot("right"),
  };
}

export function createDefaultAutoBattleTactics(
  setup: BattleSetup,
  units: UnitDefinition[] = [],
): AutoBattleTactics {
  return {
    ally: createDefaultSideTactics(setup.ally, units),
    enemy: createDefaultSideTactics(setup.enemy, units),
    summonSlots: {
      ally: [],
      enemy: [],
    },
  };
}

function syncSideTactics(
  setupSide: TeamSelection,
  existingSide: AutoBattleTactics[TeamSide] | undefined,
  units: UnitDefinition[],
): AutoBattleTactics[TeamSide] {
  const syncSlot = (position: Position): AutoBattleSlotTactics => {
    const unitId = setupSide[position];
    const existingSlot = existingSide?.[position];

    if (existingSlot && existingSlot.unitId === unitId) {
      return {
        unitId,
        tactics: cloneUnitAutoBattleTactics(existingSlot.tactics, position),
      };
    }

    return {
      unitId,
      tactics: createDefaultUnitAutoBattleTactics(
        findUnitDefinition(units, unitId),
        position,
      ),
    };
  };

  return {
    leader: syncSlot("leader"),
    left: syncSlot("left"),
    right: syncSlot("right"),
  };
}

export function syncAutoBattleTacticsWithSetup(
  existingTactics: AutoBattleTactics | null,
  setup: BattleSetup,
  units: UnitDefinition[] = [],
): AutoBattleTactics {
  if (!existingTactics) {
    return createDefaultAutoBattleTactics(setup, units);
  }

  return {
    ally: syncSideTactics(setup.ally, existingTactics.ally, units),
    enemy: syncSideTactics(setup.enemy, existingTactics.enemy, units),
    summonSlots: cloneSummonSlots(existingTactics.summonSlots),
  };
}

function createInitialInstanceId(
  side: TeamSide,
  position: Position,
  unitId: UnitId,
): string {
  return `${side}-${position}-${unitId}`;
}

function createInitialInstanceIdSet(setup: BattleSetup): Set<string> {
  const ids = new Set<string>();

  for (const side of ["ally", "enemy"] as TeamSide[]) {
    for (const position of positions) {
      ids.add(createInitialInstanceId(side, position, setup[side][position]));
    }
  }

  return ids;
}

interface AutoBattleMatchContext {
  setup: BattleSetup;
  tactics: AutoBattleTactics;
  skills: Record<string, SkillDefinition>;
  units: UnitDefinition[];
  initialInstanceIds: Set<string>;
  remainingSummonSlots: AutoBattleTactics["summonSlots"];
}

function getActorTactics(
  actor: BattleUnit,
  context: AutoBattleMatchContext,
): UnitAutoBattleTactics {
  if (!context.initialInstanceIds.has(actor.instanceId)) {
    return createDefaultUnitAutoBattleTactics(actor.definition, actor.position);
  }

  const slot = context.tactics[actor.side][actor.position];

  if (!slot || slot.unitId !== actor.definition.id) {
    return createDefaultUnitAutoBattleTactics(actor.definition, actor.position);
  }

  return slot.tactics;
}

function getPendingTargetSelector(
  pending: PendingTargetSelection,
): TargetSelector | null {
  const effect = pending.skill.effects[pending.effectIndex];

  if (!effect) {
    return null;
  }

  const mode = pending.executionInfo.useOriginalTargetingForWholeSkill
    ? "normal"
    : pending.executionInfo.targetingMode;

  return resolveTargetSelector(effect.target, mode);
}

function getTargetTeamByPolicySide(
  state: BattleState,
  actor: BattleUnit,
  policySide: AutoBattleTargetSide,
): BattleTeam {
  return policySide === "enemy"
    ? getOpponentTeam(state, actor)
    : getOwnTeam(state, actor);
}

function getTeamOrderIndex(team: BattleTeam, unit: BattleUnit): number {
  const index = team.units.findIndex((candidate) => {
    return candidate.instanceId === unit.instanceId;
  });

  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

function sortCandidatesByHp(
  candidates: BattleUnit[],
  team: BattleTeam,
  descending: boolean,
): BattleUnit[] {
  return [...candidates].sort((unitA, unitB) => {
    if (unitA.currentHp !== unitB.currentHp) {
      return descending
        ? unitB.currentHp - unitA.currentHp
        : unitA.currentHp - unitB.currentHp;
    }

    return getTeamOrderIndex(team, unitA) - getTeamOrderIndex(team, unitB);
  });
}

function getSummonSerial(instanceId: string): number {
  const match = /-summon-(\d+)$/.exec(instanceId);

  if (!match) {
    return Number.MAX_SAFE_INTEGER;
  }

  return Number(match[1]);
}

function sortCandidatesByPriority(
  candidates: BattleUnit[],
  team: BattleTeam,
  priorityOrder: Position[],
  initialInstanceIds: Set<string>,
): BattleUnit[] {
  const normalizedOrder = normalizeAutoBattlePriorityOrder(priorityOrder);

  const decorated = candidates.map((unit) => {
    const isInitialUnit = initialInstanceIds.has(unit.instanceId);
    const priorityIndex = isInitialUnit
      ? normalizedOrder.indexOf(unit.position)
      : -1;

    return {
      unit,
      isInitialUnit,
      priorityIndex,
      summonSerial: isInitialUnit
        ? Number.MAX_SAFE_INTEGER
        : getSummonSerial(unit.instanceId),
      teamIndex: getTeamOrderIndex(team, unit),
    };
  });

  decorated.sort((entryA, entryB) => {
    if (entryA.isInitialUnit !== entryB.isInitialUnit) {
      return entryA.isInitialUnit ? -1 : 1;
    }

    if (entryA.isInitialUnit) {
      const aHasPriority = entryA.priorityIndex >= 0;
      const bHasPriority = entryB.priorityIndex >= 0;

      if (aHasPriority !== bHasPriority) {
        return aHasPriority ? -1 : 1;
      }

      if (
        aHasPriority &&
        entryA.priorityIndex !== entryB.priorityIndex
      ) {
        return entryA.priorityIndex - entryB.priorityIndex;
      }

      return entryA.teamIndex - entryB.teamIndex;
    }

    if (entryA.summonSerial !== entryB.summonSerial) {
      return entryA.summonSerial - entryB.summonSerial;
    }

    return entryA.teamIndex - entryB.teamIndex;
  });

  return decorated.map((entry) => entry.unit);
}

function selectTargetFromCandidates(
  state: BattleState,
  actor: BattleUnit,
  policySide: AutoBattleTargetSide,
  policy: AutoBattleTargetPolicy,
  candidates: BattleUnit[],
  context: AutoBattleMatchContext,
): BattleUnit {
  const team = getTargetTeamByPolicySide(state, actor, policySide);

  switch (policy.mode) {
    case "lowest_hp":
      return sortCandidatesByHp(candidates, team, false)[0];

    case "second_lowest_hp": {
      const sorted = sortCandidatesByHp(candidates, team, false);
      return sorted[1] ?? sorted[0];
    }

    case "highest_hp":
      return sortCandidatesByHp(candidates, team, true)[0];

    case "priority":
      return sortCandidatesByPriority(
        candidates,
        team,
        policy.priorityOrder,
        context.initialInstanceIds,
      )[0];
  }
}

function selectTargetForPendingSelection(
  state: BattleState,
  context: AutoBattleMatchContext,
): BattleUnit | null {
  const pending = state.pendingTargetSelection;

  if (!pending) {
    return null;
  }

  const selector = getPendingTargetSelector(pending);

  if (
    !selector ||
    (selector.type !== "single_enemy" && selector.type !== "single_ally")
  ) {
    return null;
  }

  const actor = getBattleUnitByInstanceId(state, pending.actorInstanceId);

  if (!actor) {
    return null;
  }

  const policySide: AutoBattleTargetSide =
    selector.type === "single_enemy" ? "enemy" : "ally";
  const actorTactics = getActorTactics(actor, context);
  const targetSettings = actorTactics[policySide];
  const exception = targetSettings.exceptions.find((candidate) => {
    return candidate.skillId === pending.skill.id;
  });
  const policy = exception?.policy ?? targetSettings.defaultPolicy;

  const candidates = pending.selectableTargetInstanceIds
    .map((instanceId) => {
      return getBattleUnitByInstanceId(state, instanceId);
    })
    .filter((unit): unit is BattleUnit => unit !== null);

  if (candidates.length === 0) {
    return null;
  }

  return selectTargetFromCandidates(
    state,
    actor,
    policySide,
    policy,
    candidates,
    context,
  );
}

function canUseSpecialSkillForAutoBattle(
  state: BattleState,
  actor: BattleUnit,
  skills: Record<string, SkillDefinition>,
): boolean {
  if (state.result.status !== "in_progress") {
    return false;
  }

  if (state.pendingTargetSelection || state.pendingSummonSelection) {
    return false;
  }

  if (!isBattleCapable(actor)) {
    return false;
  }

  if (!canActByStatus(actor)) {
    return false;
  }

  if (isConfused(actor) || isTranced(actor)) {
    return false;
  }

  const specialSkill = skills[actor.definition.specialSkillId];

  if (!specialSkill) {
    return false;
  }

  if (isSkillSealedByStatus(actor, specialSkill)) {
    return false;
  }

  const ownTeam = actor.side === "ally" ? state.allyTeam : state.enemyTeam;

  return ownTeam.specialGauge >= 10;
}

function shouldUseSpecialSkill(
  state: BattleState,
  actor: BattleUnit,
  context: AutoBattleMatchContext,
): boolean {
  if (!canUseSpecialSkillForAutoBattle(state, actor, context.skills)) {
    return false;
  }

  const policy = getActorTactics(actor, context).special;

  switch (policy.mode) {
    case "always":
      return true;

    case "never":
      return false;

    case "when_ally_down": {
      const conditionTarget = normalizeSpecialConditionPosition(
        policy.mode,
        policy.conditionPosition,
        actor.position,
      );

      if (!conditionTarget) {
        return false;
      }

      const isConditionUnitDown = (conditionPosition: Position): boolean => {
        const conditionUnitId = context.setup[actor.side][conditionPosition];
        const conditionInstanceId = createInitialInstanceId(
          actor.side,
          conditionPosition,
          conditionUnitId,
        );
        const conditionUnit = getBattleUnitByInstanceId(
          state,
          conditionInstanceId,
        );

        return !conditionUnit || !isBattleCapable(conditionUnit);
      };

      if (conditionTarget === "both") {
        return positions
          .filter((position) => position !== actor.position)
          .every(isConditionUnitDown);
      }

      return isConditionUnitDown(conditionTarget);
    }
  }
}

function forceAutoBattleDraw(state: BattleState, message: string): void {
  state.result = { status: "draw" };
  state.activeUnitInstanceId = null;
  state.pendingTargetSelection = null;
  state.pendingSummonSelection = null;
  state.extraActionQueue = [];
  state.logs.unshift(message);
}

export function simulateAutoBattleMatch(
  setup: BattleSetup,
  tactics: AutoBattleTactics,
  units: UnitDefinition[],
  items: ItemDefinition[],
  skills: Record<string, SkillDefinition>,
): AutoBattleMatchOutcome {
  const state = createBattleState(setup, units, items);
  const context: AutoBattleMatchContext = {
    setup,
    tactics,
    skills,
    units,
    initialInstanceIds: createInitialInstanceIdSet(setup),
    remainingSummonSlots: cloneSummonSlots(tactics.summonSlots),
  };
  let safetyCounter = 0;

  while (state.result.status === "in_progress") {
    safetyCounter += 1;

    if (safetyCounter > 100000) {
      forceAutoBattleDraw(
        state,
        "オート対戦: 処理回数の上限に達したため引き分け！",
      );
      break;
    }

    if (state.turn > MAX_AUTO_BATTLE_TURNS) {
      forceAutoBattleDraw(
        state,
        `${MAX_AUTO_BATTLE_TURNS}ターン経過。決着がつかないため引き分け！`,
      );
      break;
    }

    if (state.pendingTargetSelection) {
      const target = selectTargetForPendingSelection(state, context);

      if (!target) {
        const pending = state.pendingTargetSelection;
        state.logs.unshift("オート対戦: 対象を選択できませんでした。");
        state.pendingTargetSelection = null;
        finishActorTurn(state, pending.actorInstanceId);
        continue;
      }

      continueSkillWithSelectedTarget(state, target.instanceId, skills);
      continue;
    }

    if (state.pendingSummonSelection) {
      const pending = state.pendingSummonSelection;
      const slots = context.remainingSummonSlots[pending.targetTeam];
      const matchingSlotIndex = slots.findIndex((slot) => {
        if (slot.unitId === null) {
          return false;
        }

        return (
          findSummonableUnit(slot.unitId, pending.conditions, context.units) !==
          null
        );
      });

      if (matchingSlotIndex !== -1) {
        const selectedUnitId = slots[matchingSlotIndex].unitId;

        if (
          selectedUnitId !== null &&
          continueSkillWithSelectedSummon(state, selectedUnitId)
        ) {
          slots.splice(matchingSlotIndex, 1);
        } else if (state.pendingSummonSelection) {
          continueSkillWithSelectedSummon(state, null);
        }
      } else {
        continueSkillWithSelectedSummon(state, null);
      }

      continue;
    }

    if (resolveStartTurnEffects(state, skills)) {
      continue;
    }

    const actor = getActiveUnit(state);

    if (!actor) {
      forceAutoBattleDraw(
        state,
        "オート対戦: 行動可能なユニットがいなくなったため引き分け！",
      );
      break;
    }

    if (shouldUseSpecialSkill(state, actor, context)) {
      executeSpecialSkill(state, skills);
    } else {
      executeRandomReelSkill(state, skills);
    }
  }

  if (state.result.status === "in_progress") {
    forceAutoBattleDraw(
      state,
      "オート対戦: 決着がつかなかったため引き分け！",
    );
  }

  const status =
    state.result.status === "in_progress" ? "draw" : state.result.status;

  return {
    status,
    logs: [...state.logs],
  };
}

function normalizeMatchCount(matchCount: number): number {
  if (!Number.isFinite(matchCount)) {
    return DEFAULT_AUTO_BATTLE_MATCH_COUNT;
  }

  return Math.max(1, Math.floor(matchCount));
}

function createProgress(
  targetDecisiveMatches: number,
  extraMatchLimit: number,
  maxMatches: number,
  completedMatches: number,
  decisiveMatches: number,
  drawMatches: number,
): AutoBattleProgress {
  return {
    completedMatches,
    decisiveMatches,
    drawMatches,
    targetDecisiveMatches,
    extraMatchLimit,
    progressTotalMatches: Math.min(
      maxMatches,
      targetDecisiveMatches + drawMatches,
    ),
    maxMatches,
  };
}

export function createInitialAutoBattleProgress(
  matchCount: number,
): AutoBattleProgress {
  const targetDecisiveMatches = normalizeMatchCount(matchCount);
  const extraMatchLimit = Math.floor(targetDecisiveMatches / 2);
  const maxMatches = targetDecisiveMatches + extraMatchLimit;

  return createProgress(
    targetDecisiveMatches,
    extraMatchLimit,
    maxMatches,
    0,
    0,
    0,
  );
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

export interface RunAutoBattleSeriesOptions {
  setup: BattleSetup;
  tactics: AutoBattleTactics;
  matchCount: number;
  units: UnitDefinition[];
  items: ItemDefinition[];
  skills: Record<string, SkillDefinition>;
  isCancelled?: () => boolean;
  onProgress?: (progress: AutoBattleProgress) => void;
}

export async function runAutoBattleSeries(
  options: RunAutoBattleSeriesOptions,
): Promise<AutoBattleSeriesResult | null> {
  const targetDecisiveMatches = normalizeMatchCount(options.matchCount);
  const extraMatchLimit = Math.floor(targetDecisiveMatches / 2);
  const maxMatches = targetDecisiveMatches + extraMatchLimit;

  let completedMatches = 0;
  let decisiveMatches = 0;
  let drawMatches = 0;
  let allyWins = 0;
  let enemyWins = 0;
  const allyWinLogs: string[][] = [];
  const enemyWinLogs: string[][] = [];

  const reportProgress = (): void => {
    options.onProgress?.(
      createProgress(
        targetDecisiveMatches,
        extraMatchLimit,
        maxMatches,
        completedMatches,
        decisiveMatches,
        drawMatches,
      ),
    );
  };

  const isCancelled = (): boolean => options.isCancelled?.() === true;

  reportProgress();

  await yieldToMainThread();

  if (isCancelled()) {
    return null;
  }

  while (
    decisiveMatches < targetDecisiveMatches &&
    completedMatches < maxMatches
  ) {
    const outcome = simulateAutoBattleMatch(
      options.setup,
      options.tactics,
      options.units,
      options.items,
      options.skills,
    );

    if (isCancelled()) {
      return null;
    }

    completedMatches += 1;

    if (outcome.status === "draw") {
      drawMatches += 1;
    } else {
      decisiveMatches += 1;

      if (outcome.status === "ally_win") {
        allyWins += 1;

        if (allyWinLogs.length < MAX_AUTO_BATTLE_WIN_LOGS) {
          allyWinLogs.push([...outcome.logs]);
        }
      } else {
        enemyWins += 1;

        if (enemyWinLogs.length < MAX_AUTO_BATTLE_WIN_LOGS) {
          enemyWinLogs.push([...outcome.logs]);
        }
      }
    }

    reportProgress();

    if (
      decisiveMatches >= targetDecisiveMatches ||
      completedMatches >= maxMatches
    ) {
      break;
    }

    await yieldToMainThread();

    if (isCancelled()) {
      return null;
    }
  }

  if (isCancelled()) {
    return null;
  }

  return {
    requestedDecisiveMatches: targetDecisiveMatches,
    extraMatchLimit,
    maxMatches,
    completedMatches,
    decisiveMatches,
    drawMatches,
    allyWins,
    enemyWins,
    allyWinRate:
      decisiveMatches > 0 ? (allyWins / decisiveMatches) * 100 : null,
    enemyWinRate:
      decisiveMatches > 0 ? (enemyWins / decisiveMatches) * 100 : null,
    allyWinLogs,
    enemyWinLogs,
  };
}
