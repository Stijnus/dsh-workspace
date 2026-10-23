/**
 * Conformance tests: plugin entry contract and config validation.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import plugin, { apply, ClaudeSkillProvider, inject, normalizeConfig } from '../src/index.js'

/** @param {Record<string, unknown>} [config] */
function fakeContext() {
  /** @type {((control: unknown) => unknown) | undefined} */
  let factory
  const infos = []
  const ctx = {
    skills: {
      /** @param {(control: unknown) => unknown} create */
      registerProvider(create) {
        factory = create
        return () => {}
      },
    },
    logger: {
      info(message) { infos.push(message) },
      warn() {},
    },
  }
  return { ctx, infos, factory: () => factory }
}

test('apply registers exactly one provider synchronously', () => {
  const { ctx, factory } = fakeContext()
  apply(ctx, { claudeHome: '/tmp/nonexistent-claude' })
  const create = factory()
  assert.equal(typeof create, 'function', 'registerProvider must be called during apply')
  const provider = create({ signal: new AbortController().signal, invalidate() {} })
  assert.ok(provider instanceof ClaudeSkillProvider)
  assert.equal(provider.name, 'claude-code')
})

test('apply honours providerName and logs one informational line', () => {
  const { ctx, infos, factory } = fakeContext()
  apply(ctx, { providerName: 'cc-skills', claudeHome: '/tmp/nonexistent-claude', includeProject: false })
  const provider = factory()({ signal: new AbortController().signal, invalidate() {} })
  assert.equal(provider.name, 'cc-skills')
  assert.equal(infos.length, 1)
  assert.match(infos[0], /cc-skills/)
  assert.match(infos[0], /read-only/)
})

test('declares the skills service dependency Cordis requires at mount', () => {
  // Regression: without `inject`, Cordis throws
  // 'cannot get property "skills" without inject' and the plugin never mounts.
  assert.deepEqual(inject, ['skills'])
  assert.deepEqual(plugin.inject, ['skills'])
})

test('default export exposes apply (Cordis plugin shape)', () => {
  assert.equal(typeof plugin.apply, 'function')
  assert.equal(plugin.apply, apply)
})

test('apply fails loudly when the skill service is absent', () => {
  assert.throws(() => apply({}, {}), /ctx.skills is unavailable/)
})

test('normalizeConfig applies documented defaults', () => {
  const config = normalizeConfig({ claudeHome: '/tmp/c' })
  assert.equal(config.providerName, 'claude-code')
  assert.equal(config.includeProject, true)
  assert.equal(config.includeUser, true)
  assert.equal(config.projectClaudeRank, 900)
  assert.equal(config.userClaudeRank, 950)
  assert.equal(config.followSymlinks, true)
  assert.equal(config.watch, true)
  assert.equal(config.watchDebounceMs, 150)
})

test('normalizeConfig rejects malformed config loudly', () => {
  assert.throws(() => normalizeConfig({ providerName: '' }), /providerName/)
  assert.throws(() => normalizeConfig({ includeUser: 'yes' }), /includeUser/)
  assert.throws(() => normalizeConfig({ projectClaudeRank: -1 }), /projectClaudeRank/)
  assert.throws(() => normalizeConfig({ userClaudeRank: Number.NaN }), /userClaudeRank/)
})
