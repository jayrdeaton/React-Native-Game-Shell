import { DIAL_LABEL_GAP, DIAL_SIZE, DialFaceProvider, type PopoverHost } from '@tastic/hud/chrome'
import { render } from '@testing-library/react-native'

import { PlayersButton } from '../components/PlayersButton'
import { seatRingReach } from '../components/SeatRing'

const mockSegmentedPicker = jest.fn()
jest.mock('@tastic/profile', () => ({
  ...jest.requireActual('@tastic/profile'),
  SegmentedPicker: (props: unknown) => {
    mockSegmentedPicker(props)
    return null
  }
}))

const host = { openId: null, toggle: jest.fn(), close: jest.fn() } as unknown as PopoverHost
const drawn = async (dial: boolean) => {
  mockSegmentedPicker.mockClear()
  await render(<PlayersButton host={host} people={3} mostPeople={8} onPeopleChange={jest.fn()} color='#7D5260' dark dial={dial} />)
  return mockSegmentedPicker.mock.lastCall![0] as { chipSize?: number; chipGap: number }
}

// Jay, 2026-12-12, "the padding here is not the same": the ring sits as far from PLAYERS as hud's dial rows sit a dial's
// gauge from its label, beside the dials and at the table's own chip size
describe("the Players button's gap", () => {
  it("is a dial row's beside the dials", async () => {
    expect((await drawn(true)).chipGap).toBe(DIAL_LABEL_GAP)
  })

  it("leaves as much room past the table's ring as a dial row past its gauge", async () => {
    const { chipSize, chipGap } = await drawn(false)
    expect(chipSize).toBeUndefined()
    // The pill's 32pt chip, its ring just past it
    expect(chipGap - seatRingReach(32, false)).toBe(DIAL_LABEL_GAP - seatRingReach(DIAL_SIZE, true))
    expect(chipGap).toBe(7)
  })
})

// PackDefinition.dialFace: TiltTastic's turned wooden dial (2026-12-23), brown in both themes.
it("draws its glyph in the color the pack's own dial wants, and the picker's own without one", async () => {
  await render(
    <DialFaceProvider face={{ Face: () => null, iconColor: '#FFF8EC' }}>
      <PlayersButton host={host} people={1} mostPeople={2} onPeopleChange={jest.fn()} color='#7D5260' dark={false} dial />
    </DialFaceProvider>
  )
  expect(mockSegmentedPicker.mock.lastCall![0]).toMatchObject({ iconColor: '#FFF8EC' })
  expect(await drawn(true)).toMatchObject({ iconColor: undefined })
})

// CardTastic's levels have no icons, and each LEVEL row took the chip's people glyph (Jay, 2026-12-12): a level with no
// icon of its own shows a CPU's, and one with an icon keeps it. The chip keeps the people glyph for a level with none.
describe("the Players button's LEVEL rows", () => {
  const levels = async (options: { value: string; label: string; icon?: string }[]) => {
    mockSegmentedPicker.mockClear()
    const cpus = { choices: ['cpu', 'person'] as const, riders: 2, count: 1, difficulty: { value: options[0]!.value, options, onChange: jest.fn() }, onChange: jest.fn() }
    await render(<PlayersButton host={host} people={1} mostPeople={2} onPeopleChange={jest.fn()} cpus={cpus} color='#7D5260' dark />)
    return mockSegmentedPicker.mock.lastCall![0] as { icon: string; section: { options: { icon?: string }[] } }
  }

  it("show a CPU's glyph where the game's level has none, and the chip the people glyph", async () => {
    const drawnMenu = await levels([
      { value: 'easy', label: 'CPU, Easy' },
      { value: 'hard', label: 'CPU, Hard' }
    ])
    expect(drawnMenu.section.options.map(({ icon }) => icon)).toEqual(['robot-outline', 'robot-outline'])
    expect(drawnMenu.icon).toBe('account-multiple')
  })

  it("keep a level's own icon, on the row and the chip", async () => {
    const drawnMenu = await levels([
      { value: 'easy', label: 'Garter', icon: 'emoticon-happy-outline' },
      { value: 'hard', label: 'King Cobra', icon: 'emoticon-devil-outline' }
    ])
    expect(drawnMenu.section.options.map(({ icon }) => icon)).toEqual(['emoticon-happy-outline', 'emoticon-devil-outline'])
    expect(drawnMenu.icon).toBe('emoticon-happy-outline')
  })
})
