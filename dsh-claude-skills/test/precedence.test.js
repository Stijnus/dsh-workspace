/**
 * Conformance tests: duplicate resolution.
 *
 * Encodes `docs/subsystems/skills.md`: within a layer, duplicates resolve by
 * rank, then provider registration order, then local order; output is sorted
 * by name. If the registry ever changes that rule, these tests fail loudly.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { selectWinners } from '../src/merge.js'

/** @param {string} name @param {number} rank @param {string} provider @param {string} [marker] */
function candidate(name, rank, provider, marker) {
  return { name, rank, provider, marker }
}

test('lower rank wins a duplicate, regardless of input order', () => {
  const winners = selectWinners([
    candidate('pdf', 950, 'claude-code', 'user'),
    candidate('pdf', 900, 'claude-code', 'project'),
  ])
  assert.equal(winners.length, 1)
  assert.equal(winners[0].marker, 'project')
})

test('native DSH roots outrank the Claude roots', () => {
  const winners = selectWinners([
    candidate('review', 900, 'claude-code', 'claude'),
    candidate('review', 100, 'filesystem', 'dsh-project'),
    candidate('review', 400, 'filesystem', 'dsh-user'),
  ])
  assert.equal(winners[0].marker, 'dsh-project')
})

test('rank ties break by provider registration order', () => {
  const winners = selectWinners(
    [candidate('lint', 900, 'second', 'second'), candidate('lint', 900, 'first', 'first')],
    ['first', 'second'],
  )
  assert.equal(winners[0].marker, 'first')
})

test('rank and provider ties break by local order (first wins)', () => {
  const winners = selectWinners([
    candidate('dup', 900, 'p', 'bundle'),
    candidate('dup', 900, 'p', 'flat'),
  ])
  assert.equal(winners[0].marker, 'bundle')
})

test('distinct names all survive and sort by name', () => {
  const winners = selectWinners([
    candidate('zebra', 900, 'claude-code'),
    candidate('alpha', 950, 'claude-code'),
    candidate('mid', 100, 'filesystem'),
  ])
  assert.deepEqual(winners.map(winner => winner.name), ['alpha', 'mid', 'zebra'])
})

test('empty input is not an error', () => {
  assert.deepEqual(selectWinners([]), [])
})
