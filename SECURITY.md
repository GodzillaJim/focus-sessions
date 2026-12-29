# Security

## Report a vulnerability

**[Report it privately on GitHub](https://github.com/GodzillaJim/focus-sessions/security/advisories/new).**
Only you and the maintainer can see it. You need a GitHub account. Please don't open a public issue.

It helps to include:

- the version of Focus Sessions (_Settings → Data_) and of Windows
- what someone could do with it, and what they would need first
- the steps to show it

This is a free project looked after by one person, so there is no guaranteed response time and no
reward. You will be told what was decided, and credited in the release notes if you would like that.

## Which versions get fixes

Only the [latest release](https://github.com/GodzillaJim/focus-sessions/releases/latest). The installed
app updates itself; the portable one has to be downloaded again.

## Already known

- **The app isn't code-signed**, so Windows warns about it, and updates are checked by checksum and not
  by signature ([the decision](docs/adr/0009-stay-unsigned-for-now.md)).
- **Someone who can already run programs as you can read your data.** The database isn't encrypted.

The [security review](docs/security.md) has the threat model, what was checked and the other accepted
risks.
