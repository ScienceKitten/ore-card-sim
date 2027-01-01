<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import UnitSelectScreen from './components/UnitSelectScreen.vue'
import AutoBattleTacticsScreen from './components/AutoBattleTacticsScreen.vue'
import AutoBattleProgressScreen from './components/AutoBattleProgressScreen.vue'
import AutoBattleResultScreen from './components/AutoBattleResultScreen.vue'
import UnitPickerModal from './components/UnitPickerModal.vue'
import {
  createInitialAutoBattleProgress,
  cloneAutoBattleTactics,
  runAutoBattleSeries,
  syncAutoBattleTacticsWithSetup,
} from './game/autoBattle'
import {
  DEFAULT_AUTO_BATTLE_MATCH_COUNT,
  type AutoBattleProgress,
  type AutoBattleSeriesResult,
  type AutoBattleTactics,
} from './types/autoBattle'
import { units } from './data/units'
import { skills } from './data/skills'
import { createBattleState } from './game/createBattleState'
import { validateGameData } from './game/validateGameData'
import { getBattleUnitByInstanceId, getSpecialGaugeConsumption } from './game/battleQueries'
import {
  continueSkillWithSelectedSummon,
  continueSkillWithSelectedTarget,
  executeRandomReelSkill,
  executeSpecialSkill,
} from './game/executeSkill'
import { filterSummonCandidateUnits } from './game/summonConditions'
import {
  canActByStatus,
  getChargedAttackStatusEffect,
  getFrostbiteStatusEffect,
  getStatusEffectName,
  isConfused,
  isSkillSealedByStatus,
  isTranced,
} from './game/statusEffects'
import type { BattleState, BattleUnit } from './types/battle'
import type { BattleSetup } from './types/setup'
import {
  attributeLabels,
  genderLabels,
  positionLabels,
  speciesLabels,
  teamSideLabels,
  type Attribute,
  type UnitId,
} from './types/common'
import { formatTeamBonusDisplay } from './game/teamBonus'
import { finishActorTurn } from './game/actionLifecycle'
import { resolveStartTurnEffects } from './game/startTurnEffect.ts'
import { isPetrified } from './game/battleCapability'
import { items } from "./data/items";
import {
  getEffectiveAttack,
  getEffectiveSpeed,
  getStatusEffectValueText,
} from "./game/statChanges";
import {
  getEffectiveReel,
} from "./game/commandChange";

type Screen =
  | 'unit_select'
  | 'battle'
  | 'auto_tactics'
  | 'auto_loading'
  | 'auto_result'

const currentScreen = ref<Screen>('unit_select')
const battleSetup = ref<BattleSetup | null>(null)
const battleState = ref<BattleState | null>(null)
const autoBattleTactics = ref<AutoBattleTactics | null>(null)
const autoBattleMatchCount = ref(DEFAULT_AUTO_BATTLE_MATCH_COUNT)
const autoBattleProgress = ref<AutoBattleProgress | null>(null)
const autoBattleResult = ref<AutoBattleSeriesResult | null>(null)
const validationErrors = validateGameData(units, skills)
const summonSelectionUnitId = ref<UnitId | null>(null)
const summonPickerAttribute = ref<Attribute | null>(null)
const isSummonUnitPickerOpen = ref(false)
const unitAttributeTextColors: Partial<Record<Attribute, string>> = {
  fire: '#f87171',
  wind: '#4ade80',
  water: '#67e8f9',
  earth: '#fbbf24',
}
let activeAutoBattleRunId = 0


let resolvingStartTurnEffects = false

watch(
  () => [
    currentScreen.value,
    battleState.value?.activeUnitInstanceId,
    battleState.value?.pendingTargetSelection,
    battleState.value?.pendingSummonSelection,
    battleState.value?.turn,
  ],
  () => {
    if (!battleState.value) return
    if (currentScreen.value !== 'battle') return
    if (resolvingStartTurnEffects) return

    resolvingStartTurnEffects = true

    try {
      resolveStartTurnEffects(battleState.value, skills)
    } finally {
      resolvingStartTurnEffects = false
    }
  },
  {
    immediate: true,
    flush: 'post',
  },
)

const highlightedRoll = ref<{
  actorInstanceId: string
  reelIndex: number
  slotIndex: number
  skillId: string
} | null>(null)

const selectableTargetUnits = computed<BattleUnit[]>(() => {
  if (!battleState.value?.pendingTargetSelection) return []

  return battleState.value.pendingTargetSelection.selectableTargetInstanceIds
    .map((instanceId) => getBattleUnitByInstanceId(battleState.value!, instanceId))
    .filter((unit): unit is BattleUnit => unit !== null)
})

watch(
  () => battleState.value?.pendingSummonSelection,
  (pending) => {
    summonSelectionUnitId.value = null
    summonPickerAttribute.value = null
    isSummonUnitPickerOpen.value = false

    if (!pending) {
      return
    }
  },
  { immediate: true },
)

const summonSelectableUnits = computed(() => {
  const pending = battleState.value?.pendingSummonSelection

  if (!pending) {
    return []
  }

  return filterSummonCandidateUnits(units, pending.conditions)
})

const summonSelectionUnitName = computed<string>(() => {
  if (summonSelectionUnitId.value === null) {
    return '選択なし'
  }

  const selected = units.find((unit) => {
    return unit.id === summonSelectionUnitId.value
  })

  return selected?.name ?? '選択なし'
})

const summonConditionSummary = computed<string>(() => {
  const pending = battleState.value?.pendingSummonSelection

  if (!pending) {
    return ''
  }

  const conditions = pending.conditions
  const parts: string[] = []

  if (conditions.species && conditions.species.length > 0) {
    parts.push(
      `種族: ${conditions.species
        .map((species) => speciesLabels[species])
        .join('・')}`,
    )
  }

  if (conditions.rank !== undefined) {
    parts.push(`ランク: ${conditions.rank}以下`)
  }

  if (conditions.genders && conditions.genders.length > 0) {
    parts.push(
      `性別: ${conditions.genders
        .map((gender) => genderLabels[gender])
        .join('・')}`,
    )
  }

  if (conditions.attributes && conditions.attributes.length > 0) {
    parts.push(
      `属性: ${conditions.attributes
        .map((attribute) => attributeLabels[attribute])
        .join('・')}`,
    )
  }

  return parts.length > 0 ? parts.join(' / ') : '条件なし'
})

const activeUnit = computed<BattleUnit | null>(() => {
  if (!battleState.value?.activeUnitInstanceId) return null

  return getBattleUnitByInstanceId(
    battleState.value,
    battleState.value.activeUnitInstanceId,
  )
})

const activeUnitCanAct = computed(() => {
  if (!activeUnit.value) return false
  if (isPetrified(activeUnit.value)) return false

  // 麻痺など、ユニット自体が行動不能な状態異常を先に見る
  if (!canActByStatus(activeUnit.value)) {
    return false
  }

  const chargedStatus = getChargedAttackStatusEffect(activeUnit.value)

  // チャージ攻撃状態でなければ通常行動可能
  if (!chargedStatus) {
    return true
  }

  const canMoveWhileCharge =
    chargedStatus.params.canMoveWhileCharge ?? false

  // 残り2T以上で、チャージ中に動けない設定ならボタン操作不可
  if (chargedStatus.remainingTurns > 1 && !canMoveWhileCharge) {
    return false
  }

  // 残り1T以下なら、チャージ攻撃が自動発動する予定なのでボタン操作不可
  if (chargedStatus.remainingTurns <= 1) {
    return false
  }

  // canMoveWhileCharge が true かつ残り2T以上なら通常行動可能
  return true
})

const activeUnitSpecialSkill = computed(() => {
  if (!activeUnit.value) return null

  return skills[activeUnit.value.definition.specialSkillId] ?? null
})

const canUseSpecialSkill = computed(() => {
  if (!battleState.value) return false
  if (!activeUnit.value) return false
  if (!activeUnitCanAct.value) return false

  /**
   * 混乱中は必殺技ボタンから
   * 任意に必殺技を選択できない。
   */
  if (
    isConfused(activeUnit.value) ||
    isTranced(activeUnit.value)
  ) {
    return false;
  }
  if (battleState.value.result.status !== 'in_progress') return false
  if (battleState.value.pendingTargetSelection) return false
  if (battleState.value.pendingSummonSelection) return false

  const team = activeUnit.value.side === 'ally'
    ? battleState.value.allyTeam
    : battleState.value.enemyTeam

  return team.specialGauge >= 10
})

const reelDisplayUnit = computed<BattleUnit | null>(() => {
  if (!battleState.value) return null

  if (highlightedRoll.value) {
    return getBattleUnitByInstanceId(
      battleState.value,
      highlightedRoll.value.actorInstanceId,
    )
  }

  return activeUnit.value
})

const reelDisplayReelIndex = computed(() => {
  if (!reelDisplayUnit.value) return 0

  if (highlightedRoll.value) {
    return highlightedRoll.value.reelIndex
  }

  return reelDisplayUnit.value.currentReelIndex
})

const reelDisplaySkills =
  computed(() => {
    if (!reelDisplayUnit.value) {
      return [];
    }

    const reel = getEffectiveReel(
      reelDisplayUnit.value,
      reelDisplayReelIndex.value,
    );

    if (!reel) {
      return [];
    }

    const frostbite = getFrostbiteStatusEffect(reelDisplayUnit.value,);

    return reel.map(
      (skillId, index) => {
        const skill =
          skills[skillId];

        const isSealed = skill
          ? isSkillSealedByStatus(
            reelDisplayUnit.value!,
            skill,
          )
          : false;

        const isFrozen = frostbite?.params.freezingReelNums.includes(index) ?? false;

        return {
          slotIndex: index,
          slotNumber: index + 1,
          skillId,
          skillName:
            skill?.name ??
            "未定義",
          category:
            skill?.category ??
            "none",
          isSealed,
          isFrozen,
        };
      },
    );
  });


const activeUnitSpecialGaugeConsumption =
  computed(() => {
    if (!activeUnit.value) {
      return 10;
    }

    return getSpecialGaugeConsumption(
      activeUnit.value,
    );
  });

const activeUnitIsConfused =
  computed(() => {
    if (!activeUnit.value) {
      return false;
    }

    return isConfused(
      activeUnit.value,
    );
  });

const activeUnitIsTranced =
  computed(() => {
    if (!activeUnit.value) {
      return false;
    }

    return isTranced(
      activeUnit.value,
    );
  });


function cloneBattleSetup(
  setup: BattleSetup,
): BattleSetup {
  return {
    ally: {
      leader: setup.ally.leader,
      left: setup.ally.left,
      right: setup.ally.right,
      items: {
        ...setup.ally.items,
      },
    },
    enemy: {
      leader: setup.enemy.leader,
      left: setup.enemy.left,
      right: setup.enemy.right,
      items: {
        ...setup.enemy.items,
      },
    },
    reelProbabilityBiasEnabled:
      setup.reelProbabilityBiasEnabled,
  }
}

function handleStartBattle(
  setup: BattleSetup,
) {
  battleSetup.value = cloneBattleSetup(setup)

  battleState.value =
    createBattleState(
      battleSetup.value,
      units,
      items,
    );

  highlightedRoll.value = null;
  currentScreen.value = "battle";
}

function handleStartAutoBattle(setup: BattleSetup) {
  const clonedSetup = cloneBattleSetup(setup)

  battleSetup.value = clonedSetup
  autoBattleTactics.value = syncAutoBattleTacticsWithSetup(
    autoBattleTactics.value,
    clonedSetup,
    units,
  )
  autoBattleProgress.value = null
  autoBattleResult.value = null
  currentScreen.value = 'auto_tactics'
}

function handleAutoBattleTacticsUpdate(tactics: AutoBattleTactics) {
  autoBattleTactics.value = tactics
}

function handleAutoBattleMatchCountUpdate(matchCount: number) {
  autoBattleMatchCount.value = matchCount
}

async function handleStartAutoBattleSeries(matchCount: number) {
  const setup = battleSetup.value
  const tactics = autoBattleTactics.value

  if (!setup || !tactics) {
    return
  }

  activeAutoBattleRunId += 1
  const runId = activeAutoBattleRunId
  const setupSnapshot = cloneBattleSetup(setup)
  const tacticsSnapshot = cloneAutoBattleTactics(tactics)

  autoBattleMatchCount.value = matchCount
  autoBattleProgress.value = createInitialAutoBattleProgress(matchCount)
  autoBattleResult.value = null
  currentScreen.value = 'auto_loading'

  const result = await runAutoBattleSeries({
    setup: setupSnapshot,
    tactics: tacticsSnapshot,
    matchCount,
    units,
    items,
    skills,
    isCancelled: () => {
      return runId !== activeAutoBattleRunId
    },
    onProgress: (progress) => {
      if (runId !== activeAutoBattleRunId) {
        return
      }

      autoBattleProgress.value = progress
    },
  })

  if (runId !== activeAutoBattleRunId) {
    return
  }

  if (!result) {
    autoBattleProgress.value = null
    currentScreen.value = 'auto_tactics'
    return
  }

  autoBattleProgress.value = null
  autoBattleResult.value = result
  currentScreen.value = 'auto_result'
}

function cancelAutoBattleRun() {
  activeAutoBattleRunId += 1
  autoBattleProgress.value = null
  currentScreen.value = 'auto_tactics'
}

function backToUnitSelect() {
  currentScreen.value = 'unit_select'
  battleState.value = null
  highlightedRoll.value = null
}

function backToUnitSelectFromAutoBattle() {
  currentScreen.value = 'unit_select'
  autoBattleProgress.value = null
  autoBattleResult.value = null
}

function backToAutoBattleTactics() {
  autoBattleResult.value = null
  autoBattleProgress.value = null
  currentScreen.value = 'auto_tactics'
}

function useRandomSkill() {
  if (!battleState.value) return
  if (battleState.value.pendingTargetSelection) return
  if (battleState.value.pendingSummonSelection) return
  if (!activeUnitCanAct.value) return

  executeRandomReelSkill(battleState.value, skills)

  if (battleState.value.lastRolledReelSlot) {
    highlightedRoll.value = { ...battleState.value.lastRolledReelSlot }

    window.setTimeout(() => {
      highlightedRoll.value = null
    }, 900)
  }
}

function useSpecialSkill() {
  if (!battleState.value) {
    return;
  }

  if (!canUseSpecialSkill.value) {
    return;
  }

  executeSpecialSkill(
    battleState.value,
    skills,
  );

  highlightedRoll.value = null;
}

function selectTarget(instanceId: string) {
  if (!battleState.value) return

  continueSkillWithSelectedTarget(battleState.value, instanceId, skills)
}

function openSummonUnitPicker() {
  if (!battleState.value?.pendingSummonSelection) return

  summonPickerAttribute.value = null
  isSummonUnitPickerOpen.value = true
}

function closeSummonUnitPicker() {
  isSummonUnitPickerOpen.value = false
}

function handleSummonUnitSelected(unitId: UnitId) {
  summonSelectionUnitId.value = unitId
  isSummonUnitPickerOpen.value = false
}

function handleSummonNoneSelected() {
  summonSelectionUnitId.value = null
  isSummonUnitPickerOpen.value = false
}

function confirmSummonSelection() {
  if (!battleState.value?.pendingSummonSelection) return

  isSummonUnitPickerOpen.value = false
  continueSkillWithSelectedSummon(
    battleState.value,
    summonSelectionUnitId.value,
  )
}

function testCompleteAction() {
  if (!battleState.value) return
  if (!battleState.value.activeUnitInstanceId) return
  if (battleState.value.result.status !== 'in_progress') return
  if (battleState.value.pendingTargetSelection) return
  if (battleState.value.pendingSummonSelection) return
  if (!activeUnitCanAct.value) return

  const actedUnitId = battleState.value.activeUnitInstanceId

  battleState.value.logs.unshift(`${actedUnitId} は行動を完了した。`)

  finishActorTurn(battleState.value, actedUnitId)
}

function isHighlightedReelSlot(slotIndex: number): boolean {
  if (!highlightedRoll.value) return false
  if (!reelDisplayUnit.value) return false

  return (
    highlightedRoll.value.actorInstanceId === reelDisplayUnit.value.instanceId &&
    highlightedRoll.value.reelIndex === reelDisplayReelIndex.value &&
    highlightedRoll.value.slotIndex === slotIndex
  )
}

function hasActed(unitInstanceId: string): boolean {
  if (!battleState.value) return false

  return battleState.value.actedUnitInstanceIds.includes(unitInstanceId)
}

function getReelSkillClass(
  reelSkill: {
    slotIndex: number
    isSealed: boolean
    isFrozen: boolean
  },
): string {
  /**
   * 抽選された枠の一時ハイライト。
   */
  if (isHighlightedReelSlot(reelSkill.slotIndex,)) {
    return "scale-105 border-yellow-300 bg-yellow-400 text-slate-950 shadow-lg shadow-yellow-500/30";
  }

  /**
   * 凍傷は封印表示より優先する。
   */
  if (reelSkill.isFrozen) {
    return "border-cyan-300 bg-cyan-950 text-cyan-100 ring-2 ring-cyan-400 shadow-md shadow-cyan-500/20";
  }

  if (reelSkill.isSealed) {
    return "border-red-500 bg-red-950 text-red-200 ring-1 ring-red-500";
  }

  return "border-slate-700 bg-slate-900 text-slate-100";
}


function restartBattleWithSameTeams() {
  if (!battleSetup.value) return

  battleState.value = createBattleState(battleSetup.value, units, items)
  highlightedRoll.value = null
  currentScreen.value = 'battle'
}

function getSkillName(
  sourceId: string,
): string {
  const skill = skills[sourceId];

  if (skill) {
    return skill.name;
  }

  const itemPrefix = "item:";

  if (
    sourceId.startsWith(
      itemPrefix,
    )
  ) {
    const itemId =
      sourceId.slice(
        itemPrefix.length,
      );

    const item =
      items.find((candidate) => {
        return (
          candidate.id === itemId
        );
      });

    return (
      item?.name ??
      sourceId
    );
  }

  return sourceId;
}

import type {
  StatusEffectCategory,
  StatusEffectId,
} from "./types/statusEffect";

/**
 * 状態異常の分類に対応する表示色を返す。
 */
function getStatusEffectColorClass(
  category?: StatusEffectCategory,
  statusEffectId?: StatusEffectId,
): string {
  if (statusEffectId === "petrification") {
    return "border border-slate-400 bg-slate-600 text-slate-100";
  }

  switch (category) {
    case "harmful":
      return "border border-red-700 bg-red-950 text-red-200";

    case "benefit":
      return "border border-green-700 bg-green-950 text-green-200";

    default:
      return "border border-purple-700 bg-purple-950 text-purple-200";
  }
}

</script>

<template>
  <UnitSelectScreen v-if="currentScreen === 'unit_select'" :units="units" :items="items" :initial-setup="battleSetup"
    :validation-errors="validationErrors" @start-battle="handleStartBattle"
    @start-auto-battle="handleStartAutoBattle" />

  <AutoBattleTacticsScreen
    v-else-if="currentScreen === 'auto_tactics' && battleSetup && autoBattleTactics"
    :setup="battleSetup"
    :tactics="autoBattleTactics"
    :units="units"
    :skills="skills"
    :match-count="autoBattleMatchCount"
    @update:tactics="handleAutoBattleTacticsUpdate"
    @update:matchCount="handleAutoBattleMatchCountUpdate"
    @start="handleStartAutoBattleSeries"
    @back="backToUnitSelectFromAutoBattle"
  />

  <AutoBattleProgressScreen
    v-else-if="currentScreen === 'auto_loading' && autoBattleProgress"
    :progress="autoBattleProgress"
    @cancel="cancelAutoBattleRun"
  />

  <AutoBattleResultScreen
    v-else-if="currentScreen === 'auto_result' && autoBattleResult"
    :result="autoBattleResult"
    @back="backToAutoBattleTactics"
  />

  <template v-else>
  <main class="min-h-screen bg-slate-950 p-2 text-white sm:p-6">
    <div class="mx-auto max-w-6xl">
      <header class="mb-3 sm:mb-6">
        <h1 class="text-xl font-bold text-red-400 sm:text-3xl">
          戦闘画面
        </h1>

        <p class="mt-1 text-[10px] text-slate-300 sm:mt-2 sm:text-base">
          選択されたユニットから戦闘状態を作成しました。
        </p>
      </header>


      <section v-if="battleState" class="grid grid-cols-2 gap-1.5 sm:gap-6">
        <div class="col-span-2 grid grid-cols-2 grid-rows-[auto_auto_auto] gap-x-1.5 gap-y-0 sm:gap-x-6">

        <!-- チームA -->
        <div class="row-span-3 grid grid-rows-subgrid gap-y-0 rounded-2xl border border-blue-800 bg-slate-900 p-2 sm:p-5">
          <div class="mb-2 flex flex-wrap items-center justify-between gap-1 sm:mb-4 sm:gap-4">
            <h2 class="text-sm font-bold text-blue-300 sm:text-2xl">
              {{ teamSideLabels.ally }}
            </h2>

            <div class="rounded-lg bg-blue-950 px-1 py-0.5 text-[9px] leading-tight text-blue-200 sm:px-3 sm:py-1 sm:text-sm">
              必殺技ゲージ: {{ battleState.allyTeam.specialGauge }} / 10
            </div>
          </div>

          <div>
            <div v-if="battleState.allyTeam.teamBonuses?.length > 0"
              class="mb-2 rounded-xl border border-blue-700 bg-blue-950 p-1.5 text-[9px] sm:mb-4 sm:p-3 sm:text-sm text-blue-100">
              <p class="font-bold">
                発動中のチームボーナス
              </p>

              <ul class="mt-0.5 list-disc pl-3 sm:mt-1 sm:pl-5">
                <li v-for="bonus in battleState.allyTeam.teamBonuses" :key="`${bonus.kind}-${bonus.key}`">
                  {{ formatTeamBonusDisplay(bonus) }}
                </li>
              </ul>
            </div>
          </div>

          <div class="space-y-1.5 sm:space-y-3">
            <div v-for="unit in battleState.allyTeam.units" :key="unit.instanceId"
              class="rounded-xl border border-slate-700 p-1.5 sm:p-4" :class="{
                'border-yellow-400 ring-2 ring-yellow-400':
                  unit.instanceId === battleState.activeUnitInstanceId,
                'bg-slate-700':
                  isPetrified(unit),
                'bg-slate-950':
                  !isPetrified(unit),
                'opacity-50':
                  unit.currentHp <= 0,
              }">
              <div class="flex items-start justify-between gap-1 sm:gap-4">
                <div>
                  <div class="flex flex-wrap items-center gap-1 sm:gap-2">
                    <h3 class="text-xs leading-tight font-bold sm:text-lg">
                      {{ unit.definition.name }}
                    </h3>

                    <span v-if="hasActed(unit.instanceId)"
                      class="rounded bg-slate-700 px-1 py-0 text-[8px] font-bold text-slate-300 sm:px-2 sm:py-0.5 sm:text-xs">
                      行動済み
                    </span>
                  </div>

                  <div v-if="unit.statusEffects.length > 0" class="mt-1 flex flex-wrap gap-1 sm:mt-2 sm:gap-2">
                    <span v-for="(statusEffect, statusIndex) in unit.statusEffects"
                      :key="`${statusEffect.id}-${statusEffect.sourceSkillId}-${statusIndex}`"
                      class="rounded-full px-1 py-0 text-[8px] font-bold sm:px-2 sm:py-0.5 sm:text-xs"
                      :class="getStatusEffectColorClass(statusEffect.category, statusEffect.id)">
                      {{ getStatusEffectName(statusEffect.id)
                      }}{{ getStatusEffectValueText(statusEffect)
                      }}-{{ getSkillName(statusEffect.sourceSkillId) }}（{{
                        statusEffect.remainingTurns
                      }}T）
                    </span>
                  </div>
                </div>

                <span v-if="unit.instanceId === battleState.activeUnitInstanceId"
                  class="rounded bg-yellow-500 px-1 py-0.5 text-[8px] font-bold text-slate-950 sm:px-2 sm:py-1 sm:text-xs">
                  行動中
                </span>
              </div>

              <div class="mt-1.5 space-y-0.5 text-[10px] leading-tight text-slate-300 sm:mt-3 sm:space-y-1 sm:text-base">
                <p>
                  配置: {{ positionLabels[unit.position] }}
                </p>

                <p>
                  HP: {{ unit.currentHp }} / {{ unit.maxHp }}
                </p>

                <p>
                  攻撃: {{ getEffectiveAttack(unit) }}
                  <span v-if="getEffectiveAttack(unit) !== unit.attack" class="text-[8px] text-slate-500 sm:text-xs">
                    （基準 {{ unit.attack }}）
                  </span>
                  /
                  素早さ: {{ getEffectiveSpeed(unit) }}
                  <span v-if="getEffectiveSpeed(unit) !== unit.speed" class="text-[8px] text-slate-500 sm:text-xs">
                    （基準 {{ unit.speed }}）
                  </span>
                </p>

                <p class="text-slate-400">
                  属性: {{ attributeLabels[unit.definition.attribute] }} /
                  種族: {{ speciesLabels[unit.definition.species] }} /
                  性別: {{ genderLabels[unit.definition.gender] }}
                </p>

                <p class="text-slate-500">
                  現在リール: {{ unit.currentReelIndex + 1 }}
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- チームB -->
        <div class="row-span-3 grid grid-rows-subgrid gap-y-0 rounded-2xl border border-red-800 bg-slate-900 p-2 sm:p-5">
          <div class="mb-2 flex flex-wrap items-center justify-between gap-1 sm:mb-4 sm:gap-4">
            <h2 class="text-sm font-bold text-red-300 sm:text-2xl">
              {{ teamSideLabels.enemy }}
            </h2>

            <div class="rounded-lg bg-red-950 px-1 py-0.5 text-[9px] leading-tight text-red-200 sm:px-3 sm:py-1 sm:text-sm">
              必殺技ゲージ: {{ battleState.enemyTeam.specialGauge }} / 10
            </div>
          </div>

          <div>
            <div v-if="battleState.enemyTeam.teamBonuses?.length > 0"
              class="mb-2 rounded-xl border border-red-700 bg-red-950 p-1.5 text-[9px] sm:mb-4 sm:p-3 sm:text-sm text-red-100">
              <p class="font-bold">
                発動中のチームボーナス
              </p>

              <ul class="mt-0.5 list-disc pl-3 sm:mt-1 sm:pl-5">
                <li v-for="bonus in battleState.enemyTeam.teamBonuses" :key="`${bonus.kind}-${bonus.key}`">
                  {{ formatTeamBonusDisplay(bonus) }}
                </li>
              </ul>
            </div>
          </div>

          <div class="space-y-1.5 sm:space-y-3">
            <div v-for="unit in battleState.enemyTeam.units" :key="unit.instanceId"
              class="rounded-xl border border-slate-700 p-1.5 sm:p-4" :class="{
                'border-yellow-400 ring-2 ring-yellow-400':
                  unit.instanceId === battleState.activeUnitInstanceId,
                'bg-slate-700':
                  isPetrified(unit),
                'bg-slate-950':
                  !isPetrified(unit),
                'opacity-50':
                  unit.currentHp <= 0,
              }">
              <div class="flex items-start justify-between gap-1 sm:gap-4">
                <div>
                  <div class="flex flex-wrap items-center gap-1 sm:gap-2">
                    <h3 class="text-xs leading-tight font-bold sm:text-lg">
                      {{ unit.definition.name }}
                    </h3>

                    <span v-if="hasActed(unit.instanceId)"
                      class="rounded bg-slate-700 px-1 py-0 text-[8px] font-bold text-slate-300 sm:px-2 sm:py-0.5 sm:text-xs">
                      行動済み
                    </span>
                  </div>

                  <div v-if="unit.statusEffects.length > 0" class="mt-1 flex flex-wrap gap-1 sm:mt-2 sm:gap-2">
                    <span v-for="(statusEffect, statusIndex) in unit.statusEffects"
                      :key="`${statusEffect.id}-${statusEffect.sourceSkillId}-${statusIndex}`"
                      class="rounded-full px-1 py-0 text-[8px] font-bold sm:px-2 sm:py-0.5 sm:text-xs"
                      :class="getStatusEffectColorClass(statusEffect.category, statusEffect.id)">
                      {{ getStatusEffectName(statusEffect.id)
                      }}{{ getStatusEffectValueText(statusEffect)
                      }}-{{ getSkillName(statusEffect.sourceSkillId) }}（{{
                        statusEffect.remainingTurns
                      }}T）
                    </span>
                  </div>
                </div>

                <span v-if="unit.instanceId === battleState.activeUnitInstanceId"
                  class="rounded bg-yellow-500 px-1 py-0.5 text-[8px] font-bold text-slate-950 sm:px-2 sm:py-1 sm:text-xs">
                  行動中
                </span>
              </div>

              <div class="mt-1.5 space-y-0.5 text-[10px] leading-tight text-slate-300 sm:mt-3 sm:space-y-1 sm:text-base">
                <p>
                  配置: {{ positionLabels[unit.position] }}
                </p>

                <p>
                  HP: {{ unit.currentHp }} / {{ unit.maxHp }}
                </p>

                <p>
                  攻撃: {{ getEffectiveAttack(unit) }}
                  <span v-if="getEffectiveAttack(unit) !== unit.attack" class="text-[8px] text-slate-500 sm:text-xs">
                    （基準 {{ unit.attack }}）
                  </span>
                  /
                  素早さ: {{ getEffectiveSpeed(unit) }}
                  <span v-if="getEffectiveSpeed(unit) !== unit.speed" class="text-[8px] text-slate-500 sm:text-xs">
                    （基準 {{ unit.speed }}）
                  </span>
                </p>

                <p class="text-slate-400">
                  属性: {{ attributeLabels[unit.definition.attribute] }} /
                  種族: {{ speciesLabels[unit.definition.species] }} /
                  性別: {{ genderLabels[unit.definition.gender] }}
                </p>

                <p class="text-slate-500">
                  現在リール: {{ unit.currentReelIndex + 1 }}
                </p>
              </div>
            </div>
          </div>
        </div>
        </div>

        <!-- ターン情報 -->
        <section class="col-span-2 rounded-2xl border border-slate-700 bg-slate-900 p-2 sm:p-5">
          <h2 class="mb-1.5 text-sm font-bold sm:mb-3 sm:text-xl">
            ターン情報
          </h2>

          <p class="text-[10px] text-slate-300 sm:text-base">
            現在ターン: {{ battleState.turn }}
          </p>

          <p class="mt-1 text-[10px] text-slate-300 sm:mt-2 sm:text-base">
            現在の行動ユニット:
            <span class="font-bold text-yellow-300">
              {{ activeUnit?.definition.name ?? 'なし' }}
            </span>
          </p>

          <p v-if="activeUnit" class="mt-1 text-[10px] text-slate-300 sm:mt-2 sm:text-base">
            必殺技:
            <span class="font-bold text-purple-300">
              {{ activeUnitSpecialSkill?.name ?? '未定義' }}
            </span>

            <span class="ml-1 text-[8px] text-slate-400 sm:ml-2 sm:text-sm">
              消費 {{ activeUnitSpecialGaugeConsumption }}
            </span>

          </p>

          <p v-if="activeUnit && !activeUnitCanAct"
            class="mt-2 rounded-xl border border-purple-600 bg-purple-950 p-1.5 text-[10px] font-bold text-purple-100 sm:mt-3 sm:p-3 sm:text-base">
            {{ activeUnit.definition.name }} は状態異常により行動できません。
          </p>

          <!-- 現在リール表示 -->
          <div v-if="reelDisplayUnit" class="mt-2 rounded-xl border border-slate-700 bg-slate-950 p-1.5 sm:mt-6 sm:p-4">
            <div class="mb-1.5 flex flex-wrap items-center justify-between gap-1 sm:mb-3 sm:gap-3">
              <div>
                <div class="flex flex-wrap items-center gap-1 sm:gap-3">
                  <h3 class="text-xs font-bold text-slate-100 sm:text-lg">
                    現在の技リール
                  </h3>

                  <span v-if="battleState.reelProbabilityBiasEnabled"
                    class="rounded-full border border-cyan-700 bg-cyan-950 px-1 py-0.5 text-[8px] font-bold text-cyan-200 sm:px-3 sm:py-1 sm:text-xs">
                    リール確率の偏りが反映されています。
                  </span>
                </div>

                <p class="mt-0.5 text-[9px] text-slate-400 sm:mt-1 sm:text-sm">
                  {{ reelDisplayUnit.definition.name }} /
                  {{ reelDisplayReelIndex + 1 }} 番目のリール
                </p>
              </div>

              <div v-if="highlightedRoll" class="rounded-lg bg-yellow-500 px-1.5 py-0.5 text-[9px] font-bold text-slate-950 sm:px-3 sm:py-1 sm:text-sm">
                技が選ばれました
              </div>
            </div>


            <div class="overflow-x-auto">
              <div class="grid min-w-120 grid-cols-6 gap-1 sm:min-w-180 sm:gap-3">
                <div v-for="reelSkill in reelDisplaySkills" :key="`${reelSkill.slotNumber}-${reelSkill.skillId}`"
                  class="relative flex min-h-12 items-center justify-center rounded-xl border p-1 text-center text-[9px] font-bold transition-all duration-300 sm:min-h-20 sm:p-3 sm:text-sm"
                  :class="getReelSkillClass(reelSkill)">
                  {{ reelSkill.skillName }}

                  <span v-if="reelSkill.isSealed"
                    class="absolute right-1 top-1 rounded bg-red-600 px-1 py-0.5 text-[8px] font-bold text-white sm:px-1.5 sm:text-[10px]">
                    封印
                  </span>
                </div>
              </div>
            </div>

          </div>

          <!-- 対象選択UI -->
          <div v-if="battleState.pendingTargetSelection"
            class="mt-2 rounded-xl border border-yellow-500 bg-yellow-950 p-1.5 sm:mt-6 sm:p-4">
            <h3 class="text-xs font-bold text-yellow-200 sm:text-lg">
              対象を選択してください
            </h3>

            <p class="mt-0.5 text-[9px] text-yellow-100 sm:mt-1 sm:text-sm">
              使用技: {{ battleState.pendingTargetSelection.skill.name }}
            </p>

            <div class="mt-1.5 flex flex-wrap gap-1 sm:mt-4 sm:gap-3">
              <button v-for="target in selectableTargetUnits" :key="target.instanceId"
                class="rounded-xl bg-yellow-500 px-1.5 py-1 text-[9px] font-bold text-slate-950 hover:bg-yellow-400 sm:px-4 sm:py-3 sm:text-base"
                @click="selectTarget(target.instanceId)">
                {{ target.definition.name }}
                <span class="ml-1 text-[8px] sm:text-xs">
                  HP {{ target.currentHp }} / {{ target.maxHp }}
                </span>
              </button>
            </div>
          </div>

          <!-- 召喚選択UI -->
          <div v-if="battleState.pendingSummonSelection"
            class="mt-2 rounded-xl border border-cyan-500 bg-cyan-950 p-1.5 sm:mt-6 sm:p-4">
            <h3 class="text-xs font-bold text-cyan-200 sm:text-lg">
              召喚するユニットを選択してください
            </h3>

            <p class="mt-0.5 text-[9px] text-cyan-100 sm:mt-1 sm:text-sm">
              使用技: {{ battleState.pendingSummonSelection.skillName }}
            </p>

            <p class="mt-0.5 text-[9px] text-cyan-100 sm:mt-1 sm:text-sm">
              条件: {{ summonConditionSummary }}
            </p>

            <p class="mt-1 text-[10px] font-bold text-cyan-50 sm:mt-2 sm:text-base">
              選択中: {{ summonSelectionUnitName }}
            </p>

            <div class="mt-1.5 flex flex-wrap gap-1 sm:mt-4 sm:gap-3">
              <button type="button"
                class="rounded-xl border border-cyan-400 bg-cyan-900 px-2 py-1 text-[10px] font-bold text-cyan-50 hover:bg-cyan-800 sm:px-4 sm:py-3 sm:text-base"
                @click="openSummonUnitPicker">
                ユニットを選択
              </button>

              <button type="button"
                class="rounded-xl bg-cyan-500 px-2 py-1 text-[10px] font-bold text-slate-950 hover:bg-cyan-400 sm:px-4 sm:py-3 sm:text-base"
                @click="confirmSummonSelection">
                決定
              </button>
            </div>

            <p v-if="summonSelectableUnits.length === 0"
              class="mt-1 text-[9px] text-cyan-200 sm:mt-2 sm:text-sm">
              条件に合うユニットがいません。「選択なし」で決定できます。
            </p>
          </div>

          <!-- 操作ボタン -->
          <div class="mt-2 flex flex-wrap gap-1.5 sm:mt-6 sm:gap-3">
            <button v-if="battleState.result.status === 'in_progress'"
              class="rounded-xl bg-blue-600 px-2 py-1.5 text-[10px] font-bold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-600 sm:px-5 sm:py-3 sm:text-base"
              :disabled="!!battleState.pendingTargetSelection || !!battleState.pendingSummonSelection || !activeUnitCanAct" @click="useRandomSkill">
              技を使う
            </button>

            <button v-if="battleState.result.status === 'in_progress'"
              class="rounded-xl bg-purple-600 px-2 py-1.5 text-[10px] font-bold text-white hover:bg-purple-500 disabled:cursor-not-allowed disabled:bg-slate-600 sm:px-5 sm:py-3 sm:text-base"
              :disabled="!canUseSpecialSkill" @click="useSpecialSkill">
              必殺技を使う
            </button>

            <button v-if="battleState.result.status === 'in_progress'"
              class="rounded-xl bg-yellow-500 px-2 py-1.5 text-[10px] font-bold text-slate-950 hover:bg-yellow-400 disabled:cursor-not-allowed disabled:bg-slate-600 sm:px-5 sm:py-3 sm:text-base"
              :disabled="!!battleState.pendingTargetSelection || !!battleState.pendingSummonSelection || !activeUnitCanAct" @click="testCompleteAction">
              仮に行動完了
            </button>
          </div>
          <p v-if="activeUnitIsConfused" class="mt-1 text-[9px] font-bold text-purple-300 sm:mt-2 sm:text-sm">
            混乱中は必殺技を選択できません。
            技を使うと必殺技が暴発することがあります。
          </p>
          <p v-if="activeUnitIsTranced" class="mt-1 text-[9px] font-bold text-fuchsia-300 sm:mt-2 sm:text-sm">
            トランス中は必殺技を選択できません。
            技の対象は一部ランダムになります。
          </p>

          <div v-if="battleState.result.status !== 'in_progress'"
            class="mt-2 rounded-xl border border-green-600 bg-green-950 p-1.5 sm:mt-6 sm:p-4">
            <p v-if="battleState.result.status === 'ally_win'" class="text-xs font-bold text-green-200 sm:text-base">
              {{ teamSideLabels.ally }}の勝利！
            </p>

            <p v-else-if="battleState.result.status === 'enemy_win'" class="text-xs font-bold text-green-200 sm:text-base">
              {{ teamSideLabels.enemy }}の勝利！
            </p>

            <p v-else class="text-xs font-bold text-green-200 sm:text-base">
              引き分け！
            </p>

            <div class="mt-1.5 flex flex-wrap gap-1.5 sm:mt-4 sm:gap-3">
              <button class="rounded-xl bg-green-600 px-2 py-1.5 text-[10px] font-bold text-white hover:bg-green-500 sm:px-5 sm:py-3 sm:text-base"
                @click="restartBattleWithSameTeams">
                同じチームで再度バトル開始
              </button>

              <button class="rounded-xl bg-slate-700 px-2 py-1.5 text-[10px] font-bold text-white hover:bg-slate-600 sm:px-5 sm:py-3 sm:text-base"
                @click="backToUnitSelect">
                ユニット選択画面に戻る
              </button>
            </div>
          </div>
        </section>

        <!-- 戦闘ログ -->
        <section class="col-span-2 rounded-2xl border border-slate-700 bg-slate-900 p-2 sm:p-5">
          <div class="mb-1.5 flex items-center justify-between gap-1 sm:mb-3 sm:gap-3">
            <h2 class="text-sm font-bold text-slate-100 sm:text-xl">
              戦闘ログ
            </h2>

            <span class="rounded bg-slate-800 px-1 py-0.5 text-[8px] font-bold text-slate-400 sm:px-2 sm:py-1 sm:text-xs">
              {{ battleState.logs.length }} 件
            </span>
          </div>

          <div class="max-h-60 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-1.5 sm:max-h-80 sm:p-4">
            <ul class="space-y-0.5 text-[9px] leading-tight text-slate-300 sm:space-y-1 sm:text-base">
              <li v-for="(log, index) in battleState.logs" :key="`${index}-${log}`" class="leading-tight sm:leading-relaxed">
                {{ log }}
              </li>
            </ul>
          </div>
        </section>
      </section>

      <button v-if="battleState?.result.status === 'in_progress'"
        class="mt-2 rounded-xl bg-slate-700 px-2 py-1.5 text-[10px] font-bold hover:bg-slate-600 sm:mt-6 sm:px-5 sm:py-3 sm:text-base" @click="backToUnitSelect">
        ユニット選択に戻る
      </button>
    </div>
  </main>

  <UnitPickerModal
    v-if="isSummonUnitPickerOpen && battleState?.pendingSummonSelection"
    :units="summonSelectableUnits"
    :selected-unit-id="summonSelectionUnitId"
    title="召喚するユニットを選択"
    :attribute-colors="unitAttributeTextColors"
    :selected-attribute="summonPickerAttribute"
    allow-none
    @select="handleSummonUnitSelected"
    @select-none="handleSummonNoneSelected"
    @close="closeSummonUnitPicker"
    @attribute-change="summonPickerAttribute = $event"
  />
  </template>
</template>