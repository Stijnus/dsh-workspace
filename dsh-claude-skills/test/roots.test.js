/**
 * Conformance tests: Claude Code root discovery.
 */

import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import {
  claudeRoots,
  findProjectRoot,
  PROJECT_CLAUDE_RANK,
  resolveClaudeHome,
  USER_CLAUDE_RANK,
} from '../src/roots.js'

/** @param {string} parent @param {...string} segments */
async function touchDir(parent, ...segments) {
  const dir = join(parent, ...segments)
  await mkdir(dir, { recursive: true })
  return dir
}

test('findProjectRoot walks to the nearest ancestor with a .git directory', async (t) => {
  const base = await mkdtemp(join(tmpdir(), 'ccsk-roots-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const repo = await touchDir(base, 'repo')
  await touchDir(repo, '.git')
  const deep = await touchDir(repo, 'packages', 'app', 'src')
  assert.equal(await findProjectRoot(deep), repo)
  assert.equal(await findProjectRoot(repo), repo)
})

test('findProjectRoot accepts .git as a file (worktree)', async (t) => {
  const base = await mkdtemp(join(tmpdir(), 'ccsk-roots-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const worktree = await touchDir(base, 'worktree')
  await writeFile(join(worktree, '.git'), 'gitdir: /elsewhere/.git/worktrees/x\n')
  const nested = await touchDir(worktree, 'src')
  assert.equal(await findProjectRoot(nested), worktree)
})

test('findProjectRoot returns undefined when no .git exists', async (t) => {
  const base = await mkdtemp(join(tmpdir(), 'ccsk-roots-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const plain = await touchDir(base, 'plain', 'nested')
  assert.equal(await findProjectRoot(plain), undefined)
})

test('claudeRoots: project first, user second, with fallback ranks', async (t) => {
  const base = await mkdtemp(join(tmpdir(), 'ccsk-roots-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const repo = await touchDir(base, 'repo')
  await touchDir(repo, '.git')
  const claudeHome = await touchDir(base, 'home-claude')

  const roots = await claudeRoots({
    cwd: join(repo, 'src'),
    claudeHome,
    includeProject: true,
    includeUser: true,
    projectClaudeRank: PROJECT_CLAUDE_RANK,
    userClaudeRank: USER_CLAUDE_RANK,
  })
  assert.deepEqual(roots.map(root => root.source), ['project-claude', 'user-claude'])
  assert.equal(roots[0].path, join(repo, '.claude/skills'))
  assert.equal(roots[0].rank, 900)
  assert.equal(roots[0].projectRoot, repo)
  assert.equal(roots[1].path, join(claudeHome, 'skills'))
  assert.equal(roots[1].rank, 950)
})

test('claudeRoots: flags drop roots independently', async (t) => {
  const base = await mkdtemp(join(tmpdir(), 'ccsk-roots-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const repo = await touchDir(base, 'repo')
  await touchDir(repo, '.git')
  const claudeHome = await touchDir(base, 'home-claude')
  const common = { cwd: repo, claudeHome, projectClaudeRank: 900, userClaudeRank: 950 }

  const userOnly = await claudeRoots({ ...common, includeProject: false, includeUser: true })
  assert.deepEqual(userOnly.map(root => root.source), ['user-claude'])

  const projectOnly = await claudeRoots({ ...common, includeProject: true, includeUser: false })
  assert.deepEqual(projectOnly.map(root => root.source), ['project-claude'])

  const noCwd = await claudeRoots({ ...common, cwd: undefined, includeProject: true, includeUser: true })
  assert.deepEqual(noCwd.map(root => root.source), ['user-claude'], 'project root needs a cwd')
})

test('our ranks lose to every native DSH root (100–600) on purpose', () => {
  assert.ok(PROJECT_CLAUDE_RANK > 600)
  assert.ok(USER_CLAUDE_RANK > PROJECT_CLAUDE_RANK)
})

test('resolveClaudeHome honours CLAUDE_CONFIG_DIR', () => {
  assert.equal(resolveClaudeHome({ CLAUDE_CONFIG_DIR: '/custom/claude' }), '/custom/claude')
  assert.match(resolveClaudeHome({}), /\.claude$/)
  assert.match(resolveClaudeHome({ CLAUDE_CONFIG_DIR: '   ' }), /\.claude$/)
})
