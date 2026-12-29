#!/usr/bin/env bash
# Downloads the parts of Bondage Club the tests need, at a fixed commit so that a game update cannot break unrelated
# changes. To test against a newer version, update the commit below.
#
# Usage: tests/fetch-game.sh [directory]
set -euo pipefail

COMMIT=dbea3f2524961e1d2a0731dbd30bd8bd49a6625c # R134
DIRECTORY=${1:-"$(dirname "$0")/../../Bondage-College"}

if [ -e "$DIRECTORY" ]; then
  echo "\"$DIRECTORY\" already exists, not touching it." >&2
  exit 1
fi

git init --quiet "$DIRECTORY"
cd "$DIRECTORY"
git remote add origin https://gitgud.io/BondageProjects/Bondage-College.git
git sparse-checkout set --no-cone \
  '/BondageClub/**/*.js' '/BondageClub/**/*.csv' '/BondageClub/**/*.txt' '/BondageClub/**/*.json' '/BondageClub/index.html' \
  '!/BondageClub/Tools/' '!/BondageClub/Tests/'
# Skips the images, which make up most of the repository.
git fetch --quiet --depth 1 --filter=blob:none origin "$COMMIT"
git checkout --quiet FETCH_HEAD
