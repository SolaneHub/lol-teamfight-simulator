<template>
  <div v-if="activeCustomizerStats" class="flex flex-col gap-2 border-t border-slate-800/80 pt-5">
    <slot name="label">
      <h2
        id="stats-table-heading"
        class="type-subheading text-slate-200 uppercase tracking-wider font-bold"
      >
        Computed Custom Stats
      </h2>
    </slot>

    <div
      tabindex="0"
      role="region"
      aria-labelledby="stats-table-heading"
      class="stats-table-wrapper bg-slate-950 border border-slate-900 rounded-xl custom-scrollbar"
    >
      <table class="w-full text-left text-sm border-collapse">
        <caption class="visually-hidden">
          Computed Custom Champion Stats
        </caption>
        <thead class="bg-slate-900/60 text-slate-300 border-b border-slate-900">
          <tr>
            <th scope="col" class="px-3 sm:px-4 py-2 text-slate-300 font-semibold">Stat</th>
            <th scope="col" class="px-2.5 sm:px-4 py-2 text-slate-300 text-right font-semibold">
              Base
            </th>
            <th scope="col" class="px-2.5 sm:px-4 py-2 text-slate-300 text-right font-semibold">
              Bonus
            </th>
            <th scope="col" class="px-3 sm:px-4 py-2 text-slate-200 text-right font-semibold">
              Total
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-900/40 font-mono">
          <!-- HP -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Health (HP)</td>
            <td class="px-4 py-2 text-right text-slate-400">
              {{ activeCustomizerStats.hp.base }}
            </td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{ activeCustomizerStats.hp.bonus > 0 ? '+' + activeCustomizerStats.hp.bonus : '-' }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.hp.total }}
            </td>
          </tr>

          <!-- MP -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">
              {{ activeCustomizerStats.partype || 'Mana' }}
            </td>
            <td class="px-4 py-2 text-right text-slate-400">
              {{ activeCustomizerStats.mp.base }}
            </td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{ activeCustomizerStats.mp.bonus > 0 ? '+' + activeCustomizerStats.mp.bonus : '-' }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.mp.total }}
            </td>
          </tr>

          <!-- AD -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Attack Damage (AD)</td>
            <td class="px-4 py-2 text-right text-slate-400">
              {{ activeCustomizerStats.ad.base }}
            </td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{ activeCustomizerStats.ad.bonus > 0 ? '+' + activeCustomizerStats.ad.bonus : '-' }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.ad.total }}
            </td>
          </tr>

          <!-- AP -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Ability Power (AP)</td>
            <td class="px-4 py-2 text-right text-slate-400">-</td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{ activeCustomizerStats.ap.bonus > 0 ? '+' + activeCustomizerStats.ap.bonus : '-' }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.ap.total }}
            </td>
          </tr>

          <!-- Armor -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Armor</td>
            <td class="px-4 py-2 text-right text-slate-400">
              {{ activeCustomizerStats.armor.base }}
            </td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{
                activeCustomizerStats.armor.bonus > 0
                  ? '+' + activeCustomizerStats.armor.bonus
                  : '-'
              }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.armor.total }}
            </td>
          </tr>

          <!-- MR -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Magic Resist (MR)</td>
            <td class="px-4 py-2 text-right text-slate-400">
              {{ activeCustomizerStats.mr.base }}
            </td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{ activeCustomizerStats.mr.bonus > 0 ? '+' + activeCustomizerStats.mr.bonus : '-' }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.mr.total }}
            </td>
          </tr>

          <!-- AS -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Attack Speed (AS)</td>
            <td class="px-4 py-2 text-right text-slate-400">
              {{ activeCustomizerStats.as.base.toFixed(3) }}
            </td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{
                activeCustomizerStats.as.bonus > 0
                  ? '+' + activeCustomizerStats.as.bonus.toFixed(3)
                  : '-'
              }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.as.total.toFixed(3) }}
            </td>
          </tr>

          <!-- MS -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Move Speed (MS)</td>
            <td class="px-4 py-2 text-right text-slate-400">
              {{ activeCustomizerStats.ms.base }}
            </td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{ activeCustomizerStats.ms.bonus > 0 ? '+' + activeCustomizerStats.ms.bonus : '-' }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.ms.total }}
            </td>
          </tr>

          <!-- AH -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Ability Haste (AH)</td>
            <td class="px-4 py-2 text-right text-slate-400">0</td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{
                activeCustomizerStats.abilityHaste.bonus > 0
                  ? '+' + activeCustomizerStats.abilityHaste.bonus
                  : '-'
              }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.abilityHaste.total }}
              <span
                v-if="activeCustomizerStats.abilityHaste.total > 0"
                class="text-slate-400 text-base font-normal ml-1"
              >
                ({{
                  Math.round((1 - 100 / (100 + activeCustomizerStats.abilityHaste.total)) * 100)
                }}% CDR)
              </span>
            </td>
          </tr>

          <!-- Basic AH (Sub-row for Q, W, E) -->
          <tr
            v-if="
              activeCustomizerStats.abilityHaste.basicAbilityHaste &&
              activeCustomizerStats.abilityHaste.basicAbilityHaste > 0
            "
            class="bg-slate-950/40 text-base"
          >
            <td class="px-4 py-1.5 font-semibold text-teal-400 pl-8 flex items-center gap-1.5">
              <span>└ Basic Ability Haste (Q/W/E)</span>
            </td>
            <td class="px-4 py-1.5 text-right text-slate-500">0</td>
            <td class="px-4 py-1.5 text-right text-teal-400 font-semibold">
              +{{ activeCustomizerStats.abilityHaste.basicAbilityHaste }}
            </td>
            <td class="px-4 py-1.5 text-right font-bold text-teal-300">
              {{
                activeCustomizerStats.abilityHaste.total +
                activeCustomizerStats.abilityHaste.basicAbilityHaste
              }}
              <span class="text-slate-400 text-base font-normal ml-1">
                ({{ activeCustomizerStats.abilityHaste.basicCdrPercent }}% CDR)
              </span>
            </td>
          </tr>

          <!-- Crit -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Critical Strike Chance</td>
            <td class="px-4 py-2 text-right text-slate-400">0%</td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{
                activeCustomizerStats.crit.bonus > 0
                  ? '+' + activeCustomizerStats.crit.bonus + '%'
                  : '-'
              }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.crit.total }}%
            </td>
          </tr>

          <!-- Lethality -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Lethality</td>
            <td class="px-4 py-2 text-right text-slate-400">0</td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{
                activeCustomizerStats.lethality.bonus > 0
                  ? '+' + activeCustomizerStats.lethality.bonus
                  : '-'
              }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.lethality.total }}
            </td>
          </tr>

          <!-- Armor Pen -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Armor Penetration (%)</td>
            <td class="px-4 py-2 text-right text-slate-400">0%</td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{
                activeCustomizerStats.armorPen.bonus > 0
                  ? '+' + activeCustomizerStats.armorPen.bonus + '%'
                  : '-'
              }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.armorPen.total }}%
            </td>
          </tr>

          <!-- Magic Pen Flat -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Magic Penetration (Flat)</td>
            <td class="px-4 py-2 text-right text-slate-400">0</td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{
                activeCustomizerStats.magicPenFlat.bonus > 0
                  ? '+' + activeCustomizerStats.magicPenFlat.bonus
                  : '-'
              }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.magicPenFlat.total }}
            </td>
          </tr>

          <!-- Magic Pen % -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Magic Penetration (%)</td>
            <td class="px-4 py-2 text-right text-slate-400">0%</td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{
                activeCustomizerStats.magicPenPercent.bonus > 0
                  ? '+' + activeCustomizerStats.magicPenPercent.bonus + '%'
                  : '-'
              }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.magicPenPercent.total }}%
            </td>
          </tr>

          <!-- Life Steal -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Life Steal</td>
            <td class="px-4 py-2 text-right text-slate-400">0%</td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{
                activeCustomizerStats.lifeSteal.bonus > 0
                  ? '+' + activeCustomizerStats.lifeSteal.bonus + '%'
                  : '-'
              }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.lifeSteal.total }}%
            </td>
          </tr>

          <!-- Omnivamp -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Omnivamp</td>
            <td class="px-4 py-2 text-right text-slate-400">0%</td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{
                activeCustomizerStats.omnivamp.bonus > 0
                  ? '+' + activeCustomizerStats.omnivamp.bonus + '%'
                  : '-'
              }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.omnivamp.total }}%
            </td>
          </tr>

          <!-- Tenacity -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Tenacity & Slow Res.</td>
            <td class="px-4 py-2 text-right text-slate-400">0%</td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{
                activeCustomizerStats.tenacity.bonus > 0
                  ? '+' + activeCustomizerStats.tenacity.bonus + '%'
                  : '-'
              }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.tenacity.total }}%
            </td>
          </tr>

          <!-- Heal & Shield Power -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Heal & Shield Power</td>
            <td class="px-4 py-2 text-right text-slate-400">0%</td>
            <td class="px-4 py-2 text-right text-emerald-500">
              {{
                activeCustomizerStats.healShieldPower?.bonus > 0
                  ? '+' + activeCustomizerStats.healShieldPower.bonus + '%'
                  : '-'
              }}
            </td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.healShieldPower?.total ?? 0 }}%
            </td>
          </tr>

          <!-- Range -->
          <tr>
            <td class="px-4 py-2 font-semibold text-slate-300">Attack Range</td>
            <td class="px-4 py-2 text-right text-slate-400">
              {{ activeCustomizerStats.range.base }}
            </td>
            <td class="px-4 py-2 text-right text-emerald-500">-</td>
            <td class="px-4 py-2 text-right font-bold text-white">
              {{ activeCustomizerStats.range.total }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { calculateStats } from '@/services'

defineProps<{
  activeCustomizerStats: ReturnType<typeof calculateStats> | null
}>()
</script>
