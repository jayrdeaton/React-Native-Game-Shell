# The packs' web pages and useRecordGame

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

## The packs' web pages and `useRecordGame` (2026-12-29, unreleased: 0.47.0)

Two pieces every game had a copy of. Jay: shared logic goes in a package, never copied per app.

- **`src/seo.tsx`** was `src/seo.tsx` in 15 packs, the same code but for their copy, which is now `PackDefinition.seo` (`PackSeo`). The functions take `pack`, since `generateMetadata` runs outside React; `PageTitle` and `GamePageTitle` read it from `usePack`. Expo inlines `EXPO_BASE_URL` in packages too, so the canonical links keep the build's path.
- **A pack with no `seo`** throws when a route asks for metadata, so its export fails rather than putting pages up with no description. A pack that doesn't ask (AlphaTastic, one page with its own) needs none.
- **`useProfileId`** reads the store, not `useProfiles`: TurtleMaze's Settings rows call it, and Settings draws through a Portal outside `ProfilesProvider`, where `useProfiles` throws.
- **Tests:** `seo.test.tsx`, `useRecordGame.test.tsx`. Checked on the games too: the old and new code gave the same metadata for all 15 packs' copy, and the static exports of Rampant Rats and PuckTastic were the same page for page.
