# ds-stack (build tree)

The [aicodeking/deepseek-stack](https://github.com/aicodeking/deepseek-stack) skill pack,
adapted to the DeepSeek Harness and installed to `~/.agents/skills`.

**Start with [USAGE.md](USAGE.md)** — how to invoke the skills, recipes, and what changed.

```
ds-stack/
├── USAGE.md                       how to use the pack on DSH
├── PLAN.md                        the plan and evidence for the gesture-alias work
├── aliases/                       6 gesture-only short names (/ds-plan, /ds-verify, …)
├── skills/                        the optimized 29 skills (installed)
├── upstream/deepseek-stack/       pristine upstream @ d4f1ebe — never edited
├── tools/
│   ├── build.sh                   rebuild skills/ = upstream + optimize.patch (+ --regen-patch)
│   ├── optimize.patch             every edit, as a reviewable 29-file diff
│   ├── validate.mjs               check the DSH skill contract + pack budgets
│   ├── stamp.mjs                  bind an install to a successful build (patch/skills/aliases digests)
│   ├── selftest.sh                the four gates: stamp, source, installed root, determinism
│   └── install.mjs                install skills + aliases (reconciles removals, verifies what landed)
└── docs/
    ├── OPTIMIZATION-SPEC.md       the rules the rewrite followed
    └── DSH-MAPPING.md             abstract skill language → concrete DSH tool
```

## Why the tree is shaped this way

`upstream/` is pristine and `skills/` is derived, so the entire adaptation is one diff
(`tools/optimize.patch`) that you can read, review, regenerate and reverse. A future upstream
release can be re-adapted instead of hand-merged.

```bash
./tools/build.sh --pull     # pull upstream, re-apply the patch, validate
node tools/install.mjs      # install (asks for one approval: ~/.agents is outside the workspace)
```

The DSH skill contract this targets — roots, ranks, frontmatter, and the description-only
catalog — is documented from the shipped provider source in
[docs/DSH-MAPPING.md](docs/DSH-MAPPING.md).
