import type { PopoverHost } from '@tastic/hud/chrome'
import { getProfilePickerContentSize, PICKER_MENU_MIN_WIDTH, type ProfilePickerColorSection } from '@tastic/profile'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { PlayerSetupPanel, type PlayerSetupPanelProps } from '../components/PlayerSetupPanel'

// @tastic/profile's picker and hud's placement are stand-ins recording what the panel hands them. Both are tested where they live.
type PickerProps = { alignOverride: object; caption?: string; color: string; colorSection: ProfilePickerColorSection; onRemove?: () => void }
const mockPicker = jest.fn((_props: PickerProps) => null)
jest.mock('@tastic/profile', () => ({ ...jest.requireActual('@tastic/profile'), ProfilePicker: (props: PickerProps) => mockPicker(props) }))
const PLACEMENT = { align: 'center', verticalAlign: 'below' }
const mockAlign = jest.fn((_open: boolean, _width: number, _height: number, _options: { heightAt: (width: number) => number; minWidth: number }) => PLACEMENT)
jest.mock('@tastic/hud/lobby', () => ({ ...jest.requireActual('@tastic/hud/lobby'), useZoneClampedAlign: (...args: Parameters<typeof mockAlign>) => mockAlign(...args) }))

const ADA = { id: 'a', name: 'Ada', color: '#ff0000', tag: 'AD', createdAt: 0, updatedAt: 0 }
const hostWith = (openId: string | null) => ({ openId, close: jest.fn(), toggle: jest.fn() }) as unknown as PopoverHost
const base: PlayerSetupPanelProps = { idPrefix: 'p1', host: hostWith(null), color: '#3366ff', onColorChange: jest.fn(), swatches: [], dark: false, profiles: [ADA], selectedProfileId: null, guestLabel: 'P1', onProfileSelect: jest.fn() }

const draw = (overrides: Partial<PlayerSetupPanelProps> = {}) => render(<PlayerSetupPanel {...base} {...overrides} />)
const picker = () => mockPicker.mock.lastCall![0]

beforeEach(() => jest.clearAllMocks())

describe('PlayerSetupPanel', () => {
  it("hands the seat to the profile picker: whose it is, whose it can't be, and its words", async () => {
    const onManageProfiles = jest.fn()
    const onRemove = jest.fn()
    await draw({ caption: 'Player 1', onManageProfiles, onRemove, removeLabel: 'Remove Player 1', selectedProfileId: 'a', takenProfileId: 'b', takenProfileIds: ['c'], triggerStyle: { backgroundColor: 'red' } })
    expect(picker()).toEqual(expect.objectContaining({ caption: 'Player 1', guestLabel: 'P1', idPrefix: 'p1', onManage: onManageProfiles, onRemove, onSelect: base.onProfileSelect, profiles: [ADA], removeLabel: 'Remove Player 1', selectedId: 'a', takenId: 'b', takenIds: ['c'], triggerStyle: { backgroundColor: 'red' } }))
  })

  it("puts the seat's color behind the menu's Color row, with the other seats' colors", async () => {
    await draw({ allowSwapTaken: true, takenColor: '#00ff00', takenColors: ['#0000ff'] })
    expect(picker().colorSection).toEqual(expect.objectContaining({ allowSwapTaken: true, onChange: base.onColorChange, takenValue: '#00ff00', takenValues: ['#0000ff'], value: '#3366ff' }))
  })

  it('says where the color applies only while a profile is selected', async () => {
    await draw({ colorCaption: 'Snake only' })
    expect(picker().colorSection.caption).toBeUndefined()
    await draw({ colorCaption: 'Snake only', selectedProfileId: 'a' })
    expect(picker().colorSection.caption).toBe('Snake only')
    // One deleted since, in another game
    await draw({ colorCaption: 'Snake only', selectedProfileId: 'gone' })
    expect(picker().colorSection.caption).toBeUndefined()
  })

  it('draws the color through previewValue, keeping the saved one as what is picked', async () => {
    const previewValue = (hex: string) => `muted ${hex}`
    await draw({ previewValue })
    expect(picker().color).toBe('muted #3366ff')
    expect(picker().colorSection).toEqual(expect.objectContaining({ previewValue, value: '#3366ff' }))
  })

  it('places its menu for the rows it draws, narrower where its room is', async () => {
    const onRemove = jest.fn()
    await draw({ host: hostWith('p1-profile'), onRemove })
    const [open, width, height, options] = mockAlign.mock.lastCall!
    const { colorSection } = picker()
    expect(open).toBe(true)
    expect({ width, height }).toEqual(getProfilePickerContentSize(1, false, colorSection, true, true))
    expect(options.minWidth).toBe(PICKER_MENU_MIN_WIDTH)
    expect(options.heightAt(PICKER_MENU_MIN_WIDTH)).toBe(getProfilePickerContentSize(1, false, colorSection, true, true, PICKER_MENU_MIN_WIDTH).height)
    expect(picker().alignOverride).toBe(PLACEMENT)
  })

  it.each([
    ['its own menu', 'p1-profile', true, 100],
    ["another seat's menu on the same host", 'p2-profile', false, undefined],
    ['nothing', null, false, undefined]
  ])('is raised over the seats after it for its own menu alone: %s', async (_what, openId, open, zIndex) => {
    await draw({ host: hostWith(openId) })
    expect(mockAlign.mock.lastCall![0]).toBe(open)
    expect(StyleSheet.flatten((screen.toJSON() as unknown as { props: { style: never } }).props.style)).toEqual(expect.objectContaining(zIndex ? { zIndex } : { alignItems: 'center' }))
    if (!zIndex) expect(StyleSheet.flatten((screen.toJSON() as unknown as { props: { style: never } }).props.style)).not.toHaveProperty('zIndex')
  })
})
