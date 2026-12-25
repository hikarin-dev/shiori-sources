# The sources repository

- **Every add, extend or repair of a source follows [PLAYBOOK.md](PLAYBOOK.md),** step by step. One
  agent per source, no helper agents.
- **A site is asked only through the playbook's `record`, `live`, `look`, `read` and `ask` commands.** No script, `curl`,
  browser or web tool pointed at a site.
- **A site is named only in its own package:** `packages/<id>/`, `families/<family>/`,
  `recordings/<id>/`, `kept/<id>/` and `seen.json`. `lib/`, `tools/` and `spec/` name none.
- **The spec ([spec/](spec/README.md)) is the authority.** Where it can't say what a site needs,
  stop and report. It's changed once, for every source, never worked around in a package.
- **A new rule for sources is three changes together:** the spec's words, the check that fails a source
  without it (`tools/checks.ts`, `spec/points.json`), and the playbook's step. Then `check` runs on
  every source there is.
- Code is TypeScript that Node runs as it stands: no `enum`, no `namespace`, `import type` for
  types, imports with the `.ts` extension.
- Commits are plain sentences. No co-author or attribution lines. This repository
  is public. A finished change is published without asking (the owner's standing word), once every
  check passes and only by the playbook's Publishing steps. No recorded picture, cookie, token, key or person's details go in it.
