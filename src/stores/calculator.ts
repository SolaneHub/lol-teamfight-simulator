import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { readStorage, writeStorage } from './persistence'

export const CALCULATOR_STORAGE_KEY = 'lol_sim_calculator'
export const CALCULATOR_SCHEMA_VERSION = 1
export const CALCULATOR_PERSIST_DEBOUNCE_MS = 150

export interface SideBuffState {
  red: boolean
  blue: boolean
  baron: boolean
  elder: boolean
  infernal: number
  mountain: number
  ocean: number
  cloud: number
  hextech: number
  chemtech: number
  soul: string
}

export interface TeamfightAction {
  id: string
  actorSlotId: number
  action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA'
  targetSlotIds: number[]
  timestamp?: number
}

export interface PersistedCalculatorState {
  schemaVersion: number
  selectedAttackerSlotId: number
  selectedDefenderSlotId: number
  selectedAttackerSlotIds: number[]
  selectedDefenderSlotIds: number[]
  teamfightActions: TeamfightAction[]
  testDuration: number
  enforceCooldowns: boolean
  attackerBuffs: SideBuffState
  defenderBuffs: SideBuffState
}

const createDefaultSideBuffs = (): SideBuffState => ({
  red: false,
  blue: false,
  baron: false,
  elder: false,
  infernal: 0,
  mountain: 0,
  ocean: 0,
  cloud: 0,
  hextech: 0,
  chemtech: 0,
  soul: 'none',
})

export const createDefaultCalculatorState = (): PersistedCalculatorState => ({
  schemaVersion: CALCULATOR_SCHEMA_VERSION,
  selectedAttackerSlotId: 1,
  selectedDefenderSlotId: 6,
  selectedAttackerSlotIds: [1],
  selectedDefenderSlotIds: [6],
  teamfightActions: [],
  testDuration: 5.0,
  enforceCooldowns: true,
  attackerBuffs: createDefaultSideBuffs(),
  defenderBuffs: createDefaultSideBuffs(),
})

export const parsePersistedCalculatorState = (raw: string | null): PersistedCalculatorState => {
  const defaults = createDefaultCalculatorState()
  if (!raw) return defaults
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedCalculatorState> | null
    if (!parsed || typeof parsed !== 'object') return defaults
    if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== CALCULATOR_SCHEMA_VERSION) {
      return defaults
    }
    const sanitizeSideBuffs = (rawBuffs: unknown): SideBuffState => {
      const def = createDefaultSideBuffs()
      if (!rawBuffs || typeof rawBuffs !== 'object') return def
      const b = rawBuffs as Record<string, unknown>
      const validActions = new Set(['Q', 'W', 'E', 'R', 'P', 'AA'])
      const sanitizeActions = (rawActions: unknown): TeamfightAction[] => {
        if (!Array.isArray(rawActions)) return defaults.teamfightActions
        const result: TeamfightAction[] = []
        for (const item of rawActions) {
          if (!item || typeof item !== 'object') continue
          const a = item as Record<string, unknown>
          if (typeof a.actorSlotId !== 'number' || a.actorSlotId < 1 || a.actorSlotId > 10) continue
          if (typeof a.action !== 'string' || !validActions.has(a.action)) continue
          const targets = Array.isArray(a.targetSlotIds)
            ? a.targetSlotIds.filter(
                (id): id is number => typeof id === 'number' && id >= 1 && id <= 10,
              )
            : []
          result.push({
            id: typeof a.id === 'string' && a.id ? a.id : `act-${result.length + 1}`,
            actorSlotId: a.actorSlotId,
            action: a.action as TeamfightAction['action'],
            targetSlotIds: targets,
            ...(typeof a.timestamp === 'number' ? { timestamp: a.timestamp } : {}),
          })
        }
        return result
      }

      return {
        red: typeof b.red === 'boolean' ? b.red : def.red,
        blue: typeof b.blue === 'boolean' ? b.blue : def.blue,
        baron: typeof b.baron === 'boolean' ? b.baron : def.baron,
        elder: typeof b.elder === 'boolean' ? b.elder : def.elder,
        infernal: typeof b.infernal === 'number' ? b.infernal : def.infernal,
        mountain: typeof b.mountain === 'number' ? b.mountain : def.mountain,
        ocean: typeof b.ocean === 'number' ? b.ocean : def.ocean,
        cloud: typeof b.cloud === 'number' ? b.cloud : def.cloud,
        hextech: typeof b.hextech === 'number' ? b.hextech : def.hextech,
        chemtech: typeof b.chemtech === 'number' ? b.chemtech : def.chemtech,
        soul: typeof b.soul === 'string' ? b.soul : def.soul,
      }
    }

    const sanitizeSlotIds = (ids: unknown, fallback: number[]): number[] => {
      if (!Array.isArray(ids)) return fallback
      const valid = ids.filter((id): id is number => typeof id === 'number' && id >= 1 && id <= 10)
      return valid.length > 0 ? valid : fallback
    }

    const validActions = new Set(['Q', 'W', 'E', 'R', 'P', 'AA'])
    const sanitizeActions = (rawActions: unknown): TeamfightAction[] => {
      if (!Array.isArray(rawActions)) return defaults.teamfightActions
      const result: TeamfightAction[] = []
      for (const item of rawActions) {
        if (!item || typeof item !== 'object') continue
        const a = item as Record<string, unknown>
        if (typeof a.actorSlotId !== 'number' || a.actorSlotId < 1 || a.actorSlotId > 10) continue
        if (typeof a.action !== 'string' || !validActions.has(a.action)) continue
        const targets = Array.isArray(a.targetSlotIds)
          ? a.targetSlotIds.filter(
              (id): id is number => typeof id === 'number' && id >= 1 && id <= 10,
            )
          : []
        result.push({
          id: typeof a.id === 'string' && a.id ? a.id : `act-${result.length + 1}`,
          actorSlotId: a.actorSlotId,
          action: a.action as TeamfightAction['action'],
          targetSlotIds: targets,
          ...(typeof a.timestamp === 'number' ? { timestamp: a.timestamp } : {}),
        })
      }
      return result
    }

    return {
      schemaVersion: CALCULATOR_SCHEMA_VERSION,
      selectedAttackerSlotId:
        typeof parsed.selectedAttackerSlotId === 'number' &&
        parsed.selectedAttackerSlotId >= 1 &&
        parsed.selectedAttackerSlotId <= 10
          ? parsed.selectedAttackerSlotId
          : defaults.selectedAttackerSlotId,
      selectedDefenderSlotId:
        typeof parsed.selectedDefenderSlotId === 'number' &&
        parsed.selectedDefenderSlotId >= 1 &&
        parsed.selectedDefenderSlotId <= 10
          ? parsed.selectedDefenderSlotId
          : defaults.selectedDefenderSlotId,
      selectedAttackerSlotIds: sanitizeSlotIds(
        parsed.selectedAttackerSlotIds,
        defaults.selectedAttackerSlotIds,
      ),
      selectedDefenderSlotIds: sanitizeSlotIds(
        parsed.selectedDefenderSlotIds,
        defaults.selectedDefenderSlotIds,
      ),
      teamfightActions: sanitizeActions(parsed.teamfightActions),
      testDuration:
        typeof parsed.testDuration === 'number'
          ? Math.min(20, Math.max(1, parsed.testDuration))
          : defaults.testDuration,
      enforceCooldowns:
        typeof parsed.enforceCooldowns === 'boolean'
          ? parsed.enforceCooldowns
          : defaults.enforceCooldowns,
      attackerBuffs: sanitizeSideBuffs(parsed.attackerBuffs),
      defenderBuffs: sanitizeSideBuffs(parsed.defenderBuffs),
    }
  } catch {
    return defaults
  }
}

const getInitialActionSeq = (actions: TeamfightAction[]): number => {
  let maxSeq = 0
  for (const action of actions) {
    const match = /^act-(\d+)$/.exec(action.id)
    if (match?.[1]) {
      const seq = Number.parseInt(match[1], 10)
      if (seq > maxSeq) maxSeq = seq
    }
  }
  return maxSeq
}

export const useCalculatorStore = defineStore('calculator', () => {
  const initialState = parsePersistedCalculatorState(readStorage(CALCULATOR_STORAGE_KEY))
  let nextActionSeq = getInitialActionSeq(initialState.teamfightActions)
  const createActionId = (): string => `act-${++nextActionSeq}`

  const selectedAttackerSlotId = ref<number>(initialState.selectedAttackerSlotId)
  const selectedDefenderSlotId = ref<number>(initialState.selectedDefenderSlotId)

  // Multi-champion teamfight slot selections
  const selectedAttackerSlotIds = ref<number[]>(initialState.selectedAttackerSlotIds)
  const selectedDefenderSlotIds = ref<number[]>(initialState.selectedDefenderSlotIds)

  // UI view mode: 'split' (3-column) vs 'feed' (chronological timeline)
  const teamfightViewMode = ref<'split' | 'feed'>('split')

  // Combat time settings
  const testDuration = ref<number>(initialState.testDuration) // 1 to 20 seconds
  const enforceCooldowns = ref<boolean>(initialState.enforceCooldowns) // Respect spell cooldowns

  const teamfightActions = ref<TeamfightAction[]>(initialState.teamfightActions)

  const attackerBuffs = ref<SideBuffState>(initialState.attackerBuffs)

  const defenderBuffs = ref<SideBuffState>(initialState.defenderBuffs)

  let persistTimer: ReturnType<typeof setTimeout> | null = null
  const persistState = () => {
    writeStorage(
      CALCULATOR_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: CALCULATOR_SCHEMA_VERSION,
        selectedAttackerSlotId: selectedAttackerSlotId.value,
        selectedDefenderSlotId: selectedDefenderSlotId.value,
        selectedAttackerSlotIds: selectedAttackerSlotIds.value,
        selectedDefenderSlotIds: selectedDefenderSlotIds.value,
        teamfightActions: teamfightActions.value,
        testDuration: testDuration.value,
        enforceCooldowns: enforceCooldowns.value,
        attackerBuffs: attackerBuffs.value,
        defenderBuffs: defenderBuffs.value,
      }),
    )
  }

  watch(
    [
      selectedAttackerSlotId,
      selectedDefenderSlotId,
      selectedAttackerSlotIds,
      selectedDefenderSlotIds,
      teamfightActions,
      testDuration,
      enforceCooldowns,
      attackerBuffs,
      defenderBuffs,
    ],
    () => {
      if (persistTimer !== null) clearTimeout(persistTimer)
      persistTimer = setTimeout(() => {
        persistTimer = null
        persistState()
      }, CALCULATOR_PERSIST_DEBOUNCE_MS)
    },
    { deep: true },
  )

  const addTeamfightAction = (
    actorSlotId: number,
    action: 'Q' | 'W' | 'E' | 'R' | 'P' | 'AA',
    targetSlotIds: number[],
    timestamp?: number,
  ) => {
    const isBlue = actorSlotId <= 5
    const fallbackTargets = isBlue
      ? [...selectedDefenderSlotIds.value]
      : [...selectedAttackerSlotIds.value]

    teamfightActions.value.push({
      id: createActionId(),
      actorSlotId,
      action,
      targetSlotIds: targetSlotIds.length > 0 ? targetSlotIds : fallbackTargets,
      timestamp,
    })
  }

  const removeTeamfightAction = (index: number) => {
    if (index >= 0 && index < teamfightActions.value.length) {
      teamfightActions.value.splice(index, 1)
    }
  }

  const clearComboSequence = () => {
    teamfightActions.value = []
  }

  const setPresetScenario = (scenario: '1v1' | '1v2' | '2v2' | '3v3' | '5v5') => {
    if (scenario === '1v1') {
      selectedAttackerSlotIds.value = [1]
      selectedDefenderSlotIds.value = [6]
    } else if (scenario === '1v2') {
      selectedAttackerSlotIds.value = [1]
      selectedDefenderSlotIds.value = [6, 7]
    } else if (scenario === '2v2') {
      selectedAttackerSlotIds.value = [1, 2]
      selectedDefenderSlotIds.value = [6, 7]
    } else if (scenario === '3v3') {
      selectedAttackerSlotIds.value = [1, 2, 3]
      selectedDefenderSlotIds.value = [6, 7, 8]
    } else if (scenario === '5v5') {
      selectedAttackerSlotIds.value = [1, 2, 3, 4, 5]
      selectedDefenderSlotIds.value = [6, 7, 8, 9, 10]
    }
    selectedAttackerSlotId.value = selectedAttackerSlotIds.value[0] || 1
    selectedDefenderSlotId.value = selectedDefenderSlotIds.value[0] || 6
  }

  return {
    selectedAttackerSlotId,
    selectedDefenderSlotId,
    selectedAttackerSlotIds,
    selectedDefenderSlotIds,
    teamfightViewMode,
    testDuration,
    enforceCooldowns,
    teamfightActions,
    attackerBuffs,
    defenderBuffs,
    addTeamfightAction,
    removeTeamfightAction,
    clearComboSequence,
    setPresetScenario,
    persistNow: persistState,
  }
})
