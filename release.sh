#!/usr/bin/env bash

set -euo pipefail

if [[ $# -gt 0 ]]; then
  if ! git diff --quiet || ! git diff --cached --quiet; then
    echo "Error: tracked files have uncommitted changes. Commit or stash them before running './release.sh $1'." >&2
    exit 1
  fi
  npm version "$1" --no-git-tag-version
  version="$(jq -r .version package.json)"
  git add package.json package-lock.json
  git commit -m "chore(release): ${version}"
fi

version="$(jq -r .version package.json)"
lock_version="$(jq -r .version package-lock.json)"

if [[ "$version" != "$lock_version" ]]; then
  echo "Error: package.json ($version) and package-lock.json ($lock_version) are out of sync." >&2
  echo "Run 'npm install --package-lock-only' (or 'npm version <bump> --no-git-tag-version') and commit before releasing." >&2
  exit 1
fi

set -x
git tag "$version" && git push && git push --tags
