import appSettingsReducer, { appSettingsActions, createAppSettingsReducer, DEFAULT_APP_SETTINGS } from '../redux/appSettingsSlice'

const REHYDRATE = 'persist/REHYDRATE'

describe("the shell's appSettingsSlice", () => {
  it('starts from the defaults', () => {
    expect(appSettingsReducer(undefined, { type: '@@INIT' })).toEqual(DEFAULT_APP_SETTINGS)
  })

  it('sets Edge Guard', () => {
    expect(appSettingsReducer(DEFAULT_APP_SETTINGS, appSettingsActions.initialize({ deferBottomEdgeGestures: true }))).toEqual({ deferBottomEdgeGestures: true })
  })

  it('fills fields missing from saved app settings with the defaults on rehydrate', () => {
    const next = appSettingsReducer(undefined, { type: REHYDRATE, payload: { appSettings: {} } } as { type: string })
    expect(next).toEqual(DEFAULT_APP_SETTINGS)
  })

  // PuckTastic, 2026-12-03: Edge Guard on in a fresh install of a pack played at the screen's edges.
  it("starts from a pack's own defaults, and keeps what a player saved", () => {
    const reducer = createAppSettingsReducer({ deferBottomEdgeGestures: true })
    expect(reducer(undefined, { type: '@@INIT' })).toEqual({ deferBottomEdgeGestures: true })
    expect(reducer(undefined, { type: REHYDRATE, payload: { appSettings: {} } } as { type: string })).toEqual({ deferBottomEdgeGestures: true })
    expect(reducer(undefined, { type: REHYDRATE, payload: { appSettings: { deferBottomEdgeGestures: false } } } as { type: string })).toEqual({ deferBottomEdgeGestures: false })
    expect(reducer({ deferBottomEdgeGestures: true }, appSettingsActions.initialize({ deferBottomEdgeGestures: false }))).toEqual({ deferBottomEdgeGestures: false })
  })
})
