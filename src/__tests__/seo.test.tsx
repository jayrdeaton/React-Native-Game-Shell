import { render } from '@testing-library/react-native'
import type { ReactElement, ReactNode } from 'react'
import { Platform } from 'react-native'

import { PackProvider } from '../PackContext'
import { gameMetadata, GamePageTitle, homeMetadata, PageTitle, screenMetadata } from '../seo'
import { standInGame, standInPack } from '../testUtils/pack'
import type { PackDefinition, PackSeo } from '../types'

// The web build's titles, descriptions, canonical links and link previews. A pack's build:web serves its export under its own path on the
// hub, which Expo inlines as EXPO_BASE_URL.

let mockParams: { game?: string } = {}
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useLocalSearchParams: () => mockParams }))

const mockHead = jest.fn((_props: { children: ReactElement<{ children: ReactNode }> }) => null)
jest.mock('expo-router/head', () => ({ __esModule: true, default: (props: { children: ReactElement<{ children: ReactNode }> }) => mockHead(props) }))

const ORIGIN = 'https://games.infinitetoken.com/testtastic'
const savedBase = process.env.EXPO_BASE_URL

beforeAll(() => {
  process.env.EXPO_BASE_URL = '/testtastic'
})

afterAll(() => {
  if (savedBase === undefined) delete process.env.EXPO_BASE_URL
  else process.env.EXPO_BASE_URL = savedBase
})

const SEO: PackSeo = { description: 'Two games in one: Pong and Solo.' }
const pong = standInGame('pong')
// A game with nothing to set up, for one player
const solo = standInGame('solo', { seatTwo: undefined, useLoadout: undefined })
const packWith = (seo: Partial<PackSeo> = {}, overrides: Partial<PackDefinition> = {}) => standInPack([pong, solo], { seo: { ...SEO, ...seo }, ...overrides })

describe("a page's metadata", () => {
  it("gives Home the pack's title, description, canonical link and link preview", () => {
    const title = 'TestTastic | Infinite Token Games'
    const image = 'https://games.infinitetoken.com/images/og.png'
    expect(homeMetadata(packWith())).toEqual({
      title,
      description: SEO.description,
      alternates: { canonical: `${ORIGIN}/` },
      openGraph: { type: 'website', siteName: 'Infinite Token Games', title, description: SEO.description, url: `${ORIGIN}/`, images: [{ url: image, width: 1200, height: 630 }] },
      twitter: { card: 'summary_large_image', title, description: SEO.description, images: [image] }
    })
  })

  it.each([
    ['its loadout', pong, '/loadout/pong'],
    ['its play screen, with nothing to set up', solo, '/play/solo']
  ])('gives a game a page of its own, canonical at the screen Home opens: %s', (_, game, path) => {
    const metadata = gameMetadata(packWith(), game.id)
    expect(metadata).toMatchObject({
      title: `${game.title} | TestTastic | Infinite Token Games`,
      description: game.blurb,
      alternates: { canonical: `${ORIGIN}${path}` },
      openGraph: { url: `${ORIGIN}${path}` }
    })
    expect(metadata.robots).toBeUndefined()
  })

  it("gives an id the pack doesn't have Home's", () => {
    const pack = packWith()
    expect(gameMetadata(pack, '[game]')).toEqual(homeMetadata(pack))
    expect(gameMetadata(pack, undefined)).toEqual(homeMetadata(pack))
  })

  it('keeps every other screen out of search results', () => {
    expect(screenMetadata(packWith(), 'Stats', '/stats')).toMatchObject({ title: 'Stats | TestTastic | Infinite Token Games', description: SEO.description, robots: 'noindex', alternates: { canonical: `${ORIGIN}/stats` } })
  })

  it('is at the root of the hub in a build with no path of its own', () => {
    delete process.env.EXPO_BASE_URL
    expect(homeMetadata(packWith()).alternates).toEqual({ canonical: 'https://games.infinitetoken.com/' })
    process.env.EXPO_BASE_URL = '/testtastic'
  })

  it('says which pack has no PackDefinition.seo', () => {
    expect(() => homeMetadata(standInPack([pong]))).toThrow('TestTastic has no PackDefinition.seo')
    expect(() => gameMetadata(standInPack([pong]), 'pong')).toThrow('PackDefinition.seo')
  })
})

describe("a pack's own copy (PackSeo)", () => {
  it("adds its line after each game's blurb, and nowhere else", () => {
    const pack = packWith({ gameDescription: 'One of two games in TestTastic.' })
    expect(gameMetadata(pack, 'pong').description).toBe('What pong is. One of two games in TestTastic.')
    expect(homeMetadata(pack).description).toBe(SEO.description)
  })

  it("titles Home with its longer name, and the other pages with the pack's", () => {
    const pack = packWith({ homeName: 'TestTastic: Pong & More' })
    expect(homeMetadata(pack).title).toBe('TestTastic: Pong & More | Infinite Token Games')
    expect(gameMetadata(pack, 'pong').title).toBe('Game pong | TestTastic | Infinite Token Games')
    expect(screenMetadata(pack, 'Stats', '/stats').title).toBe('Stats | TestTastic | Infinite Token Games')
  })

  it('names a game the way people search for it', () => {
    const pack = packWith({ gameName: (game) => (game.seatTwo ? game.title : `${game.title} Solitaire`) })
    expect(gameMetadata(pack, 'pong').title).toBe('Game pong | TestTastic | Infinite Token Games')
    expect(gameMetadata(pack, 'solo').title).toBe('Game solo Solitaire | TestTastic | Infinite Token Games')
  })

  it('names a game named for its pack once', () => {
    const pack = standInPack([standInGame('test', { title: 'TestTastic' })], { seo: SEO })
    expect(gameMetadata(pack, 'test').title).toBe('TestTastic | Infinite Token Games')
  })

  it("offers its App Store listing on every page (Safari's Smart App Banner), once it has one", () => {
    const pages = (pack: PackDefinition) => [homeMetadata(pack), gameMetadata(pack, 'pong'), screenMetadata(pack, 'Stats', '/stats')]
    for (const page of pages(packWith({ appStoreId: '123' }))) expect(page.itunes).toEqual({ appId: '123' })
    for (const page of pages(packWith())) expect(page).not.toHaveProperty('itunes')
  })
})

describe("the tab's title once the app has loaded", () => {
  const originalOS = Object.getOwnPropertyDescriptor(Platform, 'OS')!
  const setPlatform = (os: string) => Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os })
  const drawn = () => mockHead.mock.lastCall?.[0].children.props.children

  beforeEach(() => {
    mockHead.mockClear()
    mockParams = {}
    setPlatform('web')
  })
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', originalOS)
  })

  // A pack of every kind of copy, so a title that skipped one wouldn't match its page's
  const pack = packWith({ homeName: 'TestTastic: Pong & More', gameName: (game) => `${game.title} Online` })
  const draw = (children: ReactNode) => render(<PackProvider pack={pack}>{children}</PackProvider>)

  it("is Home's exported title", async () => {
    await draw(<PageTitle />)
    expect(drawn()).toBe(homeMetadata(pack).title)
  })

  it("is a named screen's exported title", async () => {
    await draw(<PageTitle name='Stats' />)
    expect(drawn()).toBe(screenMetadata(pack, 'Stats', '/stats').title)
  })

  it.each(['pong', 'solo', 'gone', undefined])("is the exported title of the game in the route's id: %s", async (id) => {
    mockParams = { game: id }
    await draw(<GamePageTitle />)
    expect(drawn()).toBe(gameMetadata(pack, id).title)
  })

  it("draws nothing in the apps, where expo-router's Head is Handoff metadata", async () => {
    setPlatform('ios')
    await draw(
      <>
        <PageTitle />
        <GamePageTitle />
      </>
    )
    expect(mockHead).not.toHaveBeenCalled()
  })
})
