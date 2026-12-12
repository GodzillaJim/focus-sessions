# 0009. Stay unsigned for now

- **Status:** Accepted
- **Date:** 2026-12-12
- **Issue:** #68

## Context

Windows can't tell who published an unsigned app. SmartScreen warns the first time it runs (_More
info → Run anyway_), and Smart App Control, where it is on,
[blocks unknown unsigned code](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/overview)
with no exception for single apps.

Signing would get past Smart App Control. It would not remove the SmartScreen warning at once:
[reputation](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation) takes
"several weeks and hundreds of clean installs", and EV certificates no longer skip that.

The options for one person with a free app, at December 2026 prices:

| Option                                                                                                 | Cost                                             | Fit                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Certum Open Source, in the cloud](https://shop.certum.eu/open-source-code-signing-on-simplysign.html) | €49                                              | The best fit. Individuals with a public project; [ID and a utility bill](https://support.certum.eu/en/code-signing-required-documents/); revoked if used on software that is sold; a phone code before signing |
| [Azure Artifact Signing](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart)          | About $10 a month                                | Individuals in the US and Canada only                                                                                                                                                                          |
| [SSL.com](https://www.ssl.com/products/software-integrity/code-signing/iv/)                            | $129 a year, plus cloud signing from $180 a year | Works, for much more                                                                                                                                                                                           |
| [SignPath Foundation](https://signpath.org/terms)                                                      | Free                                             | Needs builds on GitHub's machines ([ADR 0008](0008-local-checks-instead-of-hosted-ci.md) rules that out) and a known project                                                                                   |
| [Microsoft Store](https://learn.microsoft.com/windows/apps/package-and-deploy/code-signing-options)    | Free                                             | Microsoft signs the package, with no warnings, but only for installs from the Store; needs a separate MSIX build                                                                                               |

## Decision

Releases stay unsigned for now. The README says so, explains each thing Windows shows because of it,
and how to check a download against the SHA-256 on its release page.

## Consequences

- Nothing to pay, renew or enter at release time, and no legal name in a certificate.
- Some people will stop at the warning, and the app may not run where Smart App Control is on.
- Updates are checked by checksum, not by signature ([security.md](../security.md)).
- Worth looking at again if people report being blocked, or before promoting the app more widely.
  Certum is the one to try first; check prices and terms again.
- Signing is hard to go back on. An unsigned copy accepts a signed update, but electron-updater in a
  signed copy refuses any update not signed under the same name. Once signed, every later release has
  to be.
