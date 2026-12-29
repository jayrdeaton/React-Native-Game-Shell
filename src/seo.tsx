import { useLocalSearchParams } from 'expo-router'
import Head from 'expo-router/head'
import type { Metadata } from 'expo-router/server'
import { Platform } from 'react-native'

import { usePack, usePackGame } from './PackContext'
import type { PackDefinition, PackGameDefinition, PackSeo } from './types'

// The web build's page titles, descriptions, canonical links and link previews, so search engines and link previews see more than an
// empty page. Every pack on games.infinitetoken.com had a copy of this until 2026-12-29; what differs is each pack's own copy
// (PackDefinition.seo). Each route in the app exports generateMetadata(), which Expo Router writes into that page's exported HTML, and
// draws PageTitle or GamePageTitle, which keeps the page's title in the tab once the app has loaded (Fonts.tsx's Head would set it to
// the app's name).

const SITE_NAME = 'Infinite Token Games'
const ORIGIN = 'https://games.infinitetoken.com'
// Games-Web's link preview card, which every page there shares.
const OG_IMAGE = { url: `${ORIGIN}/images/og.png`, width: 1200, height: 630 }

// A page's full address: the hub, the path it serves this build under (the app's build:web sets it, and Expo inlines it as EXPO_BASE_URL,
// in packages too), then the route's own path.
const pageUrl = (path: string) => `${ORIGIN}${process.env.EXPO_BASE_URL ?? ''}${path}`

// Name first, like a store listing: a search result that cuts the title short keeps the game's name.
const titled = (name: string) => `${name} | ${SITE_NAME}`
const homeTitle = (pack: PackDefinition) => titled(pack.seo?.homeName ?? pack.name)
const screenTitle = (pack: PackDefinition, name: string) => titled(`${name} | ${pack.name}`)

function gameTitle(pack: PackDefinition, game: PackGameDefinition) {
  const name = pack.seo?.gameName?.(game) ?? game.title
  // A game named for its pack (SolSeed, its only game) isn't named twice.
  return name === pack.name ? titled(name) : screenTitle(pack, name)
}

// A game's page is the one Home opens: its loadout, or its play screen when it has nothing to set up. Both name it as their canonical, so
// search engines count the two as one page.
const gamePath = (game: PackGameDefinition) => (game.useLoadout ? `/loadout/${game.id}` : `/play/${game.id}`)

// Asked for only by a route that wants metadata, so a pack without it fails there rather than putting pages up with no description.
function seoOf(pack: PackDefinition): PackSeo {
  if (!pack.seo) throw new Error(`${pack.name} has no PackDefinition.seo, which its web pages' metadata comes from`)
  return pack.seo
}

function pageMetadata(pack: PackDefinition, { title, description, path, index = true }: { title: string; description: string; path: string; index?: boolean }): Metadata {
  const { appStoreId } = seoOf(pack)
  const url = pageUrl(path)
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: SITE_NAME, title, description, url, images: [OG_IMAGE] },
    twitter: { card: 'summary_large_image', title, description, images: [OG_IMAGE.url] },
    ...(appStoreId ? { itunes: { appId: appStoreId } } : {}),
    ...(index ? {} : { robots: 'noindex' })
  }
}

/** The home page's metadata (app/index.tsx) */
export const homeMetadata = (pack: PackDefinition): Metadata => pageMetadata(pack, { title: homeTitle(pack), description: seoOf(pack).description, path: '/' })

/** A game page's metadata, the same for its loadout and its play screen (app/loadout/[game].tsx and app/play/[game].tsx). An id the pack
 *  doesn't have, such as the export's own [game] page, gets Home's. */
export function gameMetadata(pack: PackDefinition, id: string | string[] | undefined): Metadata {
  const game = pack.games.find((g) => g.id === id)
  if (!game) return homeMetadata(pack)
  const { gameDescription } = seoOf(pack)
  return pageMetadata(pack, { title: gameTitle(pack, game), description: gameDescription ? `${game.blurb} ${gameDescription}` : game.blurb, path: gamePath(game) })
}

/** Any other page's metadata, by its name and path (Stats at '/stats'). Kept out of search results: they're this device's own records. */
export const screenMetadata = (pack: PackDefinition, name: string, path: string): Metadata => pageMetadata(pack, { title: screenTitle(pack, name), description: seoOf(pack).description, path, index: false })

// Web only: on iOS expo-router's Head is Handoff metadata that needs an origin the apps don't set. Drawn deeper than Fonts.tsx's Head, so
// it wins.
function Title({ children }: { children: string }) {
  if (Platform.OS !== 'web') return null
  return (
    <Head>
      <title>{children}</title>
    </Head>
  )
}

/** The tab's title once the app has loaded, the same as the page's exported one: Home's, or with a `name` that screen's. */
export function PageTitle({ name }: { name?: string }) {
  const pack = usePack()
  return <Title>{name ? screenTitle(pack, name) : homeTitle(pack)}</Title>
}

/** The same for a game's route, from its [game] id. */
export function GamePageTitle() {
  const { game: id } = useLocalSearchParams<{ game: string }>()
  const pack = usePack()
  const game = usePackGame(id)
  return <Title>{game ? gameTitle(pack, game) : homeTitle(pack)}</Title>
}
