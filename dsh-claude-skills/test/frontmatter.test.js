/**
 * Conformance tests: frontmatter parsing + Claude Code → DSH mapping.
 *
 * These encode the rules the shipped provider follows
 * (`@deepseek-ai/dsh-skill-filesystem@0.2.1-rc.2`) *plus* the deliberate Claude
 * Code leniency this plugin adds, so the two are never confused.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import {
  FrontmatterError,
  frontmatterBoolean,
  isKebabCase,
  parseFrontmatter,
  parseYamlSubset,
  toParsedSkill,
} from '../src/frontmatter.js'

const VALID = `---
name: my-skill
description: Does one thing well.
---

# Body

Instructions here.
`

test('parses a valid skill file and keeps the body', () => {
  const parsed = parseFrontmatter(VALID)
  assert.ok(parsed)
  assert.equal(parsed.data.name, 'my-skill')
  assert.equal(parsed.data.description, 'Does one thing well.')
  assert.equal(parsed.body.trim(), '# Body\n\nInstructions here.')
})

test('rejects a file with no frontmatter block', () => {
  assert.equal(parseFrontmatter('# just markdown\n'), undefined)
  assert.equal(parseFrontmatter('---\nname: x\n'), undefined, 'unterminated block is ignored')
})

test('handles BOM and CRLF', () => {
  const raw = '\uFEFF---\r\nname: crlf-skill\r\ndescription: windows line endings\r\n---\r\nbody\r\n'
  const parsed = parseFrontmatter(raw)
  assert.ok(parsed)
  assert.equal(parsed.data.name, 'crlf-skill')
  assert.equal(parsed.body.trim(), 'body')
})

test('parses quoted values containing colons and hashes', () => {
  const data = parseYamlSubset(`description: "Use when: foo # not a comment"\nother: 'it''s fine'\n`)
  assert.equal(data.description, 'Use when: foo # not a comment')
  assert.equal(data.other, "it's fine")
})

test('strips unquoted trailing comments', () => {
  const data = parseYamlSubset('name: skill-a # why\n')
  assert.equal(data.name, 'skill-a')
})

test('parses scalars: booleans, numbers, null', () => {
  const data = parseYamlSubset('a: true\nb: false\nc: 42\nd: null\ne: ~\nf: 1.5\n')
  assert.deepEqual(data, { a: true, b: false, c: 42, d: null, e: null, f: 1.5 })
})

test('parses literal and folded block scalars', () => {
  const literal = parseYamlSubset('description: |\n  line one\n  line two\n')
  assert.equal(literal.description, 'line one\nline two')
  const folded = parseYamlSubset('description: >-\n  one\n  two\n')
  assert.equal(folded.description, 'one two')
})

test('parses inline arrays', () => {
  const data = parseYamlSubset('allowed-tools: [Read, Grep, "Bash(npm run test:*)"]\n')
  assert.deepEqual(data['allowed-tools'], ['Read', 'Grep', 'Bash(npm run test:*)'])
})

test('parses one nested mapping level (metadata)', () => {
  const data = parseYamlSubset('metadata:\n  author: someone\n  version: 2\n')
  assert.deepEqual(data.metadata, { author: 'someone', version: 2 })
})

test('rejects tabs for indentation and unsupported syntax', () => {
  assert.throws(() => parseYamlSubset('\tname: x\n'), FrontmatterError)
  assert.throws(() => parseYamlSubset('- just\n- a list\n'), FrontmatterError)
})

test('kebab-case identity rule matches the registry regex', () => {
  for (const name of ['a', 'my-skill', 'skill-2', 'a1-b2']) assert.equal(isKebabCase(name), true, name)
  for (const name of ['My-Skill', 'my_skill', 'my skill', '-leading', 'trailing-', '']) {
    assert.equal(isKebabCase(name), false, name)
  }
})

test('boolean fields accept the registry coercion rules and reject garbage', () => {
  const data = parseYamlSubset('a: yes\nb: "on"\nc: 1\nd: no\ne: "0"\nf: false\n')
  assert.equal(frontmatterBoolean(data, 'a'), true)
  assert.equal(frontmatterBoolean(data, 'b'), true)
  assert.equal(frontmatterBoolean(data, 'c'), true)
  assert.equal(frontmatterBoolean(data, 'd'), false)
  assert.equal(frontmatterBoolean(data, 'e'), false)
  assert.equal(frontmatterBoolean(data, 'f'), false)
  assert.equal(frontmatterBoolean(data, 'missing'), undefined)
  assert.throws(() => frontmatterBoolean({ a: 'maybe' }, 'a'), FrontmatterError)
})

test('maps a complete skill, defaulting invocation to both invocable', () => {
  const result = toParsedSkill({
    data: { name: 'my-skill', description: 'Does one thing.', allowedTools: ['Read'] },
    body: '\n# Body\n',
    path: '/tmp/x/SKILL.md',
    fallbackName: 'x',
  })
  assert.equal(result.ok, true)
  assert.equal(result.skill.name, 'my-skill')
  assert.equal(result.skill.content, '# Body')
  assert.deepEqual(result.skill.invocation, { modelInvocable: true, userInvocable: true })
  // unknown Claude Code keys are preserved as metadata, not silently dropped
  assert.deepEqual(result.skill.metadata, { allowedTools: ['Read'] })
})

test('Claude Code leniency: missing name falls back to the directory name', () => {
  const result = toParsedSkill({
    data: { description: 'Uses the folder name.' },
    body: '',
    path: '/skills/pdf-tools/SKILL.md',
    fallbackName: 'pdf-tools',
  })
  assert.equal(result.ok, true)
  assert.equal(result.skill.name, 'pdf-tools')
})

test('requires a description (unlike name, it has no fallback)', () => {
  const result = toParsedSkill({ data: {}, body: '', path: '/a/SKILL.md', fallbackName: 'ok-name' })
  assert.equal(result.ok, false)
  assert.match(result.reason, /description/)
})

test('rejects non-kebab names, including ones derived from a directory', () => {
  const bad = toParsedSkill({ data: { name: 'Bad_Name', description: 'x' }, body: '', path: '/p/SKILL.md', fallbackName: 'p' })
  assert.equal(bad.ok, false)
  assert.match(bad.reason, /kebab-case/)
  const badFallback = toParsedSkill({ data: { description: 'x' }, body: '', path: '/My Skill/SKILL.md', fallbackName: 'My Skill' })
  assert.equal(badFallback.ok, false)
})

test('maps invocation controls and rejects the camelCase legacy keys', () => {
  const userOnly = toParsedSkill({
    data: { name: 'user-only', description: 'x', 'disable-model-invocation': 'true', 'user-invocable': 'yes' },
    body: '',
    path: '/a/SKILL.md',
    fallbackName: 'a',
  })
  assert.equal(userOnly.ok, true)
  assert.deepEqual(userOnly.skill.invocation, { modelInvocable: false, userInvocable: true })

  const legacy = toParsedSkill({
    data: { name: 'legacy', description: 'x', disableModelInvocation: true },
    body: '',
    path: '/a/SKILL.md',
    fallbackName: 'a',
  })
  assert.equal(legacy.ok, false)
  assert.match(legacy.reason, /disable-model-invocation/)
})

test('reads whenToUse from any accepted spelling', () => {
  for (const key of ['whenToUse', 'when-to-use', 'when_to_use']) {
    const result = toParsedSkill({
      data: { name: 'a-skill', description: 'x', [key]: 'when you need it' },
      body: '',
      path: '/a/SKILL.md',
      fallbackName: 'a',
    })
    assert.equal(result.ok, true, key)
    assert.equal(result.skill.whenToUse, 'when you need it', key)
  }
})

test('double-quoted scalars decode the full JSON control-escape set', () => {
  const parsed = parseYamlSubset('description: "carriage\\rreturn\\u0001backspace\\bformfeed\\f"')
  assert.equal(parsed.description, 'carriage\rreturn\u0001backspace\bformfeed\f')
})
