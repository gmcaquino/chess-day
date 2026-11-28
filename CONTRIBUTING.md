# Contributing

This repo follows **gitflow**. `main` and `develop` are protected: no direct pushes, no force-pushes, no deletion. Every change goes in through a pull request, and the `gitflow` check must pass before it can merge.

## Branches

| Branch | Branch from | Merge into | Example |
| --- | --- | --- | --- |
| `feature/*` | `develop` | `develop` | `feature/KAN-59-scaffold-app` |
| `bugfix/*` | `develop` or a `release/*` | the branch it came from | `bugfix/KAN-70-board-flip` |
| `release/*` | `develop` | `main`, then back into `develop` | `release/0.1.0` |
| `hotfix/*` | `main` | `main`, then back into `develop` | `hotfix/0.1.1` |

Branch names are lowercase-friendly: letters, digits, `.`, `_` and `-` after the prefix. Start feature and bugfix names with the Jira key (`KAN-123`) when there is one.

The `gitflow` check (`.github/workflows/gitflow.yml`) enforces:

- **into `main`**: only `release/*` or `hotfix/*`
- **into `develop`**: only `feature/*`, `bugfix/*`, `release/*` or `hotfix/*`
- **into `release/*`**: only `bugfix/*`

## Day to day

```sh
git switch develop && git pull
git switch -c feature/KAN-123-short-name
# ...commit...
git push -u origin feature/KAN-123-short-name
# open a PR into develop
```

## Releasing

1. `git switch -c release/0.2.0 develop`, bump the version, push, open a PR into `main`.
2. Fix anything found on the release branch with `bugfix/*` PRs into it.
3. Merge the PR into `main`, then tag: `git tag v0.2.0 && git push origin v0.2.0`.
4. Open a PR from `release/0.2.0` into `develop` so the fixes come back.

## Hotfixes

1. `git switch -c hotfix/0.2.1 main`, fix, push, open a PR into `main`.
2. Merge, tag `v0.2.1`, then open a PR from the hotfix branch into `develop`.

## Jira workflow mapping

| Jira status | Code state | Environment |
| --- | --- | --- |
| Develop | PR open | PR preview |
| QA | Merged into `develop`, not released | QA / staging (`develop`) |
| UAT | Released (merged into `main`) | Production (`main`) |
