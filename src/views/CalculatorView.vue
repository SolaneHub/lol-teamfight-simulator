<template>
  <div
    class="flex-1 flex flex-col gap-5 sm:gap-6 p-3 sm:p-6 w-full max-w-none bg-[#0b0f17] text-slate-200 font-sans min-h-dvh text-sm"
  >
    <!-- TOP SLIM BAR: TITLE & PRESETS -->
    <div
      class="flex flex-wrap items-center justify-between gap-4 bg-[#131926] border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl"
    >
      <div class="flex items-center gap-3 min-w-0">
        <span aria-hidden="true" class="text-2xl shrink-0">⚔️</span>
        <div class="min-w-0">
          <h1 class="type-display font-bold text-white uppercase tracking-wide">
            Damage Calculator &amp; DPS Simulator
          </h1>
          <p class="text-sm text-slate-400">
            Real-time combat exchange between Blue and Red squads with continuous spell cooldowns,
            Attack Speed pacing, and DoTs
          </p>
        </div>
      </div>

      <!-- Presets for fast setup -->
      <div class="flex items-center gap-2 flex-wrap text-sm">
        <span class="text-xs uppercase font-bold text-slate-400 mr-1 w-full sm:w-auto">
          Presets:
        </span>
        <button
          v-for="p in presetOptions"
          :key="p.id"
          type="button"
          :aria-pressed="isPresetActive(p.id)"
          @click="setPresetScenario(p.id)"
          class="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all border cursor-pointer"
          :class="
            isPresetActive(p.id)
              ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500 shadow-sm'
              : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
          "
        >
          {{ p.label }}
        </button>
      </div>
    </div>

    <!-- DDragon loading & empty-draft state -->
    <div
      v-if="ddragonIsLoading && allChampions.length === 0"
      data-testid="calculator-loading"
      class="flex items-center gap-3 bg-[#131926] border border-slate-800 rounded-2xl px-4 py-3 text-xs sm:text-sm text-slate-300"
    >
      <progress
        aria-label="Loading champion data"
        class="w-24 h-1.5 accent-cyan-400 shrink-0"
      ></progress>
      <span>Loading champion data...</span>
    </div>
    <div
      v-else-if="!ddragonIsLoading && !ddragonError && !hasAssignedChampions"
      data-testid="calculator-empty-draft"
      class="flex flex-wrap items-center justify-between gap-3 bg-[#131926] border border-dashed border-slate-700 rounded-2xl px-4 py-3 text-xs sm:text-sm text-slate-300"
    >
      <span>
        No champions assigned yet. Add at least one champion in Draft &amp; Workshop to run
        accurate combat exchanges.
      </span>
      <router-link
        to="/"
        data-testid="calculator-empty-draft-cta"
        class="shrink-0 inline-flex items-center px-3.5 py-1.5 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/60 font-semibold hover:bg-cyan-500/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#131926]"
      >
        Open Draft &amp; Workshop
      </router-link>
    </div>

    <!-- MAIN 3-COLUMN VERTICAL ARENA -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6 w-full items-start">
      <SquadPanel side="blue" :draft="blueDraft" :selected-slot-ids="selectedAttackerSlotIds" :selected-slots="selectedAttackerSlots" :get-calculated-stats-for-slot="getCalculatedStatsForSlot" :get-champion-end-state="getChampionEndState" @toggle-slot="toggleAttackerSlot" @open-workbench="openWorkbenchForSlot" />
      <!-- ================================================================= -->
      <!-- CENTER COLUMN: ALL COMMON ELEMENTS BETWEEN BLUE & RED             -->
      <!-- ================================================================= -->
      <div class="xl:col-span-6 flex flex-col gap-5 sm:gap-6 order-1 xl:order-2 min-w-0">
        <MatchupScoreboard
          :combat-results="combatResults"
          :blue-damage-share-pct="blueDamageSharePct"
          :selected-attacker-slots="selectedAttackerSlots"
          :selected-defender-slots="selectedDefenderSlots"
        />
        <ObjectiveBuffsPanel
          v-model:blue-buffs="attackerBuffs"
          v-model:red-buffs="defenderBuffs"
        />
        <ComboBuilder
          v-model:actor-id="actionCreatorActorId"
          v-model:spell="actionCreatorSpell"
          v-model:time="actionCreatorTime"
          v-model:target-ids="actionCreatorTargetIds"
          v-model:enforce-cooldowns="enforceCooldowns"
          :selected-attacker-slots="selectedAttackerSlots"
          :selected-defender-slots="selectedDefenderSlots"
          :available-targets="availableTargets"
          :selected-actor-slot="selectedActorSlot"
          :selected-actor-stats="selectedActorStats"
          :teamfight-actions-count="teamfightActions.length"
          :is-selected-spell-on-cooldown="isSelectedSpellOnCooldown"
          :last-cast-time-for-selected-spell="lastCastTimeForSelectedSpell"
          :next-ready-time-for-selected-spell="nextReadyTimeForSelectedSpell"
          :is-all-targets-selected="isAllTargetsSelected"
          :last-combat-event-time="lastCombatEventTime"
          :last-combat-event-action="lastCombatEventAction"
          :get-short-ability-name="getShortAbilityName"
          :get-ability-full-tooltip="getAbilityFullTooltip"
          :get-spell-badge-info="getSpellBadgeInfo"
          @select-spell="selectSpellAction"
          @snap-to-ready="snapToReadyTime"
          @snap-to-last-event="snapToLastEventTime"
          @toggle-select-all-targets="toggleSelectAllTargets"
          @submit-action="submitTeamfightAction"
          @clear-actions="clearActionsAndResetTime"
        />
        <!-- 3. TABS SELECTOR FOR CENTER BODY: ACTIONS SEQUENCE VS LOG -->
        <div
          class="flex items-center justify-between border-b border-slate-800 pb-2 text-xs sm:text-sm"
        >
          <div class="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              :aria-pressed="centerViewTab === 'all'"
              @click="centerViewTab = 'all'"
              class="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer whitespace-nowrap"
              :class="
                centerViewTab === 'all'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-extrabold shadow'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:text-white'
              "
            >
              👁️ Full View
            </button>
            <button
              type="button"
              :aria-pressed="centerViewTab === 'actions'"
              @click="centerViewTab = 'actions'"
              class="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer whitespace-nowrap"
              :class="
                centerViewTab === 'actions'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-extrabold shadow'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:text-white'
              "
            >
              ⚡ Action Sequence ({{ teamfightActions.length }})
            </button>
            <button
              type="button"
              :aria-pressed="centerViewTab === 'log'"
              @click="centerViewTab = 'log'"
              class="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer whitespace-nowrap"
              :class="
                centerViewTab === 'log'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-extrabold shadow'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:text-white'
              "
            >
              📜 Combat Log ({{ filteredEvents.length }})
            </button>
          </div>
        </div>

        <ActionsSequence :center-view-tab="centerViewTab" :teamfight-actions="teamfightActions" :get-slot-by-id="getSlotById" :get-target-slots="getTargetSlots" @move-up="moveActionUp" @move-down="moveActionDown" @remove="removeTeamfightAction" />
        <CombatLogFeed
          v-model:event-filter="eventFilter"
          v-model:action-creator-time="actionCreatorTime"
          :center-view-tab="centerViewTab"
          :filtered-events="filteredEvents"
          :combat-results="combatResults"
        />
      </div>
      <SquadPanel side="red" :draft="redDraft" :selected-slot-ids="selectedDefenderSlotIds" :selected-slots="selectedDefenderSlots" :get-calculated-stats-for-slot="getCalculatedStatsForSlot" :get-champion-end-state="getChampionEndState" @toggle-slot="toggleDefenderSlot" @open-workbench="openWorkbenchForSlot" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import ActionsSequence from '@/components/calculator/ActionsSequence.vue'
import CombatLogFeed from '@/components/calculator/CombatLogFeed.vue'
import ComboBuilder from '@/components/calculator/ComboBuilder.vue'
import MatchupScoreboard from '@/components/calculator/MatchupScoreboard.vue'
import ObjectiveBuffsPanel from '@/components/calculator/ObjectiveBuffsPanel.vue'
import SquadPanel from '@/components/calculator/SquadPanel.vue'
import { getChampionDefaultAdaptiveType } from '@/data/championService'
import { getSpellEffectiveCooldown, runCombatSimulation } from '@/engine/combat/combatSimulationService'
import { calculateStats } from '@/engine/formulas/draftService'
import { detectItemPassives } from '@/engine/formulas/itemPassiveService'
import { calculateMonsterBuffStats } from '@/engine/formulas/monsterService'
import { useCalculatorStore } from '@/stores/calculator'
import { useDDragonStore } from '@/stores/ddragon'
import { useDraftStore } from '@/stores/draft'
import type { DraftSlot } from '@/types/draft'
import type { CalculatorSlotStats } from '@/utils/calculatorDisplay'

const router = useRouter()
const ddragonStore = useDDragonStore()
const draftStore = useDraftStore()
const calculatorStore = useCalculatorStore()

const { allChampions, isLoading: ddragonIsLoading, error: ddragonError } =
  storeToRefs(ddragonStore)
const { blueDraft, redDraft } = storeToRefs(draftStore)
const { selectCustomizerSlot } = draftStore

const hasAssignedChampions = computed(
  () =>
    blueDraft.value.some((s) => s.champion !== null) ||
    redDraft.value.some((s) => s.champion !== null),
)

const {
  selectedAttackerSlotIds,
  selectedDefenderSlotIds,
  enforceCooldowns,
  teamfightActions,
  attackerBuffs,
  defenderBuffs,
} = storeToRefs(calculatorStore)

const { addTeamfightAction, removeTeamfightAction, clearComboSequence, setPresetScenario } =
  calculatorStore

// Presets
const presetOptions = [
  { id: '1v1', label: '⚔️ 1v1 Duel' },
  { id: '1v2', label: '⚔️ 1v2 Gank' },
  { id: '2v2', label: '⚔️ 2v2 Skirmish' },
  { id: '3v3', label: '⚔️ 3v3 Dragon' },
  { id: '5v5', label: '⚔️ 5v5 Teamfight' },
] as const

const isPresetActive = (presetId: string) => {
  if (presetId === '1v1') {
    return selectedAttackerSlotIds.value.length === 1 && selectedDefenderSlotIds.value.length === 1
  }
  if (presetId === '1v2') {
    return selectedAttackerSlotIds.value.length === 1 && selectedDefenderSlotIds.value.length === 2
  }
  if (presetId === '2v2') {
    return selectedAttackerSlotIds.value.length === 2 && selectedDefenderSlotIds.value.length === 2
  }
  if (presetId === '3v3') {
    return selectedAttackerSlotIds.value.length === 3 && selectedDefenderSlotIds.value.length === 3
  }
  if (presetId === '5v5') {
    return selectedAttackerSlotIds.value.length === 5 && selectedDefenderSlotIds.value.length === 5
  }
  return false
}

// Center view mode tab: 'all' (both actions sequence and log) | 'actions' | 'log'
const centerViewTab = ref<'all' | 'actions' | 'log'>('all')

// Slot helpers
const selectedAttackerSlots = computed<DraftSlot[]>(() => blueDraft.value.filter((s) => selectedAttackerSlotIds.value.includes(s.id)))

const selectedDefenderSlots = computed<DraftSlot[]>(() => redDraft.value.filter((s) => selectedDefenderSlotIds.value.includes(s.id)))

const toggleAttackerSlot = (slotId: number) => {
  const idx = selectedAttackerSlotIds.value.indexOf(slotId)
  if (idx > -1) {
    if (selectedAttackerSlotIds.value.length > 1) {
      selectedAttackerSlotIds.value.splice(idx, 1)
    }
  } else {
    selectedAttackerSlotIds.value.push(slotId)
  }
}

const toggleDefenderSlot = (slotId: number) => {
  const idx = selectedDefenderSlotIds.value.indexOf(slotId)
  if (idx > -1) {
    if (selectedDefenderSlotIds.value.length > 1) {
      selectedDefenderSlotIds.value.splice(idx, 1)
    }
  } else {
    selectedDefenderSlotIds.value.push(slotId)
  }
}

const getSlotById = (slotId: number): DraftSlot | undefined => [...blueDraft.value, ...redDraft.value].find((s) => s.id === slotId)

const getTargetSlots = (targetIds: number[]): DraftSlot[] => (targetIds.map((id) => getSlotById(id)).filter(Boolean) as DraftSlot[])

// Action Creator State
const actionCreatorActorId = ref<number>(1)
const actionCreatorSpell = ref<'Q' | 'W' | 'E' | 'R' | 'P' | 'AA'>('Q')
const actionCreatorTime = ref<number>(0.0)

// Active Actor details & cooldown stats
const selectedActorSlot = computed(() => getSlotById(actionCreatorActorId.value))
const selectedActorStats = computed(() =>
  selectedActorSlot.value ? getCalculatedStatsForSlot(selectedActorSlot.value) : null,
)

const getSpellCd = (spellKey: 'Q' | 'W' | 'E' | 'R') => {
  if (!selectedActorSlot.value) { return 8 }
  const ah = selectedActorStats.value?.abilityHaste ?? 0
  return getSpellEffectiveCooldown(selectedActorSlot.value, spellKey, ah)
}

const getSpellBadgeInfo = (act: 'Q' | 'W' | 'E' | 'R' | 'AA' | 'P') => {
  if (act === 'AA') {
    const as = selectedActorStats.value?.as || 0.65
    return `${(1 / as).toFixed(1)}s AS`
  }
  if (act === 'P') { return 'Innate' }
  const cd = getSpellCd(act)
  return `${cd}s CD`
}

const getShortAbilityName = (act: 'P' | 'Q' | 'W' | 'E' | 'R' | 'AA') => {
  if (act === 'P') { return 'Passive' }
  if (act === 'AA') { return 'Attack' }
  if (act === 'R') { return 'Ultimate' }
  return `Spell ${act}`
}

const getAbilityFullTooltip = (act: 'P' | 'Q' | 'W' | 'E' | 'R' | 'AA') => {
  if (!selectedActorSlot.value?.champion) { return '' }
  const cName = selectedActorSlot.value.champion.name
  if (act === 'P') {
    const pName = selectedActorSlot.value.champion.passive?.name || 'Passive'
    return `${cName} Passive: ${pName}`
  }
  if (act === 'AA') {
    const as = (1 / (selectedActorStats.value?.as || 0.65)).toFixed(1)
    return `${cName} Basic Attack (${as}s AS)`
  }
  const idx = { Q: 0, W: 1, E: 2, R: 3 }[act]
  const sName = selectedActorSlot.value.champion.spells?.[idx]?.name || `Spell ${act}`
  const cd = getSpellCd(act)
  return `${cName} [${act}]: ${sName} (${cd}s CD)`
}

// Track when this spell was last scheduled for the actor
const lastCastTimeForSelectedSpell = computed(() => {
  const acts = teamfightActions.value.filter(
    (a) => a.actorSlotId === actionCreatorActorId.value && a.action === actionCreatorSpell.value,
  )
  if (acts.length === 0) { return -1 }
  return Math.max(...acts.map((a) => a.timestamp ?? 0))
})

const nextReadyTimeForSelectedSpell = computed(() => {
  if (['AA', 'P'].includes(actionCreatorSpell.value)) { return 0 }
  if (lastCastTimeForSelectedSpell.value < 0) { return 0 }
  const cd = getSpellCd(actionCreatorSpell.value as 'Q' | 'W' | 'E' | 'R')
  return Math.round((lastCastTimeForSelectedSpell.value + cd) * 10) / 10
})

const isSelectedSpellOnCooldown = computed(() => {
  if (['AA', 'P'].includes(actionCreatorSpell.value)) { return false }
  if (lastCastTimeForSelectedSpell.value < 0) { return false }
  return actionCreatorTime.value < nextReadyTimeForSelectedSpell.value - 0.05
})

const snapToReadyTime = () => {
  actionCreatorTime.value = nextReadyTimeForSelectedSpell.value
}

const selectSpellAction = (act: 'Q' | 'W' | 'E' | 'R' | 'AA' | 'P') => {
  actionCreatorSpell.value = act
  // If this spell was already cast and would be on cooldown at current time, snap to ready
  if (['Q', 'W', 'E', 'R'].includes(act)) {
    const acts = teamfightActions.value.filter(
      (a) => a.actorSlotId === actionCreatorActorId.value && a.action === act,
    )
    if (acts.length > 0) {
      const lastT = Math.max(...acts.map((a) => a.timestamp ?? 0))
      const cd = getSpellCd(act as 'Q' | 'W' | 'E' | 'R')
      const readyAt = Math.round((lastT + cd) * 10) / 10
      if (actionCreatorTime.value < readyAt) {
        actionCreatorTime.value = readyAt
      }
    }
  }
}

// Opponents dynamically computed based on acting champion's side
const availableTargets = computed(() => {
  const isBlueActor = actionCreatorActorId.value <= 5
  return isBlueActor ? selectedDefenderSlots.value : selectedAttackerSlots.value
})

const actionCreatorTargetIds = ref<number[]>([6])

// Keep actor and target selections synchronized with active squad slots
watch(
  [actionCreatorActorId, selectedAttackerSlotIds, selectedDefenderSlotIds],
  ([actorId, blueIds, redIds], prev) => {
    const allActiveIds = [...blueIds, ...redIds]
    let resolvedActorId = actorId
    if (!allActiveIds.includes(resolvedActorId)) {
      const fallbackActor = blueIds[0] ?? redIds[0]
      if (fallbackActor !== undefined) {
        resolvedActorId = fallbackActor
        actionCreatorActorId.value = fallbackActor
      }
    }

    const isBlue = resolvedActorId <= 5
    const oppIds = isBlue ? redIds : blueIds
    const actorChanged = !prev || prev[0] !== resolvedActorId
    const validTargets = actionCreatorTargetIds.value.filter((id) => oppIds.includes(id))

    if (actorChanged || validTargets.length === 0) {
      const firstId = oppIds[0]
      actionCreatorTargetIds.value = firstId === undefined ? [] : [firstId]
    } else if (validTargets.length !== actionCreatorTargetIds.value.length) {
      actionCreatorTargetIds.value = validTargets
    }

    if (actorChanged && actionCreatorSpell.value === 'P') {
      actionCreatorSpell.value = 'Q'
    }
  },
  { immediate: true, deep: true },
)

const isAllTargetsSelected = computed(() => (
    availableTargets.value.length > 0 &&
    availableTargets.value.every((s) => actionCreatorTargetIds.value.includes(s.id))
  ))

const toggleSelectAllTargets = () => {
  if (isAllTargetsSelected.value) {
    const firstId = availableTargets.value[0]?.id
    actionCreatorTargetIds.value = firstId === undefined ? [] : [firstId]
  } else {
    actionCreatorTargetIds.value = availableTargets.value.map((s) => s.id)
  }
}

const submitTeamfightAction = () => {
  if (actionCreatorTargetIds.value.length === 0) { return }
  addTeamfightAction(
    actionCreatorActorId.value,
    actionCreatorSpell.value,
    actionCreatorTargetIds.value,
    actionCreatorTime.value,
  )
  // Auto-advance timestamp by cast animation time (0.3s) for seamless combo queuing
  actionCreatorTime.value = Math.round((actionCreatorTime.value + 0.3) * 10) / 10
}

const clearActionsAndResetTime = () => {
  clearComboSequence()
  actionCreatorTime.value = 0.0
}

const moveActionUp = (index: number) => {
  if (index <= 0) { return }
  const current = teamfightActions.value[index]
  const prev = teamfightActions.value[index - 1]
  if (!(current && prev)) { return }
  if (
    current.timestamp !== undefined &&
    prev.timestamp !== undefined &&
    current.timestamp !== prev.timestamp
  ) {
    const tempTime = current.timestamp
    current.timestamp = prev.timestamp
    prev.timestamp = tempTime
  }
  teamfightActions.value.splice(index - 1, 2, current, prev)
}

const moveActionDown = (index: number) => {
  if (index >= teamfightActions.value.length - 1) { return }
  const current = teamfightActions.value[index]
  const next = teamfightActions.value[index + 1]
  if (!(current && next)) { return }
  if (
    current.timestamp !== undefined &&
    next.timestamp !== undefined &&
    current.timestamp !== next.timestamp
  ) {
    const tempTime = current.timestamp
    current.timestamp = next.timestamp
    next.timestamp = tempTime
  }
  teamfightActions.value.splice(index, 2, next, current)
}

const openWorkbenchForSlot = (slotId: number) => {
  const slot = [...blueDraft.value, ...redDraft.value].find((s) => s.id === slotId)
  if (slot) { selectCustomizerSlot(slot) }
  router.push('/')
}

// Memoized stats map to avoid redundant calculateStats/detectItemPassives calls per render
const computeSlotStats = (slot: DraftSlot, isAttacker: boolean): CalculatorSlotStats | null => {
  if (!slot?.champion) { return null }
  const base = calculateStats(slot)
  if (!base) { return null }
  const mStats = calculateMonsterBuffStats(isAttacker ? attackerBuffs.value : defenderBuffs.value)

  const itemPassives = detectItemPassives(slot.items)
  let blackfireBonusAp = 0
  const baseAp = Math.round((base.ap.total + mStats.bonusAP) * mStats.apMultiplier)
  const rawAp = (base.ap.bonus || 0) + mStats.bonusAP

  if (itemPassives.hasBlackfireTorch) {
    let maxTargetsHit = 0
    for (const actStep of teamfightActions.value) {
      if (actStep.actorSlotId === slot.id && ['Q', 'W', 'E', 'R', 'P'].includes(actStep.action)) {
        const count = Math.min(5, Math.max(1, actStep.targetSlotIds.length))
        if (count > maxTargetsHit) {
          maxTargetsHit = count
        }
      }
    }
    if (maxTargetsHit > 0) {
      const extraApPct = maxTargetsHit * 0.04
      // Stacks additively with other sources of % AP (Rabadon, Infernal Might)
      blackfireBonusAp = Math.round(rawAp * extraApPct)
    }
  }

  return {
    ad: Math.round((base.ad.total + mStats.bonusAD) * mStats.adMultiplier),
    baseAd: Math.round(base.ad.base * mStats.adMultiplier),
    ap: baseAp + blackfireBonusAp,
    as: Math.round((base.as?.total || 0.65) * 100) / 100,
    baseAp,
    blackfireBonusAp,
    mana: base.mp.total,
    hp: base.hp.total + mStats.bonusShield,
    armor: Math.round(base.armor.total * mStats.armorMultiplier),
    mr: Math.round(base.mr.total * mStats.mrMultiplier),
    crit: base.crit.total,
    lethality: base.lethality.total,
    armorPen: base.armorPen.total,
    magicPenFlat: base.magicPenFlat.total,
    magicPenPercent: base.magicPenPercent.total,
    abilityHaste: Math.round(base.abilityHaste.total + mStats.bonusAH),
    tenacity: Math.round(base.tenacity.total + mStats.bonusTenacity),
    adaptiveType: getChampionDefaultAdaptiveType(slot.champion.id, slot.champion.tags),
  }
}

const calculatedStatsBySlotId = computed<Record<number, CalculatorSlotStats | null>>(() => {
  const map: Record<number, CalculatorSlotStats | null> = {}
  for (const slot of blueDraft.value) {
    map[slot.id] = computeSlotStats(slot, true)
  }
  for (const slot of redDraft.value) {
    map[slot.id] = computeSlotStats(slot, false)
  }
  return map
})

const getCalculatedStatsForSlot = (slot: DraftSlot): CalculatorSlotStats | null =>
  calculatedStatsBySlotId.value[slot.id] ?? null

// MAIN COMBAT SIMULATION ENGINE CALL
const combatResults = computed(() => {
  const maxActionTime =
    teamfightActions.value.length > 0
      ? Math.max(...teamfightActions.value.map((a) => a.timestamp ?? 0))
      : 0
  const simDuration = Math.max(60.0, maxActionTime + 15.0)

  return runCombatSimulation({
    allSlots: [...blueDraft.value, ...redDraft.value],
    activeBlueSlotIds: selectedAttackerSlotIds.value,
    activeRedSlotIds: selectedDefenderSlotIds.value,
    actions: teamfightActions.value,
    duration: simDuration,
    enableAutoAttacks: false,
    autoCastSpells: false,
    enforceCooldowns: enforceCooldowns.value,
    attackerBuffs: attackerBuffs.value,
    defenderBuffs: defenderBuffs.value,
  })
})

const blueDamageSharePct = computed(() => {
  const total = combatResults.value.blueTeamTotalDamage + combatResults.value.redTeamTotalDamage
  if (total <= 0) { return 50 }
  return Math.round((combatResults.value.blueTeamTotalDamage / total) * 100)
})

// Last Combat Event Time & Action for smart combo queuing
const lastCombatEventTime = computed(() => {
  const evts = combatResults.value?.events || []
  if (evts.length === 0) { return 0 }
  const maxTime = Math.max(...evts.map((e) => e.timestamp))
  return Math.round(maxTime * 10) / 10
})

const lastCombatEventAction = computed(() => {
  const evts = combatResults.value?.events || []
  if (evts.length === 0) { return '' }
  const maxTime = lastCombatEventTime.value
  const lastEvt = evts.findLast((e) => Math.abs(e.timestamp - maxTime) < 0.05)
  return lastEvt?.action || ''
})

const snapToLastEventTime = () => {
  if (lastCombatEventTime.value > 0) {
    actionCreatorTime.value = lastCombatEventTime.value
  }
}

// Event Filter State
const eventFilter = ref<'all' | 'blue' | 'red' | 'dot'>('all')

const filteredEvents = computed(() => {
  const evts = combatResults.value.events
  if (eventFilter.value === 'blue') { return evts.filter((e) => e.actorSide === 'blue') }
  if (eventFilter.value === 'red') { return evts.filter((e) => e.actorSide === 'red') }
  if (eventFilter.value === 'dot') { return evts.filter((e) => e.isDot) }
  return evts
})

// End State Helper for any participant slot (Blue or Red)
const getChampionEndState = (slotId: number) => {
  const res = combatResults.value.championResults[slotId]
  if (!res) {
    return {
      slotId,
      championName: 'Unassigned',
      side: (slotId <= 5 ? 'blue' : 'red') as 'blue' | 'red',
      role: '',
      initialHp: 1000,
      currentHp: 1000,
      currentShield: 0,
      maxHp: 1000,
      hpPct: 100,
      isKo: false,
      totalDamageDealt: 0,
      dps: 0,
      damageDealtByType: { physical: 0, magic: 0, true: 0, dot: 0 },
      damageTaken: 0,
      activeDoTs: [],
      effectiveArmor: 50,
      effectiveMr: 40,
      blackCleaverStacks: 0,
      vileDecayStacks: 0,
      conquerorStacks: 0,
      lethalTempoStacks: 0,
    }
  }
  return res
}
</script>
