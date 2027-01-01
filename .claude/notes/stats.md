# The stats screen, and guest stats in every game

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

The dialogs, `ScreenFrame`, the lettering and surface providers and the stats page (`BaseStatsScreen`, now `Page`) named here as hud's are `@rific/dialogs`' since 2026-12-30. `PlayerSetupPanel` and `useThemedRootBackground` are this package's own, the update toast is `@rific/updater/toast`'s and `useIsTouchPrimaryDevice` is `@rific/core`'s.

## The stats screen's pickers: captions, and games grouped by Home's tabs (2026-11-20, released in 0.17.0)

Jay, on CardTastic's stats screen: the pills should say what they pick, and its 20 games want a Solitaire / Two Player split. The player pill's caption is PLAYER and the game pill's GAME (`OptionPicker`'s `caption`). With two or more `homeTabs`, the game picker is All Games, then a row per tab that opens a page (`@tastic/profile` 0.26.0's `OptionPicker` groups): an "All" row (`triggerLabel`, so the pill reads the tab's name) and the tab's games. A tab's All shows that tab's games and hands the pack `gameId` null with `gameIds` its games (`PackStatsSectionsProps.gameIds`, new; `[gameId]` for one game, null for All Games), so a pack can tell "All Two Player" from All Games. Without tabs the list is as before. Tests: `statsOptions.test.tsx`' "the pickers".

## The stats screen has no header band in the wide layout (2026-11-30, released in 0.24.0)

Jay, on CardTastic's Stats sideways: the header "reserves a bunch of the vertical space unnecessarily", and upstream if possible, for any other game that turns. hud 0.41's `BaseStatsScreen` drops the band in a window wider than tall (its CLAUDE.md): Back stands in the window's corner, where Home's, the loadout's and the games' are, and the page runs the whole height.

- **`StatsScreen`** hands it the tabs (`tabs`: the first line of the page, beside Back, in place of the title naming the picked one) and the 640pt cap (`maxContentWidth`), so its `ScreenFrame` only hosts the reset confirm. The scroller is the window's width now: a swipe on the margins scrolls, and the page's own press-away overlay covers them.
- **Peer floor:** hud 0.41.0.
- **Profiles and Edit Profile** drew the same band themselves (`@tastic/profile`): see the next section.
- **Seen** on CardTastic's web build (hud's CLAUDE.md has the sizes). **Tests:** `statsOptions` (the frame and the cap; the tabs through the stand-in).

## Guest stats in every game (planned 2026-12-13, not started)

Jay, 2026-12-13: "Make a note of that, i would like to abstract that upstream and do it in every game", of the Stats screen's Guest entry (`PackDefinition.guestStats`), which only CardTastic has. Not part of the 0.32.0 release round; a release of its own after it.

- **The goal:** every game keeps a guest's stats and every pack's Stats screen has the Guest entry, done once in the shell, not in each game's stats code. `guestStats` goes, as `guestLabel`, `nullLabel` and `usePickerAlign` did in 0.32.0, so no pack can differ.
- **Why it isn't a switch today:** `createGameStats` keeps `profiles: Record<string, TBucket>`, and each game's own update writes a bucket only for a seat with a profile (`record`'s `profileIds`). So turning `guestStats` on gives a Guest entry with nothing in it. The shell should hand the game's update the player id for every human seat (a profile's id, or the guest's), so the game writes a bucket the same way for both and the stats screen reads them all alike.
- **What moves onto it:** DuelTastic's `createDuelStats` and `partyStats` (the party's already has a `guests` map), PuckTastic's `matchStats` and each game's `statsEngine` (Box Hockey, Disc Hockey, Air Hockey, the paddle games), AlphaTastic's `statsEngine`, `puzzleStatsSlice` and Hangman's (its Pass & Play guests are already keyed per seat, `guest-p2`), and CardTastic's own (`stores/gameStats.tsx` and its saves already use `GUEST_PLAYER_ID`). HexFleet isn't on the shell: its stats (per profile and faction) need the same, through whatever it shares by then.
- **For Jay when it's built:** two guests at one table (2 Player, a party, the table): one Guest entry for all of them, or one per seat (`seatPlayerKey`'s `guest:1`, `guest:2`; AlphaTastic's `guest-p2`). And a guest's stats start from the update: DuelTastic, PuckTastic and AlphaTastic never saved them apart, so there's nothing to carry over.

## The pickers are filled with the color as picked (2026-12-31, for 0.51.1)

Player and Game were filled with `colors.primary`. In a pack whose theme darkens a pale color so it reads as text (`paletteTone: readableTone`) a yellow player's menus were mustard, which Jay has turned down before (2026-12-24: "a mustard color instead of my selected yellow"). They take `useDialogAccent().fill` now: what the pack hands `@rific/dialogs`' `DialogAccentProvider`, or the theme's primary without one. Anything else the shell fills with the player's color should do the same. **Test:** `statsOptions`.
