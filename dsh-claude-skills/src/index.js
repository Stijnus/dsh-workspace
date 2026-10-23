/**
 * Plugin entry: registers the read-only Claude Code skill provider.
 *
 * Install (from this repo, after publishing or via a local path):
 *   dsh plugin --profile web add dsh-claude-skills
 *
 * @module dsh-claude-skills
 */

import { ClaudeSkillProvider, normalizeConfig } from './provider.js'

/**
 * Cordis service dependency. Without this declaration Cordis refuses
 * `ctx.skills` access at mount time ("cannot get property \"skills\" without
 * inject"), so the provider would silently not load.
 */
export const inject = ['skills']

/**
 * Cordis plugin apply hook.
 * @param {import('./contracts.js').PluginContext} ctx host context exposing `ctx.skills`
 * @param {import('./provider.js').ClaudeSkillsConfig} [config]
 * @returns {void}
 */
export function apply(ctx, config = {}) {
  if (ctx?.skills === undefined || typeof ctx.skills.registerProvider !== 'function') {
    throw new TypeError('claude-skills: ctx.skills is unavailable; is the skill service mounted in this profile?')
  }
  const normalized = normalizeConfig(config)
  ctx.skills.registerProvider((control) => new ClaudeSkillProvider(ctx, control, normalized))
  ctx.logger?.info?.(
    `claude-skills: provider "${normalized.providerName}" watching ${normalized.claudeHome}/skills`
    + `${normalized.includeProject ? ' and <gitRoot>/.claude/skills' : ''} (read-only)`,
  )
  probeRegistry(ctx, process.env.DSH_CLAUDE_SKILLS_PROBE)
}

/**
 * Diagnostics: dump the composed skill catalog the registry actually serves.
 * Enabled only when `DSH_CLAUDE_SKILLS_PROBE` is set (`-` for stderr, otherwise
 * a file path). Used to verify a mount without a model call.
 * @param {import('./contracts.js').PluginContext} ctx
 * @param {string | undefined} target
 */
function probeRegistry(ctx, target) {
  if (target === undefined || target === '') return
  setTimeout(() => {
    void (async () => {
      try {
        const rows = await ctx.skills.list({ cwd: process.cwd() })
        const body = rows.map(row => `${row.name}\t${row.source}\t${row.provider}`).join('\n')
        if (target === '-') {
          process.stderr.write(`claude-skills probe: ${rows.length} skills\n${body}\n`)
          return
        }
        const { writeFile } = await import('node:fs/promises')
        await writeFile(target, `${rows.length}\n${body}\n`, 'utf8')
      } catch (error) {
        process.stderr.write(`claude-skills probe failed: ${error instanceof Error ? error.message : String(error)}\n`)
      }
    })()
  }, 50)
}

export { ClaudeSkillProvider, normalizeConfig }
export { PROJECT_CLAUDE_RANK, USER_CLAUDE_RANK, findProjectRoot, resolveClaudeHome } from './roots.js'
export { parseFrontmatter, toParsedSkill } from './frontmatter.js'
export { selectWinners } from './merge.js'

/** Cordis accepts a default export object with `inject` + `apply`. */
export default { inject, apply }
