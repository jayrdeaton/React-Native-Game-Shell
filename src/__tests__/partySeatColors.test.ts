import { resolvePartySeatColors } from '../hooks/usePartySeatColors'

const defaults = ['#2196f3', '#f44336', '#4caf50', '#fdd835']

const profile = { id: 'a', name: 'Amy', tag: 'A', color: '#ff9800', createdAt: 0, updatedAt: 0 }

describe('resolvePartySeatColors', () => {
  it('resolves four saved guest colors and moves later clashes to unused defaults', () => {
    expect(resolvePartySeatColors([1, 2, 3, 4], [], {}, { 1: '#ff00ff', 2: '#ff00ff', 3: '#ff00ff', 4: '#ff00ff' }, {}, defaults)).toEqual({
      1: '#ff00ff',
      2: '#2196f3',
      3: '#f44336',
      4: '#4caf50'
    })
  })

  it('leaves seats 1 and 2 as 2 Player has them, whatever seats 3 and 4 are on', () => {
    expect(resolvePartySeatColors([1, 2, 3], [], {}, { 1: '#f44336', 2: '#f44336', 3: '#2196f3' }, {}, defaults)).toEqual({ 1: '#f44336', 2: '#2196f3', 3: '#4caf50' })
  })

  it("draws a profile's seat in its color, and its pick in this pack over it", () => {
    expect(resolvePartySeatColors([1, 2, 3], [profile], { 3: 'a' }, {}, {}, defaults)[3]).toBe('#ff9800')
  })

  it("works out a CPU's color from the people's, whoever was last picked for its seat", () => {
    expect(resolvePartySeatColors([1, 2, 3], [profile], { 3: 'a' }, { 3: '#00bcd4' }, {}, defaults, [3])[3]).toBe('#4caf50')
    expect(resolvePartySeatColors([1, 2, 3, 4], [profile], { 1: 'a' }, {}, {}, defaults, [2, 3, 4])).toEqual({ 1: '#ff9800', 2: '#f44336', 3: '#4caf50', 4: '#2196f3' })
  })

  it("never moves a person off a CPU's color, and no CPU as another joins", () => {
    const coral = { 1: '#ff5722', 2: '#4caf50' }
    expect(resolvePartySeatColors([1, 2, 3], [], {}, coral, {}, defaults, [3])).toEqual({ 1: '#ff5722', 2: '#4caf50', 3: '#2196f3' })
    expect(resolvePartySeatColors([1, 2, 3, 4], [], {}, coral, {}, defaults, [3, 4])).toEqual({ 1: '#ff5722', 2: '#4caf50', 3: '#2196f3', 4: '#fdd835' })
    expect(resolvePartySeatColors([1, 2], [], {}, coral, {}, defaults, [2])).toEqual({ 1: '#ff5722', 2: '#2196f3' })
    expect(resolvePartySeatColors([1, 2, 3, 4], [], {}, coral, {}, defaults, [2, 3, 4])).toEqual({ 1: '#ff5722', 2: '#2196f3', 3: '#4caf50', 4: '#fdd835' })
  })
})
