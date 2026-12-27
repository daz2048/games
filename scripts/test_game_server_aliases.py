import importlib.util
import os
from pathlib import Path
import pty
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock


SCRIPT = Path(__file__).with_name("game-server-aliases.py")
WRAPPER = SCRIPT.with_name("game-server.sh")
LAUNCHER = SCRIPT.parent.parent / "start-here.sh"
spec = importlib.util.spec_from_file_location("game_server_aliases", SCRIPT)
aliases = importlib.util.module_from_spec(spec)
spec.loader.exec_module(aliases)


class AliasTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.home = Path(self.directory.name)
        self.config = self.home / ".zshrc"
        self.env = {
            **os.environ, "HOME": str(self.home), "ZDOTDIR": str(self.home),
            "SHELL": "/bin/zsh",
        }

    def run_wrapper(self, *args, success=True):
        result = subprocess.run(
            ["/bin/bash", str(WRAPPER), *args], env=self.env,
            capture_output=True, text=True, timeout=30,
        )
        self.assertEqual(result.returncode == 0, success, result.stdout + result.stderr)
        return result

    def shell(self, code, shell="/bin/zsh"):
        result = subprocess.run(
            [shell, "-lic", code], env=self.env,
            capture_output=True, text=True, timeout=15, cwd="/",
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        return result

    def ensure_game(self):
        return subprocess.run(
            [sys.executable, str(SCRIPT), "ensure-game"], env=self.env,
            capture_output=True, text=True, check=True, timeout=30,
        )

    def test_compact_help_points_to_full_guide(self):
        output = self.run_wrapper("-h").stdout
        self.assertTrue(output.startswith("Usage:"))
        self.assertIn("QUICK START:", output)
        self.assertIn("--no-open", output)
        self.assertIn("-h --full", output)
        self.assertNotIn("Troubleshooting", output)

    def test_help_colors_and_plain_output(self):
        env = {**self.env, "TERM": "xterm-256color"}
        env.pop("NO_COLOR", None)
        command = ["/bin/bash", str(WRAPPER), "--help", "--full"]
        plain = subprocess.run(
            command, env=env, capture_output=True, text=True, check=True, timeout=15,
        ).stdout
        self.assertNotIn("\033", plain)
        for overrides, colored in (({}, True), ({"NO_COLOR": "1"}, False), ({"TERM": "dumb"}, False)):
            with self.subTest(overrides=overrides):
                master, slave = pty.openpty()
                try:
                    process = subprocess.Popen(
                        command, env={**env, **overrides}, stdout=slave, stderr=subprocess.PIPE,
                    )
                    os.close(slave)
                    slave = None
                    output = bytearray()
                    while True:
                        try:
                            chunk = os.read(master, 4096)
                        except OSError as error:
                            if error.errno != 5:
                                raise
                            break
                        if not chunk:
                            break
                        output.extend(chunk)
                    _, errors = process.communicate(timeout=15)
                    self.assertEqual(process.returncode, 0, errors)
                finally:
                    os.close(master)
                    if slave is not None:
                        os.close(slave)
                text = output.decode().replace("\r\n", "\n")
                self.assertEqual("\033[" in text, colored)
                self.assertEqual(re.sub(r"\033\[[0-9;]*m", "", text), plain)
                if colored:
                    for fragment in (
                        "\033[36mOPTIONS:", "\033[36mQUICK START:", "\033[36mServer:",
                        "\033[36mMonitor:", "\033[32m--install-aliases",
                        "\033[32mr\033[0m restart", "\033[31m5xx red",
                    ):
                        self.assertIn(fragment, text)

    def test_install_forward_arguments_repeat_and_uninstall(self):
        original = "# existing settings\nalias ga='git add'\n"
        self.config.write_text(original)
        self.config.chmod(0o640)
        self.run_wrapper("--install-aliases", "--with-game")
        installed = self.config.read_text()
        self.assertIn("alias game-server=", installed)
        self.assertIn("alias game=", installed)
        self.assertEqual(installed.count("alias ga="), 1)
        self.assertEqual(self.config.stat().st_mode & 0o777, 0o640)
        backups = list(self.home.glob(".zshrc.games-backup-*"))
        self.assertEqual(len(backups), 1)
        self.assertEqual(backups[0].read_text(), original)
        self.assertIn("GAME SERVER // HELP", self.shell("game-server --help").stdout)
        self.assertIn("GAME SERVER // HELP", self.shell("game --help").stdout)
        self.assertIn("git add", self.shell("alias ga").stdout)
        self.run_wrapper("--install-aliases", "--with-game")
        self.assertEqual(self.config.read_text(), installed)
        self.run_wrapper("--uninstall-aliases")
        self.assertEqual(self.config.read_text(), original)
        self.run_wrapper("--uninstall-aliases")
        self.assertEqual(self.config.read_text(), original)

    def test_install_migrates_legacy_block_preserving_shortcuts_and_backup(self):
        legacy = aliases.alias_block(["game-server", "game"], "/old checkout/game-server.sh", legacy=True)
        original = "# user settings\n" + legacy + "# final setting\n"
        self.config.write_text(original)
        self.run_wrapper("--install-aliases")
        self.assertIn(aliases.START, self.config.read_text())
        self.assertTrue(self.config.read_text().endswith("# final setting\n"))
        backup, = self.home.glob(".zshrc.games-backup-*")
        self.assertEqual(backup.read_text(), original)
        self.assertIn("GAME SERVER // HELP", self.shell("game --help").stdout)

    def test_uninstall_removes_legacy_block(self):
        original = "# user settings\n"
        self.config.write_text(original + aliases.alias_block(["game-server"], legacy=True))
        self.run_wrapper("--uninstall-aliases")
        self.assertEqual(self.config.read_text(), original)

    def test_mixed_legacy_and_current_markers_are_rejected(self):
        with self.assertRaisesRegex(ValueError, "Ambiguous"):
            aliases.managed_range(aliases.LEGACY_START + aliases.END)

    def test_primary_only(self):
        self.run_wrapper("--install-aliases")
        self.assertIn("alias game-server=", self.config.read_text())
        self.assertNotIn("alias game=", self.config.read_text())

    def test_root_launcher_installs_only_when_starting(self):
        launcher = self.home / "start-here.sh"
        shutil.copyfile(LAUNCHER, launcher)
        scripts = self.home / "scripts"
        scripts.mkdir()
        server = scripts / "game-server.sh"
        server.write_text("#!/bin/sh\nprintf 'server:%s\\n' \"$*\"\n")
        server.chmod(0o700)
        bin_dir = self.home / "bin"
        bin_dir.mkdir()
        python = bin_dir / "python3"
        python.write_text("#!/bin/sh\nprintf '%s\\n' \"$*\" >> \"$CALLS\"\n")
        python.chmod(0o700)
        calls = self.home / "calls"
        env = {**self.env, "PATH": f"{bin_dir}:{self.env['PATH']}", "CALLS": str(calls)}
        for args in ((), ("--no-open",), ("--restart", "-debug")):
            result = subprocess.run(
                ["/bin/bash", str(launcher), *args], env=env,
                capture_output=True, text=True, check=True, timeout=15,
            )
            self.assertIn("server:--open", result.stdout)
        self.assertEqual(len(calls.read_text().splitlines()), 3)
        for args in (("--help",), ("status",), ("--uninstall-aliases",), ("--invalid",)):
            subprocess.run(
                ["/bin/bash", str(launcher), *args], env=env,
                capture_output=True, text=True, check=True, timeout=15,
            )
        self.assertEqual(len(calls.read_text().splitlines()), 3)

    def test_ensure_game_adds_to_existing_block_and_is_idempotent(self):
        self.run_wrapper("--install-aliases")
        self.ensure_game()
        installed = self.config.read_text()
        self.assertEqual(installed.count(aliases.START), 1)
        self.assertIn("alias game-server=", installed)
        self.assertIn("GAME SERVER // HELP", self.shell("game --help").stdout)
        self.ensure_game()
        self.assertEqual(self.config.read_text(), installed)
        self.run_wrapper("--uninstall-aliases")
        self.assertEqual(self.config.read_text(), "")

    def test_ensure_game_respects_conflict(self):
        original = "game() { echo occupied; }\n"
        self.config.write_text(original)
        result = self.ensure_game()
        self.assertIn("Skipped game:", result.stdout)
        self.assertEqual(self.config.read_text(), original)

    def test_ensure_game_upgrades_old_managed_shortcut(self):
        self.config.write_text(aliases.alias_block(["game-server", "game"], aliases.SCRIPT))
        self.ensure_game()
        self.assertIn("GAME SERVER // HELP", self.shell("game --help").stdout)
        self.assertIn("GAME SERVER // HELP", self.shell("game-server --help").stdout)

    def test_ensure_game_migrates_legacy_block(self):
        self.config.write_text(aliases.alias_block(["game-server"], legacy=True))
        self.ensure_game()
        self.assertIn(aliases.START, self.config.read_text())
        self.assertIn("GAME SERVER // HELP", self.shell("game --help").stdout)
        self.run_wrapper("--install-aliases", "--with-game")
        self.run_wrapper("--uninstall-aliases")
        self.assertEqual(self.config.read_text(), "")

    def test_alias_and_function_conflicts_leave_config_unchanged(self):
        for definition in ("alias game='echo occupied'\n", "game() { echo occupied; }\n"):
            with self.subTest(definition=definition):
                original = "alias game-server='echo reserved'\n" + definition
                self.config.write_text(original)
                result = self.run_wrapper("--install-aliases", "--with-game")
                self.assertIn("Skipped game-server", result.stdout)
                self.assertIn("Skipped game:", result.stdout)
                self.assertEqual(self.config.read_text(), original)

    def test_executable_conflict_skips_only_that_name(self):
        executable = self.home / "game"
        executable.write_text("#!/bin/sh\nexit 0\n")
        executable.chmod(0o700)
        self.config.write_text(f"export PATH={shlex.quote(str(self.home))}:$PATH\n")
        result = self.run_wrapper("--install-aliases", "--with-game")
        self.assertIn("Skipped game:", result.stdout)
        self.assertIn("alias game-server=", self.config.read_text())
        self.assertNotIn("alias game=", self.config.read_text())

    def test_load_guard_preserves_new_command_and_local_alias(self):
        self.run_wrapper("--install-aliases", "--with-game")
        executable = self.home / "game"
        executable.write_text("#!/bin/sh\nprintf 'external-command\\n'\n")
        executable.chmod(0o700)
        self.config.write_text(
            f"export PATH={shlex.quote(str(self.home))}:$PATH\n" + self.config.read_text()
        )
        self.assertIn("external-command", self.shell("game").stdout)
        result = self.shell("alias game-server='echo local'; source ~/.zshrc\nalias game-server")
        self.assertIn("local", result.stdout)
        self.assertIn("shortcut skipped", result.stderr)

    def test_bash_install_and_forwarding(self):
        self.env["SHELL"] = "/bin/bash"
        config = self.home / ".bash_profile"
        config.write_text("# bash settings\n")
        self.run_wrapper("--install-aliases")
        self.assertIn("GAME SERVER // HELP", self.shell("game-server --help", "/bin/bash").stdout)
        self.run_wrapper("--uninstall-aliases")
        self.assertEqual(config.read_text(), "# bash settings\n")

    def test_zdotdir_from_startup_configuration(self):
        config_directory = self.home / "shell settings"
        config_directory.mkdir()
        (self.home / ".zshenv").write_text(
            f"export ZDOTDIR={shlex.quote(str(config_directory))}\n"
        )
        self.run_wrapper("--install-aliases")
        self.assertFalse(self.config.exists())
        self.assertIn(aliases.START, (config_directory / ".zshrc").read_text())

    def test_symlinked_config_is_preserved(self):
        target = self.home / "dotfiles"
        target.write_text("# settings\n")
        self.config.symlink_to(target)
        self.run_wrapper("--install-aliases")
        self.assertTrue(self.config.is_symlink())
        self.assertIn(aliases.START, target.read_text())
        self.run_wrapper("--uninstall-aliases")
        self.assertEqual(target.read_text(), "# settings\n")

    def test_path_quoting_with_spaces_and_apostrophe(self):
        script = self.home / "game's directory" / "game-server.sh"
        script.parent.mkdir()
        script.write_text("#!/bin/sh\nprintf '<%s>\\n' \"$@\"\n")
        script.chmod(0o700)
        with mock.patch.object(aliases, "SCRIPT", script):
            self.config.write_text(aliases.alias_block(["game-server"]))
        self.assertEqual(self.shell("game-server 'one two' --debug").stdout, "<one two>\n<--debug>\n")

    def test_shortcuts_follow_renamed_repository_and_forward_arguments(self):
        repository = self.home / "original checkout"
        repository.mkdir()
        launcher = repository / "start-here.sh"
        launcher.write_text("#!/bin/sh\nprintf 'game:<%s>\\n' \"$@\"\n")
        launcher.chmod(0o700)
        scripts = repository / "scripts"
        scripts.mkdir()
        server = scripts / "game-server.sh"
        server.write_text("#!/bin/sh\nprintf 'server:<%s>\\n' \"$@\"\n")
        server.chmod(0o700)
        with mock.patch.object(aliases, "GAME_SCRIPT", launcher):
            entries = aliases.relocatable_entries(["game", "game-server"])
        self.config.write_text(aliases.START + entries["game"] + entries["game-server"] + aliases.END)
        destination = self.home / "other folder"
        destination.mkdir()
        renamed = destination / "renamed checkout"
        repository.rename(renamed)
        self.assertEqual(self.shell("game 'one two' --debug").stdout, "game:<one two>\ngame:<--debug>\n")
        self.assertEqual(self.shell("game-server status").stdout, "server:<status>\n")

    def test_shortcut_rejects_replaced_repository(self):
        repository = self.home / "original"
        repository.mkdir()
        launcher = repository / "start-here.sh"
        launcher.write_text("#!/bin/sh\nprintf 'wrong checkout\\n'\n")
        launcher.chmod(0o700)
        with mock.patch.object(aliases, "GAME_SCRIPT", launcher):
            entries = aliases.relocatable_entries(["game"])
        self.config.write_text(aliases.START + entries["game"] + aliases.END)
        launcher.unlink()
        repository.rmdir()
        repository.mkdir()
        launcher.write_text("#!/bin/sh\nprintf 'wrong checkout\\n'\n")
        launcher.chmod(0o700)
        result = subprocess.run(
            ["/bin/zsh", "-lic", "game"], env=self.env,
            capture_output=True, text=True, timeout=30, cwd="/",
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("wrong checkout", result.stdout)
        self.assertIn("start-here.sh", result.stderr)

    def test_running_installer_repairs_replaced_checkout(self):
        repository = self.home / "checkout"
        scripts = repository / "scripts"
        scripts.mkdir(parents=True)
        shutil.copyfile(SCRIPT, scripts / SCRIPT.name)
        shutil.copyfile(aliases.SWIFT_SCRIPT, scripts / aliases.SWIFT_SCRIPT.name)
        launcher = repository / "start-here.sh"
        launcher.write_text("#!/bin/sh\nprintf 'selected checkout\\n'\n")
        launcher.chmod(0o700)
        command = [sys.executable, str(scripts / SCRIPT.name), "ensure-game"]
        subprocess.run(command, env=self.env, capture_output=True, text=True, check=True, timeout=30)
        moved = self.home / "old checkout"
        repository.rename(moved)
        shutil.copytree(moved, repository)
        subprocess.run(command, env=self.env, capture_output=True, text=True, check=True, timeout=30)
        self.assertEqual(self.shell("game").stdout, "selected checkout\n")

    def test_malformed_markers_fail_without_changes(self):
        original = aliases.START + "# incomplete block\n"
        self.config.write_text(original)
        self.run_wrapper("--install-aliases", success=False)
        self.assertEqual(self.config.read_text(), original)
        self.run_wrapper("--uninstall-aliases", success=False)
        self.assertEqual(self.config.read_text(), original)

    def test_invalid_cli_and_unsupported_shell(self):
        self.run_wrapper("--with-game", success=False)
        self.run_wrapper("--install-aliases", "s", success=False)
        self.env["SHELL"] = "/bin/sh"
        self.run_wrapper("--install-aliases", success=False)
        self.assertFalse(self.config.exists())

    def test_builtin_and_failed_probe(self):
        self.assertFalse(aliases.available("/bin/zsh", "printf"))
        with mock.patch.object(subprocess, "run", return_value=subprocess.CompletedProcess(
            [], 2, "", "startup failed",
        )):
            with self.assertRaisesRegex(ValueError, "Conflict check failed"):
                aliases.available("/bin/zsh", "game-server")
        with mock.patch.object(subprocess, "run", return_value=subprocess.CompletedProcess(
            [], 0, "", "",
        )):
            with self.assertRaisesRegex(ValueError, "Conflict check failed"):
                aliases.available("/bin/zsh", "game-server")


if __name__ == "__main__":
    unittest.main()
