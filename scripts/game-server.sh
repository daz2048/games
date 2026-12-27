#!/bin/bash

set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd -P)
SERVER="$ROOT/scripts/game-server.py"
URL='http://localhost:8765/'
ACTION=start
DEBUG=0
ACTION_SET=0
WITH_GAME=0
OPEN_BROWSER=0
SHOW_HELP=0
FULL_HELP=0

RESET='' BOLD='' CYAN='' GREEN='' YELLOW='' RED='' DIM=''
if [ -t 1 ] && [ -n "${TERM:-}" ] && [ "$TERM" != dumb ] && [ -z "${NO_COLOR:-}" ]; then
    RESET=$'\033[0m' BOLD=$'\033[1m' CYAN=$'\033[36m' GREEN=$'\033[32m'
    YELLOW=$'\033[33m' RED=$'\033[31m' DIM=$'\033[2m'
fi

heading() {
    printf '\n%s%s[ %s ]%s\n' "$BOLD" "$CYAN" "$1" "$RESET"
}

controls() {
    printf '%s%sCommands (single key, no Enter needed):%s\n' "$BOLD" "$CYAN" "$RESET"
    printf '  %sr%s restart | %ss%s status | %sq%s quit monitor (server stays running)\n' \
        "$GREEN" "$RESET" "$GREEN" "$RESET" "$GREEN" "$RESET"
    printf '  %sx%s stop server and quit | %sd%s toggle debug | %sh/?%s help\n' \
        "$YELLOW" "$RESET" "$GREEN" "$RESET" "$GREEN" "$RESET"
    if [ "$DEBUG" -eq 1 ]; then
        printf 'Debug mode: %senabled%s\n' "$GREEN" "$RESET"
    else
        printf 'Debug mode: %sdisabled%s\n' "$DIM" "$RESET"
    fi
}

debug() {
    if [ "$DEBUG" -eq 1 ]; then
        if [ -t 2 ]; then
            printf '%s[ DEBUG ]%s %s\n' "$DIM" "$RESET" "$*" >&2
        else
            printf '[ DEBUG ] %s\n' "$*" >&2
        fi
    fi
}

help_section() {
    printf '\n%s%s%s:%s\n' "$BOLD" "$CYAN" "$1" "$RESET"
}

help_entry() {
    printf '  %s%-26s%s %s\n' "$GREEN" "$1" "$RESET" "$2"
}

help() {
    printf 'Usage: ./start-here.sh [OPTION]... or ./scripts/game-server.sh [OPTION]...\n'
    heading 'GAME SERVER // HELP'
    help_section 'QUICK START'
    help_entry './start-here.sh' 'Start the server, open the games menu and follow the log.'
    help_entry './start-here.sh --no-open' 'Start and follow the log without opening a browser.'
    help_entry 'game' 'Run start-here.sh from anywhere after opening a new terminal.'
    help_entry './scripts/game-server.sh s' 'Check whether the server is running.'
    help_section OPTIONS
    help_entry '--open / --no-open' 'Enable or disable opening the default browser.'
    help_entry '-d, -debug, --debug' 'Show launcher diagnostics on stderr.'
    help_entry 'r, -r, --restart' 'Restart the server before attaching.'
    help_entry 's, status' 'Show server status and exit.'
    help_entry 'q, quit' 'Exit without changing the server.'
    help_entry 'x, stop' 'Stop the server and exit.'
    help_entry 'h, ?, -h, --help' 'Show this help and exit.'
    if [ "$FULL_HELP" -eq 0 ]; then
        printf '\nUse -h --full for monitor controls, aliases and troubleshooting.\n'
        return
    fi
    help_section Aliases
    help_entry '--install-aliases' 'Install game-server in zsh/bash startup configuration.'
    help_entry '--with-game' 'Also install game, which runs start-here.sh.'
    help_entry '--uninstall-aliases' 'Remove only the managed alias block.'
    help_section Server
    printf '  URL:        %s%s%s\n' "$GREEN" "$URL" "$RESET"
    printf '%s\n' \
        "  Root:       $ROOT" \
        "  Logs:       $HOME/Library/Application Support/games/ (active path shown on attach)" \
        '  Platform:   macOS, Python 3, and a logged-in launchd GUI session' \
        '  Shortcuts:  Swift command-line tools for relocation-safe aliases'
    help_section Monitor
    printf '%s\n' \
        '  Starting via start-here.sh installs game if the name is available.' \
        '  Existing aliases and commands are not overwritten.' \
        '  Shows the last 10 log lines, then live requests and HTTP error counts.' \
        '  Counters cover requests observed since attaching, not the recent history.'
    printf '  HTTP status colors: %s2xx green%s, %s3xx cyan%s, %s4xx yellow%s, %s5xx red%s.\n' \
        "$GREEN" "$RESET" "$CYAN" "$RESET" "$YELLOW" "$RESET" "$RED" "$RESET"
    printf '%s\n' \
        '  Set NO_COLOR to disable colors. Piped output is always plain text.' \
        '  Ctrl+C or closing the terminal detaches; the server keeps running.' \
        '  Browser opening applies to startup and command-line restart only.' \
        '  The direct server launcher does not open a browser by default.' \
        '' \
        'Restart stops the managed server and matching local server listeners.' \
        'Unrelated processes on port 8765 are not stopped.'
    help_section 'Troubleshooting and privacy'
    printf '%s\n' \
        '  If startup fails, retry with -debug; check the reported log if needed.' \
        '  If a moved shortcut cannot resolve, run start-here.sh at the new location.' \
        '  If the browser fails to open, visit the printed URL manually.' \
        '  The server listens locally. Its request log records URLs, including query strings.' \
        '  Exit status: 0 on success, 2 for invalid options, nonzero on operational failure.'
    printf '\n'
    controls
}

print_checkout() {
    local branch worktree
    local state=unknown color="$YELLOW"
    if branch=$(git -C "$ROOT" rev-parse --abbrev-ref HEAD); then
        if [ "$branch" = HEAD ]; then
            branch="detached HEAD ($(git -C "$ROOT" rev-parse --short HEAD))"
        fi
    else
        branch=unavailable
    fi
    if worktree=$(git --no-optional-locks -C "$ROOT" status --porcelain); then
        if [ -z "$worktree" ]; then
            state=clean color="$GREEN"
        else
            state='dirty (includes untracked files)' color="$YELLOW"
        fi
    fi
    printf 'Branch:     %s\nWorktree:   %s%s%s\n' "$branch" "$color" "$state" "$RESET"
}

format_log() {
    awk -v count="$1" -v reset="$RESET" -v green="$GREEN" -v cyan="$CYAN" \
        -v yellow="$YELLOW" -v red="$RED" -v dim="$DIM" '
        {
            color = dim
            if (match($0, /" [0-9][0-9][0-9] /)) {
                status = substr($0, RSTART + 2, 3) + 0
                if (status >= 500) color = red
                else if (status >= 400) color = yellow
                else if (status >= 300) color = cyan
                else if (status >= 200) color = green
                if (count) {
                    requests++
                    if (status >= 400) errors++
                }
            }
            printf "%s%s%s\n", color, $0, reset
            if (count && status) {
                printf "%s[ STATS ]%s Requests: %d | HTTP errors: %d\n", cyan, reset, requests, errors
            }
            status = 0
            fflush()
        }
    '
}

restart_server() {
    heading 'SERVER // RESTART'
    debug 'Stopping the managed server.'
    python3 "$SERVER" stop || return
    for pid in $(lsof -nP -t -iTCP:8765 -sTCP:LISTEN || true); do
        command_line=$(ps -p "$pid" -o command= || true)
        owner=$(ps -p "$pid" -o uid= | tr -d ' ' || true)
        case "$command_line" in
            *"-m http.server 8765"*"--directory $ROOT")
                if [ "$owner" != "$(id -u)" ]; then
                    printf 'Cannot stop server PID %s owned by another user.\n' "$pid" >&2
                    return 1
                fi
                printf 'Stopping matching server PID %s.\n' "$pid"
                kill "$pid" || return
                ;;
            *)
                printf 'Port 8765 is occupied by an unrelated process (PID %s); not stopping it.\n' "$pid" >&2
                return 1
                ;;
        esac
    done
    debug 'Starting the managed server.'
    python3 "$SERVER" start
}

while [ "$#" -gt 0 ]; do
    case "$1" in
        -d|-debug|--debug) DEBUG=1 ;;
        --open) OPEN_BROWSER=1 ;;
        --no-open) OPEN_BROWSER=0 ;;
        --full) FULL_HELP=1 ;;
        --with-game) WITH_GAME=1 ;;
        r|-r|--restart|s|status|q|quit|x|stop|--install-aliases|--uninstall-aliases)
            if [ "$ACTION_SET" -eq 1 ]; then
                printf 'Only one action may be specified. Use --help for commands.\n' >&2
                exit 2
            fi
            ACTION_SET=1
            case "$1" in
                r|-r|--restart) ACTION=restart ;;
                s|status) ACTION=status ;;
                q|quit) ACTION=quit ;;
                x|stop) ACTION=stop ;;
                --install-aliases) ACTION=install-aliases ;;
                --uninstall-aliases) ACTION=uninstall-aliases ;;
            esac
            ;;
        h|help|-h|--help|\?) SHOW_HELP=1 ;;
        *) printf 'Unknown command: %s. Use --help for commands.\n' "$1" >&2; exit 2 ;;
    esac
    shift
done

if [ "$SHOW_HELP" -eq 1 ]; then
    help
    exit 0
fi
if [ "$FULL_HELP" -eq 1 ]; then
    printf '%s\n' '--full requires -h or --help.' >&2
    exit 2
fi

if [ "$WITH_GAME" -eq 1 ] && [ "$ACTION" != install-aliases ]; then
    printf '%s\n' '--with-game requires --install-aliases.' >&2
    exit 2
fi

case "$ACTION" in
    install-aliases|uninstall-aliases)
        alias_args=("$ACTION")
        if [ "$WITH_GAME" -eq 1 ]; then
            alias_args+=(--with-game)
        fi
        exec python3 "$ROOT/scripts/game-server-aliases.py" "${alias_args[@]}"
        ;;
esac

if [ "$ACTION" = quit ]; then
    exit 0
fi

debug "Action: $ACTION; open browser: $OPEN_BROWSER; server helper: $SERVER"
heading 'GAME SERVER // CONTROL'
print_checkout
started=$SECONDS
case "$ACTION" in
    restart) restart_server || { printf 'Restart failed. Re-run with -debug for diagnostics.\n' >&2; exit 1; } ;;
    status|stop) python3 "$SERVER" "$ACTION"; exit ;;
    start)
        debug 'Starting or attaching to the server.'
        python3 "$SERVER" start || { printf 'Startup failed. Re-run with -debug for diagnostics.\n' >&2; exit 1; }
        ;;
esac
debug "Server ready after $((SECONDS - started)) seconds."
monitor_info=$(python3 "$SERVER" --monitor-info) || {
    printf 'Could not attach to the server log. Re-run with -debug for diagnostics.\n' >&2
    exit 1
}
pid=${monitor_info%%$'\n'*}
LOG=${monitor_info#*$'\n'}
printf 'URL:        %s%s%s\n' "$GREEN" "$URL" "$RESET"
printf 'Server PID: %s\nRoot:       %s\nLog:        %s\n' "${pid:-unavailable}" "$ROOT" "$LOG"
if [ "$OPEN_BROWSER" -eq 1 ]; then
    debug "Opening $URL in the default browser."
    if ! open "$URL"; then
        printf 'Server is running, but the browser could not be opened. Visit %s manually or re-run with -debug.\n' "$URL" >&2
        exit 1
    fi
fi
heading 'LOG // RECENT'
tail -n 10 "$LOG" | format_log 0
heading 'LOG // LIVE'
printf '%sCtrl+C detaches; the server keeps running.%s\n' "$DIM" "$RESET"
printf '%s[ STATS ]%s Requests: 0 | HTTP errors: 0\n' "$CYAN" "$RESET"

if [ ! -t 0 ]; then
    debug 'Following the log in non-interactive mode.'
    tail -n 0 -F "$LOG" | format_log 1
    exit
fi

monitor_dir=$(mktemp -d)
mkfifo "$monitor_dir/log"
exec 3<> "$monitor_dir/log"
tail -n 0 -F "$LOG" > "$monitor_dir/log" 3>&- &
tail_pid=$!
format_log 1 < "$monitor_dir/log" 3>&- &
format_pid=$!

cleanup() {
    kill "$tail_pid" 2>/dev/null || true
    wait "$tail_pid" 2>/dev/null || true
    exec 3>&-
    wait "$format_pid" || true
    rm "$monitor_dir/log"
    rmdir "$monitor_dir"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP

debug 'Starting the interactive live log monitor.'
controls
while IFS= read -r -s -n 1 command; do
    case "$command" in
        r|R)
            debug 'Restart command received.'
            if ! restart_server; then
                printf 'Restart failed. Use s for status or r to retry.\n' >&2
            elif next_info=$(python3 "$SERVER" --monitor-info); then
                if [ "${next_info#*$'\n'}" != "$LOG" ]; then
                    trap - EXIT
                    cleanup
                    if [ "$DEBUG" -eq 1 ]; then
                        exec "$0" --no-open --debug
                    fi
                    exec "$0" --no-open
                fi
            else
                printf 'Cannot locate the restarted server log. Quit and reattach.\n' >&2
            fi
            ;;
        s|S)
            debug 'Status command received.'
            heading 'SERVER // STATUS'
            if ! python3 "$SERVER" status; then
                printf 'Status check failed. Use r to restart the server.\n' >&2
            fi
            ;;
        q|Q)
            debug 'Detach command received.'
            printf '\nDetached; the server keeps running.\n'
            break
            ;;
        x|X)
            debug 'Stop command received.'
            if python3 "$SERVER" stop; then
                break
            fi
            printf 'Stop failed. The monitor is still attached.\n' >&2
            ;;
        d|D)
            if [ "$DEBUG" -eq 1 ]; then
                DEBUG=0
                printf '\nDebug mode disabled.\n'
            else
                DEBUG=1
                printf '\nDebug mode enabled.\n'
                debug 'Interactive debug mode enabled.'
            fi
            controls
            ;;
        h|H|\?) controls ;;
        ''|$'\r') ;;
        *) printf '\nUnknown command: %s. Press h for help.\n' "$command" >&2 ;;
    esac
done