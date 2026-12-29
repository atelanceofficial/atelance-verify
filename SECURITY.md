# Security

## Reporting a problem

Please report a security problem privately. On the **Security** tab of this repository, choose **Report a vulnerability**. If you don’t see that button, open an issue that only asks for a private contact, without any details of the problem.

Say what you did, what happened and which version it was. The version is at the bottom of the website, and `python -m atelance_verify --version` prints that of the command-line tool. Please leave out private files, passwords and keys, and use made-up data instead.

Fixes go into the current version: browser tool 2.x, command-line tool 0.3.x. Neither of them has been audited by an independent party.

## What counts

- A way to make the website send anything about a file to anyone.
- A file, a file name, a pasted text or a link that runs code or changes the page around it.
- “It matches” for a file that doesn’t match.
- Text from a file in a saved or printed report.
- Output from the command-line tool that controls the terminal, or a report that loads or runs something.
- A repository that makes the command-line tool start a program or open a connection.

## What to know

- **A match shows that a file hasn’t changed. It doesn’t show that the file is safe.** Verify doesn’t look for malware.
- **The result is only as trustworthy as the source of the checksum.** Verify doesn’t check the signature of a signed list. The value in a verification link comes from whoever made the link, and the page says so.
- **MD5 and SHA-1 are weak.** Somebody can make two different files with the same value. Verify tells you when no stronger checksum was given.
- **The rules in `site/_headers` limit the page only.** They don’t limit browser extensions or other software on your device.
- **The command-line tool runs your Git, with your settings.** A repository can contain Git settings that make Git start other programs. Verify switches off the filters, hooks and file watchers, doesn’t open submodules, fetches nothing and never starts a Git that lies inside the project. An ordinary `git status` does start such programs, so run it only in repositories you trust. Python has a trap of its own: inside the folder of a project you don’t trust, start Verify with `atelance-verify`. With `python -m atelance_verify`, Python may run files of that project.
- **Reports contain names and paths.** They can be sensitive.
