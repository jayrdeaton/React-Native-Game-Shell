import { defaultColors, useAutoPaperTheme } from '@rific/auto-paper'
import { useBackButton } from '@rific/core'
import { IconButton, Pressable, SegmentedButtons } from '@rific/feedback-press'
import { PressAwayOverlay, usePopoverHost, useWellColors, WELL_SHADOW } from '@tastic/hud/chrome'
import { type Profile, ProfilePicker, type ProfilePickerColorSection } from '@tastic/profile'
import { router, useFocusEffect, useIsFocused } from 'expo-router'
import { type ComponentRef, createContext, memo, type ReactNode, startTransition, useCallback, useContext, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { AppState, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, Platform, ScrollView, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'
import { Icon, Portal, Text } from 'react-native-paper'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'

import { useGameGuide } from '../components/GuideHost'
import { SEGMENT_RADIUS, SEGMENT_THEME } from '../components/segmentTheme'
import { SettingsDialog } from '../components/SettingsDialog'
import { type HomeIntroState, useProvidedHomeIntro } from '../homeIntro'
import { useFrozenWhileHidden } from '../hooks/useFrozenWhileHidden'
import { useLastActiveGame } from '../hooks/useLastActiveGame'
import { useOpponent } from '../hooks/useOpponent'
import { useProfiles } from '../hooks/useProfiles'
import { useSeatColors } from '../hooks/useSeatColors'
import { useStageDark } from '../hooks/useStageDark'
import { useTapNotDrag } from '../hooks/useTapNotDrag'
import { usePack } from '../PackContext'
import { loadoutHref, playHref, profilesHref, STATS_HREF } from '../routes'
import type { PackGameDefinition } from '../types'
import { computeHomeScale, HOME_CONTENT_BOTTOM, HOME_CONTENT_GAP, HOME_CONTENT_TOP, HOME_GRID_GAP, HOME_LEFT_PANE_PICKER_GAP, HOME_LIST_GAP, HOME_LIST_WIDTH, HOME_TILE_PADDING, HOME_TOP_BAND, HOME_WIDE_GRID_PADDING, HOME_WIDE_PANE_GAP, PREVIEW_ASPECT, ROW_PREVIEW_WIDTH, useHomeLayout } from './homeLayout'

// Home: who's playing (seat 1, the same seat 1 every loadout starts with), then every game in the
// pack as a row in a fixed order, Solitaire's list: each game on its own well, its small app icon
// (or its preview, GameDefinition.Preview) beside its name and blurb. A tap opens that game's
// loadout, or its play screen in a game without one, after its How to Play cards the first time it's
// picked (a game whose cards open over its board goes straight in, GameGuide.atStart). Seat 2 is chosen in
// the loadout, from player 1's opponent button. A pack with tabs (PackDefinition.homeTabs) shows one tab's
// games at a time, from a switch over the rows.
//
// A cold launch that finds the player left the app inside a resumable game's play screen
// (GameDefinition.resumable) goes straight back there instead, before the menu ever paints, with the
// game's setup screen and this Home beneath it (useResume).
export function HomeScreen() {
  const pack = usePack()
  const { consumeResumeGame } = useLastActiveGame()
  // A one-shot cold-launch decision, read exactly once at this instance's mount (see
  // hooks/useLastActiveGame.tsx), never a live value this screen re-renders from. Reading it live made
  // every Home in the stack swap its whole menu for a Redirect while a game was on top and rebuild it
  // the moment Home was shown again (in Solitaire, ~370 preview cards: going Home took seconds). An id
  // the pack no longer has, or of a game that no longer resumes, is dropped.
  const [resumeGame] = useState(() => {
    const id = consumeResumeGame()
    return pack.games.find((g) => g.id === id && g.resumable) ?? null
  })
  useResume(resumeGame)
  return useMenuShown(!!resumeGame) ? <HomeMenu /> : null
}

// The resume itself: the game's setup screen (when it has one), then its play screen (or where the pack
// says, PackDefinition.resumeHref), pushed over this Home, the stack the player had when they left. Every
// way back from there is then a pop, which slides the right way: the game's back to its setup screen, that
// one's back to Home, and Android's back the same (with the play screen alone on the stack, it closed the
// app). A Redirect replaced Home instead, and with nothing beneath the game each of those backs had to
// replace the screen too, which iOS animates as a push: the screen came in from the right, as if going
// forward. Run once, on focus, as Redirect runs its own (the stack is ready by then). Both pushes are
// queued in one go, so the stack takes them in one update and only the play screen slides in.
function useResume(game: PackGameDefinition | null) {
  const pack = usePack()
  const done = useRef(false)
  useFocusEffect(
    useCallback(() => {
      if (!game || done.current) return
      done.current = true
      if (game.useLoadout) router.push(loadoutHref(game.id))
      router.push(pack.resumeHref?.(game.id) ?? playHref(game.id))
    }, [game, pack])
  )
}

// Whether Home draws its menu. A Home resuming a game draws nothing until the game's screen has come in
// (RootLayout's stack says so, or RESUME_SHOWN_MAX_MS is up), so a launch never shows the menu ahead of the
// game, and then draws it at low priority (useDeferredValue), behind the game's own first renders. Home losing
// focus isn't enough: that comes as the navigation starts, and a menu drawn then beat the game's own screen to
// the glass by half a second on a slow phone, seen through the game's transparent screen. A player who is back
// on Home sooner gets the menu there and then. From then on it's mounted beneath the game like any Home that
// opened one, so going back to it is quick.
function useMenuShown(resuming: boolean): boolean {
  const { beginResume, endResume, resumeState, subscribeResume } = useLastActiveGame()
  const isFocused = useIsFocused()
  const [covered, setCovered] = useState(false)
  if (resuming && !covered && !isFocused) setCovered(true)
  // A layout effect, so the hold is on before anything waiting on the first screen's layout looks.
  useLayoutEffect(() => {
    if (!resuming) return
    beginResume()
    const id = setTimeout(endResume, RESUME_SHOWN_MAX_MS)
    return () => {
      clearTimeout(id)
      endResume()
    }
  }, [resuming, beginResume, endResume])
  const onItsWay = useSyncExternalStore(subscribeResume, resumeState, resumeState) !== 'idle'
  // Before the layout effect a resume isn't on its way yet, so `covered` is what a first render waits for.
  const gameShown = covered && !onItsWay
  return useDeferredValue(!resuming || gameShown || (covered && isFocused))
}

// The longest a resume is waited for, should the stack never say the game's screen came in (the web's says
// nothing): a game that never opened would hold the splash, and Home's menu, for good.
export const RESUME_SHOWN_MAX_MS = 4000

// A piece of Home's own content (the corner buttons, seat 1's button, the tabs, the games), held back while the app
// opening plays: at its opacity, taking no presses and hidden from a screen reader till it's over. Without an intro, a
// plain view (and no Reanimated, which expo-router's test renderer can leave out).
function IntroHeld({ intro, style, boxNone, children }: { intro: HomeIntroState | undefined; style: StyleProp<ViewStyle>; boxNone?: boolean; children: ReactNode }) {
  if (!intro) {
    return (
      <View style={style} pointerEvents={boxNone ? 'box-none' : undefined}>
        {children}
      </View>
    )
  }
  return (
    <IntroFaded intro={intro} style={style} boxNone={boxNone}>
      {children}
    </IntroFaded>
  )
}

function IntroFaded({ intro, style, boxNone, children }: { intro: HomeIntroState; style: StyleProp<ViewStyle>; boxNone?: boolean; children: ReactNode }) {
  const { content, playing } = intro
  const faded = useAnimatedStyle(() => ({ opacity: content.get() }))
  return (
    <Animated.View style={[style, faded]} pointerEvents={playing ? 'none' : boxNone ? 'box-none' : undefined} aria-hidden={playing || undefined}>
      {children}
    </Animated.View>
  )
}

function HomeMenu() {
  const pack = usePack()
  const showPicker = pack.homePlayerPicker !== false
  const tabs = pack.homeTabs && pack.homeTabs.length > 1 ? pack.homeTabs : null
  const layout = useHomeLayout(showPicker, tabs ? 0 : pack.games.length)
  const { insets } = layout
  const { dark, colors } = useAutoPaperTheme()
  const { openFirstTime, openFor, openPack } = useGameGuide()
  const [settingsOpen, setSettingsOpen] = useState(false)
  // The game whose rules sheet (GameDefinition.Rules) is open.
  const [rulesGame, setRulesGame] = useState<PackGameDefinition | null>(null)
  // The app opening, in a pack whose Provider mounts HomeIntroProvider.
  const intro = useProvidedHomeIntro()
  const isFocused = useIsFocused()
  const [appState, setAppState] = useState<string | null | undefined>(AppState.currentState)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', setAppState)
    return () => subscription.remove()
  }, [])
  // The hero pauses (HeroTitleProps.active) while a pushed screen covers Home or the app is in the
  // background, so it never animates where nobody can see it.
  const heroActive = isFocused && appState === 'active'

  const { profiles, lastSelected, selectProfile } = useProfiles()
  const { seatTwo } = useOpponent()
  const { p1Color, p2Color, handleP1ColorChange } = useSeatColors(seatTwo === 'person')
  const pickerHost = usePopoverHost()
  const selectedProfile = profiles.find((p) => p.id === lastSelected[1]) ?? null

  // Tiles: while any game in the pack has a preview, a wide screen lays the games out as a grid beside
  // the hero (homeLayout.ts). Home stays mounted beneath every screen the stack pushes and keeps
  // following the window, so while it's covered the layout is held where it was (see
  // useFrozenWhileHidden); it catches up when Home is shown again. Only the choice of layout is held:
  // the panes' numbers follow the window, unseen under the screen covering Home.
  const tiled = pack.games.some((game) => game.Preview)
  const isWide = useFrozenWhileHidden(tiled && layout.isWide, !isFocused)
  // Every preview is held back a frame rather than drawn in Home's first commit: a game's preview is
  // far more to draw than an icon, and drawing them all in the commit a navigation lands on stalled
  // the transition itself on a device in Solitaire, reading as "pressing Home hangs". For one frame
  // each preview's box is empty. Home stays mounted under the screens it opens, so this happens once.
  const [previewsRevealed, setPreviewsRevealed] = useState(false)
  useEffect(() => {
    if (!tiled) return
    const id = requestAnimationFrame(() => setPreviewsRevealed(true))
    return () => cancelAnimationFrame(id)
  }, [tiled])
  // A popover is placed once, as it opens, from measurements of the frame it opens in. Turning the
  // device (or any resize) moves the frame under it, and switching between the column and the two panes
  // unmounts the very button it hangs off, which would leave the press-away overlay up with nothing to
  // dismiss. So every layout change closes it.
  const closePicker = pickerHost.close
  useEffect(() => {
    closePicker()
  }, [isWide, layout.windowWidth, layout.windowHeight, closePicker])
  // Android's back closes the open menu before it leaves the app, as on the setup pages (HexFleet's pass, 2027-01-01). Only while
  // Home is what's shown: it stays mounted under every screen it opens.
  useBackButton(closePicker, { active: isFocused && pickerHost.openId !== null })

  // Over the pack's Backdrop Home draws nothing of its own behind the menu, nor over a Stage it shows
  // (PackDefinition.stageBehindHome).
  const bg = pack.Backdrop || (pack.Stage && pack.stageBehindHome) ? 'transparent' : dark ? '#000000' : '#FFFFFF'
  const stageDark = useStageDark() && !!pack.stageBehindHome
  const fg = pack.foreground ?? (dark || stageDark ? '#FFFFFF' : '#000000')
  // Seat 1's color as the pack draws profile colors (PackDefinition.previewColor), and the button on
  // the theme's surface over a backdrop, so neither washes out on it.
  const { previewColor } = pack
  const p1Drawn = previewColor ? previewColor(p1Color, dark) : p1Color
  const triggerStyle = useMemo(() => (pack.Backdrop ? [styles.pill, { backgroundColor: colors.surface }] : undefined), [pack.Backdrop, colors.surface])

  // The pack's tabs (PackDefinition.homeTabs): one tab's games at a time, the same switch as the stats
  // screen's tabs (on the theme's surface over a backdrop), each in its own pane (TabPane). The tab is
  // Home's own state, kept while Home is covered, since Home stays mounted under every screen it opens.
  const [tabLabel, setTabLabel] = useState(() => tabs?.[0].label ?? null)
  const tab = tabs ? (tabs.find((t) => t.label === tabLabel) ?? tabs[0]) : null
  const tabButtons = useMemo(() => tabs?.map(({ label }) => ({ value: label, label, labelStyle: pack.labelStyle })) ?? [], [tabs, pack.labelStyle])
  // feedback-press types the change for a multi-select bar too; these tabs are single-select.
  const selectTab = useCallback((value: string | string[]) => {
    if (typeof value === 'string') setTabLabel(value)
  }, [])
  const tabBar = tab && <SegmentedButtons value={tab.label} onValueChange={selectTab} buttons={tabButtons} theme={SEGMENT_THEME} style={[styles.tabs, pack.Backdrop && { backgroundColor: colors.surface }]} />
  const panes = useMemo(() => (tabs ? tabs.map((t) => ({ key: t.label, games: pack.games.filter(t.includes) })) : [{ key: ALL_GAMES, games: pack.games }]), [tabs, pack.games])
  const shownPane = tab?.label ?? ALL_GAMES
  // A pack without previews draws its column bigger on a big screen (homeLayout.ts), in the middle of it. One
  // with previews has the wide layout for that.
  const mostGames = Math.max(...panes.map(({ games }) => games.length))
  const scale = tiled ? 1 : computeHomeScale(layout.windowWidth, layout.windowHeight, insets, { games: mostGames, picker: showPicker, tabs: !!tabs })
  const bigger = scale > 1 && { flexGrow: 1, gap: HOME_CONTENT_GAP * scale, justifyContent: 'center' as const }
  const listWidth = [styles.listWidth, scale > 1 && { maxWidth: HOME_LIST_WIDTH * scale }]
  // One element for as long as nothing it shows changes: a hero is animated art (Solitaire's a fan of five
  // cards), and Home's own state (a tab, a menu, a sheet) is never its business.
  const { width: fitWidth, height: fitHeight } = layout.heroFit ?? NO_FIT
  const hero = useMemo(() => <pack.HeroTitle words={pack.wordmark} color={fg} p1Color={p1Color} p2Color={p2Color} active={heroActive} fit={isWide && fitWidth !== undefined ? { width: fitWidth, height: fitHeight } : undefined} scale={scale} />, [pack, fg, p1Color, p2Color, heroActive, isWide, fitWidth, fitHeight, scale])
  const motion = useScrollMotion()
  const columnClamp = useClampOnShrink(motion)
  const gridClamp = useClampOnShrink(motion)

  // A game with nothing to set up (no useLoadout) opens straight to its play screen.
  const openGame = useCallback((game: PackGameDefinition) => openFirstTime(game.id, () => router.push(game.useLoadout ? loadoutHref(game.id) : playHref(game.id))), [openFirstTime])

  // A tile's rules button, in a pack that keeps them (PackDefinition.homeRules): the game's rules sheet
  // where it has one, else its How to Play cards.
  const openRulesFor = useCallback((game: PackGameDefinition) => (game.Rules ? setRulesGame(game) : openFor(game.id)), [openFor])
  const openRules = pack.homeRules ? openRulesFor : undefined

  const colorSection: ProfilePickerColorSection = { value: p1Color, onChange: handleP1ColorChange, swatches: defaultColors, caption: selectedProfile ? pack.colorCaption : undefined, previewValue: previewColor ? (hex: string) => previewColor(hex, dark) : undefined }
  // A pack can leave seat 1's button off Home (PackDefinition.homePlayerPicker)
  const picker = <ProfilePicker idPrefix={SEAT_ONE_PICKER} host={pickerHost} caption='Player' profiles={profiles} selectedId={lastSelected[1]} color={p1Drawn} dark={dark} guestLabel='P1' onSelect={(profile: Profile | null) => selectProfile(1, profile?.id ?? null)} onManage={() => router.push(profilesHref(1))} colorSection={colorSection} triggerStyle={triggerStyle} />

  // Closes seat 1's menu on a press anywhere but the menu and its button. Where it's mounted matters on
  // a phone, where zIndex only orders the children of one parent: the menu lives inside the scroller in
  // the upright layout, so the overlay goes there too, under the button's wrapper (raised while the menu
  // is open) and over the rows. As the frame's first child it sat under the whole scroller, and a press
  // on a row played the game. In the wide layout the left pane is itself the frame's child, so the
  // overlay stays there, under the pane and over the grid.
  const pressAway = <PressAwayOverlay active={pickerHost.openId !== null} onPress={pickerHost.close} style={styles.pressAway} />
  const RulesSheet = rulesGame?.Rules
  // Wide, they stay put over the frame: the left pane doesn't scroll and the cog sits in the grid's
  // gutter, beside the games. Upright, they're in the scroller's content (below).
  const corners = (
    <IntroHeld intro={intro} style={StyleSheet.absoluteFill} boxNone>
      <IconButton icon='trophy' iconColor={fg} size={24} style={[styles.corner, { top: 8 + insets.top, left: 8 + insets.left }]} onPress={() => router.push(STATS_HREF)} accessibilityLabel='Stats & Achievements' />
      <IconButton icon='cog' iconColor={fg} size={24} style={[styles.corner, { top: 8 + insets.top, right: 8 + insets.right }]} onPress={() => setSettingsOpen(true)} accessibilityLabel='Settings' />
    </IntroHeld>
  )

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      {/* The Settings dialog stays outside this frame: it renders through a Portal. A game's rules
      sheet renders inside it instead (see RulesHost). */}
      <View style={styles.frame}>
        <RulesHost enabled={!!pack.homeRules && pack.games.some((game) => game.Rules)}>
          <PreviewsRevealed value={previewsRevealed}>
            {isWide ? (
              <>
                {pressAway}
                {/* Right pane: the game grid, scrolling on its own beside the left pane. The scroller runs
            to the frame's right edge and the cog's gutter is its content's padding, so a web scrollbar
            sits at the window's edge. Neither of Home's scrollers fades at its edges: see HOME_SCROLLER.
            A grid shorter than the pane sits in its middle, beside the hero (see wideGridBand). It starts
            at the left pane's edge, the gap between them its content's padding too: a scroller clips at its
            own edge, which cut the first column's shadow and corners off (Jay, 2026-12-27). */}
                <ScrollView {...HOME_SCROLLER} {...(tab && gridClamp)} style={[styles.wideRightPane, { left: layout.paddingLeft + layout.leftPaneWidth }]} contentContainerStyle={[styles.wideGridContent, { paddingTop: HOME_WIDE_GRID_PADDING + insets.top, paddingBottom: HOME_WIDE_GRID_PADDING + insets.bottom, paddingLeft: HOME_WIDE_PANE_GAP, paddingRight: layout.paddingRight }]}>
                  <View testID='home-grid-band' style={styles.wideGridBand} />
                  {tabBar && (
                    <IntroHeld intro={intro} style={[styles.wideTabs, { width: layout.rightPaneWidth }]}>
                      {tabBar}
                    </IntroHeld>
                  )}
                  <IntroHeld intro={intro} style={{ marginLeft: (layout.rightPaneWidth - layout.gridWidth) / 2, width: layout.gridWidth }}>
                    <TabPanes panes={panes} shown={shownPane} buildOthers={isFocused} settling={motion.settling} style={styles.grid}>
                      {(games, built) => <GameGrid games={games} built={built} width={layout.tileWidth} previewWidth={layout.previewWidth} dark={dark} p1Color={p1Color} p2Color={p2Color} onOpen={openGame} onRules={openRules} />}
                    </TabPanes>
                  </IntroHeld>
                </ScrollView>
                {/* Left pane: the hero, then seat 1's button, centred as one group under the corner
            buttons' band. A later sibling of the grid, lifted while seat 1's menu is open so the menu
            paints over the tiles. box-none: only its controls claim taps. */}
                <View style={[styles.wideLeftPane, { left: layout.paddingLeft, width: layout.leftPaneWidth, paddingTop: HOME_TOP_BAND + insets.top, paddingBottom: 16 + insets.bottom }, pickerHost.openId !== null && styles.pickerOpen]}>
                  {hero}
                  {showPicker && (
                    <IntroHeld intro={intro} style={styles.widePicker}>
                      {picker}
                    </IntroHeld>
                  )}
                </View>
              </>
            ) : (
              <ScrollView {...HOME_SCROLLER} {...(tab && columnClamp)} style={styles.scroll} contentContainerStyle={[styles.content, bigger, { paddingTop: HOME_CONTENT_TOP + insets.top, paddingBottom: HOME_CONTENT_BOTTOM + insets.bottom, paddingLeft: 16 + insets.left, paddingRight: 16 + insets.right }]}>
                {pressAway}
                {hero}

                {/* Who's playing: seat 1's button, the same one each loadout starts with. Lifted above the
            tiles while its menu is open, so the menu paints over them. */}
                {showPicker && (
                  <IntroHeld intro={intro} style={[styles.picker, pickerHost.openId !== null && styles.pickerOpen]}>
                    {picker}
                  </IntroHeld>
                )}

                {tabBar && (
                  <IntroHeld intro={intro} style={listWidth}>
                    {tabBar}
                  </IntroHeld>
                )}

                <IntroHeld intro={intro} style={listWidth}>
                  <TabPanes panes={panes} shown={shownPane} buildOthers={isFocused} settling={motion.settling} style={[styles.list, scale > 1 && { gap: HOME_LIST_GAP * scale }]}>
                    {(games, built) => <GameList games={games} built={built} scale={scale} dark={dark} p1Color={p1Color} p2Color={p2Color} onOpen={openGame} onRules={openRules} />}
                  </TabPanes>
                </IntroHeld>

                {/* Upright, the trophy and the cog scroll away with the games (Jay, 2026-12-14): drawn over
            them at the screen's top, they sat on the white tiles as blobs, and a band kept clear for them
            left the top of the screen empty. Last in the content, so they paint over the hero and take
            their own presses without a zIndex. */}
                {corners}
              </ScrollView>
            )}
          </PreviewsRevealed>

          {isWide && corners}
          {RulesSheet && <RulesSheet visible onDismiss={() => setRulesGame(null)} />}
        </RulesHost>
      </View>

      {/* Home's How to Play row replays the pack's own cards (PackDefinition.guide); without them each
      tile's rules button shows its game's. */}
      <SettingsDialog visible={settingsOpen} onDismiss={() => setSettingsOpen(false)} onShowHowToPlay={pack.guide ? openPack : undefined} showProfile />
    </View>
  )
}

// Seat 1's button's popover id prefix (its menu is `${SEAT_ONE_PICKER}-profile`).
const SEAT_ONE_PICKER = 'home-p1'

// The upright layout's hero has no box to fit.
const NO_FIT: { width?: number; height: number } = { height: 0 }

// The one pane's key in a pack without tabs.
const ALL_GAMES = '__all__'

interface TabPanesProps {
  panes: readonly { key: string; games: readonly PackGameDefinition[] }[]
  // The key of the one shown.
  shown: string
  // Home is on screen, so the others may be built.
  buildOthers: boolean
  // How long until Home's scroller has been still a while (useScrollMotion), 0 once it has.
  settling: () => number
  // Each pane's own style: a list or a grid.
  style: StyleProp<ViewStyle>
  children: (games: readonly PackGameDefinition[], built: number) => ReactNode
}

// Every tab's games, one pane shown (a pack without tabs has the one pane). Its own component, so building
// the others game by game renders nothing else of Home.
function TabPanes({ panes, shown, buildOthers, settling, style, children }: TabPanesProps) {
  const mostGames = Math.max(...panes.map(({ games }) => games.length))
  const builtGames = useBuiltGames(shown, mostGames, buildOthers && panes.length > 1, settling)
  return panes.map(({ key, games }) => {
    const built = builtGames(key)
    if (built === 0) return null
    return (
      <TabPane key={key} shown={key === shown} style={style}>
        {children(games, built)}
      </TabPane>
    )
  })
}

// How many of each tab's games are built: all of the one shown, and of every other none until Home has been
// on screen for OTHER_PANES_DELAY_MS, then one more every OTHER_PANES_STEP_MS, each in a transition behind
// anything the player does. Building every game at once held a launch up by a second and a half on a slow
// phone (Solitaire's two-player tiles, on an LG Stylo 6), for games nobody had asked to see yet, and building
// the other tab in one go froze Home for half a second just as it came up. No game is built while the player
// scrolls Home (`settling`): each one mounts its row on the main thread, and on an iPhone that stuttered a first
// scroll (Jay, 2026-12-15, CardTastic). A tab picked sooner is built there and then, and stays built. The web
// builds them all at once, so a static export's page still names every game.
function useBuiltGames(shown: string, total: number, buildOthers: boolean, settling: () => number): (pane: string) => number {
  const [picked, setPicked] = useState<readonly string[]>([shown])
  if (!picked.includes(shown)) setPicked([...picked, shown])
  const [others, setOthers] = useState(Platform.OS === 'web' ? total : 0)
  const building = buildOthers && others < total
  useEffect(() => {
    if (!building) return
    const step = () => {
      const wait = settling()
      if (wait > 0) id = setTimeout(step, wait)
      else startTransition(() => setOthers(others + 1))
    }
    let id = setTimeout(step, others === 0 ? OTHER_PANES_DELAY_MS : OTHER_PANES_STEP_MS)
    return () => clearTimeout(id)
  }, [building, others, settling])
  return (pane) => (pane === shown || picked.includes(pane) ? total : others)
}

// How long Home is on screen before the other tabs are built: past a launch's own work (previews, the
// hero's entrance), and before most players reach for another tab.
export const OTHER_PANES_DELAY_MS = 1200
// Between one game of the other tabs and the next, which leaves the phone more time idle than building.
export const OTHER_PANES_STEP_MS = 150
// How long Home's scroller has to be still (no finger on it, no coasting) before another game is built.
export const OTHER_PANES_QUIET_MS = 300
// A finger held on the scroller without moving it counts as still after this long: nothing is moving, and a
// drag whose end never arrived can't hold the other tabs back for good.
const HELD_STILL_MS = 2000

interface ScrollMotion {
  moved: () => void
  held: (down: boolean) => void
  // How long until the scroller has been still for OTHER_PANES_QUIET_MS, 0 once it has.
  settling: () => number
}

// Whether Home's scroller is moving, read when the next game of the other tabs is due (useBuiltGames). Refs and
// stable functions: a scroll event re-renders nothing.
function useScrollMotion(): ScrollMotion {
  const state = useRef({ down: false, lastMove: -Infinity })
  return useMemo(
    () => ({
      moved: () => {
        state.current.lastMove = Date.now()
      },
      held: (down: boolean) => {
        state.current.down = down
        state.current.lastMove = Date.now()
      },
      settling: () => {
        const since = Date.now() - state.current.lastMove
        if (state.current.down && since < HELD_STILL_MS) return Math.min(OTHER_PANES_QUIET_MS, HELD_STILL_MS - since)
        return Math.max(0, OTHER_PANES_QUIET_MS - since)
      }
    }),
    []
  )
}

// One tab's games. A pane that isn't shown stays mounted, off the layout and out of a screen reader's way.
// On a phone it's drawn at opacity 0 over the shown pane's place, never display: none: React Native doesn't
// mount a display: none view's children at all, so every switch made one tab's native views afresh and
// deleted the other's (a frame of 0.4 to 0.5 s on a slow phone). The web has no such cost, and display: none
// also takes the hidden games out of the Tab key's way there. collapsable={false} keeps the pane one native
// view whichever way it's styled; otherwise the change of opacity would flatten and rebuild what's in it.
function TabPane({ shown, style, children }: { shown: boolean; style: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <View collapsable={false} aria-hidden={!shown} style={[style, !shown && styles.paneHidden]}>
      {children}
    </View>
  )
}

// Whether a game's preview may draw yet (see previewsRevealed). A context rather than a prop, so revealing
// them draws the previews and nothing else of every row.
const PreviewsRevealedContext = createContext(false)
const PreviewsRevealed = PreviewsRevealedContext.Provider

type ScrollerRef = ComponentRef<typeof ScrollView>

// iOS leaves a scroller's offset past the end when its content shrinks (React Native's own TODO, T190695447
// in RCTScrollViewComponentView.mm), so a switch to a shorter tab while scrolled down would leave blank space
// under the last game until the next drag. This pulls it back in, as Android and the web do by themselves.
// Spread onto one scroller (its ref and its events) only in a pack with tabs, the one way Home's content
// shrinks. The ref is a callback so a scroller mounted afresh (a switch between the column and the grid)
// starts from its real offset, 0, not the last one's. Its events also tell `motion` when the scroller moves,
// which holds back the other tabs' building (useBuiltGames): only a pack with tabs has other tabs.
function useClampOnShrink(motion: ScrollMotion) {
  const view = useRef<ScrollerRef | null>(null)
  const sizes = useRef({ viewport: 0, offset: 0 })
  return useMemo(
    () => ({
      ref: (instance: ScrollerRef | null) => {
        view.current = instance
        sizes.current.offset = 0
      },
      onLayout: (e: LayoutChangeEvent) => {
        sizes.current.viewport = e.nativeEvent.layout.height
      },
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        sizes.current.offset = e.nativeEvent.contentOffset.y
        motion.moved()
      },
      onScrollBeginDrag: () => motion.held(true),
      onScrollEndDrag: () => motion.held(false),
      onMomentumScrollEnd: motion.moved,
      scrollEventThrottle: 16,
      onContentSizeChange: (_width: number, height: number) => {
        const end = Math.max(0, height - sizes.current.viewport)
        if (sizes.current.offset <= end) return
        sizes.current.offset = end
        view.current?.scrollTo({ y: end, animated: false })
      }
    }),
    [motion]
  )
}

// Both of Home's scrollers are plain, with no fade at their edges (Jay, 2026-12-15: scrolling Home was
// jittery on his iPhone). scroll-view's FadingScrollView fades a list by masking it, and on iOS a mask
// draws everything under it again in a pass of its own on every frame the list moves. Home's list is the
// whole screen of previews, rows and their shadows, with the hero's wave running in it, so that pass ran
// on every frame, scrolling or not. Its 24pt bands sat in the status bar's and the home indicator's
// insets, so the fade barely showed. Shorter lists (Settings, the setup screens, menus) keep it.
const HOME_SCROLLER = { testID: 'home-scroller' } as const

// Whether a tile has a rules button: a rules sheet or How to Play cards to show.
function hasRules(game: PackGameDefinition): boolean {
  return !!(game.Rules || game.guide)
}

// A game's rules sheet (GameDefinition.Rules) portals into a Paper host inside Home's frame, so it's
// laid out against Home's safe area. Only in a pack with one: a pack without keeps the frame as it was.
function RulesHost({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return enabled ? <Portal.Host>{children}</Portal.Host> : <>{children}</>
}

interface GamesProps {
  games: readonly PackGameDefinition[]
  // How many of them are built so far (useBuiltGames).
  built: number
  dark: boolean
  p1Color: string
  p2Color: string
  onOpen: (game: PackGameDefinition) => void
  // A game's rules button; none on a row or tile without it (PackDefinition.homeRules).
  onRules?: (game: PackGameDefinition) => void
}

// A pane's games as rows, or as tiles in the wide layout's grid. Memoized, and each row and tile too, so
// switching tabs, opening the player menu, building one more game or anything else Home's own state holds
// renders no other game: Home is every game in the pack, about a thousand components in Solitaire, and a
// switch that rendered them all took 0.3 s of a slow phone's JS.
const GameList = memo(function GameList({ games, built, ...rest }: GamesProps & { scale: number }) {
  return games.slice(0, built).map((game) => <GameRow key={game.id} game={game} {...rest} />)
})

const GameGrid = memo(function GameGrid({ games, built, ...rest }: GamesProps & { width: number; previewWidth: number }) {
  return games.slice(0, built).map((game) => <GameTile key={game.id} game={game} {...rest} />)
})

interface GameRowProps extends Omit<GamesProps, 'games' | 'built'> {
  game: PackGameDefinition
}

// One game on its own well: its icon at app-icon size (the art was drawn as an app icon), or its
// preview where it has one, its name and short blurb (up to ROW_BLURB_LINES lines), and in a pack that keeps them a rules button
// at the end that shows its rules without opening the game (PackDefinition.homeRules).
// How many lines a row's blurb may wrap to before it's cut off.
export const ROW_BLURB_LINES = 3

const GameRow = memo(function GameRow({ game, scale, dark, p1Color, p2Color, onOpen, onRules }: GameRowProps & { scale: number }) {
  const { titleStyle } = usePack()
  const well = useWellColors()
  const { fonts } = useAutoPaperTheme()
  const tap = useTapNotDrag(() => onOpen(game))
  const GameIcon = game.icon
  const rulesButton = !!onRules && hasRules(game)
  // Everything about a row at Home's scale, or none of it on a phone, where each size is its style's own.
  const big = useMemo(() => {
    if (scale === 1) return undefined
    const type = ({ fontSize, lineHeight }: { fontSize: number; lineHeight: number }) => ({ fontSize: Math.round(fontSize * scale), lineHeight: Math.round(lineHeight * scale) })
    const { fontSize = fonts.titleLarge.fontSize, lineHeight = fonts.titleLarge.lineHeight } = StyleSheet.flatten(titleStyle) ?? {}
    const icon = Math.round(ROW_ICON_SIZE * scale)
    return {
      row: { borderRadius: 12 * scale, gap: 14 * scale, padding: 14 * scale, paddingRight: (rulesButton ? RULES_BUTTON_SPACE : 14) * scale },
      icon: { borderRadius: icon * 0.22, height: icon, width: icon },
      iconSize: icon,
      text: { gap: 2 * scale },
      title: type({ fontSize, lineHeight }),
      blurb: type(fonts.bodyMedium),
      rules: { right: 14 * scale }
    }
  }, [scale, fonts, titleStyle, rulesButton])
  return (
    // The rules button sits beside the row's own button, laid over its end, not inside it: a button
    // inside a button is invalid on the web.
    <View>
      <Pressable {...tap} style={[styles.row, rulesButton && styles.rowWithRules, { backgroundColor: well.bg }, big?.row]} accessibilityRole='button' accessibilityLabel={game.title}>
        {game.Preview ? <PreviewBox game={game} width={ROW_PREVIEW_WIDTH} dark={dark} p1Color={p1Color} p2Color={p2Color} /> : <View style={[styles.rowIcon, { backgroundColor: dark ? ICON_DARK_BG : ICON_LIGHT_BG }, big?.icon]}>{GameIcon && <GameIcon size={big?.iconSize ?? ROW_ICON_SIZE} p1Color={p1Color} p2Color={p2Color} dark={dark} />}</View>}
        <View style={[styles.rowText, big?.text]}>
          <Text variant='titleLarge' style={[styles.rowTitle, { color: well.fg }, titleStyle, big?.title]} numberOfLines={1}>
            {game.title}
          </Text>
          {/* Three lines, as a tile allows: a narrow phone (an iPhone SE, a 411dp Android phone) wraps a
          55-character blurb onto a third line in the monospace, and two lines cut it off with an ellipsis */}
          <Text variant='bodyMedium' style={[{ color: well.fgMuted }, big?.blurb]} numberOfLines={ROW_BLURB_LINES}>
            {game.blurb}
          </Text>
        </View>
      </Pressable>
      {rulesButton && (
        <Pressable onPress={() => onRules!(game)} style={[styles.rulesButton, big?.rules]} hitSlop={12} accessibilityRole='button' accessibilityLabel={`${game.title} rules`}>
          <Icon source='information-outline' size={Math.round(22 * scale)} color={well.fgMuted} />
        </Pressable>
      )}
    </View>
  )
})

interface GameTileProps extends GameRowProps {
  width: number
  previewWidth: number
}

// One game in the wide layout's grid: the row turned on its side, its preview (or icon) on top and its
// name and blurb under it, since a row needs ~290pt, more than a grid column beside the hero has. A rules
// button (PackDefinition.homeRules) floats over the preview's corner, beside the tile's button rather than
// inside it.
const GameTile = memo(function GameTile({ game, width, previewWidth, dark, p1Color, p2Color, onOpen, onRules }: GameTileProps) {
  const { titleStyle } = usePack()
  const well = useWellColors()
  const tap = useTapNotDrag(() => onOpen(game))
  return (
    <View style={{ width }}>
      <Pressable {...tap} style={[styles.tile, { backgroundColor: well.bg }]} accessibilityRole='button' accessibilityLabel={game.title}>
        <PreviewBox game={game} width={previewWidth} dark={dark} p1Color={p1Color} p2Color={p2Color} />
        <Text variant='titleMedium' style={[styles.rowTitle, { color: well.fg }, titleStyle]} numberOfLines={1}>
          {game.title}
        </Text>
        <Text variant='bodySmall' style={{ color: well.fgMuted }} numberOfLines={3}>
          {game.blurb}
        </Text>
      </Pressable>
      {onRules && hasRules(game) && (
        <Pressable onPress={() => onRules(game)} style={styles.tileRulesButton} hitSlop={12} accessibilityRole='button' accessibilityLabel={`${game.title} rules`}>
          <Icon source='information-outline' size={20} color='#FFFFFF' />
        </Pressable>
      )}
    </View>
  )
})

interface PreviewBoxProps {
  game: PackGameDefinition
  width: number
  dark: boolean
  p1Color: string
  p2Color: string
}

// A box of the preview's shape (PREVIEW_ASPECT) holding the game's preview, once Home has painted, or
// its icon centred where it has none (a tile in a pack where only some games have one).
function PreviewBox({ game, width, dark, p1Color, p2Color }: PreviewBoxProps) {
  const revealed = useContext(PreviewsRevealedContext)
  const height = Math.round(width / PREVIEW_ASPECT)
  const { Preview, icon: GameIcon } = game
  const iconSize = Math.min(height, ROW_ICON_SIZE)
  return (
    <View style={[styles.preview, { width, height, backgroundColor: dark ? ICON_DARK_BG : ICON_LIGHT_BG }]}>
      {Preview
        ? revealed && <Preview width={width} height={height} p1Color={p1Color} p2Color={p2Color} dark={dark} />
        : GameIcon && (
            <View style={[styles.previewIcon, { width: iconSize, height: iconSize, borderRadius: iconSize * 0.22 }]}>
              <GameIcon size={iconSize} p1Color={p1Color} p2Color={p2Color} dark={dark} />
            </View>
          )}
    </View>
  )
}

// The icon's size on a row: an app icon's, with its rounding.
const ROW_ICON_SIZE = 56
// The app icon's backgrounds (assets/images/icon-light.png and icon-dark.png), behind every game's art.
const ICON_LIGHT_BG = '#FAFAFA'
const ICON_DARK_BG = '#050505'
// Room at a row's end for the rules button laid over it.
const RULES_BUTTON_SPACE = 44

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  content: {
    alignItems: 'center',
    gap: HOME_CONTENT_GAP
  },
  corner: {
    position: 'absolute'
  },
  frame: {
    flex: 1
  },
  // The wide layout's tiles: wrapped rows of tiles the layout sizes to fill the pane's width.
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: HOME_GRID_GAP
  },
  // Solitaire's list: one column.
  list: {
    gap: HOME_LIST_GAP
  },
  // The list's width, and the tabs' over it: never wider than a phone's, at Home's scale, centred on a wide
  // screen.
  listWidth: {
    maxWidth: HOME_LIST_WIDTH,
    width: '100%'
  },
  // A tab's pane that isn't shown (TabPane): out of the layout, over the shown pane's place, drawing
  // nothing.
  paneHidden: Platform.select<ViewStyle>({
    web: { display: 'none' },
    default: { left: 0, opacity: 0, pointerEvents: 'none', position: 'absolute', right: 0, top: 0 }
  })!,
  picker: {
    alignItems: 'center'
  },
  pickerOpen: {
    zIndex: 100
  },
  // Seat 1's button on the theme's surface (over a backdrop), the same pill as the tiles' wells.
  pill: {
    borderRadius: 999
  },
  // Over the rows (and, wide, the grid), whose own stacking is unset, so a press on them reaches it on
  // the web too, and under the raised button and left pane, so the menu's rows stay pressable.
  pressAway: {
    zIndex: 5
  },
  // The preview's own rounding, clipping whatever it draws to the box.
  preview: {
    alignItems: 'center',
    borderRadius: 8,
    justifyContent: 'center',
    overflow: 'hidden'
  },
  previewIcon: {
    overflow: 'hidden'
  },
  // A well (@tastic/hud's wellSurface): the theme's surface on MD3's level-1 shadow, the same surface
  // as Solitaire's game rows, the stats screen's sections and every dialog.
  row: {
    alignItems: 'center',
    borderRadius: 12,
    boxShadow: WELL_SHADOW,
    flexDirection: 'row',
    gap: 14,
    padding: 14
  },
  rowIcon: {
    borderRadius: ROW_ICON_SIZE * 0.22,
    height: ROW_ICON_SIZE,
    overflow: 'hidden',
    width: ROW_ICON_SIZE
  },
  rowText: {
    flex: 1,
    gap: 2
  },
  rowTitle: {
    fontWeight: 'bold'
  },
  // Room at a row's end for its rules button (PackDefinition.homeRules).
  rowWithRules: {
    paddingRight: RULES_BUTTON_SPACE
  },
  rulesButton: {
    bottom: 0,
    justifyContent: 'center',
    position: 'absolute',
    right: 14,
    top: 0
  },
  scroll: {
    flex: 1
  },
  // SegmentedButtons' own rounding (SEGMENT_THEME's), so a surface behind it is the same pill (the stats screen's tabs).
  tabs: {
    borderRadius: SEGMENT_RADIUS
  },
  // The same well as a row, turned on its side, as tall as the tallest in its row of the grid (a blurb that wraps).
  tile: {
    borderRadius: 12,
    boxShadow: WELL_SHADOW,
    flexGrow: 1,
    gap: 6,
    padding: HOME_TILE_PADDING
  },
  // A small translucent disc over the preview's top-right corner, so the white icon reads on whatever
  // the preview draws. hitSlop (on the Pressable) grows its touch area.
  tileRulesButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    borderRadius: 14,
    height: 28,
    justifyContent: 'center',
    position: 'absolute',
    right: HOME_TILE_PADDING + 4,
    top: HOME_TILE_PADDING + 4,
    width: 28
  },
  // Over the grid, the part of the corner buttons' band the grid's top padding leaves, taken first of
  // whatever room the grid doesn't fill (Jay, 2026-12-17: with a few games in a tall window they sat at
  // the top, beside a hero in the middle). The rest is shared above and below (wideGridContent), so a grid
  // that fits under the band is centred in the box the left pane centres the hero in, under the band; a
  // taller one slides up into it, its foot on the pane's bottom padding; and one taller than the pane
  // takes nothing here and scrolls from the top as it always has (no flexBasis, so it adds no height).
  wideGridBand: {
    flexGrow: 1,
    maxHeight: HOME_TOP_BAND - HOME_WIDE_GRID_PADDING
  },
  // The grid's scroller's content: at least the pane's height, whatever the band leaves shared above and
  // below the tabs and the grid.
  wideGridContent: {
    flexGrow: 1,
    justifyContent: 'center'
  },
  // The two panes are absolutely positioned siblings of the press-away overlay, each placed by the
  // offsets homeLayout.ts computes.
  wideLeftPane: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    pointerEvents: 'box-none',
    position: 'absolute',
    top: 0
  },
  widePicker: {
    marginTop: HOME_LEFT_PANE_PICKER_GAP
  },
  wideRightPane: {
    bottom: 0,
    position: 'absolute',
    right: 0,
    top: 0
  },
  // The tabs over the grid, a little further from it than the tiles are from each other.
  wideTabs: {
    marginBottom: 16
  }
})
