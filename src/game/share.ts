// share.ts — the short message people send to friends after solving the daily puzzle.
//
//   Counterweight #14 ⚖️ Saturday
//   🟩🟩🟩🟩🟩🟩🟩🟨🟨
//   ⏱ 1:42 · 💡 0 hints
//   🔥 3-day streak
//   https://kcyogesh7007.github.io/counterweight/
//
// The squares are your moves: one 🟩 for each hook you filled, then one 🟨 for
// each time you took a weight down or swapped it. All green = a perfect solve.
// The weekday says how hard it was (Monday easiest, Sunday hardest).
//
// It never gives away the answer. The streak line only appears from 2 days up.

import { formatTime } from './moves.ts'
import { PRACTICE_INFO, type PracticeDifficulty } from './practice.ts'

export const GAME_URL = 'https://kcyogesh7007.github.io/counterweight/'

/** More yellow squares than this are shortened to "+N", so the message stays one line. */
const MAX_YELLOW = 10

type ShareInfo = { day: number; weekday: string; hooks: number; rehangs: number; elapsed: number; hints: number; streak: number }

export function shareText({ day, weekday, hooks, rehangs, elapsed, hints, streak }: ShareInfo): string {
  const yellow = '🟨'.repeat(Math.min(rehangs, MAX_YELLOW)) + (rehangs > MAX_YELLOW ? ` +${rehangs - MAX_YELLOW}` : '')
  const lines = [
    `Counterweight #${day} ⚖️ ${weekday}`,
    '🟩'.repeat(hooks) + yellow,
    `⏱ ${formatTime(elapsed)} · 💡 ${hints} ${hints === 1 ? 'hint' : 'hints'}`,
  ]
  if (streak >= 2) lines.push(`🔥 ${streak}-day streak`)
  lines.push(GAME_URL)
  return lines.join('\n')
}

// ---------- "Challenge a friend" links (Practice puzzles) ----------
//
// A Practice puzzle is made from a difficulty and a seed number, so a link only
// needs those two (plus your time, in seconds) for a friend to get EXACTLY the
// same puzzle:   …/counterweight/?challenge=hard-123456&time=102

export type Challenge = { difficulty: PracticeDifficulty; seed: number; seconds?: number }

export function challengeLink({ difficulty, seed, seconds }: Challenge): string {
  return `${GAME_URL}?challenge=${difficulty}-${seed}${seconds !== undefined ? `&time=${seconds}` : ''}`
}

/** The message sent with the link. */
export function challengeText(challenge: Challenge & { seconds: number }): string {
  const name = PRACTICE_INFO[challenge.difficulty].name
  return `Can you beat me? I solved this Counterweight puzzle (${name}) in ${formatTime(challenge.seconds * 1000)} ⚖️\n${challengeLink(challenge)}`
}

/** Reads a challenge from the web address's "?…" part, or null if there isn't a valid one. */
export function parseChallenge(search: string): Challenge | null {
  const params = new URLSearchParams(search)
  const match = /^(easy|medium|hard)-(\d{1,10})$/.exec(params.get('challenge') ?? '')
  if (!match) return null
  const seed = Number(match[2])
  if (seed >= 2 ** 31) return null
  const time = params.get('time')
  const seconds = time !== null && /^\d{1,5}$/.test(time) && Number(time) > 0 ? Number(time) : undefined
  return { difficulty: match[1] as PracticeDifficulty, seed, seconds }
}
