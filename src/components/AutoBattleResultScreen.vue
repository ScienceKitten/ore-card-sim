<script setup lang="ts">
import { computed, ref } from 'vue'
import type { AutoBattleSeriesResult } from '../types/autoBattle'
import { teamSideLabels } from '../types/common'

const props = defineProps<{
  result: AutoBattleSeriesResult
}>()

const emit = defineEmits<{
  back: []
}>()

const allyLogIndex = ref(0)
const enemyLogIndex = ref(0)
const allyDisplayedLogs = computed<string[]>(() => {
  return [...(props.result.allyWinLogs[allyLogIndex.value] ?? [])].reverse()
})
const enemyDisplayedLogs = computed<string[]>(() => {
  return [...(props.result.enemyWinLogs[enemyLogIndex.value] ?? [])].reverse()
})

function formatWinRate(winRate: number | null): string {
  if (winRate === null) {
    return '-'
  }

  return `${winRate.toFixed(1)}%`
}

function showPreviousAllyLog(): void {
  if (allyLogIndex.value > 0) {
    allyLogIndex.value -= 1
  }
}

function showNextAllyLog(): void {
  if (allyLogIndex.value < props.result.allyWinLogs.length - 1) {
    allyLogIndex.value += 1
  }
}

function showPreviousEnemyLog(): void {
  if (enemyLogIndex.value > 0) {
    enemyLogIndex.value -= 1
  }
}

function showNextEnemyLog(): void {
  if (enemyLogIndex.value < props.result.enemyWinLogs.length - 1) {
    enemyLogIndex.value += 1
  }
}

function back(): void {
  emit('back')
}
</script>

<template>
  <main class="min-h-screen bg-slate-950 p-2 text-white sm:p-6">
    <div class="mx-auto max-w-5xl">
      <header class="mb-3 sm:mb-6">
        <h1 class="text-xl font-bold text-emerald-300 sm:text-3xl">
          オート対戦結果
        </h1>

        <p class="mt-1 text-xs text-slate-300 sm:text-base">
          勝率は引き分けを除いた決着試合数から計算しています。
        </p>
      </header>

      <section class="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-4">
        <div class="rounded-2xl border border-blue-800 bg-slate-900 p-3 sm:p-5">
          <h2 class="text-sm font-bold text-blue-300 sm:text-xl">
            {{ teamSideLabels.ally }}
          </h2>

          <p class="mt-2 text-2xl font-bold sm:text-4xl">
            {{ props.result.allyWins }}
            <span class="text-sm font-normal text-slate-400 sm:text-base">
              勝
            </span>
          </p>

          <p class="mt-1 text-xs text-slate-400 sm:text-sm">
            勝率 {{ formatWinRate(props.result.allyWinRate) }}
          </p>
        </div>

        <div class="rounded-2xl border border-red-800 bg-slate-900 p-3 sm:p-5">
          <h2 class="text-sm font-bold text-red-300 sm:text-xl">
            {{ teamSideLabels.enemy }}
          </h2>

          <p class="mt-2 text-2xl font-bold sm:text-4xl">
            {{ props.result.enemyWins }}
            <span class="text-sm font-normal text-slate-400 sm:text-base">
              勝
            </span>
          </p>

          <p class="mt-1 text-xs text-slate-400 sm:text-sm">
            勝率 {{ formatWinRate(props.result.enemyWinRate) }}
          </p>
        </div>

        <div class="rounded-2xl border border-slate-700 bg-slate-900 p-3 sm:p-5">
          <h2 class="text-sm font-bold text-slate-300 sm:text-xl">
            引き分け
          </h2>

          <p class="mt-2 text-2xl font-bold sm:text-4xl">
            {{ props.result.drawMatches }}
            <span class="text-sm font-normal text-slate-400 sm:text-base">
              回
            </span>
          </p>

          <p class="mt-1 text-xs text-slate-400 sm:text-sm">
            勝率の分母には含めません。
          </p>
        </div>
      </section>

      <section class="mt-3 rounded-2xl border border-slate-700 bg-slate-900 p-3 sm:mt-4 sm:p-5">
        <h2 class="text-sm font-bold text-slate-100 sm:text-xl">
          実施内容
        </h2>

        <dl class="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4 sm:text-sm">
          <div>
            <dt class="text-slate-400">
              実施試合数
            </dt>
            <dd class="font-bold">
              {{ props.result.completedMatches }}
            </dd>
          </div>

          <div>
            <dt class="text-slate-400">
              決着試合数
            </dt>
            <dd class="font-bold">
              {{ props.result.decisiveMatches }} / {{ props.result.requestedDecisiveMatches }}
            </dd>
          </div>

          <div>
            <dt class="text-slate-400">
              追加試合の上限
            </dt>
            <dd class="font-bold">
              {{ props.result.extraMatchLimit }}
            </dd>
          </div>

          <div>
            <dt class="text-slate-400">
              最大実施数
            </dt>
            <dd class="font-bold">
              {{ props.result.maxMatches }}
            </dd>
          </div>
        </dl>
      </section>

      <section
        v-if="props.result.allyWinLogs.length > 0 || props.result.enemyWinLogs.length > 0"
        class="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-6"
      >
        <section
          v-if="props.result.allyWinLogs.length > 0"
          class="min-w-0 rounded-2xl border border-blue-800 bg-slate-900 p-2 sm:p-5"
        >
          <div class="flex flex-wrap items-center justify-between gap-1 sm:gap-2">
            <h2 class="break-words text-xs font-bold text-blue-200 sm:text-xl">
              {{ teamSideLabels.ally }} 勝利ログ
            </h2>

            <div class="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                class="rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-xs font-bold text-slate-100 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3 sm:py-1.5 sm:text-sm"
                :disabled="allyLogIndex <= 0"
                aria-label="前の勝利ログ"
                @click="showPreviousAllyLog"
              >
                ←
              </button>

              <span class="min-w-[2.5rem] text-center text-[10px] font-bold text-slate-300 sm:text-sm">
                {{ allyLogIndex + 1 }}/{{ props.result.allyWinLogs.length }}
              </span>

              <button
                type="button"
                class="rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-xs font-bold text-slate-100 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3 sm:py-1.5 sm:text-sm"
                :disabled="allyLogIndex >= props.result.allyWinLogs.length - 1"
                aria-label="次の勝利ログ"
                @click="showNextAllyLog"
              >
                →
              </button>
            </div>
          </div>

          <div class="mt-2 max-h-72 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-1.5 sm:p-4">
            <ul class="space-y-0.5 text-[9px] leading-tight text-slate-300 sm:space-y-1 sm:text-sm">
              <li
                v-for="(log, index) in allyDisplayedLogs"
                :key="`ally-win-${allyLogIndex}-${index}-${log}`"
                class="break-words"
              >
                {{ log }}
              </li>
            </ul>
          </div>
        </section>

        <section
          v-if="props.result.enemyWinLogs.length > 0"
          class="min-w-0 rounded-2xl border border-red-800 bg-slate-900 p-2 sm:p-5"
        >
          <div class="flex flex-wrap items-center justify-between gap-1 sm:gap-2">
            <h2 class="break-words text-xs font-bold text-red-200 sm:text-xl">
              {{ teamSideLabels.enemy }} 勝利ログ
            </h2>

            <div class="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                class="rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-xs font-bold text-slate-100 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3 sm:py-1.5 sm:text-sm"
                :disabled="enemyLogIndex <= 0"
                aria-label="前の勝利ログ"
                @click="showPreviousEnemyLog"
              >
                ←
              </button>

              <span class="min-w-[2.5rem] text-center text-[10px] font-bold text-slate-300 sm:text-sm">
                {{ enemyLogIndex + 1 }}/{{ props.result.enemyWinLogs.length }}
              </span>

              <button
                type="button"
                class="rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-xs font-bold text-slate-100 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3 sm:py-1.5 sm:text-sm"
                :disabled="enemyLogIndex >= props.result.enemyWinLogs.length - 1"
                aria-label="次の勝利ログ"
                @click="showNextEnemyLog"
              >
                →
              </button>
            </div>
          </div>

          <div class="mt-2 max-h-72 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-1.5 sm:p-4">
            <ul class="space-y-0.5 text-[9px] leading-tight text-slate-300 sm:space-y-1 sm:text-sm">
              <li
                v-for="(log, index) in enemyDisplayedLogs"
                :key="`enemy-win-${enemyLogIndex}-${index}-${log}`"
                class="break-words"
              >
                {{ log }}
              </li>
            </ul>
          </div>
        </section>
      </section>

      <button
        type="button"
        class="mt-4 rounded-xl bg-slate-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-600"
        @click="back"
      >
        戦術選択画面に戻る
      </button>
    </div>
  </main>
</template>
