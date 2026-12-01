<template>
  <div data-testid="seraphine-rune-picker" class="p-4 flex flex-col gap-3">
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <img
          v-if="activeKeystoneIcon"
          :src="activeKeystoneIcon"
          :alt="activeKeystoneName"
          width="24"
          height="24"
          class="h-6 w-6 rounded-full ring-1 ring-pink-400/50 bg-slate-950 shrink-0"
        />
        <div class="min-w-0">
          <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Rune Page (Custom)
          </h2>
          <p class="text-[11px] text-slate-400 truncate">
            {{
              primaryTree
                ? `${activeKeystoneName} · ${primaryTree.name}${secondaryTree ? ` / ${secondaryTree.name}` : ''}`
                : 'No runes selected'
            }}
          </p>
        </div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button
          v-if="hasAnyRuneSelected"
          type="button"
          data-testid="sera-rune-clear"
          class="px-2 py-1 rounded-lg bg-slate-900/80 border border-white/[0.08] text-[11px] font-mono text-slate-400 hover:text-rose-300 hover:border-rose-400/40 cursor-pointer"
          @click="clearRunes"
        >
          Clear
        </button>
        <button
          type="button"
          data-testid="sera-rune-toggle"
          :aria-expanded="expanded"
          class="px-2.5 py-1 rounded-lg bg-slate-900/80 border border-white/[0.1] text-xs font-mono text-pink-200 hover:border-pink-400/50 cursor-pointer"
          @click="expanded = !expanded"
        >
          {{ expanded ? 'Hide' : 'Edit Runes' }}
        </button>
      </div>
    </div>

    <!-- Active Rune Bonuses Pill Summary -->
    <div class="flex flex-wrap gap-1.5 text-[11px] font-mono">
      <span v-if="bonuses.bonusAp > 0" class="px-2 py-0.5 rounded-md bg-pink-500/15 text-pink-200">
        +{{ Math.round(bonuses.bonusAp) }} AP
      </span>
      <span v-if="bonuses.bonusAh + bonuses.basicAh > 0" class="px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-200">
        +{{ bonuses.bonusAh + bonuses.basicAh }} AH
      </span>
      <span v-if="bonuses.bonusHspPct > 0" class="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-200">
        +{{ bonuses.bonusHspPct }}% HSP
      </span>
      <span v-if="bonuses.bonusMana > 0" class="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-200">
        +{{ bonuses.bonusMana }} Mana
      </span>
      <span v-if="bonuses.bonusAsPct > 0" class="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-200">
        +{{ bonuses.bonusAsPct }}% AS
      </span>
      <span v-if="bonuses.bonusHp > 0" class="px-2 py-0.5 rounded-md bg-lime-500/15 text-lime-200">
        +{{ bonuses.bonusHp }} HP
      </span>
    </div>

    <!-- Full Interactive Rune Selector -->
    <div v-if="expanded" class="flex flex-col gap-3.5 pt-1">
      <!-- PRIMARY TREE -->
      <div class="rounded-xl bg-slate-950/60 border border-white/[0.07] p-3 flex flex-col gap-2.5">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-semibold uppercase tracking-wider text-pink-300">
            Primary Path
          </span>
          <div class="flex items-center gap-1.5">
            <button
              v-for="tree in orderedTrees"
              :key="tree.id"
              type="button"
              :title="tree.name"
              :aria-pressed="runes.primaryTreeId === tree.id"
              :data-testid="`sera-primary-tree-${tree.id}`"
              :class="
                runes.primaryTreeId === tree.id
                  ? 'ring-2 ring-pink-400 bg-pink-500/20 opacity-100'
                  : 'opacity-45 hover:opacity-80 bg-slate-900'
              "
              class="h-7 w-7 rounded-full flex items-center justify-center transition-all cursor-pointer"
              @click="selectPrimaryTree(tree)"
            >
              <img :src="getRuneIconUrl(tree.icon)" :alt="tree.name" width="18" height="18" class="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        <div v-if="primaryTree" class="flex flex-col gap-2">
          <div
            v-for="(slot, slotIdx) in primaryTree.slots"
            :key="slotIdx"
            class="flex items-center justify-around gap-1 py-1"
            :class="slotIdx === 0 ? 'border-b border-white/[0.06] pb-2' : ''"
          >
            <button
              v-for="rune in slot.runes"
              :key="rune.id"
              type="button"
              :title="rune.name"
              :aria-pressed="isPrimarySelected(slotIdx, rune.id)"
              :data-testid="`sera-rune-${rune.id}`"
              :class="
                isPrimarySelected(slotIdx, rune.id)
                  ? 'ring-2 ring-pink-400 bg-pink-500/20 opacity-100 scale-105'
                  : 'opacity-40 hover:opacity-80 grayscale-[40%]'
              "
              class="rounded-full p-0.5 transition-all cursor-pointer"
              @click="selectPrimaryRune(slotIdx, rune.id)"
            >
              <img
                :src="getRuneIconUrl(rune.icon)"
                :alt="rune.name"
                :width="slotIdx === 0 ? 34 : 26"
                :height="slotIdx === 0 ? 34 : 26"
                :class="slotIdx === 0 ? 'h-8.5 w-8.5' : 'h-6.5 w-6.5'"
                class="rounded-full object-cover"
              />
            </button>
          </div>
        </div>
      </div>

      <!-- SECONDARY TREE -->
      <div class="rounded-xl bg-slate-950/60 border border-white/[0.07] p-3 flex flex-col gap-2.5">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            Secondary Path
          </span>
          <div class="flex items-center gap-1.5">
            <button
              v-for="tree in secondaryTrees"
              :key="tree.id"
              type="button"
              :title="tree.name"
              :aria-pressed="runes.secondaryTreeId === tree.id"
              :data-testid="`sera-secondary-tree-${tree.id}`"
              :class="
                runes.secondaryTreeId === tree.id
                  ? 'ring-2 ring-emerald-400 bg-emerald-500/20 opacity-100'
                  : 'opacity-45 hover:opacity-80 bg-slate-900'
              "
              class="h-7 w-7 rounded-full flex items-center justify-center transition-all cursor-pointer"
              @click="selectSecondaryTree(tree)"
            >
              <img :src="getRuneIconUrl(tree.icon)" :alt="tree.name" width="18" height="18" class="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        <div v-if="secondaryTree" class="flex flex-col gap-1.5">
          <div
            v-for="(slot, idx) in secondaryTree.slots.slice(1)"
            :key="idx"
            class="flex items-center justify-around gap-1 py-0.5"
          >
            <button
              v-for="rune in slot.runes"
              :key="rune.id"
              type="button"
              :title="rune.name"
              :aria-pressed="isSecondarySelected(rune.id)"
              :data-testid="`sera-sec-rune-${rune.id}`"
              :class="
                isSecondarySelected(rune.id)
                  ? 'ring-2 ring-emerald-400 bg-emerald-500/20 opacity-100 scale-105'
                  : 'opacity-40 hover:opacity-80 grayscale-[40%]'
              "
              class="rounded-full p-0.5 transition-all cursor-pointer"
              @click="toggleSecondaryRune(rune.id, slot.runes.map((r) => r.id))"
            >
              <img
                :src="getRuneIconUrl(rune.icon)"
                :alt="rune.name"
                width="26"
                height="26"
                class="h-6.5 w-6.5 rounded-full object-cover"
              />
            </button>
          </div>
        </div>
      </div>

      <!-- GATHERING STORM STACKS (shown when Gathering Storm 8236 is equipped) -->
      <div
        v-if="hasGatheringStorm"
        data-testid="sera-gathering-storm-control"
        class="rounded-xl bg-slate-950/60 border border-pink-400/30 p-3 flex flex-col gap-2"
      >
        <div class="flex items-center justify-between text-xs">
          <span class="font-semibold text-pink-200">Gathering Storm Stacks</span>
          <span class="font-mono font-bold text-pink-300 tabular-nums">
            {{ gatheringStormStacks }} ({{ gatheringStormStacks * 10 }}m) → +{{ gatheringStormAp }} AP
          </span>
        </div>
        <div class="grid grid-cols-7 gap-1">
          <button
            v-for="n in [0, 1, 2, 3, 4, 5, 6]"
            :key="n"
            type="button"
            :data-testid="`sera-gs-stack-${n}`"
            :aria-pressed="gatheringStormStacks === n"
            :class="
              gatheringStormStacks === n
                ? 'bg-pink-500/25 text-pink-100 border-pink-400/60'
                : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
            "
            class="py-1 rounded-md border text-[11px] font-mono font-semibold cursor-pointer tabular-nums"
            @click="runes.gatheringStormStacks = n"
          >
            {{ n }}
          </button>
        </div>
      </div>

      <!-- STAT SHARDS -->
      <div class="rounded-xl bg-slate-950/60 border border-white/[0.07] p-3 flex flex-col gap-2">
        <span class="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
          Stat Shards
        </span>

        <div class="grid grid-cols-3 gap-1.5">
          <button
            v-for="opt in offenseShardOpts"
            :key="opt.id"
            type="button"
            :data-testid="`sera-shard-off-${opt.id}`"
            :aria-pressed="runes.shardOffense === opt.id"
            :class="
              runes.shardOffense === opt.id
                ? 'bg-amber-500/20 text-amber-200 border-amber-400/60'
                : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
            "
            class="px-1.5 py-1 rounded-md border text-[11px] font-mono font-semibold cursor-pointer"
            @click="runes.shardOffense = runes.shardOffense === opt.id ? 'none' : opt.id"
          >
            {{ opt.label }}
          </button>
        </div>

        <div class="grid grid-cols-3 gap-1.5">
          <button
            v-for="opt in flexShardOpts"
            :key="opt.id"
            type="button"
            :data-testid="`sera-shard-flex-${opt.id}`"
            :aria-pressed="runes.shardFlex === opt.id"
            :class="
              runes.shardFlex === opt.id
                ? 'bg-amber-500/20 text-amber-200 border-amber-400/60'
                : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
            "
            class="px-1.5 py-1 rounded-md border text-[11px] font-mono font-semibold cursor-pointer"
            @click="runes.shardFlex = runes.shardFlex === opt.id ? 'none' : opt.id"
          >
            {{ opt.label }}
          </button>
        </div>

        <div class="grid grid-cols-3 gap-1.5">
          <button
            v-for="opt in defenseShardOpts"
            :key="opt.id"
            type="button"
            :data-testid="`sera-shard-def-${opt.id}`"
            :aria-pressed="runes.shardDefense === opt.id"
            :class="
              runes.shardDefense === opt.id
                ? 'bg-amber-500/20 text-amber-200 border-amber-400/60'
                : 'bg-slate-900/70 text-slate-400 border-white/[0.08] hover:text-slate-200'
            "
            class="px-1.5 py-1 rounded-md border text-[11px] font-mono font-semibold cursor-pointer"
            @click="runes.shardDefense = runes.shardDefense === opt.id ? 'none' : opt.id"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { getRuneIconUrl } from '@/data/runeService'
import type { SeraphineDefenseShard, SeraphineFlexShard, SeraphineOffenseShard, SeraphineRunePage } from '@/engine/studies/seraphine/constants'
import type { SeraphineRuneBonusSummary } from '@/engine/studies/seraphine/stats'
import type { RuneKeystone } from '@/types/runes'

const props = defineProps<{
  runes: SeraphineRunePage
  trees: RuneKeystone[]
  bonuses: SeraphineRuneBonusSummary
}>()

const expanded = ref(false)

// Official League of Legends client tree order: Precision -> Domination -> Sorcery -> Resolve -> Inspiration
const OFFICIAL_TREE_ORDER: ReadonlyArray<number> = [8000, 8100, 8200, 8400, 8300]

const orderedTrees = computed(() =>
  [...props.trees].sort((a, b) => {
    const idxA = OFFICIAL_TREE_ORDER.indexOf(a.id)
    const idxB = OFFICIAL_TREE_ORDER.indexOf(b.id)
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB)
  }),
)

const primaryTree = computed(() =>
  orderedTrees.value.find((t) => t.id === props.runes.primaryTreeId),
)
const secondaryTrees = computed(() =>
  orderedTrees.value.filter((t) => t.id !== props.runes.primaryTreeId),
)
const secondaryTree = computed(() =>
  orderedTrees.value.find((t) => t.id === props.runes.secondaryTreeId),
)

const activeKeystone = computed(() => {
  const keystones = primaryTree.value?.slots[0]?.runes ?? []
  return keystones.find((r) => r.id === props.runes.keystoneId)
})
const activeKeystoneName = computed(() => activeKeystone.value?.name ?? 'None')
const activeKeystoneIcon = computed(() =>
  activeKeystone.value ? getRuneIconUrl(activeKeystone.value.icon) : '',
)

const hasAnyRuneSelected = computed(
  () =>
    props.runes.primaryTreeId !== 0 ||
    props.runes.secondaryTreeId !== 0 ||
    props.runes.shardOffense !== 'none' ||
    props.runes.shardFlex !== 'none' ||
    props.runes.shardDefense !== 'none',
)

const hasGatheringStorm = computed(
  () =>
    props.runes.primarySlot3Id === 8236 ||
    props.runes.secondaryRune1Id === 8236 ||
    props.runes.secondaryRune2Id === 8236,
)
const gatheringStormStacks = computed(() => props.runes.gatheringStormStacks ?? 0)
const gatheringStormAp = computed(
  () => 4 * gatheringStormStacks.value * (gatheringStormStacks.value + 1),
)

const clearRunes = () => {
  props.runes.primaryTreeId = 0
  props.runes.keystoneId = 0
  props.runes.primarySlot1Id = 0
  props.runes.primarySlot2Id = 0
  props.runes.primarySlot3Id = 0
  props.runes.secondaryTreeId = 0
  props.runes.secondaryRune1Id = 0
  props.runes.secondaryRune2Id = 0
  props.runes.shardOffense = 'none'
  props.runes.shardFlex = 'none'
  props.runes.shardDefense = 'none'
  props.runes.gatheringStormStacks = 0
}

const isPrimarySelected = (slotIdx: number, runeId: number): boolean => {
  if (slotIdx === 0) {
    return props.runes.keystoneId === runeId
  }
  if (slotIdx === 1) {
    return props.runes.primarySlot1Id === runeId
  }
  if (slotIdx === 2) {
    return props.runes.primarySlot2Id === runeId
  }
  return props.runes.primarySlot3Id === runeId
}

const selectPrimaryTree = (tree: RuneKeystone) => {
  if (props.runes.primaryTreeId === tree.id) {
    props.runes.primaryTreeId = 0
    props.runes.keystoneId = 0
    props.runes.primarySlot1Id = 0
    props.runes.primarySlot2Id = 0
    props.runes.primarySlot3Id = 0
    return
  }
  props.runes.primaryTreeId = tree.id
  props.runes.keystoneId = 0
  props.runes.primarySlot1Id = 0
  props.runes.primarySlot2Id = 0
  props.runes.primarySlot3Id = 0
  if (props.runes.secondaryTreeId === tree.id) {
    props.runes.secondaryTreeId = 0
    props.runes.secondaryRune1Id = 0
    props.runes.secondaryRune2Id = 0
  }
}

const selectPrimaryRune = (slotIdx: number, runeId: number) => {
  if (slotIdx === 0) {
    props.runes.keystoneId = props.runes.keystoneId === runeId ? 0 : runeId
  } else if (slotIdx === 1) {
    props.runes.primarySlot1Id = props.runes.primarySlot1Id === runeId ? 0 : runeId
  } else if (slotIdx === 2) {
    props.runes.primarySlot2Id = props.runes.primarySlot2Id === runeId ? 0 : runeId
  } else {
    props.runes.primarySlot3Id = props.runes.primarySlot3Id === runeId ? 0 : runeId
  }
}

const selectSecondaryTree = (tree: RuneKeystone) => {
  if (props.runes.secondaryTreeId === tree.id) {
    props.runes.secondaryTreeId = 0
    props.runes.secondaryRune1Id = 0
    props.runes.secondaryRune2Id = 0
    return
  }
  props.runes.secondaryTreeId = tree.id
  props.runes.secondaryRune1Id = 0
  props.runes.secondaryRune2Id = 0
}

const isSecondarySelected = (runeId: number): boolean =>
  runeId !== 0 &&
  (props.runes.secondaryRune1Id === runeId || props.runes.secondaryRune2Id === runeId)

const toggleSecondaryRune = (runeId: number, rowRuneIds: number[]) => {
  if (props.runes.secondaryRune1Id === runeId) {
    props.runes.secondaryRune1Id = 0
    return
  }
  if (props.runes.secondaryRune2Id === runeId) {
    props.runes.secondaryRune2Id = 0
    return
  }
  if (rowRuneIds.includes(props.runes.secondaryRune1Id)) {
    props.runes.secondaryRune1Id = runeId
  } else if (rowRuneIds.includes(props.runes.secondaryRune2Id)) {
    props.runes.secondaryRune2Id = runeId
  } else if (props.runes.secondaryRune1Id === 0) {
    props.runes.secondaryRune1Id = runeId
  } else if (props.runes.secondaryRune2Id === 0) {
    props.runes.secondaryRune2Id = runeId
  } else {
    props.runes.secondaryRune1Id = props.runes.secondaryRune2Id
    props.runes.secondaryRune2Id = runeId
  }
}

const offenseShardOpts: Array<{ id: SeraphineOffenseShard; label: string }> = [
  { id: 'ap', label: '+9 AP' },
  { id: 'as', label: '+10% AS' },
  { id: 'ah', label: '+8 AH' },
]

const flexShardOpts: Array<{ id: SeraphineFlexShard; label: string }> = [
  { id: 'ap', label: '+9 AP' },
  { id: 'ms', label: '+2% MS' },
  { id: 'hp_scale', label: '+HP/Lv' },
]

const defenseShardOpts: Array<{ id: SeraphineDefenseShard; label: string }> = [
  { id: 'hp_flat', label: '+65 HP' },
  { id: 'tenacity', label: '+10% Ten' },
  { id: 'hp_scale', label: '+HP/Lv' },
]
</script>
