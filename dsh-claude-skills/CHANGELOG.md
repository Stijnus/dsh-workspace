# Changelog

## 0.2.1 — 2027-01-01

### Fixed

- Double-quoted YAML frontmatter scalars now decode the full JSON escape set
  (`\r`, `\b`, `\f`, and `\uXXXX`), matching the serializer and the
  `dsh-skills-studio` parser copy. Values containing control escapes are no
  longer read literally.

## 0.2.0 — 2026-10-23

### Added

- Live-reload watcher for `.claude` skill roots.
- Read-only Claude Code skill provider exposing `~/.claude/skills` and
  `<project>/.claude/skills` to the DSH skill catalog.
