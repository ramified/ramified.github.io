# Young LR tutorial — right-click loop after a create step is done (2026-12-17)

Status: **agreed 2026-12-17 — implement fixes 1, 2 and 4 (tests). Fix 3 is dropped by the user: by design no
extra object can exist, so `refresh` stays unchanged.**

Implementer notes:
- Read AGENTS.md and `implement_plan/math_workspace_tutorial_principles.md` first.
- Work on top of the uncommitted working tree.
- Never touch `web/database/archive`.
- Your sandbox cannot run browser tests. Run the node tests and `node --check` on changed files; the main
  session runs the browser tests locally.
- Do not commit.
- Write the report to a NEW file, `implement_plan/tasks/2026-12-17-create-step-rightclick-loop.round1.codex.report.md`.
- Bump changed scripts to `?v=20261217-rcloop-1`.

## Report (user screenshot)
Step 1/7 done ("Nice — that's done! Press Next to continue."), λ exists. Right-clicking empty Assets space
"enters a wrong loop".

## Reproduction (subagent, real CDP input; scratchpad/rcloop/A–E, script rcloop/rc.js)
- Done state: the whole Assets view is still outlined. A right-click opens the background menu, and the
  tutorial accepts it.
- The copy then goes back to "Click New, then choose Young for λ." and the ring moves from Next to "New…".
- New… opens the create dialog with the ring on Young, while the bar says "Nice — that's done!".
- Choosing Young creates a second diagram (`\mu`) during step 1 and returns to the same done screen. This can
  repeat forever. `refresh()` adopts the extra diagram as μ, so step 3 is pre-completed.
- The menu cannot be dismissed. An outside left-click is blocked by the guard, so the product's
  click-outside-close never runs.
- Escape exits the whole tutorial but leaves the asset context menu open (`exit()` closes only the create
  dialog). Escape inside the create dialog also exits the tutorial.
- Next while the menu is open works, but nothing points to it.

## Root cause
- `js/math_workspace_tutorial_catalog.js`:
  - line 174, step 1 `target: () => createCue(part)` does not check done;
  - `createCue` alternative branch (lines 138, 149, 151) keeps `highlights: [background]` and
    `context: assetsBackground`, and returns the New… menu cue regardless of done;
  - lines 354–356 `refresh`: any new Young partition is adopted as the next part.
- `js/math_workspace_tutorials.js`:
  - lines 492–493: `guard` allows a right-click when `cue.context` matches, even after done;
  - lines 638–643: a menu cue skips the done branch, so the text and ring revert;
  - lines 456–457 and 529: a menu cue blocks outside clicks, so the menu cannot close;
  - lines 467–470 and 542–547: Escape calls `exit()` without closing `#workspace-assets-context-menu`.

## Proposed fix (to agree)
1. **A done create step stops offering create paths.** Once the object exists, no create alternative is
   offered: no right-click context, no New… menu cue, and no Assets outline used as a create invitation. A
   right-click on Assets is blocked with the generic waiting hint ("Press Next to continue."). Copy, ring and
   Next stay exactly as in the done state ("nothing moves except Next"). This applies to every create step:
   step 1 (λ) and step 3 (μ). After Back, the step's start restores the create paths.
2. **Every menu the tutorial lets open can be closed without side effects.** An outside click closes it (the
   guard lets the product's close-on-outside-click run, without passing the click to anything else), and so does
   Escape. Escape closes the innermost open layer first (context menu → create dialog); only with nothing open
   does Escape exit the tutorial (same as ×). When the menu closes, return to the step's cue (or its done
   state).
3. **"Done means the user acted at this step".** `refresh` adopts an object as μ only during the step that
   creates μ. This is defensive: after fix 1 an extra object should not be creatable in step 1.
4. Tests:
   - tutorial_input_test: after done, a right-click on the background is blocked and the copy and ring are
     unchanged; Escape with an open menu closes only the menu; an outside click closes the menu.
   - young_lr UI test (real CDP): step 1 done → right-click empty Assets → nothing opens, the bar is unchanged,
     Next works; the same at step 3. During step 1 before done: right-click → New… → menu open → outside click
     closes it → the cue returns.
   - monkey test: add right-click on empty Assets and Escape to the random action set if missing.

## Acceptance
- `node js/math_workspace_tutorial_input_test.js`
- `node js/math_workspace_tutorial_young_lr_ui_test.js` ×6 locally
- `node js/math_workspace_tutorial_monkey_ui_test.js` (+ `--seed 777`, `--seed 31337`)
- Before/after screenshots of the step 1 done state after a right-click.
- Bump cache queries of changed scripts in `math_workspace.html`.

## Local acceptance (main session)
- All pass: tutorial_input, young_lr ×6, monkey (default, 777, 31337), objects_ui, panel_picker_ui, touch_ui,
  drag_regression.
- Screenshot scenarios A/B/C pass (`scratchpad/rcloop/after/`). Accepted.

## 返工 (round 2) — user screenshot
- R1: Round 1 removed the Assets view highlight once the create step is done, so at step 1 done the spotlight
  shrinks from the whole Assets view to nothing (Assets is dimmed except the λ tile). The bar also moved: it is
  now at the top right over the panels; before it was at the top left. This breaks "when a step becomes done,
  nothing moves except Next" and the rule that the spotlight and the clickable set are separate.
  Fix: keep the spotlight/outline (mask holes, rings) and the bar placement exactly as before the fix,
  through the done transition. Only the *interaction* changes: once done, a right-click on Assets does not
  open the menu (hint "Press Next to continue."), and no New… menu cue is offered. Do this by separating
  "highlights for the eye" from "context/allow for input" in `createCue` / the done branch, not by dropping
  the highlight.
- R2: Tests must catch this. In young_lr UI test (and tutorial_input_test where possible) assert that at
  steps 1 and 3 the mask hole rects, ring rects and the bar rect are identical just before and just after the
  step becomes done, and after a blocked right-click.
- Report → NEW file `implement_plan/tasks/2026-12-17-create-step-rightclick-loop.round2.codex.report.md`.
  Bump changed scripts to `?v=20261217-rcloop-2`.

## 返工 (round 3) — agreed with user 2026-12-17 (supersedes earlier round-3 drafts)

The user does not want the right-click blocked. It is a detour: let it open, tease the user, and bring them back.
Keep jailbreaks to a minimum. This is the only detour.

- **Scope:** only a right-click on empty Assets after a create step is done (step 1 λ, step 3 μ). The `+` tab
  button and the New object button must stay blocked after done, as in round 2: the generic blocked-click
  hint, nothing opens. Verify this in tests. No other new detours.
- **While the menu is open:**
  - The product's background menu opens as usual, but **every item in it is disabled**. Clicking any item
    opens nothing and creates nothing; it pulses the ring on Next.
  - Bar copy (exact text), shown while the menu is open:
    - step 1: "Sneaky! 🕵️ We locked this menu before you got here — tap outside to back out."
    - step 3: same text.
  - The spotlight/rings and the bar placement do not move. Next stays primary.
- **Backing out:** an outside click or tap, or Escape, closes only the menu. The step returns to exactly
  the done state (done copy "Nice — that's done! …", identical rects).
- **Next while the menu is open:** closes the menu and advances.
- **Before done:** the right-click → New… path is unchanged (it is a valid create path).
- Implement it as a small step-level option in the engine (for example `detour: { context, text }`), used
  only here. Keep the round-2 rule that the eye and the input are separate.
- **Tests:**
  - tutorial_input_test: menu items are disabled during the detour; the copy is the exact Sneaky line;
    outside click and Escape restore the done copy; Next advances.
  - young_lr UI test (real CDP): at steps 1 and 3, mask/ring/bar rects are identical before done, after done,
    with the menu open, and after closing it; asset count is unchanged; `+` and New object stay blocked
    after done.
  - monkey: right-click empty Assets is in the action set.
- Report → NEW file `implement_plan/tasks/2026-12-17-create-step-rightclick-loop.round3.codex.report.md`.
  Bump changed scripts to `?v=20261217-rcloop-3`.

## Round 3 local check (main session)
Screenshot scenarios A/B/C pass (`scratchpad/rcloop/r3/`): all menu items are disabled, the Sneaky line shows,
outside click and Escape restore the done state, Next advances, rects are identical, and `+` is blocked after
done. User asked to fix the three visual issues below.

## 返工 (round 4) — agreed with user 2026-12-17
- V1: The tutorial ring/outline is painted above the product's context menu (menu z-index 10040), so the
  Assets ring cuts through the menu's top-left corner ("View"). Any product menu or popover the tutorial
  lets open must render above the tutorial's mask and rings, as the create dialog already does.
- V2: In the locked (disabled) background menu, the "›" submenu arrows of View and Sort by keep full colour.
  Disabled items must look disabled throughout, arrows included. Reuse the existing disabled style; no new
  colour.
- V3: At step 3, after μ is created, the `+` tab keeps its hole and ring. Remove the `+` highlight once the
  step is done. It was the create invitation and is now used up. The Assets spotlight and the bar placement
  stay exactly as they are. This is the one allowed change at completion. Update the stillness tests: at
  step 3, compare the Assets hole/ring and the bar only, and assert that the `+` highlight is gone after done
  (and back after ‹ Back to step 3's start).
- Tests: extend the existing tests for V1 (menu above ring, by hit-testing / elementFromPoint at the menu
  corner) and V3. V2: a check on computed colour/opacity of the arrow vs. the label is enough.
- Report → NEW file `implement_plan/tasks/2026-12-17-create-step-rightclick-loop.round4.codex.report.md`.
  Bump changed files to `?v=20261217-rcloop-4`.

## Round 4 local acceptance (main session)
- Pass: tutorial_input, young_lr ×6, monkey (default, 777, 31337), objects_ui, panel_picker_ui, touch_ui,
  drag_regression. `math_workspace_creation_test.js` fails identically on clean HEAD (pre-existing, out of scope).
- Screenshots `scratchpad/rcloop/r4/`: V1, V2 and V3 pass, Back restores `+`, and the step 6 picker is fine. Accepted.
