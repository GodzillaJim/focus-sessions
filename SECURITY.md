# Security

## Report a vulnerability

**Please don't put the details in a public issue.** Open an
[issue](https://github.com/GodzillaJim/focus-sessions/issues/new) that says only that you have found a
security problem, and the maintainer will arrange a private place to talk.

When you do, it helps to include:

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
