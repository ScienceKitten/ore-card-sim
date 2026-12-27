<script setup lang="ts">
import { computed } from 'vue'
import type { AutoBattleProgress } from '../types/autoBattle'

const props = defineProps<{
  progress: AutoBattleProgress
}>()

const emit = defineEmits<{
  cancel: []
}>()

const progressPercent = computed<number>(() => {
  if (props.progress.progressTotalMatches <= 0) {
    return 0
  }

  return Math.min(
    100,
    Math.max(
      0,
      (props.progress.completedMatches /
        props.progress.progressTotalMatches) *
        100,
    ),
  )
})

function cancel(): void {
  emit('cancel')
}
</script>

<template>
  <main class="flex min-h-screen items-center justify-center bg-slate-950 p-3 text-white sm:p-6">
    <div class="w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 p-4 sm:p-8">
      <h1 class="text-xl font-bold text-emerald-300 sm:text-3xl">
        オート対戦を実行中
      </h1>

      <p class="mt-2 text-xs text-slate-300 sm:text-sm">
        内部で戦闘を繰り返しています。結果は完了後に表示します。
      </p>

      <div class="mt-4 rounded-xl border border-slate-700 bg-slate-950 p-3 sm:p-4">
        <p class="text-base font-bold sm:text-lg">
          {{ progress.completedMatches }} / {{ progress.progressTotalMatches }} 試合完了
        </p>

        <div class="mt-2 h-3 overflow-hidden rounded-full bg-slate-800">
          <div
            class="h-full rounded-full bg-emerald-500 transition-all duration-150"
            :style="{ width: `${progressPercent}%` }"
          />
        </div>

        <dl class="mt-3 grid grid-cols-2 gap-2 text-xs sm:text-sm">
          <div>
            <dt class="text-slate-400">
              決着
            </dt>
            <dd class="font-bold">
              {{ progress.decisiveMatches }} / {{ progress.targetDecisiveMatches }}
            </dd>
          </div>

          <div>
            <dt class="text-slate-400">
              引き分け
            </dt>
            <dd class="font-bold">
              {{ progress.drawMatches }}
            </dd>
          </div>

          <div>
            <dt class="text-slate-400">
              追加試合の上限
            </dt>
            <dd class="font-bold">
              {{ progress.extraMatchLimit }}
            </dd>
          </div>

          <div>
            <dt class="text-slate-400">
              最大実施数
            </dt>
            <dd class="font-bold">
              {{ progress.maxMatches }}
            </dd>
          </div>
        </dl>
      </div>

      <p class="mt-3 text-[11px] leading-relaxed text-slate-400 sm:text-xs">
        引き分けが出た場合は、勝率の分母から除外したうえで、決着数が目標に達するまで追加試合を行います。
      </p>

      <button
        type="button"
        class="mt-5 w-full rounded-xl bg-slate-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-600"
        @click="cancel"
      >
        中止して戦術選択画面に戻る
      </button>
    </div>
  </main>
</template>
