import { combineReducers, configureStore } from '@reduxjs/toolkit'
import { type Profile as BaseProfile, profilesReducer } from '@tastic/profile'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AppState, Pressable } from 'react-native'
import { Provider } from 'react-redux'

import { ProfilesProvider, useProfiles } from '../hooks/useProfiles'
import { onProfileRemoved } from '../redux/onProfileRemoved'
import profileSelection, { type ProfileSelectionState } from '../redux/profileSelectionSlice'
import { emitAppState } from '../testUtils/appState'
// The shared App Group roster sibling @tastic apps write to: @tastic/profile's native TasticProfile
// module, faked over an in-memory JSON blob for the roster and one for the deleted ids so the package's real resolveInitialProfiles and
// useSharedProfilesSync run end to end. `failRead` makes a read throw, which the package reports as
// an empty roster.
const mockSharedStore: { json: string | null; deleted: string | null; failRead: boolean } = { json: null, deleted: null, failRead: false }

jest.mock('expo-modules-core', () => {
  const actual = jest.requireActual('expo-modules-core')
  return {
    ...actual,
    requireOptionalNativeModule: (name: string) =>
      name === 'TasticProfile'
        ? {
            getSharedJSON: async (_groupId: string, key: string) => {
              if (mockSharedStore.failRead) throw new Error('read failed')
              return key === 'deletedProfiles' ? mockSharedStore.deleted : mockSharedStore.json
            },
            setSharedJSON: async (_groupId: string, key: string, value: string) => {
              mockSharedStore[key === 'deletedProfiles' ? 'deleted' : 'json'] = value
            }
          }
        : actual.requireOptionalNativeModule(name)
  }
})

function profile(id: string): BaseProfile {
  return { id, name: id, color: '#FF0000', tag: id.toUpperCase(), createdAt: 0, updatedAt: 0 }
}

// A stand-in for a game's per-profile data (its players' controls): kept by profile id, and forgotten
// when the Profiles screen deletes the profile, the way every game's own is (onProfileRemoved).
const gameControls = onProfileRemoved(
  (state: Record<string, string> = {}) => state,
  (state, id) => Object.fromEntries(Object.entries(state).filter(([key]) => key !== id))
)

const ada = profile('ada')
const bo = profile('bo')
const cy = profile('cy')

function writeShared(roster: BaseProfile[]) {
  mockSharedStore.json = JSON.stringify(roster)
}

beforeEach(() => {
  mockSharedStore.json = null
  mockSharedStore.deleted = null
  mockSharedStore.failRead = false
  jest.mocked(AppState.addEventListener).mockClear()
})

// Mounts the real ProfilesProvider over the three slices it reads, with this device's last roster
// and seat selection as the persisted state, and lets the initial reconciliation land.
async function mountProfiles(local: BaseProfile[], selection: ProfileSelectionState) {
  const store = configureStore({
    reducer: combineReducers({ profiles: profilesReducer, gameControls, profileSelection }),
    preloadedState: { profiles: local, gameControls: { [bo.id]: 'keys' }, profileSelection: selection }
  })
  await render(
    <Provider store={store}>
      <ProfilesProvider>
        <StarBo />
        <DeleteBo />
      </ProfilesProvider>
    </Provider>
  )
  await act(async () => {})
  return store
}

// A button that makes Bo a favorite, as Edit Profile's save does.
function StarBo() {
  const { updateProfile } = useProfiles()
  return <Pressable testID='star' onPress={() => updateProfile(bo.id, { favorite: true })} />
}

// Deletes Bo, as Edit Profile does, and says who is known to be deleted.
function DeleteBo() {
  const { deleteProfile, deletedProfileIds } = useProfiles()
  return <Pressable testID='delete' accessibilityLabel={deletedProfileIds.join()} onPress={() => deleteProfile(bo.id)} />
}

// Returning to the foreground is when useSharedProfilesSync rereads the shared roster.
async function returnToForeground() {
  await act(async () => emitAppState('active'))
}

describe('ProfilesProvider seat selection', () => {
  it('clears a seat whose profile a sibling app deleted before this launch, and keeps the other seat', async () => {
    writeShared([ada])
    const store = await mountProfiles([ada, bo], { 1: ada.id, 2: bo.id })
    expect(store.getState().profiles).toEqual([ada])
    expect(store.getState().profileSelection).toEqual({ 1: ada.id, 2: null })
  })

  it('clears a seat whose profile a sibling app deleted while this one was backgrounded', async () => {
    writeShared([ada, bo])
    const store = await mountProfiles([ada, bo], { 1: ada.id, 2: bo.id })
    writeShared([bo, cy])
    await returnToForeground()
    expect(store.getState().profiles).toEqual([bo, cy])
    expect(store.getState().profileSelection).toEqual({ 1: null, 2: bo.id })
  })

  it('leaves the selection state untouched when every selected profile is still in the roster', async () => {
    writeShared([ada, bo])
    const store = await mountProfiles([ada, bo], { 1: ada.id, 2: null })
    const before = store.getState().profileSelection
    writeShared([ada, cy])
    await returnToForeground()
    expect(store.getState().profileSelection).toBe(before)
  })

  // A failed native read used to report an empty roster, which emptied the roster, cleared both
  // seats, and let the next profile create overwrite every app's shared profiles. Since
  // @tastic/profile 0.12 it reports a failure and the foreground refresh skips it, so nothing
  // changes, this app's own per-profile data included.
  it('changes nothing when the shared read fails', async () => {
    writeShared([ada, bo])
    const store = await mountProfiles([ada, bo], { 1: ada.id, 2: bo.id })
    mockSharedStore.failRead = true
    await returnToForeground()
    expect(store.getState().profiles).toEqual([ada, bo])
    expect(store.getState().profileSelection).toEqual({ 1: ada.id, 2: bo.id })
    expect(store.getState().gameControls).toEqual({ [bo.id]: 'keys' })
  })
})

describe('a deleted profile', () => {
  const kept = { [bo.id]: 'keys' }

  it('deleted here takes what its games keep with it, and is recorded for the other apps', async () => {
    writeShared([ada, bo])
    const store = await mountProfiles([ada, bo], { 1: ada.id, 2: bo.id })
    await act(async () => {
      fireEvent.press(screen.getByTestId('delete'))
    })
    expect(store.getState()).toEqual({ profiles: [ada], gameControls: {}, profileSelection: { 1: ada.id, 2: null } })
    expect(JSON.parse(mockSharedStore.json!)).toEqual([ada])
    expect(JSON.parse(mockSharedStore.deleted!)).toEqual([bo.id])
    expect(screen.getByTestId('delete').props.accessibilityLabel).toBe(bo.id)
  })

  it('deleted in another app before this launch is forgotten here too', async () => {
    writeShared([ada])
    mockSharedStore.deleted = JSON.stringify([bo.id])
    const store = await mountProfiles([ada, bo], { 1: ada.id, 2: bo.id })
    expect(store.getState()).toEqual({ profiles: [ada], gameControls: {}, profileSelection: { 1: ada.id, 2: null } })
  })

  it('deleted in another app while this one was in the background is forgotten on coming back, once', async () => {
    writeShared([ada, bo])
    const store = await mountProfiles([ada, bo], { 1: ada.id, 2: null })
    expect(store.getState().gameControls).toEqual(kept)
    writeShared([ada])
    mockSharedStore.deleted = JSON.stringify([bo.id])
    await returnToForeground()
    await returnToForeground()
    expect(store.getState().gameControls).toEqual({})
    expect(screen.getByTestId('delete').props.accessibilityLabel).toBe(bo.id)
  })

  it('only missing from the roster, or from an empty one, keeps what its games keep', async () => {
    writeShared([ada])
    const store = await mountProfiles([ada, bo], { 1: ada.id, 2: bo.id })
    expect(store.getState().gameControls).toEqual(kept)
    writeShared([])
    await returnToForeground()
    expect(store.getState().profiles).toEqual([])
    expect(store.getState().gameControls).toEqual(kept)
  })
})

describe('a favorite', () => {
  it('is kept on the profile in the shared roster, for every game, with the rest of the roster as it was', async () => {
    writeShared([ada, bo])
    const store = await mountProfiles([ada, bo], { 1: ada.id, 2: null })
    await act(async () => {
      fireEvent.press(screen.getByTestId('star'))
    })

    expect(store.getState().profiles).toEqual([ada, expect.objectContaining({ id: bo.id, favorite: true })])
    expect(JSON.parse(mockSharedStore.json!)).toEqual([ada, expect.objectContaining({ id: bo.id, name: 'bo', favorite: true })])
  })

  it('marked in another game arrives with the roster', async () => {
    writeShared([ada, bo])
    const store = await mountProfiles([ada, bo], { 1: null, 2: null })
    writeShared([{ ...ada, favorite: true }, bo])
    await returnToForeground()
    expect(store.getState().profiles[0].favorite).toBe(true)
  })
})
