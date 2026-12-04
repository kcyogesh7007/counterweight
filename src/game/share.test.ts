import { describe, expect, it } from 'vitest'
import { challengeLink, challengeText, GAME_URL, parseChallenge, shareText } from './share.ts'

describe('shareText', () => {
  it('shows the number, time, hints, streak and link', () => {
    expect(shareText({ day: 14, elapsed: 102_000, hints: 0, streak: 3 })).toBe(
      `Counterweight #14 ⚖️\n⏱ 1:42 · 💡 0 hints\n🔥 3-day streak\n${GAME_URL}`,
    )
  })

  it('says "1 hint", and leaves out a streak of 1', () => {
    const text = shareText({ day: 2, elapsed: 5_000, hints: 1, streak: 1 })
    expect(text).toContain('💡 1 hint\n')
    expect(text).not.toContain('streak')
  })
})

describe('challenge links', () => {
  it('makes a link a friend can open, and reads it back', () => {
    const link = challengeLink({ difficulty: 'hard', seed: 123456, seconds: 102 })
    expect(link).toBe(`${GAME_URL}?challenge=hard-123456&time=102`)
    expect(parseChallenge(new URL(link).search)).toEqual({ difficulty: 'hard', seed: 123456, seconds: 102 })
  })

  it('the message has the difficulty, the time and the link', () => {
    expect(challengeText({ difficulty: 'medium', seed: 7, seconds: 65 })).toBe(
      `Can you beat me? I solved this Counterweight puzzle (Medium) in 1:05 ⚖️\n${GAME_URL}?challenge=medium-7&time=65`,
    )
  })

  it('ignores broken or made-up links', () => {
    expect(parseChallenge('')).toBeNull()
    expect(parseChallenge('?challenge=impossible-5')).toBeNull()
    expect(parseChallenge('?challenge=hard-abc')).toBeNull()
    expect(parseChallenge('?challenge=hard-99999999999')).toBeNull()
    expect(parseChallenge('?challenge=easy-5&time=oops')).toEqual({ difficulty: 'easy', seed: 5, seconds: undefined })
    expect(parseChallenge('?challenge=easy-5&time=0')).toEqual({ difficulty: 'easy', seed: 5, seconds: undefined })
  })
})
