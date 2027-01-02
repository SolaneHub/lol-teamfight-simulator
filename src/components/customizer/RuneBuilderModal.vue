<template>
  <dialog
    ref="dialogRef"
    closedby="any"
    aria-labelledby="rune-builder-title"
    @close="onNativeClose"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    class="m-auto p-0 bg-[#0f1422] border border-slate-800 rounded-2xl w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)] max-w-3xl max-h-[88dvh] overflow-hidden open:flex flex-col shadow-2xl text-slate-200"
  >
    <!-- Header with Champion Splash background -->
    <div class="relative min-h-28 flex items-end p-4 sm:p-5 border-b border-slate-800 shrink-0">
      <img
        v-if="activeCustomizerSlot?.champion"
        :src="getChampionSplashUrl(activeCustomizerSlot.champion.id)"
        alt=""
        width="1215"
        height="717"
        :class="[
          'absolute inset-0 w-full h-full object-cover select-none pointer-events-none brightness-[0.35]',
          activeCustomizerSlot.side === 'blue' ? '-scale-x-100' : '',
        ]"
        :style="{ objectPosition: getChampionPosition(activeCustomizerSlot.champion.id) }"
      />
      <div
        aria-hidden="true"
        class="absolute inset-0 bg-linear-to-t from-[#0f1422] via-[#0f1422]/20 to-transparent"
      ></div>

      <div class="relative z-10 flex items-center justify-between w-full">
        <div class="flex items-center gap-3.5">
          <!-- Portrait -->
          <img
            v-if="activeCustomizerSlot?.champion"
            :src="getChampionIconUrl(activeCustomizerSlot.champion)"
            :alt="activeCustomizerSlot.champion.name"
            width="48"
            height="48"
            class="h-12 w-12 rounded-lg border border-slate-700 shadow-md object-cover select-none"
          />
          <div>
            <h1
              id="rune-builder-title"
              class="type-heading font-bold text-white tracking-wide leading-tight mb-1"
            >
              Rune Page Customizer
            </h1>
            <p class="text-sm text-slate-300">
              Customizing: {{ activeCustomizerSlot?.champion?.name }}
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Close rune page customizer"
          @click="requestClose"
          class="min-h-10 min-w-10 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800/80 text-2xl cursor-pointer leading-none transition-colors shrink-0"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </div>

    <!-- Body -->
    <div class="grow overflow-y-auto p-4 flex flex-col gap-4 custom-scrollbar">
      <!-- Loading State -->
      <div
        v-if="isLoading && allRunes.length === 0"
        data-testid="rune-builder-loading"
        class="grow flex flex-col items-center justify-center gap-3 min-h-[20rem] lg:min-h-[440px] py-12 px-4 text-slate-300"
      >
        <progress aria-label="Loading runes" class="w-36 h-1.5 accent-cyan-400"></progress>
        <p class="text-sm font-medium">Loading runes...</p>
      </div>

      <!-- Error State -->
      <div
        v-else-if="error && allRunes.length === 0"
        role="alert"
        data-testid="rune-builder-error"
        class="grow flex flex-col items-center justify-center gap-4 min-h-[20rem] lg:min-h-[440px] py-12 px-6 text-center rounded-xl border border-rose-800/60 bg-rose-950/20 text-rose-200"
      >
        <p class="text-sm sm:text-base font-medium">{{ error }}</p>
        <button
          type="button"
          @click="ddragonStore.loadData()"
          class="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold transition-colors cursor-pointer"
        >
          Retry
        </button>
      </div>

      <!-- Empty State -->
      <div
        v-else-if="!isLoading && !error && orderedRunes.length === 0"
        data-testid="rune-builder-empty"
        class="grow flex flex-col items-center justify-center gap-2 min-h-[20rem] lg:min-h-[440px] py-12 px-6 text-center rounded-xl border border-dashed border-slate-800 bg-slate-900/10 text-slate-400"
      >
        <p class="text-sm sm:text-base font-medium text-slate-300">No rune paths available.</p>
      </div>

      <!-- MAIN RUNES SECTION (Grid with Primary and Secondary path columns) -->
      <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:min-h-[440px]">
        <!-- PRIMARY PATH COLUMN -->
        <div class="flex flex-col gap-4 h-full">
          <h2 class="text-sm text-cyan-400 font-bold uppercase tracking-wider text-center">
            Primary Path
          </h2>

          <!-- Path Selectors as Semantic Buttons -->
          <div
            class="flex flex-row flex-wrap items-center gap-2 sm:gap-2.5 justify-center w-full mx-auto"
          >
            <button
              v-for="tree in orderedRunes"
              :key="tree.id"
              type="button"
              :aria-label="`Primary path: ${tree.name}`"
              :aria-pressed="activeCustomizerSlot?.primaryPath?.id === tree.id"
              @click="selectPrimaryPath(tree)"
              :title="tree.name"
              :class="[
                'group h-12 w-12 sm:h-14 sm:w-14 rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 shrink-0 p-2 border-2',
                activeCustomizerSlot?.primaryPath?.id === tree.id
                  ? `${getPathTheme(tree.id).activeBorder} bg-slate-950/50 ring-2 ${getPathTheme(tree.id).ring} shadow-lg ${getPathTheme(tree.id).glow} scale-105`
                  : 'border-transparent opacity-40 hover:opacity-100 hover:scale-105 hover:border-slate-700/60',
              ]"
            >
              <img
                :src="getRuneIconUrl(tree.icon)"
                alt=""
                width="40"
                height="40"
                class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
              />
            </button>
          </div>

          <!-- Runes List inside Selected Primary Path -->
          <div
            v-if="activeCustomizerSlot?.primaryPath"
            class="grow flex flex-col justify-between w-64 mx-auto relative py-3"
          >
            <!-- Render 4 slots (Keystone, Slot 1, Slot 2, Slot 3) -->
            <div
              v-for="(slot, slotIdx) in activeCustomizerSlot.primaryPath.slots"
              :key="slotIdx"
              class="flex flex-col gap-2 relative z-10"
            >
              <!-- List of Rune Choices in a Row (Distributed) -->
              <div class="flex flex-row items-center justify-between w-full py-0.5">
                <button
                  v-for="rune in slot.runes"
                  :key="rune.id"
                  type="button"
                  :aria-label="rune.name"
                  :aria-pressed="isPrimaryRuneSelected(slotIdx, rune.id)"
                  @click="selectPrimaryRune(slotIdx, rune)"
                  @mouseenter="
                    showRuneTooltip(rune, slotIdx === 0 ? 'Primary Keystone' : 'Primary Rune')
                  "
                  @mouseleave="hideRuneTooltip"
                  @mousemove="onMouseMove"
                  :title="rune.name"
                  :class="[
                    'group rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 shrink-0 relative z-10 border-2',
                    slotIdx === 0 ? 'h-13 w-13 p-1.5' : 'h-11 w-11 p-1',
                    isPrimaryRuneSelected(slotIdx, rune.id)
                      ? `${getPathTheme(activeCustomizerSlot.primaryPath?.id).activeBorder} bg-slate-950/60 ring-2 ${getPathTheme(activeCustomizerSlot.primaryPath?.id).ring} shadow-xl ${getPathTheme(activeCustomizerSlot.primaryPath?.id).glow} scale-105 opacity-100 grayscale-0`
                      : 'border-transparent opacity-35 grayscale hover:opacity-100 hover:grayscale-0 hover:scale-105 hover:border-slate-700/60',
                  ]"
                >
                  <img
                    :src="getRuneIconUrl(rune.icon)"
                    alt=""
                    width="44"
                    height="44"
                    class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                  />
                </button>
              </div>
            </div>
          </div>

          <div
            v-else
            class="grow flex items-center justify-center p-12 text-slate-400 italic text-base border border-dashed border-slate-800 rounded-xl bg-slate-900/10"
          >
            Select primary path above
          </div>
        </div>

        <!-- SECONDARY PATH COLUMN -->
        <div class="flex flex-col gap-4 lg:border-l lg:border-slate-900/60 lg:pl-4 h-full">
          <h2 class="text-sm text-cyan-400 font-bold uppercase tracking-wider text-center">
            Secondary Path
          </h2>

          <!-- Path Selectors (excludes selected primary path) -->
          <div
            class="flex flex-row flex-wrap items-center gap-2 sm:gap-2.5 justify-center w-full mx-auto"
          >
            <template v-for="tree in orderedRunes" :key="tree.id">
              <button
                v-if="activeCustomizerSlot?.primaryPath?.id !== tree.id"
                type="button"
                :aria-label="`Secondary path: ${tree.name}`"
                :aria-pressed="activeCustomizerSlot?.secondaryPath?.id === tree.id"
                @click="selectSecondaryPath(tree)"
                :title="tree.name"
                :class="[
                  'group h-12 w-12 sm:h-14 sm:w-14 rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 shrink-0 p-2 border-2',
                  activeCustomizerSlot?.secondaryPath?.id === tree.id
                    ? `${getPathTheme(tree.id).activeBorder} bg-slate-950/50 ring-2 ${getPathTheme(tree.id).ring} shadow-lg ${getPathTheme(tree.id).glow} scale-105`
                    : 'border-transparent opacity-40 hover:opacity-100 hover:scale-105 hover:border-slate-700/60',
                ]"
              >
                <img
                  :src="getRuneIconUrl(tree.icon)"
                  alt=""
                  width="40"
                  height="40"
                  class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                />
              </button>
            </template>
          </div>

          <!-- Runes list inside Selected Secondary Path (Pick 2) + Stat Shards (merged) -->
          <div
            v-if="activeCustomizerSlot?.secondaryPath"
            class="grow flex flex-col justify-between w-64 mx-auto relative py-3"
          >
            <!-- Render the 3 normal slots for secondary path -->
            <div
              v-for="(slot, slotIdx) in activeCustomizerSlot.secondaryPath.slots.slice(1)"
              :key="slotIdx"
              class="flex flex-col gap-2 relative z-10"
            >
              <!-- List of Rune Choices in a Row (Distributed) -->
              <div class="flex flex-row items-center justify-between w-full py-0.5">
                <button
                  v-for="rune in slot.runes"
                  :key="rune.id"
                  type="button"
                  :aria-label="rune.name"
                  :aria-pressed="isSecondaryRuneSelected(rune.id)"
                  @click="toggleSecondaryRune(rune, slot.runes)"
                  @mouseenter="showRuneTooltip(rune, 'Secondary Rune')"
                  @mouseleave="hideRuneTooltip"
                  @mousemove="onMouseMove"
                  :title="rune.name"
                  :class="[
                    'group h-11 w-11 rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 shrink-0 relative z-10 p-1 border-2',
                    isSecondaryRuneSelected(rune.id)
                      ? `${getPathTheme(activeCustomizerSlot.secondaryPath?.id).activeBorder} bg-slate-950/60 ring-2 ${getPathTheme(activeCustomizerSlot.secondaryPath?.id).ring} shadow-xl ${getPathTheme(activeCustomizerSlot.secondaryPath?.id).glow} scale-105 opacity-100 grayscale-0`
                      : 'border-transparent opacity-35 grayscale hover:opacity-100 hover:grayscale-0 hover:scale-105 hover:border-slate-700/60',
                  ]"
                >
                  <img
                    :src="getRuneIconUrl(rune.icon)"
                    alt=""
                    width="36"
                    height="36"
                    class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                  />
                </button>
              </div>
            </div>

            <!-- Stat Shards Row 1: Offensive (Centered) -->
            <div class="flex flex-row items-center justify-center gap-3.5 py-0.5 relative z-10">
              <!-- Adaptive Force -->
              <button
                type="button"
                aria-label="Offensive Shard: Adaptive Force (+9)"
                :aria-pressed="activeCustomizerSlot?.shardOffensive === 'adaptive'"
                @click="setShardOffensive('adaptive')"
                @mouseenter="showRuneTooltip('adaptive', 'Offensive Shard')"
                @mouseleave="hideRuneTooltip"
                @mousemove="onMouseMove"
                title="Adaptive Force (+9)"
                :class="[
                  'group h-10 w-10 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 p-1 shadow-sm shrink-0 relative z-10',
                  activeCustomizerSlot?.shardOffensive === 'adaptive'
                    ? 'bg-amber-500/20 border-amber-400 shadow-md ring-2 ring-amber-400/40 opacity-100 grayscale-0'
                    : 'bg-[#0b0e17] border-transparent opacity-35 grayscale hover:opacity-100 hover:grayscale-0 hover:border-slate-700/60',
                ]"
              >
                <img
                  :src="getRuneIconUrl('v1/perk-images/StatMods/StatModsAdaptiveForceIcon.png')"
                  alt=""
                  width="28"
                  height="28"
                  class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                />
              </button>
              <!-- Attack Speed -->
              <button
                type="button"
                aria-label="Offensive Shard: Attack Speed (+10%)"
                :aria-pressed="activeCustomizerSlot?.shardOffensive === 'as'"
                @click="setShardOffensive('as')"
                @mouseenter="showRuneTooltip('as', 'Offensive Shard')"
                @mouseleave="hideRuneTooltip"
                @mousemove="onMouseMove"
                title="Attack Speed (+10%)"
                :class="[
                  'group h-10 w-10 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 p-1 shadow-sm shrink-0 relative z-10',
                  activeCustomizerSlot?.shardOffensive === 'as'
                    ? 'bg-amber-500/20 border-amber-400 shadow-md ring-2 ring-amber-400/40 opacity-100 grayscale-0'
                    : 'bg-[#0b0e17] border-transparent opacity-35 grayscale hover:opacity-100 hover:grayscale-0 hover:border-slate-700/60',
                ]"
              >
                <img
                  :src="getRuneIconUrl('v1/perk-images/StatMods/StatModsAttackSpeedIcon.png')"
                  alt=""
                  width="28"
                  height="28"
                  class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                />
              </button>
              <!-- Ability Haste -->
              <button
                type="button"
                aria-label="Offensive Shard: Ability Haste (+8)"
                :aria-pressed="activeCustomizerSlot?.shardOffensive === 'haste'"
                @click="setShardOffensive('haste')"
                @mouseenter="showRuneTooltip('haste', 'Offensive Shard')"
                @mouseleave="hideRuneTooltip"
                @mousemove="onMouseMove"
                title="Ability Haste (+8)"
                :class="[
                  'group h-10 w-10 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 p-1 shadow-sm shrink-0 relative z-10',
                  activeCustomizerSlot?.shardOffensive === 'haste'
                    ? 'bg-amber-500/20 border-amber-400 shadow-md ring-2 ring-amber-400/40 opacity-100 grayscale-0'
                    : 'bg-[#0b0e17] border-transparent opacity-35 grayscale hover:opacity-100 hover:grayscale-0 hover:border-slate-700/60',
                ]"
              >
                <img
                  :src="getRuneIconUrl('v1/perk-images/StatMods/StatModsCDRScalingIcon.png')"
                  alt=""
                  width="28"
                  height="28"
                  class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                />
              </button>
            </div>

            <!-- Stat Shards Row 2: Flex (Centered) -->
            <div class="flex flex-row items-center justify-center gap-3.5 py-0.5 relative z-10">
              <!-- Adaptive Force -->
              <button
                type="button"
                aria-label="Flex Shard: Adaptive Force (+9)"
                :aria-pressed="activeCustomizerSlot?.shardFlex === 'adaptive'"
                @click="setShardFlex('adaptive')"
                @mouseenter="showRuneTooltip('adaptive', 'Flex Shard')"
                @mouseleave="hideRuneTooltip"
                @mousemove="onMouseMove"
                title="Adaptive Force (+9)"
                :class="[
                  'group h-10 w-10 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 p-1 shadow-sm shrink-0 relative z-10',
                  activeCustomizerSlot?.shardFlex === 'adaptive'
                    ? 'bg-amber-500/20 border-amber-400 shadow-md ring-2 ring-amber-400/40 opacity-100 grayscale-0'
                    : 'bg-[#0b0e17] border-transparent opacity-35 grayscale hover:opacity-100 hover:grayscale-0 hover:border-slate-700/60',
                ]"
              >
                <img
                  :src="getRuneIconUrl('v1/perk-images/StatMods/StatModsAdaptiveForceIcon.png')"
                  alt=""
                  width="28"
                  height="28"
                  class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                />
              </button>
              <!-- Movement Speed -->
              <button
                type="button"
                aria-label="Flex Shard: Movement Speed (+2%)"
                :aria-pressed="activeCustomizerSlot?.shardFlex === 'ms'"
                @click="setShardFlex('ms')"
                @mouseenter="showRuneTooltip('ms', 'Flex Shard')"
                @mouseleave="hideRuneTooltip"
                @mousemove="onMouseMove"
                title="Movement Speed (+2%)"
                :class="[
                  'group h-10 w-10 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 p-1 shadow-sm shrink-0 relative z-10',
                  activeCustomizerSlot?.shardFlex === 'ms'
                    ? 'bg-amber-500/20 border-amber-400 shadow-md ring-2 ring-amber-400/40 opacity-100 grayscale-0'
                    : 'bg-[#0b0e17] border-transparent opacity-35 grayscale hover:opacity-100 hover:grayscale-0 hover:border-slate-700/60',
                ]"
              >
                <img
                  :src="getRuneIconUrl('v1/perk-images/StatMods/StatModsMovementSpeedIcon.png')"
                  alt=""
                  width="28"
                  height="28"
                  class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                />
              </button>
              <!-- Scaling Health -->
              <button
                type="button"
                aria-label="Flex Shard: Scaling Health (+10-180)"
                :aria-pressed="activeCustomizerSlot?.shardFlex === 'scaling_hp'"
                @click="setShardFlex('scaling_hp')"
                @mouseenter="showRuneTooltip('scaling_hp', 'Flex Shard')"
                @mouseleave="hideRuneTooltip"
                @mousemove="onMouseMove"
                title="Scaling Health (+10-180)"
                :class="[
                  'group h-10 w-10 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 p-1 shadow-sm shrink-0 relative z-10',
                  activeCustomizerSlot?.shardFlex === 'scaling_hp'
                    ? 'bg-amber-500/20 border-amber-400 shadow-md ring-2 ring-amber-400/40 opacity-100 grayscale-0'
                    : 'bg-[#0b0e17] border-transparent opacity-35 grayscale hover:opacity-100 hover:grayscale-0 hover:border-slate-700/60',
                ]"
              >
                <img
                  :src="getRuneIconUrl('v1/perk-images/StatMods/StatModsHealthScalingIcon.png')"
                  alt=""
                  width="28"
                  height="28"
                  class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                />
              </button>
            </div>

            <!-- Stat Shards Row 3: Defensive (Centered) -->
            <div class="flex flex-row items-center justify-center gap-3.5 py-0.5 relative z-10">
              <!-- Scaling Health -->
              <button
                type="button"
                aria-label="Defensive Shard: Scaling Health (+10-180)"
                :aria-pressed="activeCustomizerSlot?.shardDefensive === 'scaling_hp'"
                @click="setShardDefensive('scaling_hp')"
                @mouseenter="showRuneTooltip('scaling_hp', 'Defensive Shard')"
                @mouseleave="hideRuneTooltip"
                @mousemove="onMouseMove"
                title="Scaling Health (+10-180)"
                :class="[
                  'group h-10 w-10 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 p-1 shadow-sm shrink-0 relative z-10',
                  activeCustomizerSlot?.shardDefensive === 'scaling_hp'
                    ? 'bg-amber-500/20 border-amber-400 shadow-md ring-2 ring-amber-400/40 opacity-100 grayscale-0'
                    : 'bg-[#0b0e17] border-transparent opacity-35 grayscale hover:opacity-100 hover:grayscale-0 hover:border-slate-700/60',
                ]"
              >
                <img
                  :src="getRuneIconUrl('v1/perk-images/StatMods/StatModsHealthScalingIcon.png')"
                  alt=""
                  width="28"
                  height="28"
                  class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                />
              </button>
              <!-- Tenacity and Slow Resist -->
              <button
                type="button"
                aria-label="Defensive Shard: Tenacity & Slow Resist (+10%)"
                :aria-pressed="activeCustomizerSlot?.shardDefensive === 'tenacity'"
                @click="setShardDefensive('tenacity')"
                @mouseenter="showRuneTooltip('tenacity', 'Defensive Shard')"
                @mouseleave="hideRuneTooltip"
                @mousemove="onMouseMove"
                title="Tenacity & Slow Resist (+10%)"
                :class="[
                  'group h-10 w-10 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 p-1 shadow-sm shrink-0 relative z-10',
                  activeCustomizerSlot?.shardDefensive === 'tenacity'
                    ? 'bg-amber-500/20 border-amber-400 shadow-md ring-2 ring-amber-400/40 opacity-100 grayscale-0'
                    : 'bg-[#0b0e17] border-transparent opacity-35 grayscale hover:opacity-100 hover:grayscale-0 hover:border-slate-700/60',
                ]"
              >
                <img
                  :src="getRuneIconUrl('v1/perk-images/StatMods/StatModsTenacityIcon.png')"
                  alt=""
                  width="28"
                  height="28"
                  class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                />
              </button>
              <!-- Flat Health -->
              <button
                type="button"
                aria-label="Defensive Shard: Health (+65 Flat)"
                :aria-pressed="activeCustomizerSlot?.shardDefensive === 'flat_hp'"
                @click="setShardDefensive('flat_hp')"
                @mouseenter="showRuneTooltip('flat_hp', 'Defensive Shard')"
                @mouseleave="hideRuneTooltip"
                @mousemove="onMouseMove"
                title="Health (+65 Flat)"
                :class="[
                  'group h-10 w-10 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 p-1 shadow-sm shrink-0 relative z-10',
                  activeCustomizerSlot?.shardDefensive === 'flat_hp'
                    ? 'bg-amber-500/20 border-amber-400 shadow-md ring-2 ring-amber-400/40 opacity-100 grayscale-0'
                    : 'bg-[#0b0e17] border-transparent opacity-35 grayscale hover:opacity-100 hover:grayscale-0 hover:border-slate-700/60',
                ]"
              >
                <img
                  :src="getRuneIconUrl('v1/perk-images/StatMods/StatModsHealthPlusIcon.png')"
                  alt=""
                  width="28"
                  height="28"
                  class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110 select-none pointer-events-none"
                />
              </button>
            </div>
          </div>

          <div
            v-else
            class="grow flex items-center justify-center p-12 text-slate-400 italic text-base border border-dashed border-slate-800 rounded-xl bg-slate-900/10"
          >
            {{
              activeCustomizerSlot?.primaryPath
                ? 'Select secondary path above'
                : 'Select primary path first'
            }}
          </div>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div class="p-4 border-t border-slate-800 flex justify-end gap-3 bg-slate-950/40 shrink-0">
      <button
        type="button"
        @click="removeRunePage"
        class="px-4 py-2 rounded-xl border border-rose-500/30 hover:border-rose-500 text-rose-400 hover:bg-rose-500/5 text-sm font-bold transition-all cursor-pointer"
      >
        Reset Page
      </button>
      <button
        type="button"
        autofocus
        @click="requestClose"
        class="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-sm font-extrabold text-slate-950 shadow-md shadow-cyan-500/10 cursor-pointer"
      >
        Confirm
      </button>
    </div>

    <RuneTooltip :rune="hoveredRune" :mouse-pos="mousePos" :teleport="false" />
  </dialog>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getChampionIconUrl, getChampionPosition, getChampionSplashUrl } from '@/data/championService'
import { getRuneIconUrl } from '@/data/runeService'
import { useDDragonStore } from '@/stores/ddragon'
import { useDraftStore } from '@/stores/draft'
import type { Rune, RuneKeystone } from '@/types/runes'
import RuneTooltip from './RuneTooltip.vue'

const props = defineProps<{
  isOpen: boolean
}>()

const emit = defineEmits<(e: 'close') => void>()

const dialogRef = ref<HTMLDialogElement | null>(null)
const supportsClosedBy =
  typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype
let pressedOutside = false

const isOutsideDialog = (e: PointerEvent, dialog: HTMLDialogElement) => {
  const r = dialog.getBoundingClientRect()
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
}

const onPointerDown = (e: PointerEvent) => {
  if (supportsClosedBy || !dialogRef.value) { return }
  pressedOutside = isOutsideDialog(e, dialogRef.value)
}

const onPointerUp = (e: PointerEvent) => {
  if (supportsClosedBy || !dialogRef.value) { return }
  if (pressedOutside && isOutsideDialog(e, dialogRef.value)) {
    dialogRef.value.close()
  }
  pressedOutside = false
}

const syncDialogState = (open: boolean) => {
  const dialog = dialogRef.value
  if (!dialog) { return }
  if (open && !dialog.open) {
    dialog.showModal()
  } else if (!open && dialog.open) {
    dialog.close()
  }
}

const requestClose = () => {
  if (dialogRef.value?.open) {
    dialogRef.value.close()
  } else {
    emit('close')
  }
}

const onNativeClose = () => {
  if (dialogRef.value) {
    dialogRef.value.returnValue = ''
  }
  emit('close')
}

onMounted(() => {
  syncDialogState(props.isOpen)
})

onBeforeUnmount(() => {
  if (dialogRef.value?.open) {
    dialogRef.value.close()
  }
})

watch(
  () => props.isOpen,
  (open) => {
    syncDialogState(open)
  },
)

const draftStore = useDraftStore()
const ddragonStore = useDDragonStore()

const { activeCustomizerSlot } = storeToRefs(draftStore)
const {
  selectPrimaryPath,
  selectSecondaryPath,
  selectPrimaryRune,
  toggleSecondaryRune,
  removeRunePage,
  setShardOffensive,
  setShardFlex,
  setShardDefensive,
} = draftStore

const { allRunes, isLoading, error } = storeToRefs(ddragonStore)

const hoveredRune = ref<Rune | RuneKeystone | Record<string, unknown> | null>(null)
const mousePos = ref({ x: 0, y: 0 })

const shardInfoMap: Record<string, { name: string; icon: string; category: string; desc: string }> =
  {
    adaptive: {
      name: 'Adaptive Force Shard',
      icon: 'v1/perk-images/StatMods/StatModsAdaptiveForceIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +9 Adaptive Force (5.4 AD or 9 AP based on your champion).',
    },
    as: {
      name: 'Attack Speed Shard',
      icon: 'v1/perk-images/StatMods/StatModsAttackSpeedIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +10% Attack Speed.',
    },
    haste: {
      name: 'Ability Haste Shard',
      icon: 'v1/perk-images/StatMods/StatModsCDRScalingIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +8 Ability Haste.',
    },
    ms: {
      name: 'Movement Speed Shard',
      icon: 'v1/perk-images/StatMods/StatModsMovementSpeedIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +2% Movement Speed.',
    },
    scaling_hp: {
      name: 'Scaling Health Shard',
      icon: 'v1/perk-images/StatMods/StatModsHealthScalingIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +10 - 180 Health (based on champion level).',
    },
    flat_hp: {
      name: 'Flat Health Shard',
      icon: 'v1/perk-images/StatMods/StatModsHealthPlusIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +65 Health.',
    },
    tenacity: {
      name: 'Tenacity Shard',
      icon: 'v1/perk-images/StatMods/StatModsTenacityIcon.png',
      category: 'Stat Shard',
      desc: 'Grants +10% Tenacity and Slow Resist.',
    },
  }

const onMouseMove = (e: MouseEvent) => {
  mousePos.value = { x: e.clientX, y: e.clientY }
}

const showRuneTooltip = (rune: Rune | RuneKeystone | string | null, category: string) => {
  if (!rune) { return }
  if (typeof rune === 'string' && shardInfoMap[rune]) {
    hoveredRune.value = shardInfoMap[rune]
    return
  }
  if (typeof rune !== 'string') {
    hoveredRune.value = {
      ...rune,
      category:
        category || ((rune as unknown as Record<string, unknown>)['category'] as string) || 'Rune',
    }
  }
}

const hideRuneTooltip = () => {
  hoveredRune.value = null
}

const orderedRunes = computed(() => {
  const order = [8000, 8100, 8200, 8400, 8300] // Precision, Domination, Sorcery, Resolve, Inspiration
  return allRunes.value.toSorted((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
})

const isPrimaryRuneSelected = (slotIdx: number, runeId: number): boolean => {
  if (!activeCustomizerSlot.value) { return false }
  if (slotIdx === 0) { return activeCustomizerSlot.value.primaryKeystone?.id === runeId }
  if (slotIdx === 1) { return activeCustomizerSlot.value.primaryRune1?.id === runeId }
  if (slotIdx === 2) { return activeCustomizerSlot.value.primaryRune2?.id === runeId }
  if (slotIdx === 3) { return activeCustomizerSlot.value.primaryRune3?.id === runeId }
  return false
}

const isSecondaryRuneSelected = (runeId: number): boolean => {
  if (!activeCustomizerSlot.value) { return false }
  return (
    activeCustomizerSlot.value.secondaryRune1?.id === runeId ||
    activeCustomizerSlot.value.secondaryRune2?.id === runeId
  )
}

interface PathTheme {
  border: string
  text: string
  activeBg: string
  activeBorder: string
  ring: string
  glow: string
  dotBg: string
  pillsBg: string
}

const pathThemes: Record<number, PathTheme> = {
  8000: {
    // Precision
    border: 'border-amber-500/20',
    text: 'text-amber-400',
    activeBg: 'bg-amber-950/25',
    activeBorder: 'border-amber-400',
    ring: 'ring-amber-400/50',
    glow: 'shadow-amber-500/30',
    dotBg: 'bg-amber-400',
    pillsBg: 'bg-amber-500/10 text-amber-300',
  },
  8100: {
    // Domination
    border: 'border-rose-500/20',
    text: 'text-rose-400',
    activeBg: 'bg-rose-950/25',
    activeBorder: 'border-rose-500',
    ring: 'ring-rose-500/50',
    glow: 'shadow-rose-500/30',
    dotBg: 'bg-rose-500',
    pillsBg: 'bg-rose-500/10 text-rose-300',
  },
  8200: {
    // Sorcery
    border: 'border-purple-500/20',
    text: 'text-purple-400',
    activeBg: 'bg-purple-950/25',
    activeBorder: 'border-purple-400',
    ring: 'ring-purple-400/50',
    glow: 'shadow-purple-500/30',
    dotBg: 'bg-purple-400',
    pillsBg: 'bg-purple-500/10 text-purple-300',
  },
  8300: {
    // Inspiration
    border: 'border-sky-500/20',
    text: 'text-sky-400',
    activeBg: 'bg-sky-950/25',
    activeBorder: 'border-sky-400',
    ring: 'ring-sky-400/50',
    glow: 'shadow-sky-500/30',
    dotBg: 'bg-sky-400',
    pillsBg: 'bg-sky-500/10 text-sky-300',
  },
  8400: {
    // Resolve
    border: 'border-emerald-500/20',
    text: 'text-emerald-400',
    activeBg: 'bg-emerald-950/25',
    activeBorder: 'border-emerald-400',
    ring: 'ring-emerald-400/50',
    glow: 'shadow-emerald-500/30',
    dotBg: 'bg-emerald-400',
    pillsBg: 'bg-emerald-500/10 text-emerald-300',
  },
}

const getPathTheme = (pathId?: number): PathTheme => {
  if (!(pathId && pathThemes[pathId])) {
    return {
      border: 'border-slate-800',
      text: 'text-slate-400',
      activeBg: 'bg-[#131926]/40',
      activeBorder: 'border-cyan-400',
      ring: 'ring-cyan-400/50',
      glow: 'shadow-cyan-500/30',
      dotBg: 'bg-cyan-400',
      pillsBg: 'bg-slate-900 text-slate-400',
    }
  }
  return pathThemes[pathId]
}
</script>
