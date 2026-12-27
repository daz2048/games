#!/bin/bash
set -euo pipefail

ROOT=$(cd "$(dirname "$0")" && pwd -P)

install_game=1
for arg in "$@"; do
    case "$arg" in
        --open|--no-open|-d|-debug|--debug|r|-r|--restart) ;;
        *) install_game=0 ;;
    esac
done
if [ "$install_game" -eq 1 ]; then
    if ! python3 "$ROOT/scripts/game-server-aliases.py" ensure-game; then
        printf 'Could not set up the game shortcut; the server will still start.\n' >&2
    fi
fi

exec "$ROOT/scripts/game-server.sh" --open "$@"
