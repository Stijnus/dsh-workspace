/**
 * Conformance tests: the provider against a real `.claude/` tree on disk.
 *
 * Fixtures are built in a temp directory per test; nothing outside the temp
 * directory is touched, and the plugin never writes to the fixture.
 */

import assert from 'node:assert/strict'
import { chmod, mkdtemp, mkdir, rm, symlink, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { ClaudeSkillProvider } from '../src/provider.js'

/** @param {string} dir @param {string} name @param {string} body */
async function writeSkill(dir, name, body) {
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'SKILL.md'), body)
}

/**
 * Build a project + user Claude tree.
 * @param {import('node:test').TestContext} t
 */
async function makeFixture(t) {
  const base = await mkdtemp(join(tmpdir(), 'ccsk-provider-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const repo = join(base, 'repo')
  const home = join(base, 'home')
  const projectSkills = join(repo, '.claude/skills')
  const userSkills = join(home, 'skills')

  await mkdir(join(repo, '.git'), { recursive: true })
  await writeSkill(join(projectSkills, 'pdf'), 'pdf', `---
name: pdf-project
description: Project-level PDF handling.
---
project body
`)
  await writeFile(join(projectSkills, 'notes.md'), `---
name: notes
description: Flat project skill.
---
flat body
`)
  await mkdir(join(projectSkills, 'empty'), { recursive: true })
  await writeSkill(join(projectSkills, 'bad'), 'bad', `---
name: bad
---
no description here
`)
  await writeFile(join(projectSkills, 'README.txt'), 'not a skill')

  await writeSkill(join(userSkills, 'pdf'), 'pdf', `---
name: pdf-project
description: User-level PDF handling, same name as the project skill.
---
user body
`)
  await writeSkill(join(userSkills, 'user-skill'), 'user-skill', `---
name: user-skill
description: Only in the user root.
---
user body
`)
  await writeSkill(join(userSkills, 'inferred'), 'inferred', `---
description: Name omitted on purpose; derived from the folder.
---
inferred body
`)
  return { base, repo, home, projectSkills, userSkills }
}

/** @param {Partial<import('../src/provider.js').ClaudeSkillsConfig>} overrides */
function providerFor(home, overrides = {}) {
  return new ClaudeSkillProvider(undefined, undefined, { claudeHome: home, ...overrides })
}

test('list discovers project and user roots with per-root source and rank', async (t) => {
  const { repo, home } = await makeFixture(t)
  const provider = providerFor(home)
  const listed = await provider.list({ cwd: repo })
  assert.ok(Array.isArray(listed), 'complete discovery is an array shorthand')
  const byName = (name) => listed.filter(candidate => candidate.name === name)
  assert.equal(byName('notes').length, 1, 'flat .md entries are skills')
  assert.equal(byName('notes')[0].source, 'project-claude')
  assert.equal(byName('notes')[0].rank, 900)
  assert.equal(byName('user-skill').length, 1)
  assert.equal(byName('user-skill')[0].source, 'user-claude')
  assert.equal(byName('user-skill')[0].rank, 950)
  // same name from both roots: both candidates survive, rank decides later
  assert.deepEqual(byName('pdf-project').map(candidate => candidate.rank), [900, 950])
  assert.equal(byName('pdf-project')[0].provider, 'claude-code')
  assert.equal(byName('bad').length, 0, 'missing description is skipped')
  assert.equal(byName('empty').length, 0, 'directory without SKILL.md is skipped')
})

test('candidate names are inferred from the folder when frontmatter omits name', async (t) => {
  const { repo, home } = await makeFixture(t)
  const listed = await providerFor(home).list({ cwd: repo })
  const inferred = listed.find(candidate => candidate.name === 'inferred' && candidate.rank === 950)
  assert.ok(inferred, 'user skill named after its folder')
  assert.equal(inferred.path, join(home, 'skills/inferred/SKILL.md'))
})

test('get returns the full definition with body and resource base', async (t) => {
  const { repo, home } = await makeFixture(t)
  const provider = providerFor(home)
  const listed = await provider.list({ cwd: repo })
  const candidate = listed.find(entry => entry.name === 'notes')
  const definition = await provider.get(candidate, { cwd: repo })
  assert.equal(definition.name, 'notes')
  assert.equal(definition.content, 'flat body')
  assert.equal(definition.provider, 'claude-code')
  assert.equal(definition.source, 'project-claude')
  assert.deepEqual(definition.resourceBase, { kind: 'directory', path: join(repo, '.claude/skills') })
  assert.deepEqual(definition.invocation, { modelInvocable: true, userInvocable: true })
})

test('get returns undefined when the file disappeared after listing', async (t) => {
  const { repo, home } = await makeFixture(t)
  const provider = providerFor(home)
  const candidate = (await provider.list({ cwd: repo })).find(entry => entry.name === 'notes')
  await unlink(candidate.path)
  assert.equal(await provider.get(candidate, { cwd: repo }), undefined)
})

test('missing roots yield an empty complete catalog, not an error', async (t) => {
  const base = await mkdtemp(join(tmpdir(), 'ccsk-provider-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const listed = await new ClaudeSkillProvider(undefined, undefined, { claudeHome: join(base, 'nope') })
    .list({ cwd: join(base, 'also-nope') })
  assert.deepEqual(listed, [])
})

test('an unreadable root degrades to an incomplete observation', async (t) => {
  if (typeof process.getuid === 'function' && process.getuid() === 0) {
    t.skip('running as root: permission bits are not enforced')
    return
  }
  const { repo, home, userSkills } = await makeFixture(t)
  await chmod(userSkills, 0o000)
  try {
    const listed = await providerFor(home).list({ cwd: repo })
    assert.equal(Array.isArray(listed), false, 'incomplete discovery is the observation shape')
    assert.equal(listed.complete, false)
    assert.ok(listed.candidates.some(candidate => candidate.source === 'project-claude'), 'readable roots still contribute')
  } finally {
    // Restore before after-hooks remove the tree; rm cannot descend an 000 dir.
    await chmod(userSkills, 0o755)
  }
})

test('aborting before discovery rejects instead of returning a partial catalog', async (t) => {
  const { repo, home } = await makeFixture(t)
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(
    () => providerFor(home).list({ cwd: repo, signal: controller.signal }),
    /abort/i,
  )
})

test('symlinked bundles are followed by default and can be disabled', async (t) => {
  const { base, repo, home } = await makeFixture(t)
  const outside = join(base, 'outside-skills')
  await writeSkill(join(outside, 'linked'), 'linked', `---
description: Lives outside the .claude tree via a symlink.
---
linked body
`)
  await symlink(join(outside, 'linked'), join(repo, '.claude/skills', 'linked'), 'dir')

  const followed = await providerFor(home).list({ cwd: repo })
  assert.ok(followed.some(candidate => candidate.name === 'linked'))

  const ignored = await providerFor(home, { followSymlinks: false }).list({ cwd: repo })
  assert.ok(!ignored.some(candidate => candidate.name === 'linked'))
})
