import { seatAt } from '../screens/pressRegion'

// A 400x800 frame with the band level from 350 to 450, as a press's page position and measureInWindow give them.
const frame = { x: 0, y: 0, width: 400, height: 800 }
const band = { x: 100, y: 350, width: 200, height: 100 }

describe('seatAt', () => {
  it("gives a press face to face to the half it's in, and to nobody level with the band, beside it too", () => {
    const layout = { faceToFace: true, people: 2, p1OnRight: false }
    expect(seatAt({ x: 200, y: 100 }, frame, band, layout)).toBe(2)
    expect(seatAt({ x: 380, y: 700 }, frame, band, layout)).toBe(1)
    expect(seatAt({ x: 200, y: 400 }, frame, band, layout)).toBeNull()
    expect(seatAt({ x: 10, y: 400 }, frame, band, layout)).toBeNull()
  })

  it('gives a press to its quarter with four people, and the whole far side to player 2 with three', () => {
    expect(seatAt({ x: 100, y: 100 }, frame, band, { faceToFace: true, people: 4, p1OnRight: false })).toBe(4)
    expect(seatAt({ x: 300, y: 100 }, frame, band, { faceToFace: true, people: 4, p1OnRight: false })).toBe(2)
    expect(seatAt({ x: 100, y: 700 }, frame, band, { faceToFace: true, people: 4, p1OnRight: false })).toBe(1)
    expect(seatAt({ x: 300, y: 700 }, frame, band, { faceToFace: true, people: 4, p1OnRight: false })).toBe(3)
    expect(seatAt({ x: 100, y: 100 }, frame, band, { faceToFace: true, people: 3, p1OnRight: false })).toBe(2)
    expect(seatAt({ x: 300, y: 700 }, frame, band, { faceToFace: true, people: 3, p1OnRight: false })).toBe(3)
  })

  it('splits side by side at the middle, player 1 on the left unless on the right, the band itself nobody’s', () => {
    const layout = { faceToFace: false, people: 2, p1OnRight: false }
    expect(seatAt({ x: 50, y: 600 }, frame, band, layout)).toBe(1)
    expect(seatAt({ x: 350, y: 600 }, frame, band, layout)).toBe(2)
    // Above the band, beside it: still a half
    expect(seatAt({ x: 50, y: 400 }, frame, band, layout)).toBe(1)
    expect(seatAt({ x: 200, y: 400 }, frame, band, layout)).toBeNull()
    expect(seatAt({ x: 50, y: 600 }, frame, band, { ...layout, p1OnRight: true })).toBe(2)
  })

  it('gives nobody a press face to face before the band has been measured', () => {
    expect(seatAt({ x: 200, y: 100 }, frame, null, { faceToFace: true, people: 2, p1OnRight: false })).toBeNull()
  })
})
