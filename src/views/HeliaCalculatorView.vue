<template>
  <div
    v-if="ddragon.isLoading && ddragon.allChampions.length === 0"
    data-testid="helia-loading"
    class="flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-10 flex flex-col items-center justify-center gap-3 min-h-[24rem] text-slate-300"
  >
    <progress aria-label="Loading champion data" class="w-40 h-1.5 accent-emerald-400"></progress>
    <p class="text-sm font-medium">Loading champion data...</p>
  </div>

  <div
    v-else-if="ddragon.error && ddragon.allChampions.length === 0"
    data-testid="helia-unavailable"
    class="flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-10 flex flex-col items-center justify-center gap-2 min-h-[20rem] text-center text-slate-300"
  >
    <p class="text-base font-semibold text-rose-200">Champion data is unavailable.</p>
    <p class="text-sm text-slate-400">Use the Retry button in the banner above to reload.</p>
  </div>

  <div
    v-else-if="!ddragon.isLoading && !ddragon.error && ddragon.allChampions.length === 0"
    data-testid="helia-empty"
    class="flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-10 flex flex-col items-center justify-center gap-2 min-h-[20rem] text-center text-slate-400"
  >
    <p class="text-base font-medium text-slate-300">No champion data available.</p>
  </div>

  <div
    v-else
    data-testid="helia-view"
    class="study-dashboard flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-5"
  >
    <!-- =================================================================== -->
    <!-- LEFT STICKY CONTROL RAIL — BUILD, COMBAT STATE & SYNERGY DECK       -->
    <!-- =================================================================== -->
    <aside
      data-testid="helia-inputs-panel"
      aria-label="Echoes of Helia simulation controls"
      class="study-area-sidebar lg:sticky lg:top-[4.25rem] rounded-2xl bg-[#101624]/95 border border-white/[0.08] shadow-[0_12px_40px_-16px_rgba(0,0,0,0.7)] overflow-hidden flex flex-col divide-y divide-white/[0.06]"
    >
      <HeliaCombatControls
        v-model:selected-champion-id="selectedChampionId"
        :form="form"
        :analysis="analysis"
        :helia-icon-url="heliaIconUrl"
        :sorted-champions="sortedChampions"
        :selected-champion="selectedChampion"
        :target-presets="targetPresets"
        :positioning-presets="positioningPresets"
        :fight-size-presets="fightSizePresets"
        :active-positioning-uptime-pct="activePositioningUptimePct"
        :get-positioning-preset-pct="getPositioningPresetPct"
        :active-fight-size-config="activeFightSizeConfig"
      />
      <HeliaSynergyDeck
        :form="form"
        :synergies="synergies"
        :item-icons="itemIcons"
        :support-quest-icon-url="supportQuestIconUrl"
        :toggle-keystone="toggleKeystone"
        :build-stats="buildStats"
        :total-ability-haste="totalAbilityHaste"
      />
    </aside>
    <!-- =================================================================== -->
    <!-- RIGHT CANVAS AREA 1: CHAMPION SPOTLIGHT & 4-KPI TELEMETRY STRIP     -->
    <!-- =================================================================== -->
    <HeliaChampionSpotlight
      :fit-evaluation="fitEvaluation"
      :selected-champion="selectedChampion"
      :analysis="analysis"
      :effective-total-heal="effectiveTotalHeal"
      :selected-series="selectedSeries"
    />

    <HeliaScalingChart
      :multi-curves="multiCurves"
      :selected-champion-id="selectedChampionId"
      :hovered-champion-id="hoveredChampionId"
      :active-chart-champion-id="activeChartChampionId"
      :active-series="activeSeries"
      :active-chart-point="activeChartPoint"
      :chart-level-grid-ticks="chartLevelGridTicks"
      :champions-by-id="championsById"
      @select-champion="selectedChampionId = $event"
      @hover-champion="hoveredChampionId = $event"
    />

    <HeliaTierMatrix
      :level="form.level"
      :total-ability-haste="totalAbilityHaste ?? 0"
      :target-resistance="form.targetResistance"
      :spell-hit-rate-pct="form.spellHitRatePct ?? 100"
      :active-positioning-label="activePositioningLabel"
      :supports-count="sortedChampions.length"
      :tier-groups="tierGroups"
      :selected-champion-id="selectedChampionId"
      :champions-by-id="championsById"
      @select-champion="selectedChampionId = $event"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import HeliaChampionSpotlight from '@/components/studies/helia/HeliaChampionSpotlight.vue'
import HeliaCombatControls from '@/components/studies/helia/HeliaCombatControls.vue'
import HeliaScalingChart from '@/components/studies/helia/HeliaScalingChart.vue'
import HeliaSynergyDeck from '@/components/studies/helia/HeliaSynergyDeck.vue'
import HeliaTierMatrix from '@/components/studies/helia/HeliaTierMatrix.vue'
import { getItemIconUrl } from '@/data/itemService'
import {
  applyHeliaSynergies,
  evaluateHeliaChampionFit,
  extractHeliaChampionProfile,
  filterHeliaSupportChampions,
} from '@/engine/studies/helia/championFit'
import {
  computeHeliaBuildStats,
  HELIA_FIGHT_SIZE_CONFIGS,
  HELIA_MAX_LEVEL,
  HELIA_POSITIONING_CONFIGS,
  type HeliaFightSizeMode,
  type HeliaPositioningMode,
  type HeliaSynergies,
  resolvePositioningUptimeMult,
} from '@/engine/studies/helia/constants'
import {
  computeHeliaAnalysis,
  type HeliaInput,
} from '@/engine/studies/helia/coreMath'
import {
  computeHeliaMultiChampionCurves,
  computeHeliaTierList,
} from '@/engine/studies/helia/sweeps'
import { useDDragonStore } from '@/stores/ddragon'

const ddragon = useDDragonStore()

const selectedChampionId = ref<string>('Nami')
const hoveredChampionId = ref<string | null>(null)

const targetPresets = [
  { label: 'Squishy', resistance: 50 },
  { label: 'Bruiser', resistance: 100 },
  { label: 'Tank', resistance: 220 },
] as const

const positioningPresets = [
  HELIA_POSITIONING_CONFIGS.free_poke,
  HELIA_POSITIONING_CONFIGS.front_to_back,
  HELIA_POSITIONING_CONFIGS.heavy_dive,
] as const

const fightSizePresets = [
  HELIA_FIGHT_SIZE_CONFIGS.lane,
  HELIA_FIGHT_SIZE_CONFIGS.skirmish,
  HELIA_FIGHT_SIZE_CONFIGS.teamfight,
] as const

const mapChartLevelX = (lvl: number) =>
  Math.round((42 + ((lvl - 1) / (HELIA_MAX_LEVEL - 1)) * 404) * 100) / 100

const chartLevelTicks = [1, 6, 11, 16, 20].map((level) => ({
  level,
  x: mapChartLevelX(level),
  anchor: level === 1 ? 'start' : level === 20 ? 'end' : 'middle',
  edge: level === 1 || level === 20,
}))

const chartLevelGridTicks = chartLevelTicks.filter((t) => !t.edge)

const synergies = reactive<HeliaSynergies>({
  echoesOfHelia: true,
  supportQuestItem: 'dream_maker',
  summonAery: false,
  arcaneComet: false,
  moonstoneRenewer: false,
  diademOfSongs: false,
  staffOfFlowingWater: false,
  dawncore: false,
  ardentCenser: false,
  redemption: false,
  mikaelsBlessing: false,
  imperialMandate: false,
  shurelyasBattlesong: false,
})

const toggleKeystone = (keystone: 'aery' | 'comet', checked: boolean) => {
  if (keystone === 'aery') {
    synergies.summonAery = checked
    if (checked) { synergies.arcaneComet = false }
  } else {
    synergies.arcaneComet = checked
    if (checked) { synergies.summonAery = false }
  }
}

const form = reactive<HeliaInput>({
  level: 11,
  preMitigationDamage: 480,
  targetResistance: 100,
  healShieldPowerPct: 0,
  grievousWoundsPct: 0,
  preMitigationDps: 185,
  baseProcCooldownSec: 10.0,
  abilityHaste: 20, // Echoes of Helia (6620) base 20 AH
  spellHitRatePct: 80,
  positioning: 'front_to_back' as HeliaPositioningMode,
  fightSize: 'skirmish' as HeliaFightSizeMode,
})

const activePositioningLabel = computed(
  () => HELIA_POSITIONING_CONFIGS[form.positioning ?? 'free_poke'].label,
)
const getPositioningPresetPct = (mode: HeliaPositioningMode) =>
  Math.round(resolvePositioningUptimeMult(mode, championProfile.value?.attackRange) * 100)
const activePositioningUptimePct = computed(() =>
  getPositioningPresetPct(form.positioning ?? 'free_poke'),
)
const activeFightSizeConfig = computed(
  () => HELIA_FIGHT_SIZE_CONFIGS[form.fightSize ?? 'lane'],
)

const buildStats = computed(() => computeHeliaBuildStats(synergies))
const totalAbilityHaste = computed(() => form.abilityHaste + buildStats.value.bonusAh)

const sortedChampions = computed(() => filterHeliaSupportChampions(ddragon.allChampions))

const championsById = computed(() => new Map(sortedChampions.value.map((c) => [c.id, c])))

const selectedChampion = computed(() => championsById.value.get(selectedChampionId.value) ?? null)

const championProfile = computed(() =>
  selectedChampion.value
    ? extractHeliaChampionProfile(
        selectedChampion.value,
        form.level,
        form.abilityHaste,
        synergies,
        form.fightSize,
      )
    : null,
)

const effectiveInput = computed(() =>
  applyHeliaSynergies(
    {
      ...form,
      ...(championProfile.value?.attackRange === undefined
        ? {}
        : { attackRange: championProfile.value.attackRange }),
    },
    synergies,
    false,
  ),
)
const analysis = computed(() => computeHeliaAnalysis(effectiveInput.value))
const effectiveTotalHeal = computed(() =>
  synergies.echoesOfHelia !== false
    ? analysis.value.effectiveHeal * (synergies.moonstoneRenewer ? 1.3 : 1.0)
    : 0,
)

watch(
  () => synergies.echoesOfHelia,
  (enabled) => {
    form.abilityHaste = enabled !== false ? 20 : 0
  },
)

const fitEvaluation = computed(() =>
  championProfile.value
    ? evaluateHeliaChampionFit(
        championProfile.value,
        analysis.value,
        synergies,
        form.grievousWoundsPct,
      )
    : null,
)

const multiCurves = computed(() =>
  computeHeliaMultiChampionCurves(ddragon.allChampions, selectedChampionId.value, form, synergies),
)

const selectedSeries = computed(
  () => multiCurves.value.series.find((s) => s.championId === selectedChampionId.value) ?? null,
)

const activeChartChampionId = computed(() => hoveredChampionId.value ?? selectedChampionId.value)

const activeSeries = computed(
  () => multiCurves.value.series.find((s) => s.championId === activeChartChampionId.value) ?? null,
)

const activeChartPoint = computed(() => {
  if (!activeSeries.value) { return { x: 42, y: 186 } }
  return activeSeries.value.currentLinPt
})

const tierGroups = computed(() => computeHeliaTierList(ddragon.allChampions, form, synergies))

const findItemIcon = (id: string, nameSubstr: string): string => {
  const byId = ddragon.allItems.find((i) => String(i.id) === id)
  if (byId) { return getItemIconUrl(byId) }
  const lower = nameSubstr.toLowerCase()
  const byName = ddragon.allItems.find((i) => i.name.toLowerCase().includes(lower))
  return byName ? getItemIconUrl(byName) : ''
}

const heliaIconUrl = computed(() => findItemIcon('6620', 'echoes of helia'))

const itemIcons = computed(() => ({
  helia: heliaIconUrl.value,
  moonstone: findItemIcon('6617', 'moonstone renewer'),
  diadem: findItemIcon('2530', 'diadem'),
  staff: findItemIcon('6616', 'staff of flowing water'),
  dawncore: findItemIcon('6621', 'dawncore'),
  ardent: findItemIcon('3504', 'ardent censer'),
  redemption: findItemIcon('3107', 'redemption'),
  mikaels: findItemIcon('3222', "mikael's blessing"),
  mandate: findItemIcon('4005', 'imperial mandate'),
  shurelyas: findItemIcon('2065', "shurelya's battlesong"),
  grievous: findItemIcon('3165', 'morellonomicon'),
}))

const supportQuestIconUrl = computed(() => {
  switch (synergies.supportQuestItem) {
    case 'dream_maker':
      return findItemIcon('3870', 'dream maker')
    case 'zazzak':
      return findItemIcon('3871', 'realmspike')
    case 'bloodsong':
      return findItemIcon('3877', 'bloodsong')
    case 'solstice_sleigh':
      return findItemIcon('3876', 'solstice sleigh')
    case 'celestial_opposition':
      return findItemIcon('3869', 'celestial opposition')
    default:
      return ''
  }
})

watch(
  [selectedChampion, () => form.level, () => form.abilityHaste, () => form.fightSize, synergies],
  ([champ], [prevChamp]) => {
    if (!champ) { return }
    if (!prevChamp) { return }
    const profile = extractHeliaChampionProfile(
      champ,
      form.level,
      form.abilityHaste,
      synergies,
      form.fightSize,
    )
    form.baseProcCooldownSec = profile.baseProcCooldownSec
    form.preMitigationDps = profile.estimatedPreMitDps
    form.preMitigationDamage = profile.estimatedCyclePreDamage
  },
)
</script>
