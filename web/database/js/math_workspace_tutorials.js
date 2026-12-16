(function () {
  'use strict';

  const url = new URL(location.href);
  const { copy, tutorials, catalogURL, tutorialURL, element, link, follow } = window.MathWorkspaceTutorialCatalog;
  let stopWalkthrough, guardInput, endingSession, launchNumber = 0;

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
      else if (type === 'keydown' && event.key === 'Escape' && noteElement() && !document.querySelector('dialog:modal')) {
        block(event);
        closeNote();
      }
    }, true);
  }

  window.addEventListener('pageshow', event => {
    if (event.persisted && history.state?.tutorialCatalogReturn) removeNote();
  });

  function endSession() {
    endingSession ??= window.MathWorkspaceTutorialAPI.endSession().catch(error => {
      console.error(error);
      note(copy.failed);
    }).finally(() => { endingSession = null; });
    return endingSession;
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

  function note(message, tutorial, mode, computedEquation, showHow) {
    removeNote();
    const box = element('section', '', 'workspace-tutorial-note');
    box.id = 'workspace-tutorial-note';
    const status = element('div', '');
    status.setAttribute('role', 'status');
    const actions = element('div', '', 'workspace-tutorial-actions');
    let prompt;
    if (tutorial) {
      if (mode === 'guide') status.append(element('span', copy.step(tutorial.steps.length + 1, tutorial.steps.length + 1), 'workspace-tutorial-counter'));
      if (mode === 'result') status.append(element('p', tutorial.resultIntro));
      const equation = element('p', '', 'workspace-tutorial-equation');
      equation.append(...[...computedEquation.childNodes].map(node => node.cloneNode(true)));
      status.append(equation);
      if (showHow) {
        prompt = element('p', copy.tryOwn);
        const control = button(copy.showHow, () => {
          if (!showHow()) prompt.textContent = copy.missingDiagrams;
        });
        control.classList.remove('btn-ghost');
        actions.append(control);
      }
      if (mode !== 'guide') {
        actions.append(follow(link(copy.guide, tutorialURL(tutorial.id, 'guide')), () => {
          launch(tutorial.id, 'guide');
          return true;
        }));
      }
      actions.append(link(copy.all, catalogURL));
    }
    status.append(element('p', message));
    actions.append(button(copy.close, closeNote));
    box.append(status);
    if (prompt) box.append(prompt);
    box.append(actions);
    document.body.append(box);
    return box;
  }

  function finish(state, definition, mode) {
    if (mode !== 'walkthrough') definition.showResult(state);
    const { output, equation } = definition.readResult(state);
    if (!output || !equation) throw new Error(copy.failed);
    const showHow = mode === 'result' ? () => {
      closeCreationDialog();
      readWorkspace(state);
      if (!definition.prepareWalkthrough(state)) return false;
      removeNote();
      stopWalkthrough = walkthrough(state, definition, 'walkthrough');
      return true;
    } : undefined;
    const box = note(definition.interpretation, definition, mode, equation, showHow);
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

  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const viewport = () => ({ left: 0, top: 0, right: innerWidth, bottom: innerHeight });

  function placeRing(ring, rect) {
    if (!rect) {
      // The spotlight still dims the viewport while scrolling between targets.
      rect = { left: -10, top: -10, right: -9, bottom: -9 };
    }
    moveBox(ring, rect.left - 3, rect.top - 3);
    ring.style.width = `${rect.right - rect.left + 6}px`;
    ring.style.height = `${rect.bottom - rect.top + 6}px`;
  }

  function placeGuide(bar, ring, target) {
    const modal = document.querySelector('dialog:modal');
    const host = modal || document.body;
    if (bar.parentElement !== host) host.append(bar, ring);
    const bounds = modal?.getBoundingClientRect() || viewport();
    const gap = 12;
    bar.style.maxWidth = `${bounds.right - bounds.left - gap * 2}px`;
    const previous = bar.getBoundingClientRect();
    const { width } = previous;
    const height = bar.classList.contains('workspace-tutorial-guide-compact') ? bar.scrollHeight + 2 : previous.height;
    const left = bounds.left + gap, right = bounds.right - gap - width;
    const top = bounds.top + gap, bottom = bounds.bottom - gap - height;
    const inBar = bar.contains(target);
    const rect = !inBar && (!modal || modal.contains(target)) ? visibleRect(target) : null;
    const centerX = rect && (rect.left + rect.right) / 2;
    const centerY = rect && (rect.top + rect.bottom) / 2;
    const x = clamp(centerX - width / 2, left, right);
    const y = clamp(centerY - height / 2, top, bottom);
    const spacing = gap + 3; // Leave the gap outside the ring's border.
    const positions = rect ? [
      [x, rect.bottom + spacing, 'below'],
      [x, rect.top - spacing - height, 'above'],
      [rect.right + spacing, y, 'right'],
      [rect.left - spacing - width, y, 'left']
    ] : [[clamp(previous.left, left, right), clamp(previous.top, top, bottom)]];
    const position = positions.find(([x, y]) => x >= left && x <= right && y >= top && y <= bottom);
    const side = position?.[2];
    bar.dataset.side = side || '';
    if (position) {
      bar.style.maxHeight = '';
      bar.classList.remove('workspace-tutorial-guide-compact');
      const [x, y] = position;
      moveBox(bar, x, y);
      if (side) {
        const vertical = side === 'above' || side === 'below';
        const offset = vertical ? centerX - x : centerY - y;
        bar.style.setProperty('--tutorial-arrow-offset', `${clamp(offset, gap, (vertical ? width : height) - gap)}px`);
      }
    } else {
      // On very small viewports a tall target may intersect every corner.
      bar.classList.add('workspace-tutorial-guide-compact');
      const above = rect ? rect.top - top - spacing : 0;
      const below = rect ? bounds.bottom - gap - rect.bottom - spacing : bounds.bottom - top - gap;
      bar.style.maxHeight = `${Math.max(32, above, below)}px`;
      moveBox(bar, left, above > below ? top : bounds.bottom - gap - bar.getBoundingClientRect().height);
    }
    placeRing(ring, inBar ? visibleRect(target) : rect);
  }

  function focusInTextField() {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active?.isContentEditable || active?.matches(
      'textarea, input:not([type]), input:is([type=text], [type=search], [type=email], [type=tel], [type=url], [type=password], [type=number])');
  }

  function writeInstruction(line, text, emphasis) {
    if (!emphasis) {
      line.textContent = text;
      return;
    }
    const word = text.indexOf(emphasis);
    line.replaceChildren(text.slice(0, word), element('strong', emphasis), text.slice(word + emphasis.length));
  }

  function walkthrough(state, definition, mode) {
    const steps = mode === 'guide' ? definition.steps : definition.walkthroughSteps;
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
      if (!stopped) {
        closeCreationDialog();
        state.api.closePicker();
        moveTo(index - 1);
      }
    });
    const next = button(copy.next, advance);
    const skip = button(copy.skip, () => {
      if (stopped || skipPending) return;
      try {
        if (!refresh()) steps[index].perform?.(state);
        error.textContent = '';
        // Some steps finish asynchronously (Compute); a skip moves on once the step is done.
        if (refresh()) advance(); else skipPending = true;
      } catch (failure) {
        error.textContent = copy.failedStep;
        console.error(failure);
      }
    });
    actions.append(back, next, skip, button(copy.exit, exit));
    bar.append(counter, line, tip, error, actions);

    let frame, stopped = false, index = 0, furthest = 0, target, allowedTarget, instruction, nextCheck = 0;
    let pulse, announced = false, skipPending = false, leaveStep, press, releaseFrame;
    function moveTo(step) {
      leaveStep?.();
      skipPending = false;
      announced = false;
      index = step;
      leaveStep = steps[index].enter?.(state);
      refresh();
    }
    function stop() {
      if (stopped) return;
      stopped = true;
      stopWalkthrough = null;
      cancelAnimationFrame(frame);
      clearPress();
      guardInput = null;
      document.removeEventListener('wheel', guard, true);
      window.removeEventListener('pointerup', releasePointer, true);
      window.removeEventListener('pointercancel', releasePointer, true);
      window.removeEventListener('blur', clearPress);
      pulse?.cancel();
      bar.remove();
      ring.remove();
      leaveStep?.();
    }
    function clearPress() {
      if (releaseFrame !== undefined) cancelAnimationFrame(releaseFrame);
      releaseFrame = undefined;
      press = undefined;
      nextCheck = 0;
    }
    function releaseAfterActivation() {
      // pointerup precedes the compatibility mouseup and native click. Leave
      // the cue in place through activation, with a frame fallback for a drag
      // off the control or any other release that produces no click.
      releaseFrame ??= requestAnimationFrame(clearPress);
    }
    function releasePointer(event) {
      if (!press || event.pointerId !== press.id) return;
      if (event.type === 'pointercancel') clearPress();
      else releaseAfterActivation();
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
      let allowed = path.includes(bar) || path.includes(allowedTarget);
      if (!allowed && event.type === 'click' && !event.isTrusted) {
        // Skip can reveal a control and activate it in the same call.
        readWorkspace(state);
        const step = steps[index];
        allowed = (!step.done(state) || step.keepTargetWhenDone) && path.includes(step.target(state).element);
      }
      if (event.type === 'pointerdown' && event.isPrimary) {
        clearPress();
        if (allowed) press = { id: event.pointerId, type: event.pointerType };
      }
      if (event.type === 'mouseup' && event.buttons === 0 && press?.type === 'mouse') releaseAfterActivation();
      if (event.type === 'click') {
        if (press?.id === event.pointerId) clearPress();
        if (allowed) nextCheck = 0;
      }
      if (allowed) return;

      block(event);
      if (!announced) {
        announced = true;
        error.textContent = copy.blocked;
      }
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && pulse?.playState !== 'running') {
        pulse = bar.animate([{ opacity: 1 }, { opacity: 0.75 }, { opacity: 1 }], 240);
      }
    }
    function exit() {
      if (stopped) return;
      ++launchNumber;
      stop();
      closeCreationDialog();
      readWorkspace(state);
      if (mode === 'guide') state.api.focusPanels(definition.guidePanels(state));
      endSession();
    }
    function advance() {
      if (stopped || !refresh()) return;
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
    function refresh() {
      readWorkspace(state);
      definition.refresh(state);
      readWorkspace(state);
      const step = steps[index];
      const done = step.done(state);
      const focusNext = done && next.disabled && !focusInTextField();
      bar.dataset.step = String(index + 1);
      const progress = copy.step(index + 1, mode === 'guide' ? steps.length + 1 : steps.length);
      if (counter.textContent !== progress) counter.textContent = progress;
      back.disabled = index === 0;
      next.disabled = !done;
      next.classList.toggle('btn-ghost', !done);
      if (done) next.removeAttribute('title');
      else next.title = step.waitingHint;
      skip.hidden = index < furthest && done;
      const { element: newTarget, text, emphasis } = done
        ? { element: next, text: copy.done, emphasis: copy.next } : step.target(state);
      // Validate input against the same target that was published with the cue.
      // A completed drawing step also allows further edits before Next.
      allowedTarget = done ? (step.keepTargetWhenDone ? step.target(state).element : null) : newTarget;
      const cueTarget = newTarget?.checkVisibility({ visibilityProperty: true }) ? newTarget : next;
      next.toggleAttribute('data-tutorial-target', cueTarget === next);
      if (text !== instruction) {
        instruction = text;
        writeInstruction(line, text, emphasis);
      }
      if (cueTarget !== target) {
        target = cueTarget;
        if (!bar.contains(target) && !visibleRect(target)) {
          target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        }
      }
      placeGuide(bar, ring, target);
      if (focusNext) {
        next.focus({ preventScroll: true });
        if (!visibleRect(next)) next.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
      return done;
    }
    function draw(time) {
      if (stopped) return;
      try {
        if (!press) {
          if (time >= nextCheck) {
            const done = refresh();
            nextCheck = time + 80;
            if (done && skipPending) advance();
          } else {
            placeGuide(bar, ring, target);
          }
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
    window.addEventListener('pointerup', releasePointer, true);
    window.addEventListener('pointercancel', releasePointer, true);
    window.addEventListener('blur', clearPress);
    draw(0);
    return stopped ? null : stop;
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

  // MathJax typesets the whole page once it loads, which shifts layout. Show the guide only after that
  // settles, so the first highlighted target does not move under a click. Never wait more than 3 s.
  function layoutSettled() {
    if (!window.MathJax) return Promise.resolve();
    const mathReady = new Promise(resolve => {
      if (window.MathJax?.startup?.promise) resolve();
      else window.addEventListener('workspace-mathjax-ready', resolve, { once: true });
    }).then(() => window.MathJax?.startup?.promise);
    const settled = Promise.all([mathReady, document.fonts?.ready]).catch(() => {});
    return Promise.race([settled, new Promise(resolve => setTimeout(resolve, 3000))])
      .then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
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
    await layoutSettled();
    if (endingSession) await endingSession;
    if (request !== launchNumber) return;
    stopWalkthrough?.();
    removeNote();
    closeCreationDialog();
    await api.beginSession();
    if (request !== launchNumber) return;
    api.focusPanels();
    const state = { api, keys: {} };
    readWorkspace(state);
    state.seen = new Set(state.assets.keys());
    if (mode === 'result') {
      tutorial.result(state);
      readWorkspace(state);
      finish(state, tutorial, mode);
    } else stopWalkthrough = walkthrough(state, tutorial, mode);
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
