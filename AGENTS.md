# The sources repository

- **Every add, extend or repair of a source follows [PLAYBOOK.md](PLAYBOOK.md),** step by step. One
  agent per source, no helper agents.
- **A site is asked only through the playbook's `record` and `live` commands.** No script, `curl`,
  browser or web tool pointed at a site.
- **A site is named only in its own package:** `packages/<id>/`, `families/<family>/`,
  `recordings/<id>/`. `lib/`, `tools/` and `spec/` name none.
- **The spec ([spec/](spec/README.md)) is the authority.** Where it can't say what a site needs,
  stop and report. It's changed once, for every source, never worked around in a package.
- Code is TypeScript that Node runs as it stands: no `enum`, no `namespace`, `import type` for
  types, imports with the `.ts` extension.
- Commits are plain sentences. No co-author or attribution lines. Nothing is pushed: this
  repository has no remote.
