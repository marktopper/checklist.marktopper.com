# Pocket for Windows

To run from main, choose **Actions → Pocket Windows rehearsal → Run workflow** on GitHub. The test-only branch feature/mdd/checklist-windows-rehearsal triggers a GitHub-hosted Windows Server 2025 x64 VM when the Windows sample or workflow changes. Run only on a fresh disposable runner. It uses the installed .NET Framework compiler and Inno Setup 6. The job builds the unsigned sample on the VM. It never uploads installers, executables, account information or private user files.

Each variant installs 1.1 cleanly, opens a WinForms window, checks the installed PE architecture and launches a 64-bit process. It saves the blue theme and removes the app under a keep-data policy. A separate install of 1.0 verifies the preference across launches before upgrading to 1.1. The broken candidate ignores the saved theme. The repaired build must restore it.

The expected measurements are c207, c208 and c212 passing, and c209 failing only for the broken sample. These cover this one x64 VM profile. A shown window does not verify physical display behavior, accessibility or usability. Signing, Windows client editions, SmartScreen, other CPU architectures and store delivery remain untested. The workflow logs a synthetic POCKET_WINDOWS summary for local Guest rehearsal only.
