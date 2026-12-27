import { createGate } from '@rific/splash-gate'

// The longest the splash waits from the app first drawing. Past it the splash goes anyway, with a warning naming the
// gates still waiting: one that never opened held the app on its splash for good. Well past the slowest launch measured
// (a resumed game on an LG Stylo 6, under 5 s from the tap), so it never cuts a slow one short.
export const SPLASH_CEILING_MS = 10000

// 'screen' is RootLayout's AppStack: the stack's first screen is on the glass (useFirstScreenGate).
export const { markReady: markSplashReady, useReady: useSplashReady, pendingGates: pendingSplashGates, Gate: SplashGate } = createGate(['theme', 'fonts', 'profiles', 'screen'] as const, { ceilingMs: SPLASH_CEILING_MS })
