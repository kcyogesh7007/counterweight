// check-logic.ts — a developer tool, NOT part of the game.
//
// Run it with:   npm run check-logic
//
// For every level and daily puzzle it asks src/game/logic.ts: can this be
// solved by logic alone, or do you have to guess? It prints a summary per
// level group, and lists the puzzles that need guessing.
//
// It only REPORTS. It never changes a puzzle.

import { readFileSync } from 'node:fs'
import { solveByLogic, type LogicLevel } from '../src/game/logic.ts'
import { sectionOf } from '../src/game/levels.ts'
import type { Puzzle } from '../src/game/types.ts'

const GROUP_NAMES: Record<string, string> = { '3': '3 weights', '4': '4 weights', '5': '5 weights', '6': '6 weights', '7': '7 weights', '9+2': 'Master', '9+2?': 'Grandmaster' }

const read = (file: string) => JSON.parse(readFileSync(`src/data/${file}`, 'utf8')) as Puzzle[]
let problems = 0

function report(title: string, puzzles: Puzzle[], groupOf: (p: Puzzle) => string) {
  console.log(`\n${title}`)
  const groups = new Map<string, Record<LogicLevel, Puzzle[]>>()
  for (const puzzle of puzzles) {
    const { level, placement } = solveByLogic(puzzle)
    // Safety check: the logic answer must be the known answer
    if (placement && JSON.stringify(placement) !== JSON.stringify(Object.fromEntries(Object.keys(placement).map((k) => [k, puzzle.solution[k]])))) {
      console.log(`  PROBLEM: ${puzzle.title}: logic found a different answer!`)
      problems++
    }
    const key = groupOf(puzzle)
    if (!groups.has(key)) groups.set(key, { deduction: [], 'what-if': [], guess: [] })
    groups.get(key)![level].push(puzzle)
  }
  for (const [key, result] of groups) {
    const line = `  ${key.padEnd(12)} by logic: ${String(result.deduction.length).padStart(3)}   needs a "what if": ${String(result['what-if'].length).padStart(3)}   needs guessing: ${String(result.guess.length).padStart(3)}`
    console.log(line)
    if (result.guess.length) console.log(`               guessing: ${result.guess.map((p) => p.title.replace(/^\D+/, '')).join(', ')}`)
  }
}

report('LEVELS', read('levels.json'), (p) => GROUP_NAMES[sectionOf(p)] ?? sectionOf(p))
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
report('DAILY PUZZLES (by weekday)', read('daily.json'), (p) => weekdays[(Number(p.id.replace('day-', '')) - 1) % 7])

if (problems) process.exit(1)
