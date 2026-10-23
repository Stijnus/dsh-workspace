/**
 * Claude Code skill roots and project-root discovery.
 *
 * Ranks are deliberately *below* every native DSH root (100–600 in
 * `@deepseek-ai/dsh-skill-filesystem`), so a skill that exists in both places
 * resolves to the DSH-native copy and the `.claude` copy only fills gaps.
 * Within this provider, project beats user (900 < 950).
 *
 * @module dsh-claude-skills/roots
 */

import { access, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

/** Project `.claude/skills` rank: loses to every native DSH root. */
export const PROJECT_CLAUDE_RANK = 900
/** User `~/.claude/skills` rank: loses to the project `.claude` root above. */
export const USER_CLAUDE_RANK = 950

/**
 * Resolve Claude Code's config directory the way the CLI does.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {string} absolute `~/.claude` unless `CLAUDE_CONFIG_DIR` overrides it
 */
export function resolveClaudeHome(env = process.env) {
  const override = env.CLAUDE_CONFIG_DIR
  if (typeof override === 'string' && override.trim() !== '') return resolve(override)
  return join(homedir(), '.claude')
}

/**
 * Walk from `start` to the filesystem root and return the nearest ancestor
 * containing `.git` (a directory in a normal clone, a file in a worktree).
 * @param {string} start absolute directory
 * @returns {Promise<string | undefined>} the git root, or undefined when none exists
 */
export async function findProjectRoot(start) {
  let current = resolve(start)
  while (true) {
    if (await gitMarkerExists(current)) return current
    const parent = dirname(current)
    if (parent === current) return undefined
    current = parent
  }
}

/** @param {string} dir */
async function gitMarkerExists(dir) {
  try {
    await stat(join(dir, '.git'))
    return true
  } catch {
    return false
  }
}

/**
 * @typedef {object} SkillRoot
 * @property {string} path absolute root directory
 * @property {string} source `SkillSource` bucket recorded on each candidate
 * @property {number} rank duplicate-resolution rank (lower wins)
 * @property {string} [projectRoot] git root this root belongs to
 */

/**
 * Build this provider's roots for one lookup.
 * @param {object} options
 * @param {string} [options.cwd] caller working directory; project roots need it
 * @param {string} options.claudeHome resolved Claude config directory
 * @param {boolean} options.includeProject
 * @param {boolean} options.includeUser
 * @param {number} options.projectClaudeRank
 * @param {number} options.userClaudeRank
 * @returns {Promise<SkillRoot[]>}
 */
export async function claudeRoots({
  cwd,
  claudeHome,
  includeProject,
  includeUser,
  projectClaudeRank,
  userClaudeRank,
}) {
  /** @type {SkillRoot[]} */
  const roots = []
  if (includeProject && typeof cwd === 'string' && cwd !== '') {
    const projectRoot = await findProjectRoot(resolve(cwd))
    if (projectRoot !== undefined) {
      roots.push({
        path: join(projectRoot, '.claude/skills'),
        source: 'project-claude',
        rank: projectClaudeRank,
        projectRoot,
      })
    }
  }
  if (includeUser) {
    roots.push({ path: join(claudeHome, 'skills'), source: 'user-claude', rank: userClaudeRank })
  }
  return roots
}

/**
 * Whether a path exists (used to skip bundle directories without `SKILL.md`).
 * @param {string} path
 * @returns {Promise<boolean>}
 */
export async function pathExists(path) {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}
