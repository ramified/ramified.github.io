(function () {
  'use strict';

  const url = new URL(location.href);
  const { copy, tutorials, element } = window.MathWorkspaceTutorialCatalog;
  let stopWalkthrough, guardInput, skipStep, launchNumber = 0;

  const noteElement = () => document.getElementById('workspace-tutorial-note');
  const removeNote = () => noteElement()?.remove();
  const closeCreationDialog = () => document.querySelector('#workspace-create-dialog[open]')?.close();

  function block(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  // Register before the workspace installs its document capture handlers for menus.
  for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu',
    'dragstart', 'drop', 'workspace-tab-drop', 'keydown', 'beforeinput']) {
    document.addEventListener(type, event => {
      if (guardInput) guardInput(event);
      else if (type === 'keydown' && event.key === 'Escape' && noteElement() && !document.querySelector('dialog:modal')) {
        block(event);
        removeNote();
      }
    }, true);
  }

  function button(text, action) {
    const control = element('button', text, 'btn btn-ghost');
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  }

  function closeButton(action) {
    const close = button('×', action);
    close.className = 'workspace-card-tool workspace-tutorial-close';
    close.setAttribute('aria-label', copy.closeTutorial);
    return close;
  }

  function note(title, computedEquation, showHow) {
    removeNote();
    const box = element('section', '', 'workspace-tutorial-note');
    box.id = 'workspace-tutorial-note';
    const header = element('div', '', 'workspace-tutorial-guide-header');
    const heading = element(computedEquation ? 'h2' : 'p', title);
    if (!computedEquation) heading.setAttribute('role', 'status');
    header.append(heading, closeButton(removeNote));
    box.append(header);
    if (computedEquation) {
      const equation = element('p', '', 'workspace-tutorial-equation');
      equation.append(...[...computedEquation.childNodes].map(node => node.cloneNode(true)));
      const error = element('p', '');
      error.setAttribute('role', 'status');
      error.hidden = true;
      const control = button(copy.showHow, () => {
        const hint = showHow();
        if (hint) {
          error.textContent = hint;
          error.hidden = false;
        }
      });
      control.classList.remove('btn-ghost');
      box.append(equation, control, error);
    }
    document.body.append(box);
    return box;
  }

  function finishResult(state, definition) {
    definition.showResult(state);
    const { output, equation } = definition.readResult(state);
    if (!output || !equation) throw new Error(copy.failed);
    const showHow = () => {
      readWorkspace(state);
      const hint = definition.prepareWalkthrough(state);
      if (hint) return hint;
      removeNote();
      stopWalkthrough = walkthrough(state, definition, 'walkthrough');
    };
    const box = note(definition.resultTitle, equation, showHow);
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
  const sameRect = (a, b) => a?.left === b?.left && a?.top === b?.top
    && a?.right === b?.right && a?.bottom === b?.bottom;
  const isVisible = element => element?.checkVisibility({ visibilityProperty: true });

  function reachableCue(element) {
    if (!isVisible(element) || element.matches?.(':disabled') || getComputedStyle(element).pointerEvents === 'none') return false;
    const modal = document.querySelector('dialog:modal');
    let insideModal = !modal;
    for (let node = element; node && node !== document.body; node = parentOf(node)) {
      if (node.inert) return false;
      if (node === modal) insideModal = true;
    }
    return insideModal;
  }

  function placeRing(ring, rect) {
    if (!rect) {
      // The spotlight still dims the viewport while scrolling between targets.
      rect = { left: -10, top: -10, right: -9, bottom: -9 };
    }
    moveBox(ring, rect.left - 3, rect.top - 3);
    ring.style.width = `${rect.right - rect.left + 6}px`;
    ring.style.height = `${rect.bottom - rect.top + 6}px`;
  }

  function clearGuidePosition(elements, { left, right, top, bottom }, width, height) {
    if (right < left || bottom < top) return;
    // The first anchor takes priority when the bar cannot clear every anchor.
    const rects = elements.map(visibleRect);
    const anchors = rects.filter(Boolean);
    const xs = [left, right, ...anchors.flatMap(rect => [rect.left - width, rect.right])];
    const ys = [top, bottom, ...anchors.flatMap(rect => [rect.top - height, rect.bottom])];
    const positions = [[left, top], [right, top], [left, bottom], [right, bottom],
      ...xs.flatMap(x => ys.map(y => [x, y]))];
    let best, leastPriorityOverlap = Infinity, leastOverlap = Infinity;
    for (const [x, y] of positions) {
      if (x < left || x > right || y < top || y > bottom) continue;
      const overlap = rect => Math.max(0, Math.min(x + width, rect.right) - Math.max(x, rect.left))
        * Math.max(0, Math.min(y + height, rect.bottom) - Math.max(y, rect.top));
      const total = anchors.reduce((area, rect) => area + overlap(rect), 0);
      if (!total) return [x, y];
      const priority = rects[0] ? overlap(rects[0]) : 0;
      if (priority < leastPriorityOverlap || (priority === leastPriorityOverlap && total < leastOverlap)) {
        best = [x, y];
        leastPriorityOverlap = priority;
        leastOverlap = total;
      }
    }
    return best;
  }

  function placeGuide(bar, bounds, rect, avoid) {
    const gap = 12;
    bar.style.maxWidth = `${bounds.right - bounds.left - gap * 2}px`;
    const previous = bar.getBoundingClientRect();
    const { width } = previous;
    const height = bar.classList.contains('workspace-tutorial-guide-compact') ? bar.scrollHeight + 2 : previous.height;
    const left = bounds.left + gap, right = bounds.right - gap - width;
    const top = bounds.top + gap, bottom = bounds.bottom - gap - height;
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
    const position = avoid ? clearGuidePosition(avoid, { left, right, top, bottom }, width, height)
      : positions.find(([x, y]) => x >= left && x <= right && y >= top && y <= bottom);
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
    let total = 0;
    const stepNumbers = steps.map(step => step.tip ? null : ++total);
    const bar = element('section', '', 'workspace-tutorial-guide');
    bar.id = 'workspace-tutorial-guide';
    bar.setAttribute('aria-label', definition.title);
    const ring = element('div', '', 'workspace-tutorial-ring');
    ring.id = 'workspace-tutorial-ring';
    ring.setAttribute('aria-hidden', 'true');
    const header = element('div', '', 'workspace-tutorial-guide-header');
    const counter = element('span', '', 'workspace-tutorial-counter');
    header.append(counter, closeButton(exit));
    const line = element('p', '');
    line.setAttribute('aria-live', 'polite');
    const error = element('span', '', 'workspace-tutorial-error');
    error.setAttribute('role', 'status');
    const actions = element('div', '', 'workspace-tutorial-actions');
    const back = button(copy.back, () => {
      if (!stopped) {
        closeCreationDialog();
        state.api.closePicker();
        moveTo(index - 1);
      }
    });
    const next = button(copy.next, () => {
      if (stopped) return;
      if (next.ariaDisabled !== 'true') {
        advance();
        return;
      }
      const { waitingHint } = steps[index];
      showHint(typeof waitingHint === 'function' ? waitingHint(state) : waitingHint);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        ringPulse?.cancel();
        ringPulse = ring.animate([
          { outline: '0 solid var(--accent)' },
          { outline: '3px solid var(--accent)' },
          { outline: '0 solid var(--accent)' }
        ], 240);
      }
    });
    actions.append(back, next, error);
    bar.append(header, line, actions);

    let frame, stopped = false, index = 0, target, instruction, nextCheck = 0;
    let anchor, placement, currentCue, allowedTargets = [];
    const reportedDeadEnds = new Set();
    let pulse, ringPulse, hintTimer, skipPending = false, press, releaseFrame;
    function clearHint() {
      clearTimeout(hintTimer);
      hintTimer = undefined;
      error.textContent = '';
    }
    function showHint(text) {
      if (error.textContent !== text) error.textContent = text;
      clearTimeout(hintTimer);
      hintTimer = setTimeout(clearHint, 2000);
    }
    function skip() {
      if (stopped || skipPending) return;
      try {
        if (!refresh()) steps[index].perform?.(state);
        clearHint();
        // Some steps finish asynchronously (Compute); a skip moves on once the step is done.
        if (refresh()) advance(); else skipPending = true;
      } catch (failure) {
        clearHint();
        error.textContent = copy.failedStep;
        console.error(failure);
      }
    }
    function moveTo(step) {
      skipPending = false;
      clearHint();
      index = step;
      anchor = placement = undefined;
      refresh();
    }
    function stop() {
      if (stopped) return;
      stopped = true;
      stopWalkthrough = null;
      cancelAnimationFrame(frame);
      clearPress();
      clearHint();
      guardInput = null;
      skipStep = null;
      currentCue?.menu?.removeAttribute('data-tutorial-menu');
      document.removeEventListener('wheel', guard, true);
      window.removeEventListener('pointerup', releasePointer, true);
      window.removeEventListener('pointercancel', releasePointer, true);
      window.removeEventListener('blur', clearPress);
      pulse?.cancel();
      ringPulse?.cancel();
      bar.remove();
      ring.remove();
      document.body.removeAttribute('data-tutorial-guide');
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
    // The spotlight shows where to look; `cue.allow` (default: the cue element) says what may be clicked.
    // A wide spotlight such as the whole canvas must not open everything inside it.
    function inputTargets(cue, workArea) {
      return [bar, ...(cue.allow ?? [cue.element]), ...workArea].filter(Boolean);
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
        if (event.key === 'ArrowRight' && event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey) {
          block(event);
          if (!event.repeat) skip();
          return;
        }
      }
      const path = event.composedPath();
      if (event.type === 'workspace-tab-drop') {
        if (!currentCue?.dropPane || event.detail !== currentCue.dropPane || path[0] !== currentCue.element) block(event);
        return;
      }
      let targets = allowedTargets;
      let cue = currentCue;
      if (event.type === 'click' && !event.isTrusted) {
        // Skip can reveal a control and activate it in the same call.
        readWorkspace(state);
        const step = steps[index];
        cue = step.target(state, back);
        targets = inputTargets(cue, step.workArea?.(state) || []);
      }
      const context = (event.type === 'contextmenu' || event.button === 2
        && ['pointerdown', 'mousedown', 'mouseup'].includes(event.type)) && cue?.context?.(path);
      const paneBackground = cue?.focusPane && path.includes(cue.focusPane) && event.button === 0
        && !path.some(node => node.matches?.('button, input, select, a, [data-asset-key], [data-object-panel]'));
      const asset = path.some(node => node.dataset?.assetKey);
      const assetShortcut = asset && (event.type === 'dragstart' || event.type === 'keydown'
        && !['Enter', 'ContextMenu'].includes(event.key) && !(event.shiftKey && event.key === 'F10'));
      const allowed = !assetShortcut && (targets.some(target => path.includes(target)) || context || paneBackground);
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
      if (event.type === 'click' || event.type === 'pointerdown' && cue?.menu && path.includes(cue.menu)) showHint(copy.blocked);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && pulse?.playState !== 'running') {
        pulse = bar.animate([{ opacity: 1 }, { opacity: 0.75 }, { opacity: 1 }], 240);
      }
    }
    function exit() {
      if (stopped) return;
      ++launchNumber;
      stop();
      closeCreationDialog();
    }
    function advance() {
      if (stopped || !refresh()) return;
      const nextIndex = index + 1;
      if (nextIndex === steps.length) {
        stop();
        return;
      }
      moveTo(nextIndex);
    }
    function updatePlacement() {
      const modal = document.querySelector('dialog:modal');
      const host = modal || document.body;
      if (bar.parentElement !== host) host.append(bar, ring);
      const bounds = modal?.getBoundingClientRect() || viewport();
      const rect = element => (!modal || modal.contains(element)) ? visibleRect(element) : null;
      const anchorRect = rect(anchor);
      const menu = currentCue?.menu, menuRect = rect(menu);
      if (!placement || placement.anchor !== anchor || placement.host !== host || !sameRect(placement.bounds, bounds)
        || !sameRect(placement.rect, anchorRect) || !sameRect(placement.menuRect, menuRect)) {
        const avoid = steps[index].avoid?.(state) || currentCue?.avoid;
        placeGuide(bar, bounds, anchorRect, menuRect ? [menu, ...(avoid || [])] : avoid);
        placement = { anchor, host, bounds, rect: anchorRect, menuRect };
      }
      const ringRect = target === anchor ? anchorRect : rect(target);
      next.toggleAttribute('data-tutorial-target', target === next && !!ringRect);
      back.toggleAttribute('data-tutorial-target', target === back && !!ringRect);
      placeRing(ring, ringRect);
    }
    function refresh() {
      readWorkspace(state);
      definition.refresh(state);
      const step = steps[index];
      const done = step.done(state);
      const ready = step.tip || done;
      const ariaDisabled = ready ? null : 'true';
      const focusNext = !step.tip && done && next.ariaDisabled === 'true' && !focusInTextField();
      const primaryLabel = index === steps.length - 1 ? copy.finish : copy.next;
      const number = stepNumbers[index];
      bar.dataset.step = number === null ? 'tip' : String(number);
      const progress = number === null ? copy.tip : `${number}/${total}`;
      if (counter.textContent !== progress) counter.textContent = progress;
      back.hidden = index === 0;
      if (next.textContent !== primaryLabel) next.textContent = primaryLabel;
      if (next.ariaDisabled !== ariaDisabled) next.ariaDisabled = ariaDisabled;
      next.classList.toggle('btn-ghost', !ready);
      const cue = step.target(state, back);
      const workArea = step.workArea?.(state) || [];
      allowedTargets = inputTargets(cue, workArea);
      if (!ready && !reachableCue(cue.element) && !reportedDeadEnds.has(index)) {
        reportedDeadEnds.add(index);
        console.error('tutorial dead end', step);
      }
      const spotlight = done && !step.tip ? [step.doneSpotlight?.(state), workArea[0]].find(isVisible) : cue.element;
      target = ready && !spotlight ? next : spotlight;
      const doneText = typeof step.doneText === 'function' ? step.doneText(state) : step.doneText;
      const { text, emphasis } = done ? { text: doneText || copy.done(primaryLabel), emphasis: step.tip ? undefined : primaryLabel } : cue;
      if (text !== instruction) {
        instruction = text;
        writeInstruction(line, text, emphasis);
      }
      // Enter at the current cue, including a completed work area when going back.
      // Keep that anchor through completion. A cue inside the bar cannot anchor the bar itself.
      const newAnchor = isVisible(anchor) && (done || cue.element === currentCue?.element) ? anchor
        : [spotlight, cue.element].find(element => isVisible(element) && !bar.contains(element));
      if (currentCue?.menu !== cue.menu) {
        currentCue?.menu?.removeAttribute('data-tutorial-menu');
        cue.menu?.setAttribute('data-tutorial-menu', '');
      }
      currentCue = cue;
      if (newAnchor !== anchor) {
        anchor = newAnchor;
        if (anchor && !visibleRect(anchor)) anchor.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      }
      updatePlacement();
      if (focusNext) next.focus({ preventScroll: true });
      return ready;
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
            updatePlacement();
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
    document.body.setAttribute('data-tutorial-guide', '');
    guardInput = guard;
    skipStep = skip;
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
    await window.MathWorkspaceLoader.ensure(tutorial.resources);
    await layoutSettled();
    if (request !== launchNumber) return;
    stopWalkthrough?.();
    removeNote();
    closeCreationDialog();
    api.beginSession();
    const state = { api, keys: {} };
    readWorkspace(state);
    state.seen = new Set(state.assets.keys());
    if (mode === 'result') {
      tutorial.result(state);
      readWorkspace(state);
      finishResult(state, tutorial);
    } else stopWalkthrough = walkthrough(state, tutorial, mode);
  }

  const launch = (id, mode) => start(id, mode).catch(error => { console.error(error); note(copy.failed); });
  window.MathWorkspaceTutorials = Object.freeze({
    start: launch, skip: () => skipStep?.()
  });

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
