<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Attribute, UnitId } from '../types/common'
import { attributeLabels, speciesLabels } from '../types/common'
import type { UnitDefinition } from '../types/unit'

const props = defineProps<{
  units: UnitDefinition[]
  selectedUnitId: UnitId | null
  title: string
  attributeColors: Partial<Record<Attribute, string>>
  selectedAttribute: Attribute | null
  allowNone?: boolean
}>()

const emit = defineEmits<{
  select: [unitId: UnitId]
  'select-none': []
  close: []
  'attribute-change': [attribute: Attribute | null]
}>()

const filterableAttributes: { key: Attribute; label: string }[] = [
  { key: 'fire', label: '火' },
  { key: 'water', label: '水' },
  { key: 'wind', label: '風' },
  { key: 'earth', label: '土' },
]

const query = ref('')
const dialogRef = ref<HTMLElement | null>(null)
const searchInputRef = ref<HTMLInputElement | null>(null)

let previouslyFocusedElement: HTMLElement | null = null
let previousBodyOverflow = ''

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u3041-\u3096\u309d\u309e]/g, (char) => {
      return String.fromCharCode(char.charCodeAt(0) + 0x60)
    })
    .trim()
}

const filteredUnits = computed<UnitDefinition[]>(() => {
  const normalizedQuery = normalizeSearchText(query.value)
  const attribute = props.selectedAttribute

  return props.units.filter((unit) => {
    if (attribute !== null && unit.attribute !== attribute) {
      return false
    }

    if (normalizedQuery === '') {
      return true
    }

    return normalizeSearchText(unit.name).includes(normalizedQuery)
  })
})

function getAttributeColor(attribute: Attribute): string {
  return props.attributeColors[attribute] ?? '#ffffff'
}

function getAttributeLabel(attribute: Attribute): string {
  return (
    filterableAttributes.find((candidate) => candidate.key === attribute)?.label ??
    attributeLabels[attribute]
  )
}

function toggleAttributeFilter(attribute: Attribute): void {
  emit(
    'attribute-change',
    props.selectedAttribute === attribute ? null : attribute,
  )
}

function selectUnit(unitId: UnitId): void {
  emit('select', unitId)
}

function selectNone(): void {
  emit('select-none')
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
    if (window.matchMedia('(pointer: fine)').matches) {
      searchInputRef.value?.focus()
    } else {
      dialogRef.value?.focus()
    }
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
        class="flex h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-slate-700 bg-slate-900 text-white shadow-2xl outline-none sm:h-[85dvh] sm:rounded-2xl lg:max-w-4xl"
      >
        <header class="border-b border-slate-800 p-4 sm:p-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <h2 class="text-lg font-bold text-slate-100 sm:text-xl">
              {{ title }}
            </h2>

            <div class="ml-auto flex flex-wrap items-center justify-end gap-1.5">
              <button
                v-for="attribute in filterableAttributes"
                :key="attribute.key"
                type="button"
                :aria-pressed="selectedAttribute === attribute.key"
                :aria-label="`${attribute.label}属性で絞り込む`"
                class="min-h-8 min-w-8 rounded-md border px-1.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                :class="
                  selectedAttribute === attribute.key
                    ? 'shadow-sm'
                    : 'hover:bg-slate-800'
                "
                :style="
                  selectedAttribute === attribute.key
                    ? {
                        backgroundColor: getAttributeColor(attribute.key),
                        borderColor: getAttributeColor(attribute.key),
                        color: '#020617',
                      }
                    : {
                        borderColor: '#475569',
                        color: getAttributeColor(attribute.key),
                      }
                "
                @click="toggleAttributeFilter(attribute.key)"
              >
                {{ attribute.label }}
              </button>

              <button
                type="button"
                aria-label="閉じる"
                class="ml-1 flex h-8 w-8 items-center justify-center rounded-md border border-slate-600 text-lg leading-none text-slate-300 transition hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                @click="close"
              >
                ×
              </button>
            </div>
          </div>

          <div class="mt-3 flex items-center gap-3">
            <label class="sr-only" for="unit-picker-search">
              ユニット名で検索
            </label>
            <input
              id="unit-picker-search"
              ref="searchInputRef"
              v-model="query"
              type="search"
              autocomplete="off"
              placeholder="ユニット名で検索"
              class="min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />

            <span class="shrink-0 text-xs text-slate-400" aria-live="polite">
              {{ filteredUnits.length }}件
            </span>
          </div>
        </header>

        <div class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <button
            v-if="allowNone"
            type="button"
            class="mb-3 flex w-full items-center justify-between rounded-xl border p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            :class="
              selectedUnitId === null
                ? 'border-blue-400 bg-blue-950/60 ring-1 ring-blue-400'
                : 'border-slate-700 bg-slate-950 hover:border-slate-500 hover:bg-slate-800/70'
            "
            @click="selectNone"
          >
            <span class="text-sm font-bold text-slate-100">
              選択なし
            </span>

            <span
              v-if="selectedUnitId === null"
              class="text-[10px] font-bold text-blue-300"
            >
              選択中
            </span>
          </button>

          <div
            v-if="filteredUnits.length > 0"
            class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            <button
              v-for="unit in filteredUnits"
              :key="unit.id"
              type="button"
              class="flex w-full flex-col rounded-xl border p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              :class="
                unit.id === selectedUnitId
                  ? 'border-blue-400 bg-blue-950/60 ring-1 ring-blue-400'
                  : 'border-slate-700 bg-slate-950 hover:border-slate-500 hover:bg-slate-800/70'
              "
              @click="selectUnit(unit.id)"
            >
              <span class="flex items-start justify-between gap-2">
                <span
                  class="min-w-0 break-words text-sm font-bold"
                  :style="{ color: getAttributeColor(unit.attribute) }"
                >
                  {{ unit.name }}
                </span>

                <span
                  class="shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold"
                  :style="{
                    borderColor: getAttributeColor(unit.attribute),
                    color: getAttributeColor(unit.attribute),
                  }"
                >
                  {{ getAttributeLabel(unit.attribute) }}
                </span>
              </span>

              <span
                v-if="unit.id === selectedUnitId"
                class="mt-1 text-[10px] font-bold text-blue-300"
              >
                選択中
              </span>

              <span class="mt-2 block space-y-0.5 text-xs text-slate-400">
                <span class="block">
                  HP {{ unit.maxHp }} / 攻撃 {{ unit.attack }} / 素早さ
                  {{ unit.speed }}
                </span>
                <span class="block">
                  種族: {{ speciesLabels[unit.species] }}
                </span>
              </span>
            </button>
          </div>

          <p
            v-else
            class="py-10 text-center text-sm text-slate-400"
          >
            該当するユニットがいません。
          </p>
        </div>
      </div>
    </div>
  </Teleport>
</template>
