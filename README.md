# cafecito-skills

A Claude Code plugin marketplace carrying working practices distilled from real
incidents — not tutorials, and not restatements of the docs. Every gotcha in here
cost time to find.

## Install

```
/plugin marketplace add eratner15/cafecito-skills
/plugin install cafecito-tools@cafecito
```

Then `/reload-plugins` if the install summary asks for it.

## What's in it

| Skill | Use it when |
|---|---|
| `deploy-safety` | Before any production deploy, especially from a branch that isn't the one production was last shipped from |
| `share-cards` | A page previews as a bare link, or cards look wrong or duplicated |
| `adversarial-review` | Asked to steelman, pressure-test, or find gaps in an analysis |
| `skill-intake` | Before loading, installing, or writing a skill. Runs the gap through Pólya's four steps and logs the result to a skill ledger |

Skills are model-invoked — Claude reaches for them when the task matches. You can
also call one directly, e.g. `/cafecito-tools:deploy-safety`.

## The deploy guard

The plugin also installs a `PreToolUse` hook that fires on `wrangler deploy`. Skills
are advice Claude may or may not reach for; this is enforcement.

**It blocks** a bare `wrangler deploy` in a repo whose config defines per-environment
blocks. That deploy targets the base config, exits 0, prints a success message, and
updates none of the environments. It is the quietest failure in the set — you find
out when the change doesn't appear in production and assume something else is wrong.

**It asks** when the tree has untracked paths that could plausibly be served, or when
the branch is ahead of origin. Untracked-but-live files are the ones a deploy from a
clean checkout deletes, because no branch operation can rescue what was never
committed. Docs, plans and CI config are filtered out — warning about those trains
you to ignore the warning.

Everything else passes straight through, silently.

## Updates

`plugin.json` deliberately has **no `version` field**. For git sources, Claude Code
then resolves the version from the commit SHA, so every push to `main` propagates to
every machine on the next background refresh. No version bumping.

Force a refresh with `/plugin marketplace update`.

Note: background auto-update disables git credential helpers, so a **private** repo
over HTTPS won't auto-update. This repo is public for that reason.

## Adding a skill

```
plugins/cafecito-tools/skills/<name>/SKILL.md
```

Frontmatter needs `name` and a `description` that says *when to use it* — that
sentence is the only thing Claude sees when deciding whether the skill applies.
Supporting scripts sit alongside `SKILL.md` in the skill directory.

Project-specific landmines belong in that project's `CLAUDE.md`, not here. These
skills carry method; repos carry their own history.
