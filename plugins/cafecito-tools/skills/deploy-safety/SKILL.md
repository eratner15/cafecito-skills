---
name: deploy-safety
description: Run before any production deploy, especially from a branch that isn't the one production was last deployed from. Verifies that the tree you're about to ship contains everything production currently serves. Use when about to run wrangler deploy, vercel deploy, git push to a deploy branch, or any command that replaces live assets.
---

# Deploy Safety

Deploying is not "ship my changes." It is **replacing what production serves with
what is in this directory.** Anything production has that this directory lacks is
deleted.

That distinction is the whole skill. Most deploy disasters are not bad code — they
are a correct deploy of an incomplete tree.

## The core question

Before any deploy, answer this in evidence, not memory:

> **Does production currently serve anything that this working tree does not contain?**

If yes, deploying deletes it. Find out before, not after.

## The checklist

Run these in order. Stop at the first surprise.

### 1. Know which branch production came from

```bash
git branch --show-current
git rev-list --left-right --count origin/main...HEAD
```

Deploys often run from a feature branch for months while `main` quietly falls
behind. A branch far ahead of `main` is a signal that **`main` is not deployable**,
not that the branch is stale.

### 2. Find files that are live but untracked

The most dangerous category. These exist on the deploying machine and in production,
but in no git history anywhere — so no branch operation can rescue them.

```bash
git status --porcelain | grep '^??'
```

For each one, check whether production serves it:

```bash
curl -sL -o /dev/null -w '%{http_code}\n' https://<host>/<path>
```

**A 200 on an untracked file means a clean-checkout deploy will delete a live page.**

### 3. Diff the tree against production, not against git

Git tells you what changed since a commit. It does not tell you what production has.
For asset-serving deploys, sample real URLs:

```bash
for u in / /about /pricing; do
  printf '%-20s %s\n' "$u" "$(curl -sL -o /dev/null -w '%{http_code}' https://<host>$u)"
done
```

Compare that list against what the tree would produce. Anything currently 200 that
the tree cannot serve is about to disappear.

### 4. Confirm the deploy target is the one you think

Multi-environment configs are a common trap. A bare deploy command may update
nothing at all, or the wrong worker, while reporting success.

```bash
grep -nE 'name|env|routes|pattern' wrangler.toml wrangler.jsonc 2>/dev/null
```

If the config defines per-environment blocks, a deploy without the environment flag
targets the **base** config, not any of them. It will report success and change
nothing.

### 5. Confirm the build ran

Asset pipelines that build into `dist/` will happily deploy a stale `dist/` from
weeks ago. The deploy succeeds; the change does not appear.

```bash
# does the built output match the source you just edited?
diff <(sha256sum dist/<file>) <(sha256sum src/<file>) 2>/dev/null || echo "check the build"
```

### 6. Scan for secrets in what you're about to ship

```bash
grep -rIlE 'sk-[A-Za-z0-9]{20}|sk_live|whsec_|BEGIN (RSA|OPENSSH) PRIVATE KEY' . \
  --exclude-dir={node_modules,.git} 2>/dev/null
```

## After deploying

**A 200 is not proof.** Edge caches will serve the old asset with a fresh status
code. Verify the content, not the response.

```bash
curl -sL "https://<host>/<asset>?cb=$(date +%s)" | sha256sum
sha256sum ./<asset>
```

If the hashes differ, the deploy did not take effect regardless of what the CLI
said. Check `cf-cache-status` and whether the build output was actually refreshed.

Then re-check the URLs from step 3. Every one that was 200 before must still be 200.

## When it has already gone wrong

1. **Do not redeploy to fix it.** A second deploy of the same tree deletes it again.
2. Recover the missing files from whichever machine or branch still has them.
3. If they were untracked, the only copy may be a developer's working tree —
   check there before assuming they are gone.
4. Commit them **before** redeploying, or the next deploy repeats the incident.

## Recording what you learn

Project-specific landmines belong in that project's `CLAUDE.md`, not in this skill.
Write down the branch production actually deploys from, any environment flags a
deploy requires, and any path served by a different worker or origin. The next
person to deploy — including you in three months — will not remember.
