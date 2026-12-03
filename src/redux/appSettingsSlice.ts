import { createSettingsSlice } from '@rific/core'

// Settings that apply to the whole pack rather than one game. A game's own rules (board, score to
// win, controls) live in that game's own settings slice.
export interface AppSettings {
  // Edge Guard's opt-in (see Providers.tsx's EdgeGuardBridge).
  deferBottomEdgeGestures: boolean
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  deferBottomEdgeGestures: false
}

// Merge mode, like every settings slice in the pack: REHYDRATE fills any field added since a
// player's settings were saved from the defaults, and keeps every one they saved.
function createSlice(initialState: AppSettings) {
  return createSettingsSlice<AppSettings, 'merge', never>('appSettings', { initialState, initializeMode: 'merge', fieldSetters: [] })
}

const { actions, reducer } = createSlice(DEFAULT_APP_SETTINGS)

// The pack's appSettings reducer, starting a fresh install from the pack's own defaults over the
// shell's (Edge Guard on, for a pack whose games are played at the screen's edges: see
// PackDefinition.edgeGuardDefault). Its actions are appSettingsActions: the slice's name is the same.
export function createAppSettingsReducer(defaults: Partial<AppSettings> = {}) {
  return createSlice({ ...DEFAULT_APP_SETTINGS, ...defaults }).reducer
}

export const appSettingsActions = actions
export default reducer
