/**
 * Duplicate resolution, mirroring `docs/subsystems/skills.md`:
 *
 * Within one layer, duplicate names resolve by **rank**, then **provider
 * registration order**, then **local order**; summaries sort by name.
 *
 * This module is intentionally small and pure: it is the executable form of
 * that rule, so the conformance tests can assert precedence without booting a
 * Cordis host. The real registry remains authoritative at runtime.
 *
 * @module dsh-claude-skills/merge
 */

/**
 * @typedef {object} RankedCandidate
 * @property {string} name
 * @property {number} rank
 * @property {string} provider
 * @property {readonly SkillCandidate[]} [all]
 */

/**
 * Sort candidates into registry order and keep the first per name.
 * @param {Array<{ name: string, rank: number, provider: string }>} candidates
 * @param {string[]} [providerOrder] provider registration order; unknown
 *   providers sort after known ones in first-seen order
 * @returns {Array<{ name: string, rank: number, provider: string }>} winners,
 *   sorted by name like the registry's summary list
 */
export function selectWinners(candidates, providerOrder = []) {
  const order = new Map(providerOrder.map((provider, index) => [provider, index]))
  const firstSeen = new Map()
  const ranked = candidates.map((candidate, localIndex) => {
    if (!firstSeen.has(candidate.provider)) firstSeen.set(candidate.provider, firstSeen.size)
    return {
      candidate,
      rank: candidate.rank,
      providerOrder: order.get(candidate.provider) ?? providerOrder.length + firstSeen.get(candidate.provider),
      localIndex,
    }
  })
  ranked.sort((a, b) => a.rank - b.rank || a.providerOrder - b.providerOrder || a.localIndex - b.localIndex)
  const winners = new Map()
  for (const entry of ranked) {
    if (!winners.has(entry.candidate.name)) winners.set(entry.candidate.name, entry.candidate)
  }
  return [...winners.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Convenience wrapper for the common two-root case.
 * @param {Array<{ name: string, rank: number, provider: string }>} candidates
 * @returns {Array<{ name: string, rank: number, provider: string }>}
 */
export function resolvePrecedence(candidates) {
  return selectWinners(candidates)
}
