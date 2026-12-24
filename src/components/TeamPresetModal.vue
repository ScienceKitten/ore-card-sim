<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Attribute, ItemId, Position, UnitId } from '../types/common'
import { positionLabels } from '../types/common'
import type { ItemDefinition } from '../types/item'
import type { TeamPreset, TeamPresetMember } from '../types/teamPreset'
import type { UnitDefinition } from '../types/unit'

const props = defineProps<{
  presets: TeamPreset[]
  units: UnitDefinition[]
  items: ItemDefinition[]
  title: string
  attributeColors: Partial<Record<Attribute, string>>
}>()

const emit = defineEmits<{
  select: [presetId: string]
  close: []
}>()

const positionOrder: Position[] = ['leader', 'left', 'right']

const dialogRef = ref<HTMLElement | null>(null)

let previouslyFocusedElement: HTMLElement | null = null
let previousBodyOverflow = ''

function getUnit(unitId: UnitId): UnitDefinition | undefined {
  return props.units.find((unit) => {
    return unit.id === unitId
  })
}

function getUnitName(unitId: UnitId): string {
  return getUnit(unitId)?.name ?? '未選択'
}

function getUnitColor(unitId: UnitId): string {
  const unit = getUnit(unitId)

  if (!unit) {
    return '#94a3b8'
  }

  return props.attributeColors[unit.attribute] ?? '#ffffff'
}

function resolveItemId(member: TeamPresetMember): ItemId | null {
  if (
    member.itemId !== undefined &&
    props.items.some((item) => {
      return item.id === member.itemId
    })
  ) {
    return member.itemId
  }

  const unit = getUnit(member.unitId)

  if (
    unit?.defaultItemId !== undefined &&
    props.items.some((item) => {
      return item.id === unit.defaultItemId
    })
  ) {
    return unit.defaultItemId
  }

  return props.items[0]?.id ?? null
}

function getItemName(member: TeamPresetMember): string {
  const itemId = resolveItemId(member)

  if (itemId === null) {
    return 'アイテムなし'
  }

  return (
    props.items.find((item) => {
      return item.id === itemId
    })?.name ?? 'アイテムなし'
  )
}

function selectPreset(presetId: string): void {
  emit('select', presetId)
}

function close(): void {
  emit('close')
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') {
    return
  }

  event.preventDefault()
  close()
}

onMounted(() => {
  previouslyFocusedElement =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
  previousBodyOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  window.addEventListener('keydown', handleKeydown)

  nextTick(() => {
    dialogRef.value?.focus()
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  document.body.style.overflow = previousBodyOverflow
  previouslyFocusedElement?.focus()
})
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 sm:items-center sm:p-6"
      @click.self="close"
    >
      <div
        ref="dialogRef"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        tabindex="-1"
        class="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-slate-700 bg-slate-900 text-white shadow-2xl outline-none sm:max-h-[85dvh] sm:rounded-2xl lg:max-w-4xl"
      >
        <header class="flex items-start justify-between gap-3 border-b border-slate-800 p-4 sm:p-5">
          <h2 class="text-lg font-bold text-slate-100 sm:text-xl">
            {{ title }}
          </h2>

          <button
            type="button"
            aria-label="閉じる"
            class="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-600 text-lg leading-none text-slate-300 transition hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            @click="close"
          >
            ×
          </button>
        </header>

        <div class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <div
            v-if="presets.length > 0"
            class="grid grid-cols-1 gap-3 lg:grid-cols-2"
          >
            <button
              v-for="preset in presets"
              :key="preset.id"
              type="button"
              class="flex w-full flex-col rounded-xl border border-slate-700 bg-slate-950 p-3 text-left transition hover:border-slate-500 hover:bg-slate-800/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              @click="selectPreset(preset.id)"
            >
              <span
                v-if="preset.name"
                class="text-sm font-bold text-slate-100"
              >
                {{ preset.name }}
              </span>

              <span
                class="grid gap-1.5 sm:grid-cols-3"
                :class="preset.name ? 'mt-2' : ''"
              >
                <span
                  v-for="position in positionOrder"
                  :key="position"
                  class="rounded-lg border border-slate-800 bg-slate-900/70 p-2"
                >
                  <span class="block text-[10px] font-bold text-slate-400">
                    {{ positionLabels[position] }}
                  </span>

                  <span
                    class="mt-0.5 block break-words text-xs font-bold"
                    :style="{
                      color: getUnitColor(preset.members[position].unitId),
                    }"
                  >
                    {{ getUnitName(preset.members[position].unitId) }}
                  </span>

                  <span class="mt-1 block break-words text-[10px] text-slate-400">
                    所持アイテム: {{ getItemName(preset.members[position]) }}
                  </span>
                </span>
              </span>
            </button>
          </div>

          <p
            v-else
            class="py-10 text-center text-sm text-slate-400"
          >
            登録されているプリセットチームがありません。
          </p>
        </div>
      </div>
    </div>
  </Teleport>
</template>
