// The splash never outstays a gate that doesn't open (splashGate.ts).
const mockHide = jest.fn(() => Promise.resolve())
jest.mock('expo-splash-screen', () => ({ hideAsync: () => mockHide() }))

it('goes after SPLASH_CEILING_MS with a gate still waiting, and says which', () => {
  jest.useFakeTimers()
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
  const { markSplashReady, SPLASH_CEILING_MS } = require('../splashGate') as typeof import('../splashGate')
  markSplashReady('theme')
  markSplashReady('profiles')
  markSplashReady('screen')
  jest.advanceTimersByTime(SPLASH_CEILING_MS - 1)
  expect(mockHide).not.toHaveBeenCalled()
  jest.advanceTimersByTime(1)
  expect(mockHide).toHaveBeenCalledTimes(1)
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('fonts'))
  warn.mockRestore()
  jest.useRealTimers()
})
