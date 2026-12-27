"""Opt-in, conflict-safe shell shortcuts for the game server."""

import argparse
import base64
import os
from pathlib import Path
import re
import shlex
import stat
import subprocess
import sys
import tempfile


START = "# >>> games game-server aliases >>>\n"
END = "# <<< games game-server aliases <<<\n"
LEGACY_START = "# >>> gry-darka game-server aliases >>>\n"
LEGACY_END = "# <<< gry-darka game-server aliases <<<\n"
SCRIPT = Path(__file__).resolve().with_name("game-server.sh")
GAME_SCRIPT = SCRIPT.parent.parent / "start-here.sh"
SWIFT_SCRIPT = SCRIPT.with_name("game-shortcut.swift")
SWIFT = "/usr/bin/swift"


def managed_range(text):
    markers = [(start, end) for start, end in ((START, END), (LEGACY_START, LEGACY_END))
               if start in text or end in text]
    if not markers:
        return None
    if len(markers) != 1:
        raise ValueError("Ambiguous alias markers; configuration left unchanged.")
    opening, closing = markers[0]
    if text.count(opening) != 1 or text.count(closing) != 1:
        raise ValueError("Ambiguous alias markers; configuration left unchanged.")
    start = text.index(opening)
    end = text.index(closing)
    if end < start or (start and text[start - 1] != "\n"):
        raise ValueError("Invalid alias markers; configuration left unchanged.")
    return start, end + len(closing)


def alias_entry(name, command, prefix="games"):
    return "".join([
        f"if command -v {name} >/dev/null 2>&1; then\n",
        f"    printf '%s\\n' '{prefix}: {name} already exists; shortcut skipped.' >&2\n",
        "else\n",
        f"    alias {name}={shlex.quote(command)}\n",
        "fi\n",
    ])


def alias_block(names, script=None, *, legacy=False):
    prefix = "gry-darka" if legacy else "games"
    lines = [LEGACY_START if legacy else START]
    for name in names:
        target = script if script is not None else (GAME_SCRIPT if name == "game" and not legacy else SCRIPT)
        command = shlex.quote(str(target))
        lines.append(alias_entry(name, command, prefix))
    lines.append(LEGACY_END if legacy else END)
    return "".join(lines)


def relocatable_entries(names):
    source = SWIFT_SCRIPT.read_bytes()
    try:
        result = subprocess.run(
            [SWIFT, "-e", source.decode(), "create", str(GAME_SCRIPT.parent)],
            capture_output=True, text=True, check=True, timeout=30,
        )
    except (OSError, subprocess.SubprocessError) as error:
        raise ValueError("Could not create a macOS bookmark; check that Swift command-line tools work.") from error
    fields = result.stdout.split()
    if len(fields) != 3 or not all(field.isdecimal() for field in fields[1:]):
        raise ValueError("Could not create a repository bookmark.")
    base64.b64decode(fields[0], validate=True)
    encoded_source = base64.b64encode(source).decode()
    encoded_path = base64.b64encode(os.fsencode(str(GAME_SCRIPT.parent))).decode()
    entries = {}
    for name in names:
        arguments = shlex.join(["run", *fields, name])
        command = f'{SWIFT} -e "$(printf %s {encoded_source} | /usr/bin/base64 -D)" {arguments}'
        entry = alias_entry(name, command)
        entries[name] = f"# games relocatable {name} {encoded_path} {fields[1]} {fields[2]}\n" + entry
    return entries


def existing_relocatable(block, name):
    pattern = (rf"(?m)^# games relocatable {re.escape(name)} ([A-Za-z0-9+/=]+) (\d+) (\d+)\n"
               rf"if command -v {re.escape(name)} >/dev/null 2>&1; then\n"
               rf"    printf '%s\\n' 'games: {re.escape(name)} already exists; shortcut skipped.' >&2\n"
               rf"else\n    alias {re.escape(name)}=([^\n]+)\nfi\n")
    match = re.search(pattern, block)
    if not match:
        return None
    try:
        path = Path(os.fsdecode(base64.b64decode(match[1], validate=True)))
        command = shlex.split(match[4])
    except (ValueError, UnicodeError):
        return None
    if len(command) != 1 or not command[0].startswith(f"{SWIFT} -e "):
        return None
    return match.start(), match.end(), path, int(match[2]), int(match[3])


def direct_entry(block, name):
    match = re.search(rf"(?m)^    alias {re.escape(name)}=(.+)$", block)
    if not match:
        return None
    try:
        outer = shlex.split(match[1])
        command = shlex.split(outer[0]) if len(outer) == 1 else []
    except ValueError:
        return None
    if len(command) != 1:
        return None
    path = Path(command[0])
    expected = alias_block([name], path)[len(START):-len(END)]
    index = block.find(expected)
    if index < 0:
        return None
    return index, index + len(expected), path


def legacy_alias_names(block):
    definitions = re.findall(r"^    alias (game-server|game)=(.+)$", block, re.MULTILINE)
    names = [name for name, _ in definitions]
    if names and len(names) == len(set(names)):
        command = shlex.split(definitions[0][1])
        arguments = shlex.split(command[0]) if len(command) == 1 else []
        if len(arguments) == 1 and block == alias_block(names, arguments[0], legacy=True):
            return names
    raise ValueError("Unrecognized legacy aliases; configuration left unchanged.")


def shell_config(shell):
    name = Path(shell).name
    if name not in ("zsh", "bash"):
        raise ValueError("Only zsh and bash are supported; no configuration changed.")
    if name == "zsh":
        # Ask zsh itself: startup files may set ZDOTDIR.
        result = subprocess.run(
            [shell, "-lic", 'printf "\\0%s\\0" "${ZDOTDIR:-$HOME}/.zshrc"'],
            capture_output=True, text=True, check=True, timeout=15,
        )
        fields = result.stdout.split("\0")
        if len(fields) != 3 or not fields[1].startswith("/"):
            raise ValueError("Could not determine zsh startup file safely.")
        return Path(fields[1]).resolve()
    home = Path.home()
    for filename in (".bash_profile", ".bash_login", ".profile"):
        path = home / filename
        if path.exists():
            return path.resolve()
    return home / ".bash_profile"


def available(shell, name):
    result = subprocess.run(
        [shell, "-lic",
         'if command -v "$1" >/dev/null 2>&1; then '
         'printf "\\0occupied\\0"; else printf "\\0available\\0"; fi',
         "game-server-alias-check", name],
        capture_output=True, text=True, timeout=15,
    )
    fields = result.stdout.split("\0")
    if result.returncode != 0 or len(fields) != 3 or fields[1] not in ("available", "occupied"):
        raise ValueError(
            f"Conflict check failed for {name}: {result.stderr.strip() or result.returncode}"
        )
    return fields[1] == "available"


def write_config(path, original, updated):
    if path.exists() and path.read_text() != original:
        raise ValueError("Shell configuration changed during installation; please retry.")
    mode = stat.S_IMODE(path.stat().st_mode) if path.exists() else 0o600
    backup = None
    if path.exists():
        with tempfile.NamedTemporaryFile(
            mode="w", prefix=f"{path.name}.games-backup-", dir=path.parent,
            delete=False,
        ) as file:
            file.write(original)
            backup = file.name
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", prefix=f"{path.name}.games-", dir=path.parent, delete=False,
        ) as file:
            temporary = Path(file.name)
            file.write(updated)
            file.flush()
            os.fchmod(file.fileno(), mode)
        temporary.replace(path)
    finally:
        if temporary is not None and temporary.exists():
            temporary.unlink()
    if backup:
        print(f"Configuration backup: {backup}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("install-aliases", "uninstall-aliases", "ensure-game"))
    parser.add_argument("--with-game", action="store_true")
    args = parser.parse_args()
    if args.with_game and args.action != "install-aliases":
        parser.error("--with-game requires install-aliases")
    shell = os.environ.get("SHELL", "")
    if not shell:
        raise ValueError("SHELL is unset; no configuration changed.")
    config = shell_config(shell)
    original = config.read_text() if config.exists() else ""
    region = managed_range(original)
    if args.action == "uninstall-aliases":
        if region is None:
            print("No managed aliases installed.")
            return
        start, end = region
        write_config(config, original, original[:start] + original[end:])
        print(f"Removed managed aliases from {config}. Open a new terminal to apply.")
        print("Existing terminals retain their aliases until closed or manually unaliased.")
        return
    if args.action == "ensure-game":
        if region is not None:
            start, end = region
            block = original[start:end]
            if block.startswith(LEGACY_START):
                names = legacy_alias_names(block)
                if "game" not in names and available(shell, "game"):
                    names.append("game")
                elif "game" not in names:
                    print("Skipped game: an alias, function, builtin or command already exists.")
                entries = relocatable_entries(names)
                write_config(config, original, original[:start] + START
                             + "".join(entries[name] for name in names) + END + original[end:])
                print(f"Updated managed aliases in {config}. Open a new terminal to apply.")
                return
        else:
            block = START + END
        replacements = []
        for name in ("game-server", "game"):
            existing = existing_relocatable(block, name)
            if existing:
                first, last, old_root, device, inode = existing
                current = GAME_SCRIPT.parent.stat()
                if ((old_root == GAME_SCRIPT.parent and (device, inode) != (current.st_dev, current.st_ino))
                        or (old_root != GAME_SCRIPT.parent and not old_root.exists())):
                    replacements.append((first, last, name))
                continue
            existing = direct_entry(block, name)
            if existing:
                first, last, target = existing
                old_root = target.parent.parent if target.name == "game-server.sh" else target.parent
                expected_name = target.name in (("start-here.sh", "game-server.sh") if name == "game"
                                                else ("game-server.sh",))
                if expected_name and (old_root == GAME_SCRIPT.parent or not old_root.exists()):
                    replacements.append((first, last, name))
                else:
                    print(f"Skipped {name}: an existing managed shortcut was left unchanged.")
            elif re.search(rf"(?m)^    alias {re.escape(name)}=", block):
                print(f"Skipped {name}: an unrecognized managed shortcut was left unchanged.")
        if not re.search(r"(?m)^    alias game=", block):
            if available(shell, "game"):
                replacements.append((len(block) - len(END), len(block) - len(END), "game"))
            else:
                print("Skipped game: an alias, function, builtin or command already exists.")
        if not replacements:
            return
        entries = relocatable_entries([name for _, _, name in replacements])
        for first, last, name in sorted(replacements, reverse=True):
            block = block[:first] + entries[name] + block[last:]
        if region is not None:
            updated = original[:start] + block + original[end:]
        else:
            separator = "\n" if original and not original.endswith("\n") else ""
            updated = original + separator + block
        write_config(config, original, updated)
        print(f"Updated shortcuts in {config}. Open a new terminal to use them.")
        return
    if region is not None:
        start, end = region
        if original.startswith(LEGACY_START, start):
            names = legacy_alias_names(original[start:end])
            entries = relocatable_entries(names)
            write_config(config, original, original[:start] + START
                         + "".join(entries[name] for name in names) + END + original[end:])
            print(f"Updated managed aliases in {config}. Open a new terminal to apply.")
            return
        print(f"Managed aliases already present in {config}; nothing changed.")
        print("To change the selection, uninstall first, then install again.")
        return
    names = ["game-server", "game"] if args.with_game else ["game-server"]
    free = []
    for name in names:
        if available(shell, name):
            free.append(name)
        else:
            print(f"Skipped {name}: an alias, function, builtin or command already exists.")
    if not free:
        print("No available shortcuts; configuration unchanged.")
        return
    entries = relocatable_entries(free)
    separator = "\n" if original and not original.endswith("\n") else ""
    write_config(config, original, original + separator + START
                 + "".join(entries[name] for name in free) + END)
    print(f"Installed {', '.join(free)} in {config}. Open a new terminal to use them.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        print(f"Alias setup failed: {error}", file=sys.stderr)
        sys.exit(1)
