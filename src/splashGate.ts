import { createGate } from '@rific/splash-gate'

// 'screen' is RootLayout's AppStack: the stack's first screen is on the glass (useFirstScreenGate).
export const { markReady: markSplashReady, useReady: useSplashReady, pendingGates: pendingSplashGates, Gate: SplashGate } = createGate(['theme', 'fonts', 'profiles', 'screen'] as const)
