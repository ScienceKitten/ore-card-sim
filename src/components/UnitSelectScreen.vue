<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { attributeOrder, teamSideLabels, type Attribute, type ItemId, type Position, type UnitId } from '../types/common'
import type { UnitDefinition } from '../types/unit'
import type { BattleSetup, TeamSelection } from '../types/setup'
import type { ItemDefinition } from "../types/item";
import { statusEffectDefinitions } from '../data/statusEffects';
import { teamPresets } from '../data/teamPresets';
import type { TeamPreset } from '../types/teamPreset';
import UnitPickerModal from './UnitPickerModal.vue';
import TeamPresetModal from './TeamPresetModal.vue';

const props = defineProps<{
  units: UnitDefinition[];
  items: ItemDefinition[];
  initialSetup?: BattleSetup | null;
  validationErrors: string[];
}>();

const emit = defineEmits<{
  startBattle: [setup: BattleSetup]
  startAutoBattle: [setup: BattleSetup]
}>()

const positions: { key: Position; label: string }[] = [
  { key: 'leader', label: 'リーダー' },
  { key: 'left', label: '左' },
  { key: 'right', label: '右' },
]

const attributeOrderIndex =
  new Map<Attribute, number>(
    attributeOrder.map((attribute, index) => {
      return [attribute, index]
    }),
  )

const sortedUnits = computed<UnitDefinition[]>(() => {
  return [...props.units].sort((unitA, unitB) => {
    const orderA =
      attributeOrderIndex.get(unitA.attribute) ??
      Number.MAX_SAFE_INTEGER

    const orderB =
      attributeOrderIndex.get(unitB.attribute) ??
      Number.MAX_SAFE_INTEGER

    if (orderA !== orderB) {
      return orderA - orderB
    }

    const reelCountDifference =
      unitB.reels.length - unitA.reels.length

    if (reelCountDifference !== 0) {
      return reelCountDifference
    }

    return unitB.speed - unitA.speed
  })
})

const unitAttributeTextColors: Partial<
  Record<Attribute, string>
> = {
  fire: '#f87171',
  wind: '#4ade80',
  water: '#67e8f9',
  earth: '#fbbf24',
}

function createFallbackTeamSelection(
  side: 'ally' | 'enemy',
): TeamSelection {
  const firstUnitId =
    props.units[0]?.id ?? '';
  const secondUnitId =
    props.units[1]?.id ??
    firstUnitId;
  const thirdUnitId =
    props.units[2]?.id ??
    firstUnitId;

  const leader =
    side === 'ally'
      ? firstUnitId
      : thirdUnitId;
  const left = secondUnitId;
  const right =
    side === 'ally'
      ? thirdUnitId
      : firstUnitId;

  return {
    leader,
    left,
    right,
    items: {
      leader:
        getInitialItemIdForUnit(
          leader,
        ),
      left:
        getInitialItemIdForUnit(
          left,
        ),
      right:
        getInitialItemIdForUnit(
          right,
        ),
    },
  };
}

function createPresetTeamSelection(
  preset: TeamPreset,
): TeamSelection {
  const team: TeamSelection = {
    leader: '',
    left: '',
    right: '',
    items: {
      leader: null,
      left: null,
      right: null,
    },
  };

  for (const position of positions) {
    const key = position.key;

    team[key] =
      preset.members[key].unitId;
    team.items[key] =
      resolvePresetItemId(preset, key);
  }

  return team;
}

function createDefaultSetup(): BattleSetup {
  const allyPreset = teamPresets[0];
  const enemyPreset = teamPresets[1];

  return {
    ally:
      allyPreset
        ? createPresetTeamSelection(allyPreset)
        : createFallbackTeamSelection('ally'),

    enemy:
      enemyPreset
        ? createPresetTeamSelection(enemyPreset)
        : createFallbackTeamSelection('enemy'),

    reelProbabilityBiasEnabled:
      true,
  };
}

function cloneSetup(
  setup: BattleSetup,
): BattleSetup {
  return {
    ally: {
      leader:
        setup.ally.leader,
      left:
        setup.ally.left,
      right:
        setup.ally.right,
      items: {
        ...setup.ally.items,
      },
    },

    enemy: {
      leader:
        setup.enemy.leader,
      left:
        setup.enemy.left,
      right:
        setup.enemy.right,
      items: {
        ...setup.enemy.items,
      },
    },

    reelProbabilityBiasEnabled:
      setup.reelProbabilityBiasEnabled ??
      true,
  };
}

const selected = reactive<BattleSetup>(
  props.initialSetup
    ? cloneSetup(props.initialSetup)
    : createDefaultSetup(),
)

const unitPickerTarget = ref<{
  side: 'ally' | 'enemy'
  position: Position
} | null>(null)

const unitPickerAttribute = ref<Attribute | null>(null)

const presetPickerSide = ref<'ally' | 'enemy' | null>(null)

const presetPickerTitle = computed(() => {
  const side = presetPickerSide.value

  if (!side) {
    return ''
  }

  return `プリセットチームを選択（${teamSideLabels[side]}）`
})

const unitPickerTitle = computed(() => {
  const target = unitPickerTarget.value

  if (!target) {
    return ''
  }

  const sideLabel = teamSideLabels[target.side]
  const positionLabel =
    positions.find((position) => {
      return position.key === target.position
    })?.label ?? ''

  return `ユニットを選択（${sideLabel} / ${positionLabel}）`
})

const pickerSelectedUnitId = computed<UnitId>(() => {
  const target = unitPickerTarget.value

  if (!target) {
    return ''
  }

  return selected[target.side][target.position]
})

function openUnitPicker(
  side: 'ally' | 'enemy',
  position: Position,
): void {
  unitPickerTarget.value = {
    side,
    position,
  }
}

function closeUnitPicker(): void {
  unitPickerTarget.value = null
}

function openTeamPresetPicker(side: 'ally' | 'enemy'): void {
  presetPickerSide.value = side
}

function closeTeamPresetPicker(): void {
  presetPickerSide.value = null
}

function resolvePresetItemId(
  preset: TeamPreset,
  position: Position,
): ItemId | null {
  const member = preset.members[position]

  if (
    member.itemId !== undefined &&
    props.items.some((item) => {
      return item.id === member.itemId
    })
  ) {
    return member.itemId
  }

  return getInitialItemIdForUnit(member.unitId)
}

function handleTeamPresetSelected(presetId: string): void {
  const side = presetPickerSide.value

  if (!side) {
    return
  }

  const preset =
    teamPresets.find((candidate) => {
      return candidate.id === presetId
    })

  if (!preset) {
    presetPickerSide.value = null
    return
  }

  selected[side] =
    createPresetTeamSelection(preset)

  presetPickerSide.value = null
}

function handleUnitSelected(unitId: UnitId): void {
  const target = unitPickerTarget.value

  if (!target) {
    return
  }

  const currentUnitId = selected[target.side][target.position]

  if (currentUnitId !== unitId) {
    selected[target.side][target.position] = unitId
    applyDefaultItemForSelectedUnit(target.side, target.position)
  }

  unitPickerTarget.value = null
}

const canStartBattle = computed(() => {
  return (
    selected.ally.leader &&
    selected.ally.left &&
    selected.ally.right &&
    selected.enemy.leader &&
    selected.enemy.left &&
    selected.enemy.right
  )
})

function getUnitName(unitId: UnitId): string {
  return props.units.find((unit) => unit.id === unitId)?.name ?? '未選択'
}

function startBattle() {
  if (!canStartBattle.value) {
    return;
  }

  emit("startBattle", {
    ally: {
      leader:
        selected.ally.leader,
      left:
        selected.ally.left,
      right:
        selected.ally.right,
      items: {
        ...selected.ally.items,
      },
    },

    enemy: {
      leader:
        selected.enemy.leader,
      left:
        selected.enemy.left,
      right:
        selected.enemy.right,
      items: {
        ...selected.enemy.items,
      },
    },

    reelProbabilityBiasEnabled:
      selected.reelProbabilityBiasEnabled,
  });
}

function startAutoBattle() {
  if (!canStartBattle.value) {
    return;
  }

  emit("startAutoBattle", cloneSetup(selected));
}

function getUnitAttributeTextColor(
  unit: UnitDefinition,
): string {
  return (
    unitAttributeTextColors[unit.attribute] ??
    '#ffffff'
  )
}

function getSelectedUnitTextColor(
  unitId: UnitId,
): string {
  const unit = props.units.find((unit) => {
    return unit.id === unitId
  })

  if (!unit) {
    return '#ffffff'
  }

  return getUnitAttributeTextColor(unit)
}

function getFirstItemId(): ItemId | null {
  return props.items[0]?.id ?? null;
}

function getInitialItemIdForUnit(
  unitId: UnitId,
): ItemId | null {
  const unit =
    props.units.find((candidate) => {
      return candidate.id === unitId;
    });

  if (!unit) {
    return getFirstItemId();
  }

  if (
    unit.defaultItemId !== undefined &&
    props.items.some((item) => {
      return (
        item.id ===
        unit.defaultItemId
      );
    })
  ) {
    return unit.defaultItemId;
  }

  return getFirstItemId();
}

function applyDefaultItemForSelectedUnit(
  side: "ally" | "enemy",
  position: Position,
): void {
  const unitId =
    selected[side][position];

  selected[side].items[position] =
    getInitialItemIdForUnit(unitId);
}

function getItemById(
  itemId: ItemId | null,
): ItemDefinition | null {
  if (itemId === null) {
    return null;
  }

  return (
    props.items.find((item) => {
      return item.id === itemId;
    }) ?? null
  );
}

function formatSignedNumber(
  value: number,
): string {
  return value >= 0
    ? `+${value}`
    : `${value}`;
}

function getItemStatDescription(
  item: ItemDefinition,
): string {
  const descriptions: string[] = [];

  const maxHp =
    item.statBonus.maxHp ?? 0;

  const attack =
    item.statBonus.attack ?? 0;

  const speed =
    item.statBonus.speed ?? 0;

  if (maxHp !== 0) {
    descriptions.push(
      `HP${formatSignedNumber(maxHp)}`,
    );
  }

  if (attack !== 0) {
    descriptions.push(
      `攻撃${formatSignedNumber(attack)}`,
    );
  }

  if (speed !== 0) {
    descriptions.push(
      `素早さ${formatSignedNumber(speed)}`,
    );
  }

  return descriptions.join("、");
}

function getItemStatusDescription(
  item: ItemDefinition,
): string {
  if (
    item.startStatusEffects.length === 0
  ) {
    return "";
  }

  const statusNames =
    item.startStatusEffects.map(
      (statusEffect) => {
        return (
          statusEffectDefinitions[
            statusEffect.statusEffectId
          ]?.name ??
          statusEffect.statusEffectId
        );
      },
    );

  return `ゲーム開始時に${statusNames.join("、")}を付与`;
}


</script>

<template>
  <main class="min-h-screen bg-slate-950 text-white p-2 sm:p-6">
    <div class="mx-auto max-w-6xl">
      <header class="mb-4 sm:mb-8">
        <h1 class="text-2xl font-bold text-blue-400 sm:text-3xl">
          ユニット選択
        </h1>
        <p class="mt-2 text-xs text-slate-300 sm:text-base">
          チームAとチームBに、それぞれ3体のユニットを配置してください。
        </p>
      </header>

      <div v-if="validationErrors.length > 0" role="alert"
        class="mb-6 rounded-2xl border border-red-700 bg-red-950 p-4 text-red-100">
        <p class="font-bold">
          ゲームデータにエラーがあります。
        </p>
        <ul class="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li v-for="(error, index) in validationErrors" :key="`${index}-${error}`">
            {{ error }}
          </li>
        </ul>
      </div>

      <div class="grid grid-cols-2 gap-2 sm:gap-6">
        <section class="rounded-2xl border border-blue-800 bg-slate-900 p-2 sm:p-5">
          <div class="mb-2 flex flex-wrap items-center justify-between gap-1 sm:mb-4 sm:gap-2">
            <h2 class="text-base font-bold text-blue-300 sm:text-2xl">
              {{ teamSideLabels.ally }}
            </h2>

            <button
              type="button"
              class="shrink-0 rounded-lg border border-blue-700 bg-blue-950 px-2 py-1 text-[10px] font-bold text-blue-100 transition hover:border-blue-500 hover:bg-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:px-3 sm:py-1.5 sm:text-sm"
              @click="openTeamPresetPicker('ally')"
            >
              プリセットチーム
            </button>
          </div>

          <div class="space-y-2 sm:space-y-4">
            <div v-for="position in positions" :key="position.key"
              class="rounded-xl border border-slate-700 bg-slate-950 p-2 sm:p-4">
              <label class="mb-1 block text-xs font-bold text-slate-200 sm:mb-2 sm:text-base">
                {{ position.label }}
              </label>

              <button type="button"
                class="flex w-full items-center justify-between gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2 py-1.5 text-left text-xs transition hover:border-slate-500 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:gap-3 sm:px-3 sm:py-2 sm:text-base"
                @click="openUnitPicker('ally', position.key)">
                <span class="min-w-0 truncate font-bold" :style="{
                  color: getSelectedUnitTextColor(
                    selected.ally[position.key],
                  ),
                }">
                  {{ getUnitName(selected.ally[position.key]) }}
                </span>
                <span class="shrink-0 rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-200 sm:px-2 sm:text-xs">
                  変更
                </span>
              </button>

              <label class="mb-1 mt-2 block text-xs font-bold text-slate-200 sm:mb-2 sm:mt-4 sm:text-base">
                所持アイテム
              </label>

              <select v-model="selected.ally.items[position.key]"
                class="w-full rounded-lg border border-slate-600 bg-slate-800 px-2 py-1.5 text-xs text-white sm:px-3 sm:py-2 sm:text-sm">
                <option :value="null">
                  アイテムなし
                </option>

                <option v-for="item in items" :key="item.id" :value="item.id">
                  {{ item.name }}
                </option>
              </select>

              <div v-if="getItemById(selected.ally.items[position.key])" class="mt-1 space-y-1 text-[10px] text-slate-400 sm:mt-2 sm:text-xs">
                <p v-if="
                  getItemStatDescription(
                    getItemById(
                      selected.ally.items[position.key],
                    )!,
                  )
                ">
                  {{
                    getItemStatDescription(
                      getItemById(
                        selected.ally.items[position.key],
                      )!,
                    )
                  }}
                </p>

                <p v-if="
                  getItemStatusDescription(
                    getItemById(
                      selected.ally.items[position.key],
                    )!,
                  )
                ">
                  {{
                    getItemStatusDescription(
                      getItemById(
                        selected.ally.items[position.key],
                      )!,
                    )
                  }}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section class="rounded-2xl border border-red-800 bg-slate-900 p-2 sm:p-5">
          <div class="mb-2 flex flex-wrap items-center justify-between gap-1 sm:mb-4 sm:gap-2">
            <h2 class="text-base font-bold text-red-300 sm:text-2xl">
              {{ teamSideLabels.enemy }}
            </h2>

            <button
              type="button"
              class="shrink-0 rounded-lg border border-red-700 bg-red-950 px-2 py-1 text-[10px] font-bold text-red-100 transition hover:border-red-500 hover:bg-red-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 sm:px-3 sm:py-1.5 sm:text-sm"
              @click="openTeamPresetPicker('enemy')"
            >
              プリセットチーム
            </button>
          </div>

          <div class="space-y-2 sm:space-y-4">
            <div v-for="position in positions" :key="position.key"
              class="rounded-xl border border-slate-700 bg-slate-950 p-2 sm:p-4">
              <label class="mb-1 block text-xs font-bold text-slate-200 sm:mb-2 sm:text-base">
                {{ position.label }}
              </label>

              <button type="button"
                class="flex w-full items-center justify-between gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2 py-1.5 text-left text-xs transition hover:border-slate-500 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:gap-3 sm:px-3 sm:py-2 sm:text-base"
                @click="openUnitPicker('enemy', position.key)">
                <span class="min-w-0 truncate font-bold" :style="{
                  color: getSelectedUnitTextColor(
                    selected.enemy[position.key],
                  ),
                }">
                  {{ getUnitName(selected.enemy[position.key]) }}
                </span>
                <span class="shrink-0 rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-200 sm:px-2 sm:text-xs">
                  変更
                </span>
              </button>

              <label class="mb-1 mt-2 block text-xs font-bold text-slate-200 sm:mb-2 sm:mt-4 sm:text-base">
                所持アイテム
              </label>

              <select v-model="selected.enemy.items[position.key]"
                class="w-full rounded-lg border border-slate-600 bg-slate-800 px-2 py-1.5 text-xs text-white sm:px-3 sm:py-2 sm:text-sm">
                <option :value="null">
                  アイテムなし
                </option>

                <option v-for="item in items" :key="item.id" :value="item.id">
                  {{ item.name }}
                </option>
              </select>

              <div v-if="getItemById(selected.enemy.items[position.key])" class="mt-1 space-y-1 text-[10px] text-slate-400 sm:mt-2 sm:text-xs">
                <p v-if="
                  getItemStatDescription(
                    getItemById(
                      selected.enemy.items[position.key],
                    )!,
                  )
                ">
                  {{
                    getItemStatDescription(
                      getItemById(
                        selected.enemy.items[position.key],
                      )!,
                    )
                  }}
                </p>

                <p v-if="
                  getItemStatusDescription(
                    getItemById(
                      selected.enemy.items[position.key],
                    )!,
                  )
                ">
                  {{
                    getItemStatusDescription(
                      getItemById(
                        selected.enemy.items[position.key],
                      )!,
                    )
                  }}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section class="mt-6 rounded-2xl border border-slate-700 bg-slate-900 p-5">
        <div class="flex items-center justify-between gap-4 rounded-xl border border-slate-700 bg-slate-950 p-4">
          <div class="text-left">
            <p class="font-bold text-slate-100">
              リール確率の偏りを反映する
            </p>

            <p class="mt-1 text-sm text-slate-400">
              前半3枠の合計確率を36%、後半3枠の合計確率を64%にします。
            </p>
          </div>

          <label class="relative inline-flex cursor-pointer items-center">
            <input v-model="selected.reelProbabilityBiasEnabled" type="checkbox" class="peer sr-only">

            <span class="h-7 w-12 rounded-full bg-slate-600 transition-colors
             after:absolute after:left-1 after:top-1 after:h-5 after:w-5
             after:rounded-full after:bg-white after:transition-transform
             peer-checked:bg-blue-600
             peer-checked:after:translate-x-5
             peer-focus-visible:ring-2
             peer-focus-visible:ring-blue-400
             peer-focus-visible:ring-offset-2
             peer-focus-visible:ring-offset-slate-950" />
          </label>
        </div>
        <div class="mt-6 flex flex-wrap gap-3">
          <button
            class="rounded-xl bg-blue-600 px-6 py-3 font-bold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-600"
            :disabled="!canStartBattle" @click="startBattle">
            戦闘開始
          </button>
          <button
            class="rounded-xl bg-emerald-600 px-6 py-3 font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-600"
            :disabled="!canStartBattle" @click="startAutoBattle">
            オート対戦
          </button>
        </div>
      </section>
    </div>

    <UnitPickerModal
      v-if="unitPickerTarget"
      :units="sortedUnits"
      :selected-unit-id="pickerSelectedUnitId"
      :title="unitPickerTitle"
      :attribute-colors="unitAttributeTextColors"
      :selected-attribute="unitPickerAttribute"
      @select="handleUnitSelected"
      @close="closeUnitPicker"
      @attribute-change="unitPickerAttribute = $event"
    />

    <TeamPresetModal
      v-if="presetPickerSide"
      :presets="teamPresets"
      :units="units"
      :items="items"
      :title="presetPickerTitle"
      :attribute-colors="unitAttributeTextColors"
      @select="handleTeamPresetSelected"
      @close="closeTeamPresetPicker"
    />
  </main>
</template>