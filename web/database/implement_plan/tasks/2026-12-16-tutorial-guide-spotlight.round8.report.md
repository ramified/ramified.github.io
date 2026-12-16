# Tutorial guide spotlight · Round 8

Both Round 8 sections are implemented on top of the working tree for Rounds 6–7. The full guide runs from `1/7` through `7/7`. Done in either restricted mode dismisses the bar and spotlight and leaves the diagrams, LR result and panel layout in place. The free result mode still arranges the example. Show me how continues from that example and prompts the user to reopen displays if the necessary panels are unavailable.

The Tutorials link opens a separate tab with `target="_blank" rel="noopener"`. Catalog and result-note links use the tutorial tab. Guide me and Show me the result reset that tab to the initial workspace template. The template is taken at workspace initialization and excludes shared preferences. A launch takes no snapshot of the user's work. The tutorial storage keys, catalog-return handlers, and restore-on-close path were removed. Escape still dismisses an unfinished creation dialog along with the guide.

## Files changed

- `js/math_workspace.js` removes tutorial save and restore, resets from the initial template, and creates the named blank diagram in response to the user's Young tile selection. The Modify panel opens when the user chooses Modify.
- `js/math_workspace_tutorials.js` uses Done on the last step of both restricted modes and reserves result arrangement and the note for free result mode.
- `js/math_workspace_tutorial_catalog.js` adds the λ-only limit and copy, puts the LR payoff on the final guide step, and uses the existing panels in Show me how.
- `math_workspace.html` and `math_workspace_tutorials.html` update script cache queries. The workspace link opens a new tab.
- `js/math_workspace_tutorial_young_lr_ui_test.js`, `js/math_workspace_tutorial_monkey_ui_test.js`, and `js/math_workspace_tutorial_input_test.js` cover the changed progress, size boundary, quiet finish, and session behavior.
- `implement_plan/math_workspace_tutorial_principles.md` records the tab lifecycle, user-owned layout and contextual copy.

## Guide copy audit

| Step | Cue | Waiting hint | Completion |
| --- | --- | --- | --- |
| 1 · Create λ | Open New object and choose Young for λ. Search or filter cues refer to the open picker. | Create the λ diagram first. | Confirm and press Next. |
| 2 · Draw λ | Open the λ display and draw on its grid. The size cue says “That's too big — keep λ to 14 boxes or fewer.” | Draw a non-empty λ or use the same λ-only size hint. | Keep drawing or press Next. |
| 3 · Create μ | Open the + menu and choose Young for μ. The cue introduces the diagram at creation. | Create the μ diagram first. | Confirm and press Next. |
| 4 · Draw μ | Open the μ display and draw. The total limit refers to both existing diagrams. The Back cue also handles a λ with 15 boxes. | Draw a non-empty μ, shrink the total to 15, or go back to leave room for μ. | Keep drawing or press Next. |
| 5 · Select operands | Find the diagrams in Assets, select λ, then Ctrl/Cmd-click the second diagram. | Select both diagrams first. | Confirm and press Next. |
| 6 · Add LR panel | Open Add panel and tick Littlewood–Richardson Decomposition. | Add the Littlewood–Richardson panel first. | Confirm and press Next. |
| 7 · Compute | Close the picker or expand/select the LR panel when needed. Use Compute, recover via Stable (GL), or go back to shrink the diagrams. | Compute the product or go back to make the diagrams smaller. | “These are the LR coefficients — how often each shape appears. Press Done.” |

## UI removal pass

Driver.js and Apple TipKit guided the bar's density. The bar keeps its progress, ×, one instruction, ‹ Back from step 2, and one primary action. The contextual hint appears only on interaction. The former guide-only 8/8 note, duplicate equation, All tutorials link and Close button are gone from the restricted ending. The LR payoff moves into the last instruction. The existing free result note still has the introduction, equation, interpretation, Show me how prompt, Show me how, Guide me, All tutorials and Close. The keyboard Skip remains available for tests and debugging.

## Verification

- `node js/math_workspace_tutorial_input_test.js` passed all six checks.
- `node --check` passed for all six changed JavaScript files.
- `git diff --check` and static checks of the Tutorials link and script cache queries passed.
- Browser tests cannot run in the sandbox. The six scripted Edge runs, the monkey state matrix and seed runs, and the before/after screenshots at both viewport sizes remain unverified.

No commit was created.
