# Round 9 tutorial guide and spotlight

Implemented the six approved items on the existing Rounds 6–8 work. The guide still has seven numbered steps and ends quietly. The workspace opens the tutorial catalog in its own tab.

## What changed

- **Naming.** Ordinary Young creation now chooses λ, μ, ν, λ₂, μ₂, ν₂, and so on. It skips names already in use, including a matching Unicode display name. The guide uses the ordinary creation path. Selecting Young therefore opens its Input panel as it does outside the guide.
- **Equivalent actions.** The guide accepts the Assets context menu for Open and New, Enter on a selected and focused tile, and both product routes to Add panel. A relevant menu rises above the dim layer while the tutorial guard keeps unrelated actions blocked.
- **Touch.** The guide uses pointer-aware copy. It reuses the workspace's double-tap, long-press, multiple-selection and pointer-drag paths. The UI test has a touch-only run at 1024×768 using CDP touch events.
- **Split tip.** After drawing μ, the bar offers an unnumbered Tip with Next already enabled. Dragging λ into the left pane shows “Nice — both at once!” Opening Assets for operand selection temporarily replaces λ after a successful tip. The selection step offers an optional click or tap on the λ tab to restore the split.
- **Result note and homepage.** The result note keeps its title, equation, Show me how button and icon ×. The homepage has a same-tab Tutorials link with English and Simplified Chinese labels.

## Guide input paths

| Step | Mouse and keyboard | Touch |
| --- | --- | --- |
| 1 · Create λ | New object, + → New object, or right-click blank Assets → New. Choose Young in the picker. | Tap New object or use +. Tap Young. |
| 2 · Draw λ | Double-click the λ tile, right-click → Open, or select and focus the tile and press Enter. Click the cells. | Double-tap the tile or long-press → Open. Tap the cells. |
| 3 · Create μ | + next to the tabs → New object, or right-click blank Assets → New. Choose Young. | Tap +, New object and Young. |
| 4 · Draw μ | Use the same display and drawing paths as λ. | Double-tap the tile or long-press → Open. Tap the cells. |
| Tip · Split | Drag the λ tab onto the left pane. Focusing the left pane and selecting the λ tab also works. Next can skip the action. | Drag the λ tab with a finger or tap Next. |
| 5 · Select operands | Select λ and Ctrl/Cmd-click μ. Reopen Assets if needed. If the tip was completed, selecting the λ tab restores the split. | Tap λ, long-press it and tap Select multiple, then tap μ. Tap Assets to reopen it or λ to restore the split when prompted. |
| 6 · Add LR | Use Add panel or + → Add panel. Activate the Littlewood–Richardson checkbox. | Tap either picker route and tap the checkbox. |
| 7 · Compute | Activate Compute and Done. The step cues Stable (GL) or Back when recovery is needed. | Tap Compute and Done. The same recovery controls accept taps. |

The two-step Show me how flow uses the same diagram cells and Compute controls. Next, Back, Done and × accept taps throughout. The original λ-only 14-box limit and the 15-box combined limit stay in place.

## UI removal pass

Driver.js and Apple TipKit guided the density. The guide bar shows progress or Tip, one instruction, ×, Back when available and one primary action. Hints appear only in response to an action. The result note keeps one title, the equation, Show me how and ×. Removed “Here's your answer!”, the interpretation, “Want to try your own?”, the Guide me and All tutorials links, and the text Close control. The homepage link replaces the preparation status.

## Files changed

- Workspace and tutorial behavior in `js/math_workspace.js`, `js/math_workspace_tutorials.js` and `js/math_workspace_tutorial_catalog.js`.
- Tutorial styles and cache queries in `css/math_workspace_tutorials.css`, `math_workspace.html` and `math_workspace_tutorials.html`.
- Homepage and translations in `index.html` and `js/i18n/index_locales.js`.
- Tests in `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_tutorial_young_lr_ui_test.js`, `js/math_workspace_creation_groups_ui_test.js` and `js/index_i18n_ui_test.js`. The monkey test exercises the two-step walkthrough and the guide's λ drawing step, so the new tip is outside its existing step set.
- Rules in `implement_plan/math_workspace_tutorial_principles.md` and this report.

## Verification and open issues

- `node js/math_workspace_tutorial_input_test.js` passed all eight checks. `node --check` passed for all eight JavaScript files changed in Round 9. `git diff --check` passed.
- A static VM check passed for both homepage locale registrations, the same-tab link, the removed key and the cache query. A separate VM check exercised the production naming function and passed for the first seven names and an existing Unicode λ.
- `node js/index_i18n_ui_test.js` stayed pending in the sandbox and was stopped. Browser tests cannot run here. The six scripted Edge runs, the touch and mouse drag checks, the monkey runs, and the before/after screenshots remain unverified.
- Two supplemental Node tests reproduced pre-existing failures against the checked-in source. `js/math_workspace_creation_test.js` fails its display-route classification assertion. `js/math_workspace_assets_test.js` fails during fixture initialization because its VM lacks `MathWorkspaceSlicing`.

No commit was created.
