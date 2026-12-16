// Theme sets the splash screen's fade as it's imported. In Expo Go setOptions does nothing but warn, and jest-expo
// reports Expo Go, so every pack's suite that loaded the shell printed that warning with its stack (CardTastic, 81 of
// them in one run, 2026-12-15). Theme leaves the options alone there, and still sets them in a build.

describe("the splash screen's fade", () => {
  afterEach(() => {
    jest.restoreAllMocks()
    jest.dontMock('expo')
    jest.dontMock('expo-splash-screen')
  })

  it('is not set under jest-expo, which reports Expo Go, so loading the shell warns about nothing', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.isolateModules(() => {
      require('../components/Theme')
    })
    expect(warn.mock.calls.filter((args) => String(args[0]).includes('setOptions'))).toEqual([])
  })

  it('is set to fade over 400ms in a build', () => {
    const setOptions = jest.fn()
    jest.isolateModules(() => {
      jest.doMock('expo', () => ({ ...jest.requireActual('expo'), isRunningInExpoGo: () => false }))
      jest.doMock('expo-splash-screen', () => ({ ...jest.requireActual('expo-splash-screen'), setOptions }))
      require('../components/Theme')
    })
    expect(setOptions).toHaveBeenCalledWith({ fade: true, duration: 400 })
  })
})
