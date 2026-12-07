import { describe, expect, it } from 'vitest'
import levels from '../data/levels.json'
import { logicLevel, solveByLogic } from './logic.ts'
import type { Bar, MobileNode, Puzzle } from './types.ts'

const hook = (id: string): MobileNode => ({ kind: 'hook', id })
const bar = (id: string, leftNotches: number, rightNotches: number, left: MobileNode, right: MobileNode, hidden?: 'left' | 'right'): Bar =>
  ({ kind: 'bar', id, leftNotches, rightNotches, left, right, ...(hidden ? { hidden } : {}) })
const puzzle = (root: Bar, weights: number[], solution: Record<string, number>): Puzzle => ({ id: 't', title: 't', root, weights, solution })

describe('solveByLogic', () => {
  it('solves a simple puzzle by deduction, with the right answer', () => {
    // 2 notches × 1 = 1 notch × 2
    const p = puzzle(bar('TOP', 2, 1, hook('a'), hook('b')), [1, 2], { a: 1, b: 2 })
    expect(solveByLogic(p)).toEqual({ level: 'deduction', placement: { a: 1, b: 2 } })
  })

  it('works out a "?" arm', () => {
    // 1 notch on the left, "?" on the right. 3 can't go left (3 = 6 × ? has no
    // whole answer), so the 6 goes left, the 3 right, and ? = 2.
    const p = puzzle(bar('TOP', 1, 1, hook('a'), hook('b'), 'right'), [3, 6], { a: 6, b: 3 })
    expect(solveByLogic(p)).toEqual({ level: 'deduction', placement: { a: 6, b: 3 } })
  })

  it('says "guess" when a puzzle has two answers (logic can never pick one)', () => {
    // 2 notches vs 1, one spare weight: 1 & 2 balance, and so do 2 & 4
    const p = puzzle(bar('TOP', 2, 1, hook('a'), hook('b')), [1, 2, 4], { a: 1, b: 2 })
    expect(logicLevel(p)).toBe('guess')
  })

  it('says "guess" when a "?" arm leaves two answers', () => {
    // 2 notches vs "?": 1 & 2 balance with ? = 1, and 2 & 1 balance with ? = 4
    const p = puzzle(bar('TOP', 2, 1, hook('a'), hook('b'), 'right'), [1, 2], { a: 1, b: 2 })
    expect(logicLevel(p)).toBe('guess')
  })

  it('every level in the game can be solved by logic alone', () => {
    for (const level of levels as Puzzle[]) {
      const { level: how, placement } = solveByLogic(level)
      expect(how, level.title).not.toBe('guess')
      expect(placement, level.title).toEqual(level.solution)
    }
  })
})
