import { ACHIEVEMENT_TIER_COLORS } from '@tastic/achievements'
import { render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'

import { AchievementUnlockList } from '../components/AchievementUnlockList'
import type { UnlockedAchievement } from '../hooks/useUnlockToasts'

const mockIcon = jest.fn((_props: { source: string }) => null)
jest.mock('react-native-paper', () => {
  const { Text: RNText } = jest.requireActual('react-native')
  return { ...jest.requireActual('react-native-paper'), Icon: (props: { source: string }) => mockIcon(props), Text: ({ children }: { children: ReactNode }) => <RNText>{children}</RNText> }
})
const mockChip = jest.fn((_props: object) => null)
jest.mock('@tastic/profile', () => ({ ...jest.requireActual('@tastic/profile'), ProfileChip: (props: object) => mockChip(props) }))
jest.mock('@rific/auto-paper', () => ({ ...jest.requireActual('@rific/auto-paper'), useAutoPaperTheme: () => ({ dark: true }) }))

const firstWin: UnlockedAchievement = { id: 'first-win', icon: 'trophy', title: 'First Win', tier: 'bronze' }
const tenWins: UnlockedAchievement = { id: 'ten-wins', icon: 'medal', title: 'Ten Wins', tier: 'gold' }
const profile = { id: 'p1', name: 'Ada', color: '#123456', tag: 'A', createdAt: 0, updatedAt: 0 }
const owners = { 1: { profile, color: '#123456' }, 2: { profile: null, color: '#654321' } }

// Every background in the tree, in the order it's drawn: the avatars and the badges.
const backgrounds = (): string[] => {
  const found: string[] = []
  const walk = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (!node || typeof node !== 'object') return
    const { children, props } = node as { children?: unknown; props?: { style?: never } }
    const { backgroundColor } = (StyleSheet.flatten(props?.style) ?? {}) as { backgroundColor?: string }
    if (backgroundColor) found.push(backgroundColor)
    walk(children)
  }
  walk(screen.toJSON())
  return found
}

beforeEach(() => jest.clearAllMocks())

describe('AchievementUnlockList', () => {
  it('draws nothing when no seat unlocked anything', async () => {
    await render(<AchievementUnlockList unlocks={{ 1: [], 2: [] }} seats={[1, 2]} owners={owners} />)
    expect(screen.toJSON()).toBeNull()
  })

  it('draws a row per achievement, in seat order', async () => {
    await render(<AchievementUnlockList unlocks={{ 2: [tenWins], 1: [firstWin] }} seats={[1, 2]} owners={owners} />)
    expect(screen.getAllByText(/Win/).map((row) => row.props.children)).toEqual(['First Win', 'Ten Wins'])
  })

  it("draws a profile's chip, and an avatar in the seat's color for a guest", async () => {
    await render(<AchievementUnlockList unlocks={{ 1: [firstWin], 2: [tenWins] }} seats={[1, 2]} owners={owners} />)
    expect(mockChip.mock.calls.map(([props]) => props)).toEqual([expect.objectContaining({ profile })])
    expect(mockIcon.mock.calls.map(([props]) => props.source)).toEqual(['trophy', 'account', 'medal'])
    expect(backgrounds()).toEqual([ACHIEVEMENT_TIER_COLORS.bronze, '#654321', ACHIEVEMENT_TIER_COLORS.gold])
  })

  it("takes a pack's own tier colors", async () => {
    await render(<AchievementUnlockList unlocks={{ 1: [firstWin, tenWins] }} seats={[1, 2]} owners={owners} tierColors={{ bronze: '#0000b1', silver: '#0000b2', gold: '#0000b3' }} />)
    expect(backgrounds()).toEqual(['#0000b1', '#0000b3'])
  })
})
