// logic.ts — can a puzzle be solved by LOGIC ALONE, without guessing?
//
// findSolutions (generator.ts) proves a puzzle has exactly one answer, but it
// gets there by trying everything. A person can't do that, so this file
// solves puzzles the way a person would: by crossing out what's impossible.
//
// For every hook it keeps a list of weights that could still go there, and for
// every bar the list of totals that could still hang from it (and, for a "?"
// arm, the lengths it could still have). Then it repeats these deductions
// until nothing changes:
//
//   1. Balance: a bar's two sides must balance (weight × notches equal), and
//      its total is the sum of both sides. Any value with no partner that
//      balances it is crossed out.
//   2. Different weights: a hook whose weight is known takes that weight away
//      from every other hook.
//   3. Smallest/largest sums: 3 hooks need 3 different weights, so they can't
//      add up to just anything (three different weights from 1–7 are at least 6).
//   4. Every weight used (only when there are no spare weights): a weight
//      that fits on just one hook must go there.
//
// The result says how much thinking a puzzle needs:
//   'deduction'  the rules above solve it completely
//   'what-if'    it also needs "suppose this hook were 9… then a bar can't
//                balance, so it isn't 9", one step deep. Still logic, but harder.
//   'guess'      even that isn't enough: you'd have to guess and backtrack
//
// It never changes a puzzle. scripts/check-logic.ts uses it to report on
// every level and daily puzzle.

import { collectBars, collectHooks } from './balance.ts'
import type { Bar, MobileNode, Placement, Puzzle } from './types.ts'

export type LogicLevel = 'deduction' | 'what-if' | 'guess'

/** What could still be true: possible values for each node, and for each "?" arm. */
type Possible = {
  /** Hook: weights that could hang there. Bar: totals that could hang from it. */
  totals: Map<MobileNode, Set<number>>
  /** "?" arms only: lengths (in notches) it could still have. */
  arms: Map<Bar, Set<number>>
}

/** The longest a "?" arm can be (the same limit the puzzle checker uses). */
const MAX_HIDDEN_NOTCHES = 6

export function logicLevel(puzzle: Puzzle): LogicLevel {
  return solveByLogic(puzzle).level
}

export function solveByLogic(puzzle: Puzzle): { level: LogicLevel; placement: Placement | null } {
  const hooks = collectHooks(puzzle.root)
  const possible = startingPossibilities(puzzle)
  if (!deduce(puzzle, possible)) return { level: 'guess', placement: null } // can't happen for a fair puzzle
  if (isDone(hooks, possible)) return { level: 'deduction', placement: answer(hooks, possible) }

  // "What if?": try each remaining value on its own; if it leads to a
  // contradiction, cross it out for real. Repeat while that keeps helping.
  let progress = true
  while (progress && !isDone(hooks, possible)) {
    progress = false
    const choices: Set<number>[] = [...hooks.map((h) => possible.totals.get(h)!), ...possible.arms.values()]
    for (const values of choices) {
      if (values.size < 2) continue
      for (const value of [...values]) {
        if (!values.has(value)) continue // already crossed out meanwhile
        const test = copy(possible)
        const testValues = findSameSet(possible, test, values)
        testValues.clear()
        testValues.add(value)
        if (!deduce(puzzle, test)) {
          values.delete(value)
          progress = true
          if (!deduce(puzzle, possible)) return { level: 'guess', placement: null }
        }
      }
    }
  }
  return isDone(hooks, possible) ? { level: 'what-if', placement: answer(hooks, possible) } : { level: 'guess', placement: null }
}

// ---------- Setting up ----------

function startingPossibilities(puzzle: Puzzle): Possible {
  const totals = new Map<MobileNode, Set<number>>()
  const arms = new Map<Bar, Set<number>>()
  for (const hook of collectHooks(puzzle.root)) totals.set(hook, new Set(puzzle.weights))
  for (const bar of collectBars(puzzle.root)) {
    totals.set(bar, sumsOfDifferent(puzzle.weights, collectHooks(bar).length))
    if (bar.hidden) arms.set(bar, new Set(Array.from({ length: MAX_HIDDEN_NOTCHES }, (_, i) => i + 1)))
  }
  return { totals, arms }
}

/** Every total you can make by adding `count` DIFFERENT values from `values`. */
function sumsOfDifferent(values: Iterable<number>, count: number): Set<number> {
  // sums[k] = the totals possible using exactly k of the values seen so far
  const sums: Set<number>[] = Array.from({ length: count + 1 }, () => new Set<number>())
  sums[0].add(0)
  for (const value of new Set(values)) {
    for (let k = count; k >= 1; k--) {
      for (const s of sums[k - 1]) sums[k].add(s + value)
    }
  }
  return sums[count]
}

// ---------- The deductions ----------

/** Applies the deductions until nothing changes. Returns false on a contradiction. */
function deduce(puzzle: Puzzle, possible: Possible): boolean {
  const hooks = collectHooks(puzzle.root)
  const bars = collectBars(puzzle.root)
  const noSpares = puzzle.weights.length === hooks.length
  let changed = true
  while (changed) {
    changed = false
    // 1. Balance
    for (const bar of bars) {
      const result = balanceBar(bar, possible)
      if (result === 'contradiction') return false
      if (result === 'changed') changed = true
    }
    // 2. Different weights
    for (const hook of hooks) {
      const own = possible.totals.get(hook)!
      if (own.size !== 1) continue
      const [weight] = own
      for (const other of hooks) {
        if (other !== hook && possible.totals.get(other)!.delete(weight)) changed = true
      }
    }
    // 3. Smallest/largest sums
    for (const bar of bars) {
      const barHooks = collectHooks(bar)
      const reachable = sumsOfDifferent(barHooks.flatMap((h) => [...possible.totals.get(h)!]), barHooks.length)
      const totals = possible.totals.get(bar)!
      for (const t of [...totals]) {
        if (!reachable.has(t)) {
          totals.delete(t)
          changed = true
        }
      }
    }
    // 4. Every weight used
    if (noSpares) {
      for (const weight of puzzle.weights) {
        const places = hooks.filter((h) => possible.totals.get(h)!.has(weight))
        if (places.length === 0) return false
        const values = possible.totals.get(places[0])!
        if (places.length === 1 && values.size > 1) {
          values.clear()
          values.add(weight)
          changed = true
        }
      }
    }
    for (const values of [...possible.totals.values(), ...possible.arms.values()]) {
      if (values.size === 0) return false
    }
  }
  return true
}

/** Deduction 1 for one bar: keep only values that can take part in a balance. */
function balanceBar(bar: Bar, possible: Possible): 'same' | 'changed' | 'contradiction' {
  const leftValues = possible.totals.get(bar.left)!
  const rightValues = possible.totals.get(bar.right)!
  const barTotals = possible.totals.get(bar)!
  const leftArms = bar.hidden === 'left' ? possible.arms.get(bar)! : new Set([bar.leftNotches])
  const rightArms = bar.hidden === 'right' ? possible.arms.get(bar)! : new Set([bar.rightNotches])
  const bothHooks = bar.left.kind === 'hook' && bar.right.kind === 'hook'

  const keep = { left: new Set<number>(), right: new Set<number>(), total: new Set<number>(), leftArm: new Set<number>(), rightArm: new Set<number>() }
  for (const l of leftValues) {
    for (const r of rightValues) {
      if (!barTotals.has(l + r) || (bothHooks && l === r)) continue
      for (const la of leftArms) {
        for (const ra of rightArms) {
          if (l * la !== r * ra) continue
          keep.left.add(l)
          keep.right.add(r)
          keep.total.add(l + r)
          keep.leftArm.add(la)
          keep.rightArm.add(ra)
        }
      }
    }
  }
  let changed = false
  const pairs: [Set<number>, Set<number>][] = [
    [leftValues, keep.left],
    [rightValues, keep.right],
    [barTotals, keep.total],
    [leftArms, keep.leftArm],
    [rightArms, keep.rightArm],
  ]
  for (const [values, kept] of pairs) {
    for (const v of [...values]) {
      if (!kept.has(v)) {
        values.delete(v)
        changed = true
      }
    }
    if (values.size === 0) return 'contradiction'
  }
  return changed ? 'changed' : 'same'
}

// ---------- Small helpers ----------

function isDone(hooks: MobileNode[], possible: Possible): boolean {
  return hooks.every((h) => possible.totals.get(h)!.size === 1)
}

function answer(hooks: MobileNode[], possible: Possible): Placement {
  return Object.fromEntries(hooks.map((h) => [h.id, [...possible.totals.get(h)!][0]]))
}

function copy(possible: Possible): Possible {
  return {
    totals: new Map([...possible.totals].map(([node, values]) => [node, new Set(values)])),
    arms: new Map([...possible.arms].map(([bar, values]) => [bar, new Set(values)])),
  }
}

/** In a copy, the set that matches `values` in the original. */
function findSameSet(original: Possible, copied: Possible, values: Set<number>): Set<number> {
  for (const [node, set] of original.totals) if (set === values) return copied.totals.get(node)!
  for (const [bar, set] of original.arms) if (set === values) return copied.arms.get(bar)!
  throw new Error('set not found')
}
