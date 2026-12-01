export type SeraphineCycleActionType = 'R' | 'Q' | 'W' | 'E' | 'AA' | 'DIADEM' | 'PROC'

export type SeraphineProcBadgeKey =
  | 'aery'
  | 'aery_shield'
  | 'comet'
  | 'dft'
  | 'blackfire'
  | 'liandry'
  | 'ludens'
  | 'malignance'
  | 'zazzak'
  | 'bloodsong'
  | 'mandate'
  | 'runes'

export interface SeraphineCycleEvent {
  timeSec: number
  action: SeraphineCycleActionType
  procKey?: SeraphineProcBadgeKey
  isEcho: boolean
  label: string
  preMitDamage: number
  postMitDamage: number
  teamShield: number
  teamHeal: number
  notesConsumed: number
  heliaHeal: number
  heliaOvercap: number
}

export interface SeraphineCycleSummary {
  durationSec: number
  totalPreMitDamage: number
  totalPostMitDamage: number
  dps: number
  totalTeamShield: number
  totalTeamHeal: number
  totalHeliaHeal: number
  totalHeliaOvercap: number
  totalTeamSustain: number
  shieldPerSec: number
  healPerSec: number
  sustainPerSec: number
  breakdown: {
    qDamage: number
    eDamage: number
    rDamage: number
    aaNotesAndProcsDamage: number
  }
  counts: {
    q: number
    w: number
    e: number
    r: number
    aa: number
    echoes: number
    notesFired: number
  }
  events: SeraphineCycleEvent[]
}
