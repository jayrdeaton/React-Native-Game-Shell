import { applyOpponentSelection, getOpponentOptions, getOpponentValue, getRiderQuestions, getRidersLabel } from '../components/OpponentPicker'

const LEVELS = [
  { value: 'easy', label: 'Drone', icon: 'emoticon-happy-outline' },
  { value: 'normal', label: 'Bot', icon: 'emoticon-neutral-outline' },
  { value: 'hard', label: 'Mainframe', icon: 'emoticon-devil-outline' }
]

describe('OpponentPicker', () => {
  it('keeps the existing Player row when the game has no party mode', () => {
    expect(getOpponentOptions(['cpu', 'person'], undefined).map((option) => option.label)).toEqual(['CPU', 'Player'])
    expect(getOpponentValue('person', undefined)).toBe('person')
  })

  it('offers each player count in place of the Player row, and a pick sets both the count and a person in seat 2', () => {
    const onChange = jest.fn()
    const options = getOpponentOptions(['cpu', 'nobody', 'person'], undefined, [2, 3])
    expect(options.map((option) => option.label)).toEqual(['CPU', 'Solo', '2 Players', '3 Players'])
    expect(options.map((option) => !!option.dividerBefore)).toEqual([false, true, true, false])
    expect(getOpponentValue('person', undefined, 2)).toBe('players:2')
    expect(getOpponentValue('cpu', undefined, 2)).toBe('cpu:')
    applyOpponentSelection('players:3', undefined, onChange)
    expect(onChange).toHaveBeenCalledWith({ seatTwo: 'person', players: 3 })
  })

  it('keeps CPU difficulty selection behavior', () => {
    const onChange = jest.fn()
    const onDifficultyChange = jest.fn()
    applyOpponentSelection('cpu:hard', { value: 'easy', options: [], onChange: onDifficultyChange }, onChange)
    expect(onDifficultyChange).toHaveBeenCalledWith('hard')
    expect(onChange).toHaveBeenCalledWith({ seatTwo: 'cpu' })
  })
})

// A game that takes more CPUs (partyCpus) asks how many players, how many CPUs and their level instead.
describe('the three questions', () => {
  function ask(people: number, cpus: number, { playerCounts, choices = ['cpu', 'person'] }: { playerCounts?: readonly (2 | 3 | 4)[]; choices?: readonly ('cpu' | 'person' | 'nobody')[] } = {}) {
    const onChange = jest.fn()
    const onLevel = jest.fn()
    const [players, cpuCount, level] = getRiderQuestions({ choices, playerCounts, people, cpus, riders: 4, cpuDifficulty: { value: 'normal', options: LEVELS, onChange: onLevel }, onChange })
    return { onChange, onLevel, players, cpuCount, level }
  }
  const open = ({ options }: { options: readonly { value: string; disabled?: boolean }[] }) => options.filter((option) => !option.disabled).map((option) => Number(option.value))
  const TABLET = { playerCounts: [2, 3, 4] as const }

  it('offers as many players as there is room for', () => {
    expect(open(ask(1, 1).players)).toEqual([1, 2])
    expect(open(ask(1, 1, TABLET).players)).toEqual([1, 2, 3, 4])
    expect(ask(2, 1).players).toMatchObject({ value: '2', answer: '2' })
    expect(ask(1, 1).players.options.map((option) => option.label)).toEqual(['1 Player', '2 Players'])
  })

  it('offers only the CPUs there are seats for, and none to one player only where the game has a solo mode', () => {
    expect(open(ask(1, 1).cpuCount)).toEqual([1, 2, 3])
    expect(open(ask(1, 0, { choices: ['cpu', 'person', 'nobody'] }).cpuCount)).toEqual([0, 1, 2, 3])
    expect(open(ask(2, 0).cpuCount)).toEqual([0, 1, 2])
    expect(open(ask(3, 1, TABLET).cpuCount)).toEqual([0, 1])
    expect(ask(4, 0, TABLET).cpuCount).toMatchObject({ disabled: true, answer: 'None' })
    expect(ask(1, 1).cpuCount.options.map((option) => option.label)).toEqual(['None', '1 CPU', '2 CPUs', '3 CPUs'])
  })

  it('asks for a level only while there are CPUs to have one', () => {
    expect(ask(2, 0).level.disabled).toBe(true)
    const { level, onLevel, onChange } = ask(2, 1)
    expect(level).toMatchObject({ disabled: false, value: 'normal', options: LEVELS })
    level.onChange('hard')
    expect(onLevel).toHaveBeenCalledWith('hard')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('makes of each answer what it says and nothing else', () => {
    const answered = (people: number, cpus: number, question: 'players' | 'cpuCount', value: string) => {
      const asked = ask(people, cpus, { ...TABLET, choices: ['cpu', 'person', 'nobody'] })
      asked[question].onChange(value)
      return asked.onChange.mock.calls[0][0]
    }
    expect(answered(1, 3, 'players', '3')).toEqual({ seatTwo: 'person', players: 3 })
    expect(answered(2, 2, 'players', '1')).toEqual({ seatTwo: 'cpu' })
    expect(answered(1, 1, 'cpuCount', '3')).toEqual({ seatTwo: 'cpu', cpus: 3 })
    expect(answered(1, 1, 'cpuCount', '0')).toEqual({ seatTwo: 'nobody' })
    expect(answered(1, 0, 'cpuCount', '2')).toEqual({ seatTwo: 'cpu', cpus: 2 })
    expect(answered(2, 2, 'cpuCount', '0')).toEqual({ seatTwo: 'person', cpus: 0 })
  })

  it('has no level to ask of a CPU with none', () => {
    expect(getRiderQuestions({ choices: ['cpu', 'person'], people: 1, cpus: 1, riders: 4, onChange: jest.fn() })).toHaveLength(2)
  })

  it.each([
    [1, 0, 'Solo'],
    [1, 1, 'Bot'],
    [1, 3, '3 Bots'],
    [2, 0, 'Player'],
    [2, 1, 'P2 + 1 CPU'],
    [2, 2, 'P2 + 2 CPUs'],
    [3, 0, '2 Players'],
    [3, 1, '2 Players + 1 CPU'],
    [4, 0, '3 Players']
  ])('says who player 1 is up against, with %d players and %d CPUs', (people, cpus, label) => {
    expect(getRidersLabel({ people, cpus, cpuDifficulty: { value: 'normal', options: LEVELS, onChange: jest.fn() } })).toBe(label)
  })
})
