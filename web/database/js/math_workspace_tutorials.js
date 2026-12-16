(function () {
  'use strict';

  const url = new URL(location.href);
  const { copy, tutorials, catalogURL, tutorialURL, element, link, follow } = window.MathWorkspaceTutorialCatalog;
  let stopWalkthrough, guardInput, launchNumber = 0;

  const noteElement = () => document.getElementById('workspace-tutorial-note');
  const removeNote = () => noteElement()?.remove();
  const closeCreationDialog = () => document.querySelector('#workspace-create-dialog[open]')?.close();

  function block(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  // Register before the workspace installs its document capture handlers for menus.
  for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu',
    'dragstart', 'drop', 'keydown', 'beforeinput']) {
    document.addEventListener(type, event => {
      if (guardInput) guardInput(event);
      else if (type === 'keydown' && event.key === 'Escape' && noteElement()) {
        block(event);
        closeNote();
      }
    }, true);
  }

  window.addEventListener('pageshow', event => {
    if (event.persisted && history.state?.tutorialCatalogReturn) removeNote();
  });

  function endSession() {
    return window.MathWorkspaceTutorialAPI.endSession().catch(error => {
      console.error(error);
      note(copy.failed);
    });
  }

  function closeNote() {
    removeNote();
    return endSession();
  }

  function button(text, action) {
    const control = element('button', text, 'btn btn-ghost');
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  }

  function note(message, tutorial, mode, computedEquation) {
    removeNote();
    const box = element('section', '', 'workspace-tutorial-note');
    box.id = 'workspace-tutorial-note';
    const status = element('div', '');
    status.setAttribute('role', 'status');
    const actions = element('div', '', 'workspace-tutorial-actions');
    if (tutorial) {
      if (mode === 'guide') status.append(element('span', copy.step(tutorial.steps.length + 1, tutorial.steps.length + 1), 'workspace-tutorial-counter'));
      const equation = element('p', '', 'workspace-tutorial-equation');
      equation.append(...[...computedEquation.childNodes].map(node => node.cloneNode(true)));
      status.append(equation);
      if (mode === 'result') {
        actions.append(follow(link(copy.guide, tutorialURL(tutorial.id, 'guide')), () => {
          launch(tutorial.id, 'guide');
          return true;
        }));
      }
      actions.append(link(copy.all, catalogURL));
    }
    status.append(element('p', message));
    actions.append(button(copy.close, closeNote));
    box.append(status, actions);
    document.body.append(box);
    return box;
  }

  function finish(state, definition, mode) {
    if (mode === 'guide') definition.showResult(state);
    const { output, equation } = definition.readResult(state);
    if (!output || !equation) throw new Error(copy.failed);
    const box = note(definition.interpretation, definition, mode, equation);
    const scroll = () => output.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    scroll();
    const rect = output.getBoundingClientRect();
    if (rect.bottom > innerHeight || rect.top < 0) {
      state.api.collapseImportExport();
      scroll();
    }
    const result = output.getBoundingClientRect(), noteBounds = box.getBoundingClientRect();
    if (result.left < noteBounds.right && result.right > noteBounds.left && result.bottom > noteBounds.top) {
      window.scrollBy({ top: result.bottom - noteBounds.top + 8, behavior: 'instant' });
    }
  }

  const parentOf = node => node.parentElement || node.getRootNode().host;
  function visibleRect(target) {
    if (!target?.checkVisibility({ visibilityProperty: true })) return null;
    const rect = target.getBoundingClientRect();
    let left = Math.max(0, rect.left), top = Math.max(0, rect.top);
    let right = Math.min(innerWidth, rect.right), bottom = Math.min(innerHeight, rect.bottom);
    for (let parent = parentOf(target); parent && parent !== document.body; parent = parentOf(parent)) {
      const style = getComputedStyle(parent);
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
      const bounds = parent.getBoundingClientRect();
      if (style.overflowX !== 'visible') {
        left = Math.max(left, bounds.left);
        right = Math.min(right, bounds.right);
      }
      if (style.overflowY !== 'visible') {
        top = Math.max(top, bounds.top);
        bottom = Math.min(bottom, bounds.bottom);
      }
    }
    return right > left && bottom > top ? { left, top, right, bottom } : null;
  }

  function moveBox(box, x, y) {
    box.style.left = `${x}px`;
    box.style.top = `${y}px`;
  }

  function placeGuide(bar, ring, target) {
    const modal = [...document.querySelectorAll('dialog:modal')].at(-1);
    const host = modal || document.body;
    if (bar.parentElement !== host) host.append(bar, ring);
    const rect = !modal || target?.closest('dialog') === modal ? visibleRect(target) : null;
    ring.hidden = !rect;
    if (rect) {
      moveBox(ring, rect.left - 3, rect.top - 3);
      ring.style.width = `${rect.right - rect.left + 6}px`;
      ring.style.height = `${rect.bottom - rect.top + 6}px`;
    }

    const bounds = modal?.getBoundingClientRect() || { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const gap = 12;
    bar.style.maxWidth = `${bounds.right - bounds.left - gap * 2}px`;
    const width = bar.getBoundingClientRect().width;
    const height = bar.scrollHeight + 2;
    const left = bounds.left + gap, right = bounds.right - gap - width;
    const top = bounds.top + gap, bottom = bounds.bottom - gap - height;
    const positions = [[left, bottom], [right, bottom], [left, top], [right, top]];
    if (rect) positions.push([left, rect.top - gap - height], [left, rect.bottom + gap]);
    const position = positions.find(([x, y]) => y >= top && y <= bottom && (!rect
      || x + width + gap <= rect.left || x >= rect.right + gap
      || y + height + gap <= rect.top || y >= rect.bottom + gap));
    if (position) {
      bar.style.maxHeight = '';
      bar.classList.remove('workspace-tutorial-guide-compact');
      moveBox(bar, ...position);
    } else {
      // On very small viewports a tall target may intersect every corner.
      bar.classList.add('workspace-tutorial-guide-compact');
      const above = rect ? rect.top - top - gap : 0;
      const below = rect ? bounds.bottom - gap - rect.bottom - gap : bounds.bottom - top - gap;
      bar.style.maxHeight = `${Math.max(32, above, below)}px`;
      moveBox(bar, left, above > below ? top : bounds.bottom - gap - bar.getBoundingClientRect().height);
    }
  }

  function walkthrough(state, definition, mode) {
    const steps = mode === 'guide' ? definition.steps : definition.resultSteps;
    const bar = element('section', '', 'workspace-tutorial-guide');
    bar.id = 'workspace-tutorial-guide';
    bar.setAttribute('aria-label', definition.title);
    const ring = element('div', '', 'workspace-tutorial-ring');
    ring.id = 'workspace-tutorial-ring';
    ring.setAttribute('aria-hidden', 'true');
    const counter = element('span', '', 'workspace-tutorial-counter');
    const line = element('p', '');
    line.setAttribute('aria-live', 'polite');
    const tip = element('p', copy.narrow, 'workspace-tutorial-narrow');
    const error = element('p', '', 'workspace-tutorial-error');
    error.setAttribute('role', 'status');
    const actions = element('div', '', 'workspace-tutorial-actions');
    const back = button(copy.back, () => {
      closeCreationDialog();
      state.api.closePicker();
      moveTo(index - 1);
    });
    const next = button(copy.next, advance);
    const skip = button(copy.skip, () => {
      try {
        if (!refresh()) steps[index].perform?.(state);
        error.textContent = '';
        // Some steps finish asynchronously (Compute); a skip moves on once the step is done.
        if (refresh()) advance(); else skipPending = index;
      } catch (failure) {
        error.textContent = copy.failedStep;
        console.error(failure);
      }
    });
    actions.append(back, next, skip, button(copy.exit, exit));
    bar.append(counter, line, tip, error, actions);

    let frame, stopped = false, index = 0, furthest = 0, target, instruction, shownEquation, nextCheck = 0;
    let pulse, announced = false, skipPending = -1, leaveStep;
    function moveTo(step) {
      leaveStep?.();
      skipPending = -1;
      index = step;
      leaveStep = steps[index].enter?.(state);
      refresh();
    }
    function stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      leaveStep?.();
      guardInput = null;
      document.removeEventListener('wheel', guard, true);
      pulse?.cancel();
      bar.remove();
      ring.remove();
    }
    function guard(event) {
      if (event.type === 'wheel' && !event.ctrlKey) return;
      if (event.type === 'keydown') {
        if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) return;
        if (event.key === 'Escape') {
          block(event);
          exit();
          return;
        }
      }
      const path = event.composedPath();
      if (path.includes(bar) || path.includes(ring)) return;
      readWorkspace(state);
      if (path.includes(stepCue(steps[index].done(state)).element)) return;

      block(event);
      if (!announced) {
        announced = true;
        error.textContent = 'Follow the highlighted step, or use Skip step.';
      }
      if (pulse?.playState !== 'running') {
        pulse = (ring.hidden ? bar : ring).animate([{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], 240);
      }
    }
    function exit() {
      stop();
      closeCreationDialog();
      readWorkspace(state);
      state.api.focusPanels(definition.guidePanels(state));
      endSession();
    }
    function advance() {
      if (!refresh()) return;
      const nextIndex = index + 1;
      if (nextIndex === steps.length) {
        stop();
        try { finish(state, definition, mode); }
        catch (failure) { console.error(failure); note(copy.failedStep); }
        return;
      }
      furthest = Math.max(nextIndex, furthest);
      error.textContent = '';
      moveTo(nextIndex);
    }
    function stepCue(done) {
      const step = steps[index];
      if (!done || mode === 'result') return step.target(state, done);
      return { element: step.keepTargetWhenDone ? step.target(state).element : null, text: copy.done };
    }
    function refresh() {
      readWorkspace(state);
      definition.refresh(state);
      readWorkspace(state);
      const done = steps[index].done(state);
      bar.dataset.step = String(index + 1);
      const progress = copy.step(index + 1, mode === 'guide' ? steps.length + 1 : steps.length);
      if (counter.textContent !== progress) counter.textContent = progress;
      back.disabled = index === 0;
      next.disabled = !done;
      skip.hidden = index < furthest && done;
      const { element: newTarget, text, equation } = stepCue(done);
      if (text !== instruction || equation !== shownEquation) {
        instruction = text;
        shownEquation = equation;
        if (equation) line.replaceChildren(text, ...[...equation.childNodes].map(node => node.cloneNode(true)), ' Press Next.');
        else line.textContent = text;
      }
      if (newTarget !== target) {
        target = newTarget;
        if (target?.checkVisibility() && !visibleRect(target)) {
          target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        }
      }
      placeGuide(bar, ring, target);
      if (done && skipPending === index) {
        const skipped = index;
        skipPending = -1;
        queueMicrotask(() => { if (!stopped && index === skipped) advance(); });
      }
      return done;
    }
    function draw(time) {
      try {
        if (time >= nextCheck) {
          refresh();
          nextCheck = time + 80;
        } else {
          placeGuide(bar, ring, target);
        }
        if (!stopped) frame = requestAnimationFrame(draw);
      } catch (failure) {
        stop();
        closeCreationDialog();
        console.error(failure);
        note(copy.failedStep);
      }
    }
    guardInput = guard;
    document.addEventListener('wheel', guard, { capture: true, passive: false });
    draw(0);
    return stop;
  }

  function readWorkspace(state) {
    const { api } = state;
    if (state.revision !== api.revision()) {
      const { revision, assets } = api.snapshot();
      state.assets = new Map(assets.map(asset => [api.assetKey(asset), asset]));
      state.revision = revision;
    }
    state.panels = api.panels();
  }

  async function start(id, mode) {
    const tutorial = tutorials.find(entry => entry.id === id);
    if (!tutorial || !['result', 'guide'].includes(mode)) {
      note(copy.unknown);
      return;
    }
    const api = window.MathWorkspaceTutorialAPI;
    if (!api || !window.MathWorkspaceObjectPanels || !window.MathWorkspacePanelRegistry) throw new Error(copy.failed);
    const request = ++launchNumber;
    if (await api.ready === false) return;
    await window.MathWorkspaceLoader.ensure(tutorial.resources);
    if (request !== launchNumber) return;
    stopWalkthrough?.();
    removeNote();
    closeCreationDialog();
    await api.beginSession();
    api.focusPanels();
    const state = { api, keys: {} };
    readWorkspace(state);
    state.seen = new Set(state.assets.keys());
    if (mode === 'result') {
      tutorial.result(state);
      readWorkspace(state);
      tutorial.showResult(state);
    }
    stopWalkthrough = walkthrough(state, tutorial, mode);
  }

  const launch = (id, mode) => start(id, mode).catch(error => { console.error(error); note(copy.failed); });
  window.MathWorkspaceTutorials = Object.freeze({ start: launch });

  const run = () => {
    if (!url.searchParams.has('tutorial')) return;
    const id = url.searchParams.get('tutorial'), mode = url.searchParams.get('mode');
    for (const key of ['tutorial', 'mode']) url.searchParams.delete(key);
    history.replaceState(history.state, '', url);
    launch(id, mode);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true });
  else run();
})();
