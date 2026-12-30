<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type {
  AutoBattleSpecialConditionTarget,
  AutoBattleSpecialPolicyMode,
  AutoBattleSummonSlot,
  AutoBattleTargetPolicy,
  AutoBattleTargetSide,
  AutoBattleTargetTeamEntry,
  AutoBattleTactics,
  UnitAutoBattleTactics,
} from '../types/autoBattle'
import {
  autoBattleSpecialPolicyModeLabels,
  autoBattleSpecialPolicyModes,
} from '../types/autoBattle'
import {
  positionLabels,
  teamSideLabels,
  type Attribute,
  type Position,
  type SkillId,
  type TeamSide,
  type UnitId,
} from '../types/common'
import type { BattleSetup } from '../types/setup'
import type { UnitDefinition } from '../types/unit'
import type { SkillDefinition } from '../types/skill'
import {
  cloneAutoBattleTargetPolicy,
  cloneAutoBattleTactics,
} from '../game/autoBattle'
import AutoBattleTargetPolicyEditor from './AutoBattleTargetPolicyEditor.vue'
import SkillPickerModal from './SkillPickerModal.vue'
import UnitPickerModal from './UnitPickerModal.vue'

const props = defineProps<{
  setup: BattleSetup
  tactics: AutoBattleTactics
  units: UnitDefinition[]
  skills: Record<string, SkillDefinition>
  matchCount: number
}>()

const emit = defineEmits<{
  'update:tactics': [tactics: AutoBattleTactics]
  'update:matchCount': [matchCount: number]
  start: [matchCount: number]
  back: []
}>()

const positionOrder: Position[] = ['leader', 'left', 'right']
const teamSides: TeamSide[] = ['ally', 'enemy']

interface UnitCard {
  side: TeamSide
  position: Position
  unitName: string
  tactics: UnitAutoBattleTactics
  enemyTargetTeam: AutoBattleTargetTeamEntry[]
  allyTargetTeam: AutoBattleTargetTeamEntry[]
  otherPositions: Position[]
}

interface SummonSlotPickerTarget {
  side: TeamSide
  index: number
}

const unitAttributeTextColors: Partial<Record<Attribute, string>> = {
  fire: '#f87171',
  wind: '#4ade80',
  water: '#67e8f9',
  earth: '#fbbf24',
}

interface SkillPickerTarget {
  side: TeamSide
  position: Position
  targetSide: AutoBattleTargetSide
}

function getUnitName(side: TeamSide, position: Position): string {
  const unitId = props.setup[side][position]
  const unit = props.units.find((candidate) => candidate.id === unitId)

  return unit?.name ?? '未選択'
}

function getUnitNameById(unitId: UnitId | null): string {
  if (unitId === null) {
    return '未選択'
  }

  const unit = props.units.find((candidate) => candidate.id === unitId)

  return unit?.name ?? '未選択'
}

function getTargetTeamEntries(
  actorSide: TeamSide,
  targetSide: AutoBattleTargetSide,
): AutoBattleTargetTeamEntry[] {
  const targetTeamSide: TeamSide =
    targetSide === 'enemy'
      ? actorSide === 'ally'
        ? 'enemy'
        : 'ally'
      : actorSide

  return positionOrder.map((position) => {
    return {
      position,
      unitName: getUnitName(targetTeamSide, position),
    }
  })
}

const teamCards = computed(() => {
  return teamSides.map((side) => {
    return {
      side,
      cards: positionOrder.map((position): UnitCard => {
        const slot = props.tactics[side][position]

        return {
          side,
          position,
          unitName: getUnitName(side, position),
          tactics: slot.tactics,
          enemyTargetTeam: getTargetTeamEntries(side, 'enemy'),
          allyTargetTeam: getTargetTeamEntries(side, 'ally'),
          otherPositions: positionOrder.filter((candidate) => {
            return candidate !== position
          }),
        }
      }),
      summonSlots: props.tactics.summonSlots[side],
    }
  })
})

const summonSlotPickerTarget = ref<SummonSlotPickerTarget | null>(null)
const summonSlotPickerAttribute = ref<Attribute | null>(null)

const summonSlotPickerTitle = computed<string>(() => {
  const target = summonSlotPickerTarget.value

  if (!target) {
    return ''
  }

  return `召喚枠のユニットを選択（${teamSideLabels[target.side]} / ${target.index + 1}番目）`
})

const summonSlotPickerSelectedUnitId = computed<UnitId>(() => {
  const target = summonSlotPickerTarget.value

  if (!target) {
    return ''
  }

  return (
    props.tactics.summonSlots[target.side][target.index]?.unitId ?? ''
  )
})

const allSkills = computed<SkillDefinition[]>(() => {
  return Object.values(props.skills)
    .slice()
    .sort((skillA, skillB) => skillA.name.localeCompare(skillB.name, 'ja'))
})

const skillPickerTarget = ref<SkillPickerTarget | null>(null)

const skillPickerTitle = computed<string>(() => {
  const target = skillPickerTarget.value

  if (!target) {
    return ''
  }

  const targetLabel = target.targetSide === 'enemy' ? '敵対象' : '味方対象'

  return `${teamSideLabels[target.side]} ${positionLabels[target.position]}（${getUnitName(target.side, target.position)}）の${targetLabel}例外スキル`
})

const skillPickerExistingSkillIds = computed<SkillId[]>(() => {
  const target = skillPickerTarget.value

  if (!target) {
    return []
  }

  return props.tactics[target.side][target.position].tactics[
    target.targetSide
  ].exceptions.map((exception) => exception.skillId)
})

function updateSlotTactics(
  side: TeamSide,
  position: Position,
  updater: (tactics: UnitAutoBattleTactics) => void,
): void {
  const next = cloneAutoBattleTactics(props.tactics)
  const slot = next[side][position]

  updater(slot.tactics)
  emit('update:tactics', next)
}

function updateDefaultPolicy(
  side: TeamSide,
  position: Position,
  targetSide: AutoBattleTargetSide,
  policy: AutoBattleTargetPolicy,
): void {
  updateSlotTactics(side, position, (tactics) => {
    tactics[targetSide].defaultPolicy = policy
  })
}

function updateExceptionPolicy(
  side: TeamSide,
  position: Position,
  targetSide: AutoBattleTargetSide,
  skillId: SkillId,
  policy: AutoBattleTargetPolicy,
): void {
  updateSlotTactics(side, position, (tactics) => {
    const exception = tactics[targetSide].exceptions.find((candidate) => {
      return candidate.skillId === skillId
    })

    if (exception) {
      exception.policy = policy
    }
  })
}

function removeException(
  side: TeamSide,
  position: Position,
  targetSide: AutoBattleTargetSide,
  skillId: SkillId,
): void {
  updateSlotTactics(side, position, (tactics) => {
    tactics[targetSide].exceptions = tactics[targetSide].exceptions.filter(
      (exception) => exception.skillId !== skillId,
    )
  })
}

function openSkillPicker(
  side: TeamSide,
  position: Position,
  targetSide: AutoBattleTargetSide,
): void {
  skillPickerTarget.value = {
    side,
    position,
    targetSide,
  }
}

function closeSkillPicker(): void {
  skillPickerTarget.value = null
}

function handleSkillSelected(skillId: SkillId): void {
  const target = skillPickerTarget.value

  if (!target) {
    return
  }

  updateSlotTactics(target.side, target.position, (tactics) => {
    const settings = tactics[target.targetSide]

    if (settings.exceptions.some((exception) => exception.skillId === skillId)) {
      return
    }

    settings.exceptions.push({
      skillId,
      policy: cloneAutoBattleTargetPolicy(settings.defaultPolicy),
    })
  })

  skillPickerTarget.value = null
}

function getSkillName(skillId: SkillId): string {
  return props.skills[skillId]?.name ?? skillId
}

function updateSpecialMode(
  side: TeamSide,
  position: Position,
  mode: AutoBattleSpecialPolicyMode,
): void {
  updateSlotTactics(side, position, (tactics) => {
    tactics.special.mode = mode

    if (mode === 'when_ally_down') {
      const otherPositions = positionOrder.filter((candidate) => {
        return candidate !== position
      })
      const currentPosition = tactics.special.conditionPosition

      if (
        !currentPosition ||
        currentPosition === position ||
        (currentPosition !== 'both' &&
          !otherPositions.includes(currentPosition))
      ) {
        tactics.special.conditionPosition = otherPositions[0] ?? null
      }
    } else {
      tactics.special.conditionPosition = null
    }
  })
}

function handleSpecialModeChange(
  side: TeamSide,
  position: Position,
  event: Event,
): void {
  const mode = (event.target as HTMLSelectElement)
    .value as AutoBattleSpecialPolicyMode

  updateSpecialMode(side, position, mode)
}

function updateSpecialCondition(
  side: TeamSide,
  position: Position,
  event: Event,
): void {
  const conditionPosition = (event.target as HTMLSelectElement)
    .value as AutoBattleSpecialConditionTarget

  updateSlotTactics(side, position, (tactics) => {
    tactics.special.conditionPosition = conditionPosition
  })
}

function updateSummonSlots(
  side: TeamSide,
  updater: (slots: AutoBattleSummonSlot[]) => void,
): void {
  const next = cloneAutoBattleTactics(props.tactics)

  updater(next.summonSlots[side])
  emit('update:tactics', next)
}

function addSummonSlot(side: TeamSide): void {
  updateSummonSlots(side, (slots) => {
    slots.push({ unitId: null })
  })
}

function removeSummonSlot(side: TeamSide, index: number): void {
  updateSummonSlots(side, (slots) => {
    slots.splice(index, 1)
  })
}

function moveSummonSlot(
  side: TeamSide,
  index: number,
  direction: -1 | 1,
): void {
  updateSummonSlots(side, (slots) => {
    const targetIndex = index + direction

    if (targetIndex < 0 || targetIndex >= slots.length) {
      return
    }

    const current = slots[index]

    slots[index] = slots[targetIndex]
    slots[targetIndex] = current
  })
}

function openSummonSlotPicker(side: TeamSide, index: number): void {
  summonSlotPickerTarget.value = {
    side,
    index,
  }
}

function closeSummonSlotPicker(): void {
  summonSlotPickerTarget.value = null
}

function handleSummonSlotUnitSelected(unitId: UnitId): void {
  const target = summonSlotPickerTarget.value

  if (!target) {
    return
  }

  updateSummonSlots(target.side, (slots) => {
    const slot = slots[target.index]

    if (slot) {
      slot.unitId = unitId
    }
  })

  summonSlotPickerTarget.value = null
}

const matchCountInput = ref<string | number>(String(props.matchCount))

watch(
  () => props.matchCount,
  (value) => {
    if (Number(matchCountInput.value) !== value) {
      matchCountInput.value = String(value)
    }
  },
)

const matchCountValidationMessage = computed<string>(() => {
  const text = String(matchCountInput.value).trim()

  if (!/^\d+$/.test(text)) {
    return '1以上の整数を入力してください。'
  }

  const value = Number(text)

  if (!Number.isSafeInteger(value) || value < 1) {
    return '1以上の整数を入力してください。'
  }

  return ''
})

const parsedMatchCount = computed<number | null>(() => {
  if (matchCountValidationMessage.value !== '') {
    return null
  }

  return Number(String(matchCountInput.value).trim())
})

const previewMatchCount = computed<number>(() => {
  return parsedMatchCount.value ?? props.matchCount
})

const previewExtraMatchLimit = computed<number>(() => {
  return Math.floor(previewMatchCount.value / 2)
})

const previewMaxMatches = computed<number>(() => {
  return previewMatchCount.value + previewExtraMatchLimit.value
})

const canStartAutoBattle = computed<boolean>(() => {
  return parsedMatchCount.value !== null
})

function handleMatchCountInput(): void {
  if (parsedMatchCount.value !== null) {
    emit('update:matchCount', parsedMatchCount.value)
  }
}

function startAutoBattle(): void {
  const matchCount = parsedMatchCount.value

  if (matchCount === null) {
    return
  }

  emit('start', matchCount)
}

function back(): void {
  emit('back')
}
</script>

<template>
  <main class="min-h-screen bg-slate-950 p-2 text-white sm:p-6">
    <div class="mx-auto max-w-7xl">
      <header class="mb-3 sm:mb-6">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 class="text-xl font-bold text-emerald-300 sm:text-3xl">
              オート対戦 戦術選択
            </h1>

            <p class="mt-1 text-xs text-slate-300 sm:text-base">
              各ユニットの対象選択方針と必殺技の方針を設定します。
            </p>
          </div>

          <button
            type="button"
            class="rounded-xl bg-slate-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-600 sm:px-5 sm:py-3 sm:text-sm"
            @click="back"
          >
            ユニット選択画面に戻る
          </button>
        </div>
      </header>

      <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6">
        <section
          v-for="team in teamCards"
          :key="team.side"
          class="min-w-0 rounded-2xl border bg-slate-900 p-2 sm:p-5"
          :class="
            team.side === 'ally'
              ? 'border-blue-800'
              : 'border-red-800'
          "
        >
          <h2
            class="text-sm font-bold sm:text-2xl"
            :class="team.side === 'ally' ? 'text-blue-300' : 'text-red-300'"
          >
            {{ teamSideLabels[team.side] }}
          </h2>

          <div class="mt-2 space-y-2 sm:mt-4 sm:space-y-4">
            <article
              v-for="card in team.cards"
              :key="`${card.side}-${card.position}`"
              class="rounded-xl border border-slate-700 bg-slate-950 p-2 sm:p-4"
            >
              <header class="flex flex-wrap items-baseline justify-between gap-1 border-b border-slate-800 pb-2 sm:gap-2">
                <h3 class="text-xs leading-tight font-bold text-slate-100 sm:text-xl">
                  {{ card.unitName }}
                </h3>

                <span class="text-[10px] text-slate-400 sm:text-xs">
                  {{ teamSideLabels[card.side] }} / {{ positionLabels[card.position] }}
                </span>
              </header>

            <div class="mt-3 space-y-3">
              <section class="rounded-xl border border-red-900/70 bg-slate-950/50 p-2.5">
                <div class="mb-1.5 flex items-center justify-between gap-2">
                  <h4 class="text-sm font-bold text-red-200">
                    敵対象
                  </h4>

                  <span class="text-[10px] text-slate-500">
                    デフォルト
                  </span>
                </div>

                <AutoBattleTargetPolicyEditor
                  :policy="card.tactics.enemy.defaultPolicy"
                  :target-team="card.enemyTargetTeam"
                  @update:policy="
                    updateDefaultPolicy(card.side, card.position, 'enemy', $event)
                  "
                />

                <div
                  v-if="card.tactics.enemy.exceptions.length > 0"
                  class="mt-2 space-y-2"
                >
                  <p class="text-[11px] text-slate-400">
                    例外
                  </p>

                  <div
                    v-for="exception in card.tactics.enemy.exceptions"
                    :key="exception.skillId"
                    class="rounded-lg border border-slate-700 bg-slate-900/70 p-2"
                  >
                    <div class="mb-1.5 flex items-center justify-between gap-2">
                      <span class="min-w-0 break-words text-xs font-bold text-slate-200">
                        {{ getSkillName(exception.skillId) }}
                      </span>

                      <button
                        type="button"
                        class="shrink-0 rounded border border-red-700 px-1.5 py-0.5 text-[10px] font-bold text-red-200 transition hover:bg-red-950"
                        @click="
                          removeException(
                            card.side,
                            card.position,
                            'enemy',
                            exception.skillId,
                          )
                        "
                      >
                        削除
                      </button>
                    </div>

                    <AutoBattleTargetPolicyEditor
                      :policy="exception.policy"
                      :target-team="card.enemyTargetTeam"
                      @update:policy="
                        updateExceptionPolicy(
                          card.side,
                          card.position,
                          'enemy',
                          exception.skillId,
                          $event,
                        )
                      "
                    />
                  </div>
                </div>

                <button
                  type="button"
                  class="mt-2 rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 transition hover:bg-slate-700"
                  @click="openSkillPicker(card.side, card.position, 'enemy')"
                >
                  敵対象の例外を追加
                </button>
              </section>

              <section class="rounded-xl border border-blue-900/70 bg-slate-950/50 p-2.5">
                <div class="mb-1.5 flex items-center justify-between gap-2">
                  <h4 class="text-sm font-bold text-blue-200">
                    味方対象
                  </h4>

                  <span class="text-[10px] text-slate-500">
                    デフォルト
                  </span>
                </div>

                <AutoBattleTargetPolicyEditor
                  :policy="card.tactics.ally.defaultPolicy"
                  :target-team="card.allyTargetTeam"
                  @update:policy="
                    updateDefaultPolicy(card.side, card.position, 'ally', $event)
                  "
                />

                <div
                  v-if="card.tactics.ally.exceptions.length > 0"
                  class="mt-2 space-y-2"
                >
                  <p class="text-[11px] text-slate-400">
                    例外
                  </p>

                  <div
                    v-for="exception in card.tactics.ally.exceptions"
                    :key="exception.skillId"
                    class="rounded-lg border border-slate-700 bg-slate-900/70 p-2"
                  >
                    <div class="mb-1.5 flex items-center justify-between gap-2">
                      <span class="min-w-0 break-words text-xs font-bold text-slate-200">
                        {{ getSkillName(exception.skillId) }}
                      </span>

                      <button
                        type="button"
                        class="shrink-0 rounded border border-red-700 px-1.5 py-0.5 text-[10px] font-bold text-red-200 transition hover:bg-red-950"
                        @click="
                          removeException(
                            card.side,
                            card.position,
                            'ally',
                            exception.skillId,
                          )
                        "
                      >
                        削除
                      </button>
                    </div>

                    <AutoBattleTargetPolicyEditor
                      :policy="exception.policy"
                      :target-team="card.allyTargetTeam"
                      @update:policy="
                        updateExceptionPolicy(
                          card.side,
                          card.position,
                          'ally',
                          exception.skillId,
                          $event,
                        )
                      "
                    />
                  </div>
                </div>

                <button
                  type="button"
                  class="mt-2 rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 transition hover:bg-slate-700"
                  @click="openSkillPicker(card.side, card.position, 'ally')"
                >
                  味方対象の例外を追加
                </button>
              </section>

              <section class="rounded-xl border border-purple-900/70 bg-slate-950/50 p-2.5">
                <h4 class="mb-1.5 text-sm font-bold text-purple-200">
                  必殺技
                </h4>

                <label class="block">
                  <span class="mb-1 block text-[11px] text-slate-400">
                    使用方針
                  </span>

                  <select
                    :value="card.tactics.special.mode"
                    class="w-full rounded-lg border border-slate-600 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    @change="
                      handleSpecialModeChange(card.side, card.position, $event)
                    "
                  >
                    <option
                      v-for="mode in autoBattleSpecialPolicyModes"
                      :key="mode"
                      :value="mode"
                    >
                      {{ autoBattleSpecialPolicyModeLabels[mode] }}
                    </option>
                  </select>
                </label>

                <label
                  v-if="card.tactics.special.mode === 'when_ally_down'"
                  class="mt-2 block"
                >
                  <span class="mb-1 block text-[11px] text-slate-400">
                    条件対象（このユニット以外）
                  </span>

                  <select
                    :value="card.tactics.special.conditionPosition ?? ''"
                    class="w-full rounded-lg border border-slate-600 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    @change="
                      updateSpecialCondition(card.side, card.position, $event)
                    "
                  >
                    <option
                      v-for="position in card.otherPositions"
                      :key="position"
                      :value="position"
                    >
                      {{ getUnitName(card.side, position) }}（{{ positionLabels[position] }}）
                    </option>
                    <option value="both">
                      どちらも生存していない場合
                    </option>
                  </select>
                </label>

                <p class="mt-1.5 text-[10px] text-slate-500">
                  召喚ユニットはこの設定を使わず、固定のデフォルト戦術で行動します。
                </p>
              </section>
              </div>
            </article>
          </div>

          <div class="mt-3 border-t border-slate-800 pt-3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-xs font-bold text-slate-200 sm:text-sm">
                召喚枠
              </h3>

              <button
                type="button"
                class="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 transition hover:bg-slate-700"
                @click="addSummonSlot(team.side)"
              >
                ＋ 追加
              </button>
            </div>

            <p class="mt-1 text-[10px] text-slate-500">
              召喚時に条件へ合う最初の枠から消費します。
            </p>

            <div
              v-if="team.summonSlots.length > 0"
              class="mt-2 space-y-1.5"
            >
              <div
                v-for="(slot, index) in team.summonSlots"
                :key="index"
                class="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 p-1.5"
              >
                <span class="w-5 shrink-0 text-center text-[10px] text-slate-500">
                  {{ index + 1 }}
                </span>

                <button
                  type="button"
                  class="min-w-0 flex-1 truncate rounded border border-slate-600 bg-slate-800 px-2 py-1.5 text-left text-xs font-bold transition hover:bg-slate-700"
                  :class="
                    slot.unitId === null ? 'text-slate-400' : 'text-slate-100'
                  "
                  @click="openSummonSlotPicker(team.side, index)"
                >
                  {{ getUnitNameById(slot.unitId) }}
                </button>

                <button
                  type="button"
                  :disabled="index === 0"
                  class="shrink-0 rounded border border-slate-600 bg-slate-800 px-1.5 py-1.5 text-[11px] font-bold text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="上へ移動"
                  @click="moveSummonSlot(team.side, index, -1)"
                >
                  ↑
                </button>

                <button
                  type="button"
                  :disabled="index === team.summonSlots.length - 1"
                  class="shrink-0 rounded border border-slate-600 bg-slate-800 px-1.5 py-1.5 text-[11px] font-bold text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="下へ移動"
                  @click="moveSummonSlot(team.side, index, 1)"
                >
                  ↓
                </button>

                <button
                  type="button"
                  class="shrink-0 rounded border border-red-700 bg-slate-800 px-1.5 py-1.5 text-[11px] font-bold text-red-200 transition hover:bg-red-950"
                  @click="removeSummonSlot(team.side, index)"
                >
                  削除
                </button>
              </div>
            </div>

            <p v-else class="mt-2 text-[11px] text-slate-500">
              召喚枠はありません。
            </p>
          </div>
        </section>
      </div>

      <section class="mt-4 rounded-2xl border border-slate-700 bg-slate-900 p-3 sm:p-5">
        <h2 class="text-base font-bold text-slate-100 sm:text-xl">
          オート対戦設定
        </h2>

        <div class="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-4">
          <label class="block">
            <span class="block text-xs font-bold text-slate-300">
              決着試合数の目標
            </span>

            <input
              v-model="matchCountInput"
              type="number"
              min="1"
              step="1"
              inputmode="numeric"
              class="mt-1 w-32 rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              @input="handleMatchCountInput"
            >
          </label>

          <div class="text-xs leading-relaxed text-slate-400">
            <p>
              最大 {{ previewMaxMatches }} 試合（追加最大 {{ previewExtraMatchLimit }} 試合）まで実施します。
            </p>

            <p>
              引き分けは勝率の分母に含めず、決着数が目標に達するまで追加で試合を行います。
            </p>
          </div>
        </div>

        <p
          v-if="matchCountValidationMessage"
          class="mt-2 text-xs font-bold text-red-300"
        >
          {{ matchCountValidationMessage }}
        </p>

        <div class="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            :disabled="!canStartAutoBattle"
            class="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-600"
            @click="startAutoBattle"
          >
            オート対戦開始
          </button>

          <button
            type="button"
            class="rounded-xl bg-slate-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-slate-600"
            @click="back"
          >
            ユニット選択画面に戻る
          </button>
        </div>
      </section>
    </div>

    <SkillPickerModal
      v-if="skillPickerTarget"
      :skills="allSkills"
      :existing-skill-ids="skillPickerExistingSkillIds"
      :title="skillPickerTitle"
      @select="handleSkillSelected"
      @close="closeSkillPicker"
    />

    <UnitPickerModal
      v-if="summonSlotPickerTarget"
      :units="units"
      :selected-unit-id="summonSlotPickerSelectedUnitId"
      :title="summonSlotPickerTitle"
      :attribute-colors="unitAttributeTextColors"
      :selected-attribute="summonSlotPickerAttribute"
      @select="handleSummonSlotUnitSelected"
      @close="closeSummonSlotPicker"
      @attribute-change="summonSlotPickerAttribute = $event"
    />
  </main>
</template>
