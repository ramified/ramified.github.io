Implemented the nine-step tropical tutorial, the result walkthrough, term-order preservation and Frame-aware label placement.

**Files changed**
- Workspace slice explorer, generated editor bundles and manifest, and `DIVERGENCE.md`.
- Tutorial catalog, engine and both workspace HTML pages.
- Tropical and tutorial tests, shared browser helpers and monkey-test registration.

The engine changes preserve Escape inside the editor and keep the guide clear of the picture and controls on phones. No additional permanent UI controls were needed.

**Tests**

| Check | Result |
|---|---|
| Native editor build and `--check` | Passed |
| Tropical tests | Passed |
| Slicing tests | Passed |
| Tutorial input tests | Passed |
| Calculator draft tests | Passed |
| Browser-test syntax checks | Passed |
| `git diff --check` | Passed |

**Open issues**

Edge execution, viewport verification and screenshots remain pending in the main session, as specified. The browser tests cover all six requested viewport sizes.

Existing projection changes were preserved. No standalone or archive files were changed. Nothing was committed.