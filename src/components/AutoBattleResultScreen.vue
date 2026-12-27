<script setup lang="ts">
import type { AutoBattleSeriesResult } from '../types/autoBattle'
import { teamSideLabels } from '../types/common'

const props = defineProps<{
  result: AutoBattleSeriesResult
}>()

const emit = defineEmits<{
  back: []
}>()

function formatWinRate(winRate: number | null): string {
  if (winRate === null) {
    return '-'
  }

  return `${winRate.toFixed(1)}%`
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
        v-if="
          (props.result.allyWins > 0 && props.result.firstAllyWinLogs) ||
          (props.result.enemyWins > 0 && props.result.firstEnemyWinLogs)
        "
        class="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-6"
      >
        <section
          v-if="props.result.allyWins > 0 && props.result.firstAllyWinLogs"
          class="min-w-0 rounded-2xl border border-blue-800 bg-slate-900 p-2 sm:p-5"
        >
          <h2 class="break-words text-xs font-bold text-blue-200 sm:text-xl">
            {{ teamSideLabels.ally }} 初勝利の戦闘ログ
          </h2>

          <div class="mt-2 max-h-72 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-1.5 sm:p-4">
            <ul class="space-y-0.5 text-[9px] leading-tight text-slate-300 sm:space-y-1 sm:text-sm">
              <li
                v-for="(log, index) in props.result.firstAllyWinLogs"
                :key="`ally-first-win-${index}-${log}`"
                class="break-words"
              >
                {{ log }}
              </li>
            </ul>
          </div>
        </section>

        <section
          v-if="props.result.enemyWins > 0 && props.result.firstEnemyWinLogs"
          class="min-w-0 rounded-2xl border border-red-800 bg-slate-900 p-2 sm:p-5"
        >
          <h2 class="break-words text-xs font-bold text-red-200 sm:text-xl">
            {{ teamSideLabels.enemy }} 初勝利の戦闘ログ
          </h2>

          <div class="mt-2 max-h-72 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-1.5 sm:p-4">
            <ul class="space-y-0.5 text-[9px] leading-tight text-slate-300 sm:space-y-1 sm:text-sm">
              <li
                v-for="(log, index) in props.result.firstEnemyWinLogs"
                :key="`enemy-first-win-${index}-${log}`"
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
