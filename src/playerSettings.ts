import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import type { UnknownAction } from 'redux'

import { onProfileRemoved } from './redux/onProfileRemoved'
import { DEFAULT_PARTY, type PartyState } from './redux/partySlice'
import type { ShellState } from './redux/shellState'
import { type PartySeat, partySeatsFor, type Seat, type TableSeat } from './types'

// Who a seat's saved settings belong to: the profile picked for it, or that seat's guest. Each seat's
// guest is a different person, so each keeps its own.
export function seatPlayerKey(selection: Partial<Record<TableSeat, string | null>>, seat: TableSeat): string {
  return selection[seat] ?? `guest:${seat}`
}

// A game's settings with each seat's controls (Box Hockey's shot style, the desktop keys elsewhere).
type WithControls<C> = { controlScheme: Record<Seat, C> & Partial<Record<PartySeat, C>> }

// Saved per player: the match settings each player last set up as seat 1 (only what they changed;
// the rest comes from the game's defaults, so a setting added later starts at its default), and
// the controls each player last played with, in either seat.
export type PlayerSettingsState<S> = Record<string, Partial<Omit<S, 'controlScheme'>>>
export type PlayerControlsState<C> = Record<string, C>

interface PlayerSettingsOptions<S extends WithControls<C>, C> {
  // The game's id: its store keys are `${id}Settings` and `${id}Controls`.
  id: string
  defaults: S
  // When the two seats can't share one control (a desktop key cluster), every control in menu order:
  // if both seats would get the same one, seat 2 takes the first one seat 1 isn't using (shown and
  // played, never saved). Leave out where both can use the same (Box Hockey's shot styles).
  distinctControls?: readonly C[]
  // The match settings the device's rather than seat 1's player's (unreleased): one setup, last used, whoever is
  // picked, so picking a profile only changes whose records the game is played for, never the options already set
  // (AtlasTastic; Jay, 2026-12-18: changing the profile at the bottom "changes all the options which is a bad
  // design"). Controls stay each player's.
  perDevice?: boolean
}

// Whose match settings a perDevice game keeps: the device's, one entry.
export const DEVICE_SETTINGS_KEY = 'device'

// One game's loadout, kept per player (Jay, 2026-10-24): the match settings follow seat 1's player,
// so each person's own setup loads when they're picked; each seat's controls follow the player in
// that seat. A seat's color pick is the shell's (seatColors, by profile). Seat 2 itself (the CPU, a
// person or nobody) is pack-wide, and so is everything in appSettings.
export function createPlayerSettings<S extends WithControls<C>, C>({ id, defaults, distinctControls, perDevice = false }: PlayerSettingsOptions<S, C>) {
  const settingsKey = `${id}Settings`
  const controlsKey = `${id}Controls`
  const PATCH = `${settingsKey}/patch`
  const SET_CONTROL = `${controlsKey}/set`

  // Who the match settings belong to: seat 1's player, or the device's one setup.
  const settingsOwner = (selection: Partial<Record<TableSeat, string | null>>) => (perDevice ? DEVICE_SETTINGS_KEY : seatPlayerKey(selection, 1))

  const patch = (player: string, changes: Partial<Omit<S, 'controlScheme'>>) => ({ type: PATCH, payload: { player, changes } })
  const setControl = (player: string, control: C) => ({ type: SET_CONTROL, payload: { player, control } })

  function forget<T>(state: Record<string, T>, profileId: string): Record<string, T> {
    if (!(profileId in state)) return state
    const { [profileId]: _removed, ...rest } = state
    return rest
  }

  const settingsReducer = onProfileRemoved((state: PlayerSettingsState<S> = {}, action: UnknownAction): PlayerSettingsState<S> => {
    if (action.type !== PATCH) return state
    const { player, changes } = action.payload as ReturnType<typeof patch>['payload']
    return { ...state, [player]: { ...state[player], ...changes } }
  }, forget)

  const controlsReducer = onProfileRemoved((state: PlayerControlsState<C> = {}, action: UnknownAction): PlayerControlsState<C> => {
    if (action.type !== SET_CONTROL) return state
    const { player, control } = action.payload as ReturnType<typeof setControl>['payload']
    return state[player] === control ? state : { ...state, [player]: control }
  }, forget)

  // The settings the loadout shows and a round plays with, from the saved state: seat 1's player's
  // own setup over the defaults, and each seat's player's controls (seat 2's only for a person).
  // `party` is how many people there are when seat 2 is one (partySlice.ts). With `distinctControls` each
  // seat steps aside for the ones before it, onto the first scheme none of them has, so a seat with no
  // default of its own (3 and 4) gets one too.
  function compose(saved: PlayerSettingsState<S> | undefined, controls: PlayerControlsState<C> | undefined, selection: Partial<Record<TableSeat, string | null>>, seatTwoIsPerson: boolean, party: PartyState = DEFAULT_PARTY): S {
    // Any seat's, to a pass and play game's eighth (none past 4 has controls of its own: GameDefinition.passAndPlay)
    const defaultControls: Partial<Record<TableSeat, C>> = defaults.controlScheme
    const controlScheme: Partial<Record<TableSeat, C>> = { ...defaultControls }
    const used = new Set<C>()
    for (const seat of partySeatsFor(seatTwoIsPerson ? party.players : 2)) {
      const savedControl = seat === 1 || seatTwoIsPerson ? controls?.[seatPlayerKey(selection, seat)] : undefined
      let control = savedControl ?? defaultControls[seat]
      if (distinctControls && (control === undefined || used.has(control))) control = distinctControls.find((candidate) => !used.has(candidate)) ?? control
      if (control !== undefined) {
        controlScheme[seat] = control
        used.add(control)
      }
    }
    return { ...defaults, ...saved?.[settingsOwner(selection)], controlScheme } as S
  }

  // The same, read straight from the store (a game's How to Play reads it this way).
  function select(state: ShellState): S {
    const root = state as unknown as Record<string, unknown>
    return compose(root[settingsKey] as PlayerSettingsState<S> | undefined, root[controlsKey] as PlayerControlsState<C> | undefined, state.profileSelection, state.opponent.seatTwo === 'person', state.party)
  }

  // The loadout's settings and their one write path. A patch's match settings go to seat 1's player;
  // a changed control goes to that seat's player (seat 2's only for a person), so a swap of desktop
  // keys between the seats saves both players' new keys.
  function useSettings(): { settings: S; setSettings: (patch: Partial<S>) => void } {
    const selection = useSelector((state: ShellState) => state.profileSelection)
    const seatTwoIsPerson = useSelector((state: ShellState) => state.opponent.seatTwo === 'person')
    const saved = useSelector((state: Record<string, unknown>) => state[settingsKey] as PlayerSettingsState<S> | undefined)
    const controls = useSelector((state: Record<string, unknown>) => state[controlsKey] as PlayerControlsState<C> | undefined)
    const party = useSelector((state: ShellState) => state.party ?? DEFAULT_PARTY)
    const dispatch = useDispatch()

    const settings = useMemo(() => compose(saved, controls, selection, seatTwoIsPerson, party), [saved, controls, selection, seatTwoIsPerson, party])

    const setSettings = useCallback(
      (next: Partial<S>) => {
        const { controlScheme, ...changes } = next
        if (Object.keys(changes).length > 0) dispatch(patch(settingsOwner(selection), changes as Partial<Omit<S, 'controlScheme'>>))
        if (!controlScheme) return
        // The CPU's seat 2 keeps no controls. Read by any seat, to a pass and play game's eighth.
        const picked: Partial<Record<TableSeat, C>> = controlScheme
        const current: Partial<Record<TableSeat, C>> = settings.controlScheme
        for (const seat of seatTwoIsPerson ? partySeatsFor(party.players) : ([1] as const)) {
          const control = picked[seat]
          if (control !== undefined && control !== current[seat]) dispatch(setControl(seatPlayerKey(selection, seat), control))
        }
      },
      [dispatch, selection, seatTwoIsPerson, party, settings.controlScheme]
    )

    return { settings, setSettings }
  }

  // `reducers` is what a game mounts (its GameDefinition's reducers); the two are also named for tests.
  return { reducers: { [settingsKey]: settingsReducer, [controlsKey]: controlsReducer }, settingsReducer, controlsReducer, actions: { patch, setControl }, compose, select, useSettings }
}
