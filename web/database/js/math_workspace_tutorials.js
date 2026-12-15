(function () {
  'use strict';

  const url = new URL(location.href);
  if (!url.searchParams.has('tutorial')) return;
  const { copy, tutorials, catalogURL, tutorialURL, element, link, follow } = window.MathWorkspaceTutorialCatalog;
  let stopGuide, launchNumber = 0;

  function button(text, action) {
    const control = element('button', text, 'btn btn-ghost');
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  }

  function note(message, tutorial, mode) {
    document.getElementById('workspace-tutorial-note')?.remove();
    const box = element('section', '', 'workspace-tutorial-note');
    box.id = 'workspace-tutorial-note';
    const status = element('div', '');
    status.setAttribute('role', 'status');
    const actions = element('div', '', 'workspace-tutorial-actions');
    if (tutorial) {
      if (mode === 'guide') status.append(element('span', copy.step(tutorial.steps.length + 1, tutorial.steps.length + 1), 'workspace-tutorial-counter'));
      status.append(element('p', tutorial.resultLine, 'workspace-tutorial-equation'));
      if (mode === 'result') {
        actions.append(follow(link(copy.guide, tutorialURL(tutorial.id, 'guide')), () => {
          launch(tutorial.id, 'guide');
          return true;
        }));
      }
      actions.append(link(copy.all, catalogURL));
    }
    status.append(element('p', message));
    actions.append(button(copy.close, () => box.remove()));
    box.append(status, actions);
    document.body.append(box);
    return box;
  }

  function finish(state, definition, mode) {
    const output = definition.finish(state);
    if (!output) throw new Error(copy.failed);
    const box = note(definition.interpretation, definition, mode);
    const scroll = () => output.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    scroll();
    const rect = output.getBoundingClientRect();
    if (rect.bottom > innerHeight || rect.top < 0) {
      state.api.collapseImportExport();
      scroll();
    }
    const result = output.getBoundingClientRect(), message = box.getBoundingClientRect();
    if (result.left < message.right && result.right > message.left && result.bottom > message.top) {
      window.scrollBy({ top: result.bottom - message.top + 8, behavior: 'instant' });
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

  function guide(state, definition) {
    const { steps } = definition;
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
    const back = button(copy.back, () => { review = index - 1; refresh(); });
    const next = button(copy.next, () => { review = review + 1 < unmet ? review + 1 : null; refresh(); });
    const skip = button(copy.skip, () => {
      try {
        if (!steps[index].done(state)) steps[index].perform(state);
        review = null;
        error.textContent = '';
        refresh();
      } catch (failure) {
        error.textContent = copy.failedStep;
        console.error(failure);
      }
    });
    actions.append(back, next, skip, button(copy.exit, exit));
    bar.append(counter, line, tip, error, actions);

    let frame, stopped = false, index = 0, unmet = 0, review = null, target, instruction, nextCheck = 0;
    function stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey, true);
      bar.remove();
      ring.remove();
    }
    function onKey(event) {
      if (event.key === 'Escape') exit();
    }
    function exit() {
      stop();
      readWorkspace(state);
      state.api.focusPanels(definition.guidePanels(state));
    }
    function refresh() {
      readWorkspace(state);
      definition.refresh(state);
      const firstUnmet = steps.findIndex(step => !step.done(state));
      if (firstUnmet < 0) {
        stop();
        try { finish(state, definition, 'guide'); }
        catch (failure) { console.error(failure); note(copy.failedStep); }
        return;
      }
      if (firstUnmet < unmet || review !== null && review >= firstUnmet) review = null;
      unmet = firstUnmet;
      index = review ?? unmet;
      bar.dataset.step = String(index + 1);
      const progress = copy.step(index + 1, steps.length + 1);
      if (counter.textContent !== progress) counter.textContent = progress;
      back.disabled = index === 0;
      next.hidden = review === null;
      skip.hidden = review !== null;
      const { element: newTarget, text } = steps[index].target(state);
      if (text !== instruction) line.textContent = instruction = text;
      if (newTarget !== target) {
        target = newTarget;
        if (target?.checkVisibility() && !visibleRect(target)) {
          target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        }
      }
      placeGuide(bar, ring, target);
    }
    function draw(time) {
      if (time >= nextCheck) {
        refresh();
        nextCheck = time + 80;
      } else {
        placeGuide(bar, ring, target);
      }
      if (!stopped) frame = requestAnimationFrame(draw);
    }
    document.addEventListener('keydown', onKey, true);
    refresh();
    if (!stopped) frame = requestAnimationFrame(draw);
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
    stopGuide?.();
    document.getElementById('workspace-tutorial-note')?.remove();
    api.focusPanels();
    const state = { api, keys: {}, finishedInputs: new WeakSet() };
    readWorkspace(state);
    state.seen = new Set(state.assets.keys());
    if (mode === 'guide') stopGuide = guide(state, tutorial);
    else {
      tutorial.result(state);
      readWorkspace(state);
      finish(state, tutorial, 'result');
    }
  }

  const launch = (id, mode) => start(id, mode).catch(error => { console.error(error); note(copy.failed); });

  const run = () => {
    const id = url.searchParams.get('tutorial'), mode = url.searchParams.get('mode');
    for (const key of ['tutorial', 'mode']) url.searchParams.delete(key);
    history.replaceState(history.state, '', url);
    launch(id, mode);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true });
  else run();
})();
