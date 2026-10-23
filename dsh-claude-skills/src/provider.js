/**
 * Read-only Claude Code skill provider.
 *
 * Implements the `SkillProvider` contract of `@deepseek-ai/dsh-skill@0.2.1-rc.2`
 * (`list` / `get`, see `types/index.d.ts`). Discovery is stateless and
 * re-scans on every `list()`: v1 intentionally ships **no watcher**, so a new
 * or edited `.claude/skills` entry becomes visible once the registry's catalog
 * cache is invalidated (profile restart, `skills/change`, or a future watcher).
 *
 * The provider never writes to `.claude/`: Claude Code stays the source of truth.
 *
 * @module dsh-claude-skills/provider
 */

import { readFile, readdir, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'

import { parseFrontmatter, toParsedSkill } from './frontmatter.js'
import { RootWatcher } from './watcher.js'
import {
  claudeRoots,
  pathExists,
  PROJECT_CLAUDE_RANK,
  resolveClaudeHome,
  USER_CLAUDE_RANK,
} from './roots.js'

const ABSENT_CODES = new Set(['ENOENT', 'ENOTDIR'])

/**
 * @typedef {object} ClaudeSkillsConfig
 * @property {string} [providerName] registry name, default `claude-code`
 * @property {string} [claudeHome] Claude config dir, default `CLAUDE_CONFIG_DIR` or `~/.claude`
 * @property {boolean} [includeProject] scan `<gitRoot>/.claude/skills`, default true
 * @property {boolean} [includeUser] scan `<claudeHome>/skills`, default true
 * @property {number} [projectClaudeRank] default 900
 * @property {number} [userClaudeRank] default 950
 * @property {boolean} [followSymlinks] follow symlinked bundles/files, default true
 * @property {boolean} [watch] invalidate the catalog when `.claude` changes, default true
 * @property {number} [watchDebounceMs] debounce window for watcher bursts, default 150
 */

/**
 * Resolve user config against defaults.
 * @param {ClaudeSkillsConfig} [config]
 * @returns {{ providerName: string, claudeHome: string, includeProject: boolean, includeUser: boolean, projectClaudeRank: number, userClaudeRank: number, followSymlinks: boolean }}
 */
export function normalizeConfig(config = {}) {
  return {
    providerName: stringOr(config.providerName, 'claude-code', 'providerName'),
    claudeHome: config.claudeHome === undefined
      ? resolveClaudeHome()
      : stringOr(config.claudeHome, '', 'claudeHome'),
    includeProject: booleanOr(config.includeProject, true, 'includeProject'),
    includeUser: booleanOr(config.includeUser, true, 'includeUser'),
    projectClaudeRank: rankOr(config.projectClaudeRank, PROJECT_CLAUDE_RANK, 'projectClaudeRank'),
    userClaudeRank: rankOr(config.userClaudeRank, USER_CLAUDE_RANK, 'userClaudeRank'),
    followSymlinks: booleanOr(config.followSymlinks, true, 'followSymlinks'),
    watch: booleanOr(config.watch, true, 'watch'),
    watchDebounceMs: durationOr(config.watchDebounceMs, 150, 'watchDebounceMs'),
  }
}

/** @param {unknown} value @param {string} fallback @param {string} field */
function stringOr(value, fallback, field) {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`claude-skills: config.${field} must be a non-empty string`)
  }
  return value
}

/** @param {unknown} value @param {boolean} fallback @param {string} field */
function booleanOr(value, fallback, field) {
  if (value === undefined) return fallback
  if (typeof value !== 'boolean') throw new TypeError(`claude-skills: config.${field} must be a boolean`)
  return value
}

/** @param {unknown} value @param {number} fallback @param {string} field */
function durationOr(value, fallback, field) {
  if (value === undefined) return fallback
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new TypeError(`claude-skills: config.${field} must be a non-negative finite number`)
  }
  return value
}

/** @param {unknown} value @param {number} fallback @param {string} field */
function rankOr(value, fallback, field) {
  if (value === undefined) return fallback
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new TypeError(`claude-skills: config.${field} must be a non-negative finite number`)
  }
  return value
}

/**
 * Provider mapping `.claude/skills` into `ctx.skills`.
 */
export class ClaudeSkillProvider {
  /**
   * @param {import('./contracts.js').PluginContext} [ctx] host context (logger only; optional for tests)
   * @param {import('./contracts.js').SkillProviderControl} [control] registration control
   * @param {ClaudeSkillsConfig} [config]
   */
  constructor(ctx, control, config = {}) {
    const normalized = normalizeConfig(config)
    /** @type {string} unique provider name inside the registry */
    this.name = normalized.providerName
    this.claudeHome = normalized.claudeHome
    this.includeProject = normalized.includeProject
    this.includeUser = normalized.includeUser
    this.projectClaudeRank = normalized.projectClaudeRank
    this.userClaudeRank = normalized.userClaudeRank
    this.followSymlinks = normalized.followSymlinks
    this.ctx = ctx
    this.control = control
    this.watchDebounceMs = normalized.watchDebounceMs
    /** @type {RootWatcher | undefined} */
    this.watcher = normalized.watch
      ? new RootWatcher({
        debounceMs: normalized.watchDebounceMs,
        onInvalidate: () => this.#invalidate(),
        logger: (message) => this.warn(message),
      })
      : undefined
    control?.signal?.addEventListener('abort', () => this.dispose(), { once: true })
  }

  /**
   * Discover Claude Code skills for one lookup context.
   * @param {import('./contracts.js').SkillLookupOptions} options
   * @returns {Promise<import('./contracts.js').SkillCandidate[] | import('./contracts.js').SkillProviderObservation>}
   */
  async list(options = {}) {
    options.signal?.throwIfAborted()
    const roots = await claudeRoots({
      cwd: options.cwd,
      claudeHome: this.claudeHome,
      includeProject: this.includeProject,
      includeUser: this.includeUser,
      projectClaudeRank: this.projectClaudeRank,
      userClaudeRank: this.userClaudeRank,
    })
    // Watch before scanning: a change that lands mid-scan still schedules an
    // invalidation instead of being missed by every later cached catalog.
    this.watcher?.ensure(roots.map(root => root.path))
    /** @type {import('./contracts.js').SkillCandidate[]} */
    const candidates = []
    let complete = true
    for (const root of roots) {
      options.signal?.throwIfAborted()
      try {
        candidates.push(...await this.#discoverRoot(root, options.signal))
      } catch (error) {
        if (error?.code !== undefined && ABSENT_CODES.has(error.code)) continue
        // A readable root that failed mid-scan yields usable candidates as an
        // incomplete observation instead of hiding the whole catalog.
        complete = false
        this.warn(`claude-skills: cannot scan ${root.path}: ${errorMessage(error)}`)
      }
    }
    if (options.signal?.aborted) options.signal.throwIfAborted()
    return complete ? candidates : { candidates, complete }
  }

  /**
   * Load a complete skill body for a winning candidate.
   * @param {import('./contracts.js').SkillCandidate} candidate
   * @param {import('./contracts.js').SkillLookupOptions} options
   * @returns {Promise<import('./contracts.js').SkillDefinition | undefined>}
   */
  async get(candidate, options = {}) {
    const locator = /** @type {{ path?: unknown, directory?: unknown } | undefined} */ (candidate?.locator)
    if (typeof locator?.path !== 'string' || typeof locator.directory !== 'string') return undefined
    const parsed = await this.readSkill(locator.path, options.signal)
    if (parsed === undefined) return undefined
    return {
      name: parsed.name,
      description: parsed.description,
      ...parsed.whenToUse !== undefined ? { whenToUse: parsed.whenToUse } : {},
      invocation: parsed.invocation,
      source: candidate.source,
      provider: this.name,
      resourceBase: { kind: 'directory', path: locator.directory },
      path: parsed.path,
      ...parsed.metadata !== undefined ? { metadata: parsed.metadata } : {},
      content: parsed.content,
    }
  }

  /**
   * Scan one root directory (non-recursive, matching the shipped provider).
   * @param {import('./roots.js').SkillRoot} root
   * @param {AbortSignal | undefined} signal
   * @returns {Promise<import('./contracts.js').SkillCandidate[]>}
   */
  async #discoverRoot(root, signal) {
    let entries
    try {
      entries = await readdir(root.path, { withFileTypes: true, encoding: 'utf8' })
    } catch (error) {
      if (error?.code !== undefined && ABSENT_CODES.has(error.code)) return []
      throw error
    }
    /** @type {import('./contracts.js').SkillCandidate[]} */
    const found = []
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      signal?.throwIfAborted()
      if (entry.name.startsWith('.')) continue
      const entryPath = join(root.path, entry.name)
      const kind = await this.#entryKind(entry, entryPath)
      if (kind === undefined) continue
      const skillPath = kind === 'directory' ? join(entryPath, 'SKILL.md') : entryPath
      const fallbackName = kind === 'directory' ? entry.name : basename(entry.name, '.md')
      if (kind === 'directory' && !(await pathExists(skillPath))) continue
      const parsed = await this.readSkill(skillPath, signal, fallbackName)
      if (parsed === undefined) continue
      found.push({
        name: parsed.name,
        description: parsed.description,
        ...parsed.whenToUse !== undefined ? { whenToUse: parsed.whenToUse } : {},
        invocation: parsed.invocation,
        provider: this.name,
        source: root.source,
        rank: root.rank,
        locator: { provider: this.name, path: skillPath, directory: kind === 'directory' ? entryPath : root.path },
        resourceBase: { kind: 'directory', path: kind === 'directory' ? entryPath : root.path },
        path: skillPath,
        ...parsed.metadata !== undefined ? { metadata: parsed.metadata } : {},
      })
    }
    return found
  }

  /**
   * Classify a directory entry, following symlinks when configured.
   * @param {import('node:fs').Dirent} entry
   * @param {string} entryPath
   * @returns {Promise<'directory' | 'file' | undefined>}
   */
  async #entryKind(entry, entryPath) {
    if (entry.isDirectory()) return 'directory'
    if (entry.isFile()) return entry.name.endsWith('.md') ? 'file' : undefined
    if (!entry.isSymbolicLink() || !this.followSymlinks) return undefined
    try {
      const target = await stat(entryPath)
      if (target.isDirectory()) return 'directory'
      if (target.isFile() && entry.name.endsWith('.md')) return 'file'
    } catch {
      // A dangling symlink is not a skill; skip it without failing discovery.
    }
    return undefined
  }

  /**
   * Ask the registry to rebuild catalogs. Called from the debounced watcher;
   * a no-op when the registration is already gone (control.signal aborted).
   */
  #invalidate() {
    if (this.control?.signal?.aborted === true) return
    this.control?.invalidate?.()
  }

  /** Stop watching. Called from the registration abort signal; safe twice. */
  dispose() {
    this.watcher?.dispose()
    this.watcher = undefined
  }

  /**
   * Read + parse one instruction file.
   * @param {string} skillPath
   * @param {AbortSignal | undefined} signal
   * @param {string} [fallbackName]
   * @returns {Promise<import('./frontmatter.js').ParsedSkill | undefined>}
   */
  async readSkill(skillPath, signal, fallbackName = basename(skillPath, '.md')) {
    /** @type {string} */
    let raw
    try {
      raw = await readFile(skillPath, 'utf8')
    } catch (error) {
      if (error?.code !== undefined && ABSENT_CODES.has(error.code)) return undefined
      throw error
    }
    signal?.throwIfAborted()
    let parsed
    try {
      parsed = parseFrontmatter(raw)
    } catch (error) {
      this.warn(`claude-skills: ${skillPath} ignored: ${errorMessage(error)}`)
      return undefined
    }
    if (parsed === undefined) {
      this.warn(`claude-skills: ${skillPath} ignored: missing or unterminated YAML frontmatter`)
      return undefined
    }
    const mapped = toParsedSkill({ data: parsed.data, body: parsed.body, path: skillPath, fallbackName })
    if (!mapped.ok) {
      this.warn(`claude-skills: ${skillPath} ignored: ${mapped.reason}`)
      return undefined
    }
    return mapped.skill
  }

  /** @param {string} message */
  warn(message) {
    this.ctx?.logger?.warn?.(message)
  }
}

/** @param {unknown} error */
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}
