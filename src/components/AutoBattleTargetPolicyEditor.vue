<script setup lang="ts">
import { computed } from 'vue'
import type {
  AutoBattleTargetPolicy,
  AutoBattleTargetPolicyMode,
  AutoBattleTargetTeamEntry,
} from '../types/autoBattle'
import {
  autoBattleTargetPolicyModeLabels,
  autoBattleTargetPolicyModes,
} from '../types/autoBattle'
import { positionLabels, type Position } from '../types/common'
import { normalizeAutoBattlePriorityOrder } from '../game/autoBattle'

const props = defineProps<{
  policy: AutoBattleTargetPolicy
  targetTeam: AutoBattleTargetTeamEntry[]
}>()

const emit = defineEmits<{
  'update:policy': [policy: AutoBattleTargetPolicy]
}>()

const orderedPositions = computed<Position[]>(() => {
  return normalizeAutoBattlePriorityOrder(props.policy.priorityOrder)
})

function getTargetUnitName(position: Position): string {
  return (
    props.targetTeam.find((entry) => entry.position === position)?.unitName ??
    '未選択'
  )
}

function handleModeChange(event: Event): void {
  const mode = (event.target as HTMLSelectElement)
    .value as AutoBattleTargetPolicyMode

  emit('update:policy', {
    ...props.policy,
    mode,
  })
}

function movePriority(index: number, delta: number): void {
  const nextIndex = index + delta

  if (nextIndex < 0 || nextIndex >= orderedPositions.value.length) {
    return
  }

  const nextOrder = [...orderedPositions.value]
  const moved = nextOrder[index]

  nextOrder[index] = nextOrder[nextIndex]
  nextOrder[nextIndex] = moved

  emit('update:policy', {
    ...props.policy,
    priorityOrder: nextOrder,
  })
}
</script>

<template>
  <div class="space-y-1.5">
    <label class="block">
      <span class="sr-only">対象選択方針</span>
      <select
        :value="policy.mode"
        class="w-full rounded-lg border border-slate-600 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        @change="handleModeChange"
      >
        <option
          v-for="mode in autoBattleTargetPolicyModes"
          :key="mode"
          :value="mode"
        >
          {{ autoBattleTargetPolicyModeLabels[mode] }}
        </option>
      </select>
    </label>

    <div
      v-if="policy.mode === 'priority'"
      class="rounded-lg border border-slate-700 bg-slate-900/70 p-2"
    >
      <p class="text-[11px] text-slate-400">
        優先順位（上にいる対象を優先）
      </p>

      <ol class="mt-1.5 space-y-1">
        <li
          v-for="(position, index) in orderedPositions"
          :key="position"
          class="flex items-center gap-1.5 rounded-md bg-slate-950/70 px-2 py-1 text-xs"
        >
          <span class="w-4 shrink-0 text-right font-bold text-slate-400">
            {{ index + 1 }}.
          </span>

          <span class="min-w-0 flex-1 truncate text-slate-100">
            {{ getTargetUnitName(position) }}
            <span class="text-slate-500">
              （{{ positionLabels[position] }}）
            </span>
          </span>

          <button
            type="button"
            class="rounded border border-slate-600 px-1.5 py-0.5 text-[10px] text-slate-300 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-30"
            :disabled="index === 0"
            @click="movePriority(index, -1)"
          >
            上へ
          </button>

          <button
            type="button"
            class="rounded border border-slate-600 px-1.5 py-0.5 text-[10px] text-slate-300 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-30"
            :disabled="index === orderedPositions.length - 1"
            @click="movePriority(index, 1)"
          >
            下へ
          </button>
        </li>
      </ol>
    </div>
  </div>
</template>
