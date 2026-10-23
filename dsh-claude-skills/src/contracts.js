/**
 * Mirrored contracts.
 *
 * These are **structural copies** of the public types in
 * `@deepseek-ai/dsh-skill@0.2.1-rc.2` (verified against the published tarball,
 * `lib/types/index.d.ts`), narrowed to what this provider touches. They are
 * JSDoc-only so the plugin stays dependency-free at runtime; when the peer
 * dependency is installed, swap these for `import type { ... } from
 * '@deepseek-ai/dsh-skill'` — no call sites change.
 *
 * @module dsh-claude-skills/contracts
 */

/**
 * @typedef {object} SkillLookupOptions
 * @property {string} [cwd] workspace selector for cwd-sensitive discovery
 * @property {AbortSignal} [signal] cancels discovery/loading for this caller
 */

/**
 * @typedef {object} SkillInvocationPolicy
 * @property {boolean} modelInvocable
 * @property {boolean} userInvocable
 */

/**
 * @typedef {object} SkillSummary
 * @property {string} [path]
 * @property {string} name
 * @property {string} description
 * @property {string} [whenToUse]
 * @property {SkillInvocationPolicy} invocation
 * @property {string} source
 * @property {string} provider
 * @property {import('./frontmatter.js').SkillResourceBase} [resourceBase]
 */

/**
 * @typedef {object} SkillCandidate
 * @property {string} name
 * @property {string} description
 * @property {string} [whenToUse]
 * @property {SkillInvocationPolicy} invocation
 * @property {string} source
 * @property {string} provider
 * @property {number} rank
 * @property {unknown} locator
 * @property {{ kind: 'directory', path: string }} resourceBase
 * @property {string} path
 * @property {Record<string, unknown>} [metadata]
 */

/**
 * @typedef {SkillCandidate & { content: string }} SkillDefinition
 */

/**
 * @typedef {object} SkillProviderControl
 * @property {AbortSignal} signal
 * @property {() => void} invalidate
 */

/**
 * @typedef {object} SkillProvider
 * @property {string} name
 * @property {(options: SkillLookupOptions) => Promise<readonly SkillCandidate[] | { candidates: readonly SkillCandidate[], complete: boolean }>} list
 * @property {(candidate: SkillCandidate, options: SkillLookupOptions) => Promise<SkillDefinition | undefined>} get
 */

/**
 * @typedef {object} PluginContext
 * @property {{ registerProvider: (create: (control: SkillProviderControl) => SkillProvider) => () => void }} skills
 * @property {{ info?: (message: string) => void, warn?: (message: string) => void }} [logger]
 */

export {}
