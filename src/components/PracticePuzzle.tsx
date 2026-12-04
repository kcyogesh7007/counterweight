// PracticePuzzle.tsx — one Practice puzzle, made from a difficulty + seed.
// After solving: your time and re-hangs, "Challenge a friend" (a link to this
// exact puzzle and your time), then "Next puzzle" (a fresh one at the same
// difficulty) or "Change difficulty" (back to the picker).
//
// Opened from a friend's challenge link, it also shows the friend's time, and
// after solving says who was faster.

import { useMemo } from 'react'
import { countEvent } from '../analytics.ts'
import { formatTime } from '../game/moves.ts'
import { makePracticePuzzle, type PracticeDifficulty } from '../game/practice.ts'
import { challengeText } from '../game/share.ts'
import { addPracticeSolve } from '../storage.ts'
import { GameScreen } from './GameScreen.tsx'
import { ShareButton } from './ShareButton.tsx'

type Props = {
  difficulty: PracticeDifficulty
  seed: number
  /** From a friend's challenge link: their time, in seconds. */
  friendSeconds?: number
  onNext: () => void
  onChangeDifficulty: () => void
}

export function PracticePuzzle({ difficulty, seed, friendSeconds, onNext, onChangeDifficulty }: Props) {
  // Making a puzzle takes a few milliseconds; only do it when the seed changes.
  const puzzle = useMemo(() => makePracticePuzzle(difficulty, seed), [difficulty, seed])

  return (
    <GameScreen
      key={puzzle.id}
      puzzle={puzzle}
      subtitle={
        <p className="difficulty">
          {puzzle.weights.length} weights
          {friendSeconds !== undefined && ` · Friend's time ${formatTime(friendSeconds * 1000)}`}
        </p>
      }
      isTutorial={false}
      onSolved={() => {
        addPracticeSolve(difficulty)
        countEvent('practice-solved')
      }}
      winButtonLabel="Next puzzle"
      onWinButton={onNext}
      winExtra={(result) => {
        const seconds = Math.max(1, Math.floor(result.elapsed / 1000))
        return (
          <>
            {friendSeconds !== undefined && <p className="win-subtitle">{versusFriend(seconds, friendSeconds)}</p>}
            <ShareButton
              label="Challenge a friend"
              event="challenge-shared"
              text={challengeText({ difficulty, seed, seconds })}
            />
            <div className="win-links">
              <button type="button" className="link-button" onClick={onChangeDifficulty}>
                Change difficulty
              </button>
            </div>
          </>
        )
      }}
    />
  )
}

/** Who was faster: you or the friend who sent the challenge? */
function versusFriend(yours: number, friends: number): string {
  if (yours < friends) return `You beat your friend's time (${formatTime(friends * 1000)})! 🎉`
  if (yours === friends) return `Exactly your friend's time (${formatTime(friends * 1000)})!`
  return `Your friend was faster: ${formatTime(friends * 1000)}.`
}
