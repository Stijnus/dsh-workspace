/**
 * Public typings for `dsh-claude-skills`.
 *
 * Structural copies of `@deepseek-ai/dsh-skill@0.2.1-rc.2`, so consumers do not
 * need the peer package just to type-check this plugin.
 */

/** Invocation controls shared by skill discovery consumers. */
export interface SkillInvocationPolicy {
  readonly modelInvocable: boolean
  readonly userInvocable: boolean
}

/** Caller context used for cwd-sensitive and abortable provider work. */
export interface SkillLookupOptions {
  readonly cwd?: string | undefined
  readonly signal?: AbortSignal | undefined
}

/** Origin bucket recorded on each candidate. */
export type ClaudeSkillSource = 'project-claude' | 'user-claude' | (string & {})

/** Provider catalog entry used by the registry to merge and later load skills. */
export interface SkillCandidate {
  readonly name: string
  readonly description: string
  readonly whenToUse?: string
  readonly invocation: SkillInvocationPolicy
  readonly source: string
  readonly provider: string
  readonly rank: number
  readonly locator: unknown
  readonly resourceBase?: { readonly kind: 'directory', readonly path: string }
  readonly path?: string
  readonly metadata?: Readonly<Record<string, unknown>>
}

/** Complete parsed skill definition returned by `get()`. */
export interface SkillDefinition extends SkillCandidate {
  readonly content: string
}

/** Registration-scoped lifecycle capability. */
export interface SkillProviderControl {
  readonly signal: AbortSignal
  readonly invalidate: () => void
}

/** The provider contract this plugin implements. */
export interface SkillProvider {
  readonly name: string
  readonly list: (options: SkillLookupOptions) => Promise<
    readonly SkillCandidate[] | { readonly candidates: readonly SkillCandidate[], readonly complete: boolean }
  >
  readonly get: (candidate: SkillCandidate, options: SkillLookupOptions) => Promise<SkillDefinition | undefined>
}

/** Plugin configuration (all fields optional; validated at apply time). */
export interface ClaudeSkillsConfig {
  /** Registry provider name. Default `claude-code`. */
  readonly providerName?: string
  /** Claude config directory. Default `CLAUDE_CONFIG_DIR` or `~/.claude`. */
  readonly claudeHome?: string
  /** Scan `<gitRoot>/.claude/skills`. Default `true`. */
  readonly includeProject?: boolean
  /** Scan `<claudeHome>/skills`. Default `true`. */
  readonly includeUser?: boolean
  /** Duplicate rank for project skills. Default `900`. */
  readonly projectClaudeRank?: number
  /** Duplicate rank for user skills. Default `950`. */
  readonly userClaudeRank?: number
  /** Follow symlinked bundles and files. Default `true`. */
  readonly followSymlinks?: boolean
  /** Invalidate the catalog when `.claude` changes (live reload). Default `true`. */
  readonly watch?: boolean
  /** Debounce window for watcher bursts in ms. Default `150`. */
  readonly watchDebounceMs?: number
}

/** Minimal host context this plugin uses. */
export interface PluginContext {
  skills: { registerProvider: (create: (control: SkillProviderControl) => SkillProvider) => () => void }
  logger?: { info?: (message: string) => void, warn?: (message: string) => void }
}

export declare function apply(ctx: PluginContext, config?: ClaudeSkillsConfig): void

export declare class ClaudeSkillProvider implements SkillProvider {
  constructor(ctx?: PluginContext, control?: SkillProviderControl, config?: ClaudeSkillsConfig)
  readonly name: string
  list(options?: SkillLookupOptions): Promise<readonly SkillCandidate[] | { readonly candidates: readonly SkillCandidate[], readonly complete: boolean }>
  get(candidate: SkillCandidate, options?: SkillLookupOptions): Promise<SkillDefinition | undefined>
  readSkill(skillPath: string, signal?: AbortSignal, fallbackName?: string): Promise<unknown>
  /** Stop watching; called automatically when the registration aborts. */
  dispose(): void
  warn(message: string): void
}

export declare function normalizeConfig(config?: ClaudeSkillsConfig): Required<Omit<ClaudeSkillsConfig, 'providerName'>> & { providerName: string }

export declare const PROJECT_CLAUDE_RANK: number
export declare const USER_CLAUDE_RANK: number
export declare function resolveClaudeHome(env?: NodeJS.ProcessEnv): string
export declare function findProjectRoot(start: string): Promise<string | undefined>

export interface ParsedFrontmatter {
  readonly data: Record<string, unknown>
  readonly body: string
}

export declare function parseFrontmatter(raw: string): ParsedFrontmatter | undefined
export declare function toParsedSkill(input: {
  data: Record<string, unknown>
  body: string
  path: string
  fallbackName: string
}): { ok: true, skill: unknown } | { ok: false, reason: string }

export declare function selectWinners<T extends { name: string, rank: number, provider: string }>(
  candidates: T[],
  providerOrder?: string[],
): T[]

declare const plugin: { apply: typeof apply }
export default plugin
