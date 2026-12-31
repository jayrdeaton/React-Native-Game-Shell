# The Settings page and its rows

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

The dialogs, `ScreenFrame`, the lettering and surface providers and the stats page (`BaseStatsScreen`, now `Page`) named here as hud's are `@rific/dialogs`' since 2026-12-30. `PlayerSetupPanel` and `useThemedRootBackground` are this package's own, the update toast is `@rific/updater/toast`'s and `useIsTouchPrimaryDevice` is `@rific/core`'s.

## The game's rules lead its Settings sheet (2026-11-10)

Jay, in Solitaire (CardTastic): a game's rules, drawn at the top of the pack's `SettingsSections`, still sat under every one of hud's own rows (Keep Awake, Sound, How to Play, Appearance), where they went unfound. `PackDefinition.useSettingsRules?: () => ReactNode` is a hook `SettingsDialog` calls on every render (a pack without one gets null) and hands to `BaseSettingsDialog` as `leading` (`@tastic/hud` 0.29.0), which draws it first and labels its own rows GENERAL under it. Solitaire's finds the game from the route and returns its rules section, or null on Home, where the dialog is unchanged. A minor release; DuelTastic and PuckTastic pass nothing and see no change. **Needs `@tastic/hud` 0.29.0** (`leading`), as the peer floor and dev dependency. Tests: `packSections.test.tsx`'s two cases (the rules leading, the pack's sections under them; nothing leading when the hook returns null). Seen on Solitaire's web build with this package's build copied into its `node_modules`; not on a device. Released in 0.8.0, with `@infinitetoken/tsconfig` brought to 0.7.

## Settings opens your profile, and a pack's sections on Edit Profile (2026-11-20, released in 0.16.0)

Jay, the same day as the Edit Profile route: a profile's online controls belong on its Edit Profile screen ("delete online, show on public, all of that could be on edit profile"), and Settings should go "straight to editing your selected profile, especially when there's only one profile". On `@tastic/hud` 0.37.0 (`profilesRow`) and `@tastic/profile` 0.25.0 (`EditProfileScreen`'s `sections`, `ProfileOnlineSection`), the peer floors and dev dependencies.

- **`SettingsDialog`'s `showProfile`:** hud's Profiles row as "Profile" over seat 1's name (`account-outline`), opening its Edit Profile screen (`profileHref`), or hud's own Profiles / Add or edit players opening the roster while seat 1 is Guest. Home and the loadout pass it; a play screen's Settings (a pack's own `SettingsDialog`) leaves it off, as How to Play, since leaving a game in play would keep its clock running. Adding a second profile stays a seat picker's Manage away.
- **`PackDefinition.ProfileSections`** (`ComponentType<{ profile }>`): `EditProfileRoute` hands it to `EditProfileScreen`'s `sections`, drawn for a saved profile under Color. CardTastic's is its Daily Deals' `ProfileOnlineSection` with Show on Public Boards.
- **One toast at a time** (Jay, 2026-11-20, every game): the shell's own toaster (a pack without its own `Toaster`) takes `limit={1}`, from 3; a newer toast takes the older one's place.
- Tests: `packSections.test.tsx`' "Settings' Profile row" (seat 1's profile and its route, Guest and Profiles, left off a play screen), `profilesRoute.test.tsx`' "draws the pack's own sections".

## Settings links to the web, and is a full page: `links` (2026-12-29, unreleased: 0.47.0, needs @tastic/hud 0.54.0)

Jay asked whether his apps should link to each other or the website, and said yes to: apps link to the website, the website links to the apps, never app to app. The same day: "Settings needs to have a full screen option. Some of my apps / games have a lot of settings and should just have a full page instead of scrolling in a little dialog" (first asked 2026-11-30, and lost).

- **Every pack gets the ABOUT section with no code** (`HUB_LINKS` in `SettingsDialog.tsx`): More Games, Support and Privacy Policy on games.infinitetoken.com. The privacy policy has to be reachable inside the app (App Store guideline 5.1.1(i)), which no pack had. Never a list of the other games in the app: three packs' games have been declined under 4.3.
- **Settings is always a full page** (hud's `presentation='page'`), on Home, loadouts and play screens alike. It was first a pack's choice (`settingsPresentation`, never released), with CardTastic, AlphaTastic and How Big? picked. Jay, the same day: any game whose settings have to scroll gets the page, "the bar should be low". The shell's own rows with ABOUT make a 932pt card (868 without Edge Guard) and an iPhone 17 Pro shows 643 of it, a Pro Max 716, so every pack scrolls and the option was dropped.
- **The status bar** (`src/settingsPage.ts`, `AppStack`): the page is on the theme's surface, so while it's up the stack's bar is the theme's, over the pack's `useScreenOptions` and a dark Stage's screens. Through the stack's options rather than the screen's own `setOptions`, which would need putting back to a value only the stack knows. A pack that sets the bar in a route's own options isn't covered.
- Tests: `packSections.test.tsx` ("Settings' links and page"), `packRoot.test.tsx` ("the status bar over Settings' page").
- **To release:** hud 0.54.0 first; then `npm install` here (the ranges in `package.json` are already on it, the lockfile isn't), and this checkout doesn't typecheck until then.
