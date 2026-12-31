# Profiles, Edit Profile, favorites, deletions

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

The dialogs, `ScreenFrame`, the lettering and surface providers and the stats page (`BaseStatsScreen`, now `Page`) named here as hud's are `@rific/dialogs`' since 2026-12-30. `PlayerSetupPanel` and `useThemedRootBackground` are this package's own, the update toast is `@rific/updater/toast`'s and `useIsTouchPrimaryDevice` is `@rific/core`'s.

## A profile's own Edit Profile screen (2026-11-20, released in 0.15.0)

Jay made a profile's edit screen a real route in `@tastic/profile` (its CLAUDE.md, "The Edit Profile screen"): `ProfilesManager` is the list and calls `onEdit(id)`, and the new `EditProfileScreen` takes the id (or `NEW_PROFILE_ID`, `'new'`) and the roster callbacks, saving on the back arrow, Done, a swipe back and a back button. The shell's half:

- **`EditProfileRoute`** (`screens/EditProfileRoute.tsx`, exported): `EditProfileScreen` for the route's `id` (`useLocalSearchParams`), in hud's `ScreenFrame` with `portalHost` (the delete confirm moved here from Profiles; the same 640pt column until 2026-11-30), starting a new profile on `newProfileColor` or auto-paper's first swatch, `safeBack` as its `onBack`, transparent over a pack's Backdrop in its foreground. Deleting still goes through `useProfiles().deleteProfile`, so every game's reducers answer the removal (`onProfileRemoved`).
- **`ProfilesRoute`** hands `ProfilesScreen` only the roster, `onEdit` (a push of `profileHref(id)`, `routes.ts`, `/profile/[id]`) and `onBack`; its frame lost `portalHost` (nothing on it portals now).
- **`PickerAlign` lost its `options` argument** (`maxContentWidth`): only Profiles' color swatch passed it, and there's no swatch popover any more (`@tastic/profile` removed `useColorPickerAlign`). A pack's hook that still takes the argument stays assignable. CardTastic's `useFrameAutoAlign` takes it and can drop it.
- **What every pack needs, since expo-router only reads routes in the app:** a `src/app/profile/[id].tsx` rendering `EditProfileRoute` (with the app's `generateMetadata`, kept out of search results like `profiles.tsx`; and, for a web build that's a static export, nothing to list: the page is a client route, like `profiles`). The packs with `ProfilesRoute` today: CardTastic, DragonHoard, DuelTastic, Hangman, HellFleet, Labyrinth and PuckTastic. Without the route file, tapping a profile pushes to a page the app doesn't have.
- **Needs `@tastic/profile` 0.22.0 or later** (`EditProfileScreen`): the peer floor is `>=0.22.0`, and the dev dependency 0.24.0 (with `@tastic/hud` 0.36.0, which profile 0.23+ needs at least 0.35 of). A minor, breaking for a pack: every pack with `ProfilesRoute` needs the `profile/[id]` route file, and profile 0.22+ is native, so a new build. Seen in CardTastic's web build (headless Chrome): Profiles' New Profile opening Edit Profile, a profile named and saved, and one deleted from its screen.
- Tests: `profilesRoute.test.tsx` (the list's frame and `onEdit` pushing `/profile/[id]`, the edit route's frame with `portalHost`, its id, a new profile's color, and both over a Backdrop).

## A new profile is picked for the seat that went to make it (2026-11-25, released in 0.19.0)

Jay, in PuckTastic: a profile made should be selected, upstream rather than in each game. HexFleet already did it in its own code (Jay, 2026-11-16: "a new profile should be selected in the seat that went to make it", its `components/manageProfiles.ts`), so the shell follows the same rule for every pack.

- **The seat rides in the link** (`routes.ts`): seat 1's Manage on Home (`HomeScreen`'s picker) and in a loadout (`LoadoutScreen`'s p1 panel), and Settings' Profiles row while seat 1 is a guest (`SettingsDialog`), open `profilesHref(1)`, `/profiles?seat=1`. `ProfilesRoute` reads it (`seatParam`) and hands it to New Profile only (`profileHref(NEW_PROFILE_ID, seat)`); a saved profile's link carries none. `EditProfileRoute` creates the profile, then `selectProfile(seat, profile.id)`. Making two in one trip leaves the newest picked; leaving without making one picks nothing.
- **The stats screen's Manage opens Profiles for no seat** (`PROFILES_HREF`, unchanged), so a profile made from there is picked for nobody, as in HexFleet. Seat 2 has no Manage. A link with any other `seat` value picks nothing.
- **A link, not module state** (HexFleet's `openedManage`/`takeMadeProfile` tokens): the seat survives a web reload of Profiles or New Profile, and nothing outlives the trip.
- **Docs in the same change:** the README's `titleStyle`, `labelStyle` and `fontFamily` rows now list where the lettering reaches with the releases made beside this one (`@tastic/hud` 0.38.0: How to Play card titles, the Achievements heading, READY?; `@tastic/profile` 0.27.0 and 0.28.0: the Profiles and Edit Profile titles and headings; `@rific/toaster` 0.14.0: toasts in the theme's font). No peer floor moved: an older hud, profile or toaster just letters fewer places.
- Tests: `profilesRoute.test.tsx`' "a new profile" (the seat carried to New Profile and not to a saved one, none from the stats screen, the new profile picked for seat 1 or 2 and for none without a seat or with an unknown one), `homeOptions`' and `loadoutOptions`' Manage opening `/profiles?seat=1`, `packSections`' guest Profiles row the same.

## Profiles and Edit Profile have no header band in the wide layout (2026-11-30, released in 0.25.0)

`@tastic/profile` 0.30 makes its two screens hud's landscape page, as `BaseStatsScreen` is since 0.41: Back (and Edit Profile's Done) in the window's corners, the page the window's whole height. `ProfilesRoute` hands the 640pt cap to the screen (`maxContentWidth`) and `EditProfileRoute` drops it (the form has its own 480pt column), so neither `ScreenFrame` is capped: a capped frame would bring Back in from the corner, and the delete confirm's backdrop now covers the whole window. Peer floor: profile 0.31.0 (the favorites below), native, so a pack needs a new build to take it. **Tests:** `profilesRoute` (the cap on the screen, not the frame). Seen on CardTastic's web build (profile's CLAUDE.md has the sizes).

## Favorite profiles (2026-11-30, released in 0.25.0)

Jay has 20 nieces and nephews on his phone and wants his own family at the top (`@tastic/profile`'s CLAUDE.md, "Favorites", has the design). Here:

- **Set on Edit Profile** (`@tastic/profile`'s Favorite switch): `ProfileEditPatch` carries it, so `createProfile` and `updateProfile` keep it and write it to the shared roster with nothing changed here.
- **Stats' player menu** lists the profiles as every other list does (`groupProfiles`: favorites, a divider, the rest, each alphabetical). It listed them in the order they were made until now. Everyone, Guest and Manage stay where they were.
- **Home's button** sizes its menu from the profiles, so the divider counts.
- **Tests:** `profiles` (the mark in the shared roster, and one arriving from another game), `statsOptions`.

## Deleted profiles are forgotten in every app, a splash limit, and shadows on the table's pills (2026-12-27, released in 0.46.0, needs @tastic/profile 0.37.0)

- **A deleted profile takes its stats and unlocks with it, in every app** (Jay, 2026-12-27). `ProfilesProvider` reads `@tastic/profile`'s record of deletions at launch and on coming back, and dispatches `profilesActions.remove` for each id once a launch (`forgetDeleted`), the action a deletion here dispatches, so every pack's `onProfileRemoved` reducers answer it with no change of their own. A profile only missing from the roster leaves the roster and its seats, and keeps its data. `useProfiles().deletedProfileIds` is for a pack that keeps per-profile data outside its reducers (AlphaTastic's unlocked puzzles). HexFleet isn't on the shell and doesn't do this yet.
- **The splash goes after 10 s whatever happens** (`SPLASH_CEILING_MS`, splash-gate's `ceilingMs`), with a warning naming the gates still waiting. A gate that never opened held the app on its splash for good. The other apps use 2 s; here a resumed game holds the splash until its board is up, close to 5 s from the tap on the LG Stylo 6, so 2 s would show an unfinished screen there.
- **The table page's pills over a `Backdrop`** (each picker's trigger, Ready and the second action) have the wells' shadow (`WELL_SHADOW`), as the seats' New session button had. In AlphaTastic's light mode they were white on near white. The two-seat loadout, Home and Stats are unchanged. AlphaTastic's Stats pickers have the same fault in light mode (seen on the web, 2026-12-27; not changed, for Jay to decide).
- **Tests:** `profiles` (deleted here, in another app before a launch and in the background, only missing), `splashCeiling`, `tableLoadout` (the shadow over a Backdrop and none without).
- **Peer floors:** `@tastic/profile` 0.37.0 (`readDeletedProfiles`) and `@rific/splash-gate` 0.3.0 (`ceilingMs`).

## Game Center: the owner's achievements, and the Owner switch (2026-12-30, not released, needs @tastic/achievements 0.7.0 and @tastic/profile 0.38.0)

Jay, 2026-12-30: one profile a device reports to Game Center, its owner, picked with a crown on Edit Profile ("Yes, one profile"), and every game with achievements is to have it. The native half and the reporting are `@tastic/achievements/game-center`'s (its CLAUDE.md, "2026-12-30 - Game Center"); the owner is `@tastic/profile`'s (`getOwner`, `ownerCaption`).

- **One switch, `PackDefinition.gameCenter`,** for the whole pack. It can't be on by itself wherever the native module is: every pack gets the module with `@tastic/achievements` 0.7.0, and only one with the entitlement and its achievements in App Store Connect should ask anyone to sign in.
- **An achievement's id is `<createGameStats key>.<catalog id>`,** with nothing for a game to set. The key is unique in the store, which an app's one list of ids needs, and already can't change, since the stats are saved under it.
- **`useGameCenter`** is what `createGameStats` calls, exported for CardTastic, whose stats are its own (`stores/gameStats.tsx`, in the pack's `Provider`). It reads the pack and the roster where there are any, so a game's tests that mount its `Provider` alone need neither.
- **A device with no profiles reports its own unlocks** (Jay, 2026-12-30, "Yes, report those too"): there's nobody to mark there, and in a game for one person that's many players. With profiles and no owner it's off. An empty roster can be trusted once `loaded`: `@tastic/profile` tells a failed read (null, which keeps the saved roster) from an empty one. The device's totals are everyone's who played on it, so deleting the last profile reports those too.
- **It waits for `loaded`.** Every game's `Provider` mounts above the splash gate, on the roster this app last saved, where the owner can be someone another app has since taken the mark from, or an empty one though someone has since made a first profile in another app. Reporting then would put the wrong person's unlocks on the player's Game Center account for good.
- **`EditProfileRoute` passes `ownerCaption`** only with `gameCenter` on and `hasGameCenter()`: iOS, in a build with the module.
- **Not decided:** a pack with more than 100 achievements (PuckTastic) has to leave some out of App Store Connect. What Apple does with a report that names one it doesn't have, alone or among others, isn't in its docs and hasn't been seen.
- **Tests:** `gameCenter` (the owner's alone and their ids; no sign-in with profiles and no owner, and the real switch setting one; a mark moved, and a first profile made, in another app; the device's own with no profiles; no module; a pack without it). **Not seen on a device.**
