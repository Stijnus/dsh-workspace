/**
 * Filesystem watchers for Claude Code skill roots.
 *
 * Purpose: turn "a `.claude` skill was added/removed/edited" into a
 * `ctx.skills` invalidation, so a *live* session refreshes its catalog without
 * a host restart. Cordis only re-reads providers when the registry changes
 * (`skills/change`), and a filesystem mutation is not a registry mutation on
 * its own — this bridge supplies the missing half.
 *
 * Dependency-free (`node:fs.watch`). Recursive watching is native on macOS,
 * Windows, and Node >= 19.1 Linux; when a platform refuses `recursive`, the
 * watcher degrades to the root level and says so in the log rather than
 * failing the provider.
 *
 * @module dsh-claude-skills/watcher
 */

import { watch } from 'node:fs'

/** Debounce window: editors emit add/rename/change bursts per save. */
const DEFAULT_DEBOUNCE_MS = 150

export class RootWatcher {
  /**
   * @param {object} options
   * @param {() => void} options.onInvalidate called once per debounced burst
   * @param {number} [options.debounceMs]
   * @param {(message: string) => void} [options.logger]
   */
  constructor({ onInvalidate, debounceMs = DEFAULT_DEBOUNCE_MS, logger }) {
    this.onInvalidate = onInvalidate
    this.debounceMs = debounceMs
    this.logger = logger
    /** @type {Map<string, import('node:fs').FSWatcher>} */
    this.handles = new Map()
    /** @type {NodeJS.Timeout | undefined} */
    this.timer = undefined
    this.disposed = false
  }

  /**
   * Begin watching every root that exists. Idempotent: calling it on each
   * `list()` adds roots discovered later (a new project cwd, a directory that
   * did not exist before) without duplicating watches.
   * @param {readonly string[]} paths root directories
   */
  ensure(paths) {
    if (this.disposed) return
    for (const path of paths) {
      if (this.handles.has(path)) continue
      this.#open(path)
    }
  }

  /** @param {string} path */
  #open(path) {
    try {
      this.#attach(path, { recursive: true })
      return
    } catch (error) {
      // Missing root: watched lazily once it appears on a later list().
      if (isAbsent(error)) return
    }
    try {
      this.#attach(path, { recursive: false })
      this.logger?.(`claude-skills: recursive watch unavailable for ${path}; watching top level only`)
    } catch (error) {
      if (isAbsent(error)) return
      this.logger?.(`claude-skills: cannot watch ${path}: ${errorMessage(error)}`)
    }
  }

  /**
   * @param {string} path
   * @param {{ recursive: boolean }} options
   */
  #attach(path, options) {
    const handle = watch(path, { ...options, persistent: false }, (_event, filename) => {
      this.#schedule(filename === null || filename === undefined ? path : `${path}/${filename}`)
    })
    handle.on('error', (error) => {
      this.logger?.(`claude-skills: watch on ${path} failed: ${errorMessage(error)}`)
      this.#close(path)
    })
    this.handles.set(path, handle)
  }

  /** @param {string} path */
  #close(path) {
    const handle = this.handles.get(path)
    if (handle === undefined) return
    this.handles.delete(path)
    try {
      handle.close()
    } catch {
      // Already closed by the platform; nothing to recover.
    }
  }

  /** @param {string} changedPath */
  #schedule(changedPath) {
    if (this.disposed) return
    if (this.timer !== undefined) return
    this.timer = setTimeout(() => {
      this.timer = undefined
      if (this.disposed) return
      this.onInvalidate()
    }, this.debounceMs)
    // Never keep a headless host alive just because it watches skills.
    this.timer.unref?.()
    void changedPath
  }

  /** Stop every watch and drop pending work. Safe to call more than once. */
  dispose() {
    this.disposed = true
    if (this.timer !== undefined) {
      clearTimeout(this.timer)
      this.timer = undefined
    }
    for (const path of [...this.handles.keys()]) this.#close(path)
  }
}

/** @param {unknown} error */
function isAbsent(error) {
  const code = /** @type {{ code?: string }} */ (error)?.code
  return code === 'ENOENT' || code === 'ENOTDIR'
}

/** @param {unknown} error */
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}
