/**
 * Conformance tests: the live-reload watcher.
 *
 * These exercise real `fs.watch` handles on real temp directories, because the
 * whole point is that a filesystem change reaches `control.invalidate()` — the
 * signal that makes a *running* session rebuild its catalog without a restart.
 */

import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { ClaudeSkillProvider } from '../src/provider.js'
import { RootWatcher } from '../src/watcher.js'

/** @param {() => boolean} predicate @param {number} [timeoutMs] */
async function waitFor(predicate, timeoutMs = 8000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return true
    await new Promise(resolve => setTimeout(resolve, 25))
  }
  return false
}

/**
 * Give `fs.watch` time to arm. Events raised between `ensure()` and the
 * platform actually installing the watch are legitimately missed, which made
 * this suite flaky (observed 1 run in 10 with no event at all).
 * @param {number} [ms]
 */
async function settle(ms = 150) {
  await new Promise(resolve => setTimeout(resolve, ms))
}

/** @param {string} root @param {string} name @param {string} body */
async function writeSkill(root, name, body) {
  await mkdir(join(root, name), { recursive: true })
  await writeFile(join(root, name, 'SKILL.md'), body)
}

test('watcher invalidates when a skill is added', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ccsk-watch-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'existing'), { recursive: true })

  let calls = 0
  const watcher = new RootWatcher({ onInvalidate: () => { calls++ }, debounceMs: 20 })
  t.after(() => watcher.dispose())
  watcher.ensure([root])
  await settle()

  await writeSkill(root, 'fresh-skill', '---\nname: fresh-skill\ndescription: Added while running.\n---\nbody\n')
  assert.equal(await waitFor(() => calls > 0), true, 'a new skill directory must trigger invalidation')
})

test('watcher invalidates when an existing SKILL.md body changes', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ccsk-watch-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await writeSkill(root, 'edit-me', '---\nname: edit-me\ndescription: one\n---\n')

  let calls = 0
  const watcher = new RootWatcher({ onInvalidate: () => { calls++ }, debounceMs: 20 })
  t.after(() => watcher.dispose())
  watcher.ensure([root])
  await settle()

  await writeFile(join(root, 'edit-me', 'SKILL.md'), '---\nname: edit-me\ndescription: two\n---\n')
  assert.equal(await waitFor(() => calls > 0), true, 'editing a skill body must trigger invalidation')
})

test('debounce coalesces a burst into one invalidation', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ccsk-watch-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'seed'), { recursive: true })

  let calls = 0
  const watcher = new RootWatcher({ onInvalidate: () => { calls++ }, debounceMs: 100 })
  t.after(() => watcher.dispose())
  watcher.ensure([root])
  await settle()

  // Six writes ~5 ms apart stay well inside one 100 ms debounce window.
  for (const n of [1, 2, 3, 4, 5, 6]) {
    await writeSkill(root, `burst-${n}`, `---\nname: burst-${n}\ndescription: x\n---\n`)
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  assert.equal(await waitFor(() => calls > 0), true, 'a burst must produce at least one invalidation')
  await new Promise(resolve => setTimeout(resolve, 300))
  assert.ok(calls <= 2, `expected a coalesced burst, saw ${calls} invalidations`)
})

test('ensure() ignores roots that do not exist yet and picks them up later', async (t) => {
  const base = await mkdtemp(join(tmpdir(), 'ccsk-watch-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const root = join(base, 'later')
  let calls = 0
  const watcher = new RootWatcher({ onInvalidate: () => { calls++ }, debounceMs: 20 })
  t.after(() => watcher.dispose())

  assert.doesNotThrow(() => watcher.ensure([root]), 'a missing root must not throw')
  await mkdir(root, { recursive: true })
  watcher.ensure([root])
  await settle()
  await writeSkill(root, 'arrived', '---\nname: arrived\ndescription: x\n---\n')
  assert.equal(await waitFor(() => calls > 0), true, 'a root watched on a later list() still reports changes')
})

test('dispose() stops invalidation', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ccsk-watch-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'seed'), { recursive: true })
  let calls = 0
  const watcher = new RootWatcher({ onInvalidate: () => { calls++ }, debounceMs: 20 })
  watcher.ensure([root])
  watcher.dispose()

  await writeSkill(root, 'after-dispose', '---\nname: after-dispose\ndescription: x\n---\n')
  await new Promise(resolve => setTimeout(resolve, 200))
  assert.equal(calls, 0, 'no invalidation after dispose')
})

test('provider wires the watcher to the registration control', async (t) => {
  const claudeHome = await mkdtemp(join(tmpdir(), 'ccsk-watch-'))
  t.after(() => rm(claudeHome, { recursive: true, force: true }))
  const userSkills = join(claudeHome, 'skills')
  await writeSkill(userSkills, 'first-skill', '---\nname: first-skill\ndescription: already there\n---\n')

  let invalidations = 0
  const controller = new AbortController()
  const control = { signal: controller.signal, invalidate: () => { invalidations++ } }
  const provider = new ClaudeSkillProvider(undefined, control, { claudeHome, includeProject: false })
  t.after(() => provider.dispose())

  const before = await provider.list({})
  assert.ok(before.some(candidate => candidate.name === 'first-skill'))
  await settle()

  await writeSkill(userSkills, 'second-skill', '---\nname: second-skill\ndescription: added live\n---\n')
  assert.equal(await waitFor(() => invalidations > 0), true, 'provider must invalidate the registry on change')

  const after = await provider.list({})
  assert.ok(after.some(candidate => candidate.name === 'second-skill'), 'a re-list sees the new skill')
})

test('registration abort disposes the watcher (no further invalidations)', async (t) => {
  const claudeHome = await mkdtemp(join(tmpdir(), 'ccsk-watch-'))
  t.after(() => rm(claudeHome, { recursive: true, force: true }))
  await mkdir(join(claudeHome, 'skills'), { recursive: true })
  let invalidations = 0
  const controller = new AbortController()
  const provider = new ClaudeSkillProvider(undefined, { signal: controller.signal, invalidate: () => { invalidations++ } }, { claudeHome })
  await provider.list({})
  controller.abort()

  await writeSkill(join(claudeHome, 'skills'), 'too-late', '---\nname: too-late\ndescription: x\n---\n')
  await new Promise(resolve => setTimeout(resolve, 200))
  assert.equal(invalidations, 0)
})

test('watch can be disabled and the debounce is validated', async () => {
  const base = await mkdtemp(join(tmpdir(), 'ccsk-watch-'))
  try {
    const provider = new ClaudeSkillProvider(undefined, undefined, { claudeHome: base, watch: false })
    assert.equal(provider.watcher, undefined)
    assert.throws(() => new ClaudeSkillProvider(undefined, undefined, { watchDebounceMs: -1 }), /watchDebounceMs/)
    assert.throws(() => new ClaudeSkillProvider(undefined, undefined, { watch: 'yes' }), /watch must be a boolean/)
  } finally {
    await rm(base, { recursive: true, force: true })
  }
})
