<template>
  <div class="flex-1 flex flex-col w-full">
    <div
      v-if="
        ddragon.isLoading &&
        (ddragon.allChampions.length === 0 || ddragon.allRunes.length === 0)
      "
      data-testid="seraphine-loading"
      class="w-full max-w-[1520px] mx-auto px-4 sm:px-6 pt-4"
    >
      <div
        class="rounded-xl border border-white/[0.08] bg-[#101624]/90 px-4 py-2.5 flex items-center gap-3 text-xs sm:text-sm text-slate-300"
      >
        <progress
          aria-label="Loading champion and rune data"
          class="w-24 h-1.5 accent-pink-400 shrink-0"
        ></progress>
        <span>Loading champion and rune data...</span>
      </div>
    </div>
    <div
      v-else-if="
        !ddragon.isLoading &&
        !ddragon.error &&
        (ddragon.allChampions.length === 0 || ddragon.allRunes.length === 0)
      "
      data-testid="seraphine-empty"
      class="w-full max-w-[1520px] mx-auto px-4 sm:px-6 pt-4"
    >
      <div
        class="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 px-4 py-2.5 text-xs sm:text-sm text-slate-400"
      >
        Champion or rune data is currently unavailable; calculations remain active.
      </div>
    </div>

    <div
      data-testid="seraphine-view"
      class="study-dashboard flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-5"
    >
    <SeraphineControlsRail
      :form="form"
      :analysis="analysis"
      :seraphine-icon-url="seraphineIconUrl"
      :item-icons="itemIcons"
      :boot-icons="bootIcons"
      :rune-trees="ddragon.allRunes"
    />

    <SeraphineHeroSummary
      :form="form"
      :analysis="analysis"
      :cycle="cycleSummary"
      :seraphine-icon-url="seraphineIconUrl"
    />

    <SeraphineScalingChart
      :curves="curves"
      :blackfire-targets="form.blackfireBurningTargets ?? 1"
      @select-blackfire-targets="form.blackfireBurningTargets = $event"
    />

    <div class="study-area-tiers flex flex-col gap-4 min-w-0">
      <SeraphineCycleTimeline
        v-model:duration-sec="cycleDurationSec"
        :cycle="cycleSummary"
      />

      <SeraphineWAuraTable
        :rows="wAuraRows"
        :selected-allies="form.alliesInAura"
        :avg-ally-missing-hp="form.avgAllyMissingHp"
        :healing="analysis.healing"
        @select-allies="form.alliesInAura = $event"
      />
    </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import SeraphineControlsRail from '@/components/studies/seraphine/SeraphineControlsRail.vue'
import SeraphineCycleTimeline from '@/components/studies/seraphine/SeraphineCycleTimeline.vue'
import SeraphineHeroSummary from '@/components/studies/seraphine/SeraphineHeroSummary.vue'
import SeraphineScalingChart from '@/components/studies/seraphine/SeraphineScalingChart.vue'
import SeraphineWAuraTable from '@/components/studies/seraphine/SeraphineWAuraTable.vue'
import { getChampionIconUrl } from '@/data/championService'
import { getItemIconUrl } from '@/data/itemService'
import { computeSeraphineAnalysis, computeSeraphineWAuraTable } from '@/engine/studies/seraphine/analysis'
import { createDefaultSeraphineInput, SERAPHINE_BOOT_OPTIONS, type SeraphineBuildItems, type SeraphineInput } from '@/engine/studies/seraphine/constants'
import { runSeraphineCycleSimulation } from '@/engine/studies/seraphine/cycleSim'
import { computeSeraphineCycleCurves } from '@/engine/studies/seraphine/sweeps'
import { useDDragonStore } from '@/stores/ddragon'

const ddragon = useDDragonStore()

const form = reactive<SeraphineInput>(createDefaultSeraphineInput())
const cycleDurationSec = ref<number>(15)

const analysis = computed(() => computeSeraphineAnalysis(form))
const cycleSummary = computed(() => runSeraphineCycleSimulation(form, cycleDurationSec.value))
const curves = computed(() => computeSeraphineCycleCurves(form, cycleDurationSec.value))
const wAuraRows = computed(() =>
  computeSeraphineWAuraTable(form).map((row) => {
    const sim = runSeraphineCycleSimulation(
      { ...form, alliesInAura: row.allies },
      cycleDurationSec.value,
    )
    return {
      ...row,
      teamShieldTotal: sim.totalTeamShield,
      teamHealTotal: sim.totalTeamHeal - sim.totalHeliaHeal,
      heliaAndRuneSustain: sim.totalHeliaHeal,
      totalTeamSustain: sim.totalTeamSustain,
      sustainPerSec: sim.sustainPerSec,
    }
  }),
)

const seraphineIconUrl = computed(() => {
  const champ = ddragon.allChampions.find((c) => c.id === 'Seraphine')
  return champ ? getChampionIconUrl(champ) : ''
})

const findItemIcon = (id: string, nameSubstr: string): string => {
  const byId = ddragon.allItems.find((i) => String(i.id) === id)
  if (byId) {
    return getItemIconUrl(byId)
  }
  const lower = nameSubstr.toLowerCase()
  const byName = ddragon.allItems.find((i) => i.name.toLowerCase().includes(lower))
  return byName ? getItemIconUrl(byName) : ''
}

const itemIcons = computed<Record<keyof SeraphineBuildItems, string>>(() => ({
  echoesOfHelia: findItemIcon('6620', 'echoes of helia'),
  moonstoneRenewer: findItemIcon('6617', 'moonstone renewer'),
  diademOfSongs: findItemIcon('2530', 'diadem of songs'),
  staffOfFlowingWater: findItemIcon('6616', 'staff of flowing water'),
  dawncore: findItemIcon('6621', 'dawncore'),
  ardentCenser: findItemIcon('3504', 'ardent censer'),
  redemption: findItemIcon('3107', 'redemption'),
  mikaelsBlessing: findItemIcon('3222', "mikael's blessing"),
  imperialMandate: findItemIcon('4005', 'imperial mandate'),
  shurelyasBattlesong: findItemIcon('2065', "shurelya's battlesong"),
  dreamMaker: findItemIcon('3870', 'dream maker'),
  zazzaksRealmspike: findItemIcon('3871', "zaz'zak"),
  celestialOpposition: findItemIcon('3869', 'celestial opposition'),
  solsticeSleigh: findItemIcon('3876', 'solstice sleigh'),
  bloodsong: findItemIcon('3877', 'bloodsong'),
  seraphsEmbrace: findItemIcon('3040', "seraph's embrace"),
  blackfireTorch: findItemIcon('2503', 'blackfire torch'),
  liandrysTorment: findItemIcon('6653', 'liandry'),
  ludensEcho: findItemIcon('6655', "luden's"),
  malignance: findItemIcon('3118', 'malignance'),
  rabadonsDeathcap: findItemIcon('3089', 'rabadon'),
  voidStaff: findItemIcon('3135', 'void staff'),
  cryptbloom: findItemIcon('3137', 'cryptbloom'),
  bloodlettersCurse: findItemIcon('8010', "bloodletter's curse"),
  cosmicDrive: findItemIcon('4629', 'cosmic drive'),
  horizonFocus: findItemIcon('4628', 'horizon focus'),
  shadowflame: findItemIcon('4645', 'shadowflame'),
  rylaisCrystalScepter: findItemIcon('3116', "rylai's"),
  zhonyasHourglass: findItemIcon('3157', "zhonya's"),
  bansheesVeil: findItemIcon('3102', "banshee's veil"),
  lichBane: findItemIcon('3100', 'lich bane'),
}))

const bootIcons = computed<Record<string, string>>(() => {
  const icons: Record<string, string> = {}
  for (const boot of SERAPHINE_BOOT_OPTIONS) {
    if (boot.id === 'none') {
      continue
    }
    icons[boot.id] = findItemIcon(boot.id, boot.name)
  }
  return icons
})
</script>
