<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  attributeLabels,
  attributeOrder,
  type Attribute,
  type SkillId,
} from '../types/common'
import type { SkillDefinition, SkillCategory } from '../types/skill'
import { skillCategoryLabels, skillCategoryOrder } from '../types/skill'

const props = defineProps<{
  skills: SkillDefinition[]
  existingSkillIds: SkillId[]
  title: string
}>()

const emit = defineEmits<{
  select: [skillId: SkillId]
  close: []
}>()

const selectedAttribute = ref<Attribute | null>(null)
const selectedCategory = ref<SkillCategory | null>(null)
const dialogRef = ref<HTMLElement | null>(null)

let previouslyFocusedElement: HTMLElement | null = null
let previousBodyOverflow = ''

const existingSkillIdSet = computed<Set<SkillId>>(() => {
  return new Set(props.existingSkillIds)
})

const filteredSkills = computed<SkillDefinition[]>(() => {
  return props.skills.filter((skill) => {
    if (
      selectedAttribute.value !== null &&
      !skill.attributes.includes(selectedAttribute.value)
    ) {
      return false
    }

    if (
      selectedCategory.value !== null &&
      skill.category !== selectedCategory.value
    ) {
      return false
    }

    return true
  })
})

function toggleAttribute(attribute: Attribute): void {
  selectedAttribute.value =
    selectedAttribute.value === attribute ? null : attribute
}

function toggleCategory(category: SkillCategory): void {
  selectedCategory.value =
    selectedCategory.value === category ? null : category
}

function getAttributeText(skill: SkillDefinition): string {
  if (skill.attributes.length === 0) {
    return attributeLabels.none
  }

  return skill.attributes.map((attribute) => attributeLabels[attribute]).join('・')
}

function isExistingSkill(skillId: SkillId): boolean {
  return existingSkillIdSet.value.has(skillId)
}

function selectSkill(skillId: SkillId): void {
  if (isExistingSkill(skillId)) {
    return
  }

  emit('select', skillId)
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
        class="flex h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-slate-700 bg-slate-900 text-white shadow-2xl outline-none sm:h-[85dvh] sm:rounded-2xl"
      >
        <header class="border-b border-slate-800 p-3 sm:p-5">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <h2 class="break-words text-base font-bold text-slate-100 sm:text-xl">
                {{ title }}
              </h2>

              <p class="mt-0.5 text-[11px] text-slate-400 sm:text-xs">
                全{{ skills.length }}技 / {{ filteredSkills.length }}件表示
              </p>
            </div>

            <button
              type="button"
              aria-label="閉じる"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-600 text-lg leading-none text-slate-300 transition hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              @click="close"
            >
              ×
            </button>
          </div>

          <div class="mt-3 space-y-2">
            <div>
              <p class="mb-1 text-[10px] font-bold text-slate-500 sm:text-xs">
                属性
              </p>

              <div class="flex flex-wrap gap-1">
                <button
                  v-for="attribute in attributeOrder"
                  :key="attribute"
                  type="button"
                  :aria-pressed="selectedAttribute === attribute"
                  :aria-label="`${attributeLabels[attribute]}属性で絞り込む`"
                  class="min-h-7 rounded-md border px-2 text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:min-h-8 sm:text-xs"
                  :class="
                    selectedAttribute === attribute
                      ? 'border-blue-400 bg-blue-600 text-white'
                      : 'border-slate-600 text-slate-300 hover:bg-slate-800'
                  "
                  @click="toggleAttribute(attribute)"
                >
                  {{ attributeLabels[attribute] }}
                </button>
              </div>
            </div>

            <div>
              <p class="mb-1 text-[10px] font-bold text-slate-500 sm:text-xs">
                カテゴリ
              </p>

              <div class="flex flex-wrap gap-1">
                <button
                  v-for="category in skillCategoryOrder"
                  :key="category"
                  type="button"
                  :aria-pressed="selectedCategory === category"
                  :aria-label="`${skillCategoryLabels[category]}カテゴリで絞り込む`"
                  class="min-h-7 rounded-md border px-2 text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 sm:min-h-8 sm:text-xs"
                  :class="
                    selectedCategory === category
                      ? 'border-purple-400 bg-purple-600 text-white'
                      : 'border-slate-600 text-slate-300 hover:bg-slate-800'
                  "
                  @click="toggleCategory(category)"
                >
                  {{ skillCategoryLabels[category] }}
                </button>
              </div>
            </div>
          </div>
        </header>

        <div class="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
          <div
            v-if="filteredSkills.length > 0"
            class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
          >
            <button
              v-for="skill in filteredSkills"
              :key="skill.id"
              type="button"
              :disabled="isExistingSkill(skill.id)"
              class="flex w-full flex-col rounded-xl border p-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-50 sm:p-3"
              :class="
                isExistingSkill(skill.id)
                  ? 'border-slate-800 bg-slate-950/50'
                  : 'border-slate-700 bg-slate-950 hover:border-slate-500 hover:bg-slate-800/70'
              "
              @click="selectSkill(skill.id)"
            >
              <span class="flex items-start justify-between gap-2">
                <span class="min-w-0 break-words text-sm font-bold text-slate-100">
                  {{ skill.name }}
                </span>

                <span
                  v-if="isExistingSkill(skill.id)"
                  class="shrink-0 rounded border border-slate-600 px-1.5 py-0.5 text-[10px] font-bold text-slate-400"
                >
                  追加済み
                </span>
              </span>

              <span class="mt-1 block text-[11px] text-slate-400">
                属性: {{ getAttributeText(skill) }} /
                カテゴリ: {{ skillCategoryLabels[skill.category] }}
              </span>
            </button>
          </div>

          <p
            v-else
            class="py-10 text-center text-sm text-slate-400"
          >
            該当する技がありません。
          </p>
        </div>
      </div>
    </div>
  </Teleport>
</template>
