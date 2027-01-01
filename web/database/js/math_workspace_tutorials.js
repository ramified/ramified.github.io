(function () {
  'use strict';

  // A panel is identified by its visible bounds object, even if another panel has the same bounds.
  function joinBrightAreas(pieces, frames = []) {
    const areas = [...pieces.map(piece => piece.panel ? { ...piece, pad: 0 } : piece), ...frames];
    for (let i = 0; i < areas.length; i++) {
      const a = areas[i], panel = a.panel;
      if (!panel || frames.includes(a)) continue;
      const j = areas.findIndex((b, k) => i !== k && b.panel === panel &&
        Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom)
          < 44 + a.pad + (b.pad || 0));
      if (j < 0) continue;
      const b = areas[j];
      // Reserve the border on every edge so a ring moving between rows leaves the mask still.
      areas[i] = { panel, pad: frames.includes(b) ? 3 : Math.max(a.pad, b.pad),
        left: Math.min(a.left, b.left), top: Math.min(a.top, b.top),
        right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) };
      areas.splice(j, 1);
      i = -1; // The larger box may now reach a piece or a frame we already passed.
    }
    return areas.map(a => {
      const { panel, pad } = a;
      if (!panel || frames.includes(a)) return a;
      return { panel, left: Math.max(panel.left, a.left - pad), top: Math.max(panel.top, a.top - pad),
        right: Math.min(panel.right, a.right + pad), bottom: Math.min(panel.bottom, a.bottom + pad) };
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { joinBrightAreas };
    return;
  }

  const url = new URL(location.href);
  const { copy, tutorials, findTutorial, element, writeTutorialText } = window.MathWorkspaceTutorialCatalog;
  // Drawing tools share the disclosure markup. Scene membership and visibility
  // can remove a required layer, so only a step's own work area can grant those.
  const DISPLAY_CONTROL = [
    '.workspace-young-display-options:not(:has(#input-mode)) > summary',
    '.workspace-young-display-options-controls:not(:has(#input-mode)) :is(input, select, button, textarea):not([data-scene-action], [data-scene-asset])',
    '.canvas-panel details:has(#showhooks)', '#class-card details:has([data-class-family-toggle])',
    '#cover-motion', '#cover-picture', '#cover-recenter',
    '#show-cusps', '#screen-zoom', '#zoom', '#reset-screen'
  ].join(', ');
  let stopWalkthrough, guardInput, skipStep, pendingRestore, launchNumber = 0;

  const noteElement = () => document.getElementById('workspace-tutorial-note');
  const removeNote = () => noteElement()?.remove();
  const closeCreationDialog = () => document.querySelector('#workspace-create-dialog[open]')?.close();

  function block(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  // Register before the workspace installs its document capture handlers for menus.
  for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click', 'auxclick', 'dblclick', 'contextmenu',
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

  function note(title, computedEquation, actions, instruction, reset) {
    removeNote();
    const box = element('section', '', 'workspace-tutorial-note');
    box.id = 'workspace-tutorial-note';
    const header = element('div', '', 'workspace-tutorial-guide-header');
    const heading = element(actions ? 'h2' : 'p', '');
    writeTutorialText(heading, title);
    window.addEventListener('workspace-mathjax-ready', () => writeTutorialText(heading, title), { once: true });
    if (!computedEquation) heading.setAttribute('role', 'status');
    header.append(heading, closeButton(removeNote));
    box.append(header);
    if (instruction) box.append(element('p', instruction));
    if (actions) {
      if (computedEquation) {
        const equation = element('p', '', 'workspace-tutorial-equation');
        equation.append(...[...computedEquation.childNodes].map(node => node.cloneNode(true)));
        box.append(equation);
      }
      const error = element('p', '');
      error.setAttribute('role', 'status');
      error.hidden = true;
      const row = element('div', '', 'workspace-tutorial-actions');
      for (const [label, run] of actions) row.append(!run ? element('span', label) : button(label, () => {
        const hint = run();
        if (hint) { writeTutorialText(error, hint); if (error.hidden) box.append(button('Reset', reset)); error.hidden = false; }
      }));
      if (actions[0][1]) row.querySelector('button').classList.remove('btn-ghost');
      box.append(row, error);
    }
    document.body.append(box);
    return box;
  }

  function finishResult(state, definition, finished = false) {
    const actions = [];
    const restart = lesson => () => { launch(lesson.id, 'guide'); };
    const begin = lesson => lesson.startBlank && lesson !== definition ? restart(lesson) : () => {
      readWorkspace(state);
      const hint = lesson !== definition && lesson.prepare ? lesson.prepare(state) : lesson.prepareWalkthrough(state);
      if (hint) return hint;
      removeNote();
      stopWalkthrough = walkthrough(state, lesson, lesson === definition ? 'walkthrough' : 'guide');
    };
    if (!finished) actions.push([copy.showHow, begin(definition)]);
    else if (definition.restartTitle) actions.push([definition.restartTitle, restart(definition)]);
    // Independently prepared branches can share the user's workspace in any order.
    const siblings = finished && definition.prepare;
    if (siblings) (state.completed ??= new Set()).add(definition.id);
    const postscripts = tutorials.filter(t => siblings
      ? t.prepare && t.parent === definition.parent && !state.completed.has(t.id)
      : t.parent === definition.id);
    if (postscripts.length) actions.push(['Postscripts:'], ...postscripts.map(lesson => [lesson.title, begin(lesson)]));
    if (!actions.length) return;
    const { output, equation, above } = definition.readResult(state);
    if (!output) throw new Error(copy.failed);
    const title = finished && definition.finishedTitle || definition.resultTitle;
    const instruction = (!finished || definition.keepInstruction) && definition.resultInstruction;
    const box = note(typeof title === 'function' ? title(state) : title, !finished && equation, actions, instruction,
      () => launch(definition.id, 'result'));
    if (instruction && definition.mathInstruction) {
      const write = () => writeTutorialText(box.querySelector(':scope > p'), instruction);
      write();
      window.addEventListener('workspace-mathjax-ready', write, { once: true });
    }
    const scroll = () => output.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    if (!finished) scroll();
    const rect = output.getBoundingClientRect();
    if (!finished && (rect.bottom > innerHeight || rect.top < 0)) {
      if (!output.closest('#workspace-io-card')) state.api.collapseImportExport();
      scroll();
    }
    const result = output.getBoundingClientRect(), noteBounds = box.getBoundingClientRect();
    if (above && result.top > noteBounds.height + 24) {
      box.style.top = '12px';
      box.style.bottom = 'auto';
      return;
    }
    if (!finished && result.left < noteBounds.right && result.right > noteBounds.left && result.bottom > noteBounds.top) {
      window.scrollBy({ top: result.bottom - noteBounds.top + 8, behavior: 'instant' });
      const bounds = output.getBoundingClientRect();
      // The page may be too short to scroll. Then use the guide's place at the top.
      if (bounds.bottom > box.getBoundingClientRect().top && bounds.top > noteBounds.height + 20) {
        box.style.top = '12px';
        box.style.bottom = 'auto';
      }
    }
  }

  const parentOf = node => node.parentElement || node.getRootNode().host;
  function visibleRect(target) {
    if (!target?.checkVisibility({ visibilityProperty: true })) return null;
    const rect = target.getBoundingClientRect();
    let left = Math.max(0, rect.left), top = Math.max(0, rect.top);
    let right = Math.min(innerWidth, rect.right), bottom = Math.min(innerHeight, rect.bottom);
    for (let node = target, parent = parentOf(node); parent && parent !== document.body; node = parent, parent = parentOf(node)) {
      const style = getComputedStyle(parent);
      if (style.display === 'contents' || style.overflowX === 'visible' && style.overflowY === 'visible') continue;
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

  function pageScrollInstruction(target, screen = viewport(), place = 'continue') {
    if (!isVisible(target)) return;
    const { top, bottom } = target.getBoundingClientRect();
    const seen = Math.min(bottom, screen.bottom) - Math.max(top, screen.top);
    if (seen >= Math.min(bottom - top, screen.bottom - screen.top) / 2) return;
    const above = top < screen.top;
    const touch = matchMedia('(pointer: coarse)').matches;
    return touch ? `Swipe ${above ? 'down' : 'up'} to ${place}.` : `Scroll ${above ? 'up' : 'down'} to ${place}.`;
  }

  function roomCue(target, needed, screen) {
    const cards = document.getElementById('workspace-cards');
    if (!cards || target.getBoundingClientRect().top < screen.top ||
        document.querySelector('dialog[open], #workspace-assets-context-menu:not([hidden]), #workspace-card-picker:not([hidden]), .workspace-reference-picker')) return;
    // A projected target is a rectangle on its parent canvas. A property card belongs to its shadow host.
    const host = node => node.getRootNode?.().host || (node.contains ? node : node.parentElement);
    const owner = host(target), panels = [...cards.children], index = panels.findIndex(panel => panel.contains(owner));
    if (index < 0) return;
    const head = panel => panel.shadowRoot ? [...panel.shadowRoot.querySelectorAll('.card-head')].find(isVisible)
      : panel.querySelector('.card-head');
    const inView = node => {
      const r = visibleRect(node);
      return r && r.top < screen.bottom && r.bottom > screen.top;
    };
    const keep = needed.map(host).filter(Boolean);
    for (const panel of panels.slice(0, index)) {
      if (panel.hidden || keep.some(node => panel.contains(node) || node.contains(panel))) continue;
      const title = head(panel);
      if (!title || panel.classList.contains('is-pinned') || title.closest('.is-pinned')) continue;
      const close = title.querySelector('[data-workspace-card-action="hide"]');
      if (inView(close)) {
        const action = matchMedia('(pointer: coarse)').matches ? 'swipe up' : 'scroll down';
        return { element: close, text: `Close this panel to make room, or ${action}.` };
      }
    }
    const title = head(panels[index]);
    const up = title?.querySelector('[data-workspace-card-action="move-up"]'), handle = title?.querySelector('.drag-handle');
    if (inView(up) && !up.disabled && inView(handle)) return { element: handle, highlights: [up],
      text: 'Drag this panel to the top, or press ↑.' };
  }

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

  // With reduced motion the thicker outline simply stays for a moment instead of pulsing.
  function emphasize(node, from, to, still) {
    const shape = node.className === 'workspace-tutorial-ring' && node.firstElementChild;
    const frame = width => shape ? { strokeWidth: (parseFloat(shape.style.strokeWidth) || 3) + parseFloat(width) + 'px' }
      : { outline: `${width} solid var(--accent)` };
    return still ? (shape || node).animate([frame(to), frame(to)], 600)
      : (shape || node).animate([frame(from), frame(to), frame(from)], 240);
  }

  function makeSpotlight() {
    function svg(tag, attributes) {
      const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
      return node;
    }
    const maskId = 'workspace-tutorial-mask';
    const mask = svg('mask', { id: maskId, maskUnits: 'userSpaceOnUse', x: '0', y: '0', width: '100%', height: '100%' });
    const base = svg('rect', { width: '100%', height: '100%', fill: 'white' });
    mask.append(base);
    const dim = svg('svg', { class: 'workspace-tutorial-dim', 'aria-hidden': 'true' });
    dim.append(mask, svg('rect', { width: '100%', height: '100%', mask: `url(#${maskId})` }));
    const ring = element('div', '', 'workspace-tutorial-ring');
    ring.id = 'workspace-tutorial-ring';
    ring.hidden = true;
    ring.setAttribute('aria-hidden', 'true');
    let rings = [ring], previous = [], previousRingCount = 0, circle, blink, idle;
    function flash() {
      if (!circle) return;
      blink?.cancel();
      blink = circle.animate({ opacity: [1, 0, 1] }, { duration: 500, iterations: 3 });
    }
    function input() {
      clearTimeout(idle);
      if (circle) idle = setTimeout(flash, 8000);
    }
    return {
      input, flash,
      attach(host) { host.append(dim, ...rings); },
      remove() { clearTimeout(idle); dim.remove(); rings.forEach(node => node.remove()); },
      pulse(surfaceTarget, still) {
        if (surfaceTarget) return [emphasize(surfaceTarget, '3px', '6px', still)];
        flash();
        return rings.filter(node => !node.hidden && node !== circle).map(node => emphasize(node, '0', '3px', still));
      },
      update(outlined, unmasked) {
        const rects = [...outlined, ...unmasked];
        if (outlined.length === previousRingCount && rects.length === previous.length
          && rects.every((rect, i) => rect.circle === previous[i].circle && rect.band === previous[i].band
            && String(rect.points) === String(previous[i].points) && sameRect(rect, previous[i]))) return;
        previous = rects;
        previousRingCount = outlined.length;
        while (rings.length > Math.max(1, outlined.length)) rings.pop().remove();
        while (rings.length < outlined.length) {
          const extra = element('div', '', 'workspace-tutorial-ring');
          extra.setAttribute('aria-hidden', 'true');
          dim.parentElement.append(extra);
          rings.push(extra);
        }
        ring.hidden = !outlined.length;
        const marker = rings[outlined.findIndex(rect => rect.circle && !rect.points)];
        if (marker !== circle) {
          blink?.cancel();
          circle = marker;
          input();
        }
        rings.forEach((node, i) => node.toggleAttribute('data-circle', !!outlined[i]?.circle && !outlined[i].points));
        outlined.forEach((rect, i) => {
          const width = rect.right - rect.left + 6, height = rect.bottom - rect.top + 6;
          moveBox(rings[i], rect.left - 3, rect.top - 3);
          rings[i].style.width = `${width}px`;
          rings[i].style.height = `${height}px`;
          rings[i].replaceChildren();
          if (!rect.points) return;
          // A region of a picture is outlined along its own border.
          const shape = svg('svg', { viewBox: [rect.left - 3, rect.top - 3, width, height].join(' ') });
          if (rect.band) {
            shape.style.strokeWidth = rect.band + 'px';
            for (const line of rect.points) shape.append(svg('polyline', { points: line.join(' ') }));
          } else shape.append(svg('polygon', { points: rect.points.join(' ') }));
          rings[i].append(shape);
        });
        const holes = unmasked.map(rect => svg('rect', {
          x: rect.left, y: rect.top, width: rect.right - rect.left, height: rect.bottom - rect.top,
          rx: 4, fill: 'black'
        }));
        mask.replaceChildren(base, ...holes);
      }
    };
  }

  function overlapArea(x, y, width, height, rect) {
    return Math.max(0, Math.min(x + width, rect.right) - Math.max(x, rect.left))
      * Math.max(0, Math.min(y + height, rect.bottom) - Math.max(y, rect.top));
  }

  function clearGuidePosition(anchors, { left, right, top, bottom }, width, height, preferred, overlap) {
    if (right < left || bottom < top) return;
    const edges = overlap ? [...anchors, overlap] : anchors;
    const xs = [left, right, ...edges.flatMap(rect => [rect.left - width - 4, rect.right + 4])];
    const ys = [top, bottom, ...edges.flatMap(rect => [rect.top - height - 4, rect.bottom + 4])];
    const positions = [...preferred, [left, top], [right, top], [left, bottom], [right, bottom],
      ...xs.flatMap(x => ys.map(y => [x, y]))];
    const fits = ([x, y]) => x >= left && x <= right && y >= top && y <= bottom
      && anchors.every(rect => x + width <= rect.left - 3 || x >= rect.right + 3
        || y + height <= rect.top - 3 || y >= rect.bottom + 3);
    if (!overlap) return positions.find(fits);
    let best, least = Infinity;
    for (const [x, y] of positions.filter(fits)) {
      const area = overlapArea(x, y, width, height, overlap);
      if (area < least) {
        best = [x, y];
        least = area;
      }
    }
    return best;
  }

  function placeGuide(bar, bounds, rect, avoid, { preferLeft, protectedAreas, typeGrid, targetRect }) {
    const gap = 12;
    const maxWidth = bounds.right - bounds.left - gap * 2;
    bar.style.maxHeight = '';
    const centerX = rect && (rect.left + rect.right) / 2;
    const centerY = rect && (rect.top + rect.bottom) / 2;
    const spacing = gap + 3; // Leave the gap outside the ring's border.
    const left = bounds.left + gap, top = bounds.top + gap;
    const limits = [maxWidth, Math.min(maxWidth, 340), Math.min(maxWidth, 260)];
    if (typeGrid) limits.push(Math.min(maxWidth, 180));
    // Beside a full type list, first try the usual bar, then one without the blank line kept for longer copy.
    const sizes = [...new Set(limits)].map(limit => [limit, false]);
    if (typeGrid) sizes.push(...sizes.map(([limit]) => [limit, true]));
    for (const [limit, tight] of sizes) {
      bar.style.maxWidth = `${limit}px`;
      bar.classList.toggle('workspace-tutorial-guide-tight', tight);
      const { width, height } = bar.getBoundingClientRect();
      const right = bounds.right - gap - width, bottom = bounds.bottom - gap - height;
      const x = clamp(centerX - width / 2, left, right);
      const y = clamp(centerY - height / 2, top, bottom);
      const preferred = rect ? [
        [x, rect.bottom + spacing, 'below'],
        [x, rect.top - spacing - height, 'above'],
        [rect.right + spacing, y, 'right'],
        [rect.left - spacing - width, y, 'left']
      ] : [];
      if (typeGrid) {
        // Use the space above/below the list or beside the dialog without moving any of its content.
        preferred.reverse();
        preferred.unshift([x, typeGrid.top - height - 4], [x, typeGrid.bottom + 4]);
      }
      if (preferLeft) preferred.unshift(...preferred.splice(3, 1));
      const position = clearGuidePosition(avoid, { left, right, top, bottom }, width, height, preferred);
      if (!position) continue;
      const [xPosition, yPosition, side] = position;
      bar.dataset.side = typeGrid ? '' : side || '';
      moveBox(bar, xPosition, yPosition);
      if (side) {
        const vertical = side === 'above' || side === 'below';
        const offset = vertical ? centerX - xPosition : centerY - yPosition;
        bar.style.setProperty('--tutorial-arrow-offset', `${clamp(offset, gap, (vertical ? width : height) - gap)}px`);
      }
      return;
    }
    // Keep the entire instruction visible, even when there is no clear gap.
    bar.dataset.side = '';
    const critical = [...protectedAreas, targetRect].filter(Boolean);
    // During a list-scroll cue the list is the target, but the protected tile
    // must remain reachable even if the bar overlaps another part of the list.
    const fallbackAreas = typeGrid && sameRect(targetRect, typeGrid) ? protectedAreas : critical;
    for (const limit of new Set(limits)) {
      bar.style.maxWidth = `${limit}px`;
      const { width, height } = bar.getBoundingClientRect();
      const right = bounds.right - gap - width, bottom = bounds.bottom - gap - height;
      const position = clearGuidePosition([...fallbackAreas, ...avoid.slice(0, 1)],
        { left, right, top, bottom }, width, height, [], typeGrid)
        || clearGuidePosition(fallbackAreas, { left, right, top, bottom }, width, height, [], typeGrid);
      if (position) {
        moveBox(bar, ...position);
        return;
      }
    }
    bar.style.maxWidth = `${maxWidth}px`;
    const { width, height } = bar.getBoundingClientRect();
    const right = bounds.right - gap - width, bottom = bounds.bottom - gap - height;
    const position = clearGuidePosition(protectedAreas, { left, right, top, bottom }, width, height, [])
      || clearGuidePosition([targetRect].filter(Boolean), { left, right, top, bottom }, width, height, []);
    moveBox(bar, ...(position || [left, Math.max(top, bottom)]));
  }

  // Protected areas help to choose the edge when a step starts. Afterwards only a covered target or menu moves the
  // bar: on a phone the protected cards can be taller than the free space, so they would move it on every scroll.
  function placeDockedGuide(bar, targetAreas, protectedAreas, entering) {
    bar.style.maxHeight = '';
    bar.style.maxWidth = '';
    bar.dataset.side = '';
    bar.classList.remove('workspace-tutorial-guide-tight');
    const current = bar.dataset.dock || 'bottom';
    bar.dataset.dock = current;
    const { width, height } = bar.getBoundingClientRect();
    const score = side => {
      const y = side === 'top' ? 8 : innerHeight - 8 - height;
      const overlap = areas => areas.reduce((sum, area) => sum + overlapArea(8, y, width, height, area), 0);
      return [overlap(targetAreas), overlap(protectedAreas)];
    };
    const opposite = current === 'top' ? 'bottom' : 'top';
    const [target, protectedArea] = score(current);
    if (!entering && !target) return;
    const [otherTarget, otherProtected] = score(opposite);
    if (otherTarget < target || otherTarget === target && otherProtected < protectedArea) bar.dataset.dock = opposite;
  }

  function phoneScreen() {
    const visual = window.visualViewport;
    return visual ? { top: visual.offsetTop, bottom: visual.offsetTop + visual.height } : viewport();
  }

  // A picture above an editor can occupy both dock edges. In that case use
  // the gap between them, staying in the visible viewport above the keyboard.
  function placeClearPhoneGuide(bar, screen, targets, protectedAreas, priority) {
    bar.style.maxHeight = bar.style.maxWidth = '';
    bar.dataset.side = '';
    bar.classList.remove('workspace-tutorial-guide-tight');
    bar.dataset.dock ||= 'bottom';
    const { width, height, top } = bar.getBoundingClientRect();
    const first = screen.top + 8, last = Math.max(first, screen.bottom - height - 8);
    // Rings are drawn just outside their targets.
    const outset = area => ({ left: area.left - 4, top: area.top - 4, right: area.right + 4, bottom: area.bottom + 4 });
    targets = targets.map(outset);
    priority = priority.map(outset);
    const areas = [...targets, ...priority, ...protectedAreas.map(outset)];
    const overlap = (y, rects) => rects.reduce((sum, area) => sum + overlapArea(8, y, width, height, area), 0);
    const candidates = [top, last, first, ...areas.flatMap(area => [area.bottom + 5, area.top - height - 5])]
      .filter(y => y >= first && y <= last);
    const y = candidates.find(y => !overlap(y, areas)) ?? candidates.sort((a, b) =>
      overlap(a, targets) - overlap(b, targets) || overlap(a, priority) - overlap(b, priority) || overlap(a, areas) - overlap(b, areas))[0];
    bar.dataset.dock = y === last ? 'bottom' : 'top';
    const offset = y - (bar.dataset.dock === 'bottom' ? innerHeight - 8 - height : 8);
    bar.style.translate = offset ? `0 ${offset}px` : '';
  }

  function focusInTextField() {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active?.isContentEditable || active?.matches(
      'textarea, input:not([type]), input:is([type=text], [type=search], [type=email], [type=tel], [type=url], [type=password], [type=number])');
  }

  function walkthrough(state, definition, mode) {
    const prepare = list => list.filter(step => !step.when || step.when(state))
      .map(step => step.why ? { ...step, tip: true } : step);
    let steps = prepare(mode === 'guide' ? definition.steps : definition.walkthroughSteps);
    if (!steps.length) return;
    const choices = element('div', '', 'workspace-tutorial-choices');
    const bar = element('section', '', 'workspace-tutorial-guide');
    bar.id = 'workspace-tutorial-guide';
    bar.setAttribute('aria-label', definition.title);
    const spotlight = makeSpotlight();
    const header = element('div', '', 'workspace-tutorial-guide-header');
    const counter = element('span', '', 'workspace-tutorial-counter');
    header.append(counter, closeButton(exit));
    const line = element('p', '');
    line.setAttribute('aria-live', 'polite');
    const detourSize = element('p', '', 'workspace-tutorial-detour-size');
    detourSize.setAttribute('aria-hidden', 'true');
    detourSize.hidden = true;
    const dockSize = element('p', '', 'workspace-tutorial-dock-size');
    dockSize.setAttribute('aria-hidden', 'true');
    dockSize.hidden = true;
    const error = element('span', '', 'workspace-tutorial-error');
    error.setAttribute('role', 'status');
    const actions = element('div', '', 'workspace-tutorial-actions');
    const back = button(copy.back, goBack);
    const next = button(copy.next, () => {
      if (stopped || restoring) return;
      if (next.ariaDisabled !== 'true') {
        advance();
        return;
      }
      const { waitingHint } = steps[index];
      const hint = typeof waitingHint === 'function' ? waitingHint(state) : waitingHint;
      showHint(hint);
      if (hint !== instruction) pulseCue();
    });
    const why = button('Count a dimension', () => advance(true));
    actions.append(back, next, error);
    bar.append(header, line, detourSize, dockSize, actions);

    let frame, stopped = false, restoring = false, index = 0, target, instruction, nextCheck = 0;
    let anchor, placement, currentCue, completed, raisedMenu, surfaceTarget, allowedTargets = [], highlightedAreas = [];
    let leaveStep, pageScrolled;
    const onPageScroll = () => { pageScrolled = true; };
    const checkpoints = [];
    const reportedDeadEnds = new Set();
    let pulse, nextPulse, ringPulses = [], hintTimer, skipPending = false, press, releaseFrame, dismissingMenu = false, areaPress = false;
    function clearHint() {
      clearTimeout(hintTimer);
      hintTimer = undefined;
      writeTutorialText(error, '');
    }
    function pulseCue() {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (completed) {
        nextPulse?.cancel();
        nextPulse = emphasize(next, '3px', '7px', still);
      } else {
        ringPulses.forEach(animation => animation.cancel());
        ringPulses = steps[index].choices ? [...choices.children].map(node => emphasize(node, '0', '3px', still))
          : spotlight.pulse(surfaceTarget, still);
      }
    }
    function showHint(text) {
      if (text === instruction) {
        clearHint();
        pulseCue();
        return;
      }
      writeTutorialText(error, text);
      clearTimeout(hintTimer);
      hintTimer = setTimeout(clearHint, 2000);
    }
    function skip() {
      if (stopped || restoring || skipPending) return;
      if (steps[index].choices) return advance(false, steps[index].choices[0]);
      try {
        if (!refresh()) steps[index].perform?.(state);
        clearHint();
        // Some steps finish asynchronously (Compute); a skip moves on once the step is done.
        if (refresh()) advance(); else skipPending = true;
      } catch (failure) {
        clearHint();
        writeTutorialText(error, copy.failedStep);
        console.error(failure);
      }
    }
    function enterStep(restoredDone = false) {
      pageScrolled = false;
      highlightedAreas = [];
      readWorkspace(state);
      definition.refresh(state);
      const step = steps[index];
      const count = list => list.filter(item => !item.tip).length;
      const number = count(steps.slice(0, index + 1));
      bar.dataset.step = step.why ? 'why' : step.tip ? 'tip' : String(number);
      counter.textContent = step.why ? why.textContent : step.tip ? copy.tip
        : steps.slice(index).some(item => item.choices || item.branch) ? String(number) : `${number}/${count(steps)}`;
      if (steps[index + 1]?.why) actions.append(why);
      next.hidden = !!step.choices;
      if (step.choices) {
        // A double click on Next ends on a button that has just taken its place.
        choices.replaceChildren(...step.choices.map(choice => button(choice.title, event => { if (!(event.detail > 1)) advance(false, choice); })));
        actions.append(choices);
      } else choices.remove();
      leaveStep = step.enter?.(state, restoredDone);
    }
    function moveTo(step, restoredDone = false) {
      leaveStep?.();
      skipPending = false;
      clearHint();
      index = step;
      anchor = placement = undefined;
      line.style.minHeight = '';
      bar.style.translate = '';
      delete bar.dataset.dock; // Each step starts at the bottom edge again.
      enterStep(restoredDone);
      refresh();
      if (steps[index].choices) choices.firstElementChild.focus({ preventScroll: true });
    }
    function checkpoint() {
      return { workspace: state.api.captureWorkspace(), keys: { ...state.keys }, seen: new Set(state.seen), steps,
        transient: definition.captureTransient?.(state) };
    }
    async function goBack() {
      // An unfinished edit can make the current task impossible, even on step one.
      const retry = currentCue?.retry;
      if (stopped || restoring || index === 0 && !retry) return;
      let previous = retry ? index : index - 1;
      while (!steps[index].why && steps[previous].why) previous--;
      const keepEdits = !retry && (steps[previous + 1].why || steps[previous].backTo === 'done');
      const saved = checkpoints[keepEdits ? index : previous];
      restoring = true;
      skipPending = false;
      clearPress();
      clearHint();
      state.api.closeContextMenu();
      closeCreationDialog();
      try {
        pendingRestore = state.api.restoreWorkspace(saved.workspace);
        await pendingRestore;
        if (stopped) return;
        // A completed edit may restore the next checkpoint's workspace, but its branch is undecided again.
        steps = checkpoints[previous].steps;
        state.keys = { ...saved.keys };
        state.seen = new Set(saved.seen);
        state.revision = undefined;
        if (saved.transient) definition.restoreTransient(state, saved.transient);
        checkpoints.length = previous + 1;
        moveTo(previous, keepEdits);
      } catch (failure) {
        if (!stopped) showHint(copy.failedBack);
        console.error(failure);
      } finally {
        pendingRestore = undefined;
        restoring = false;
      }
    }
    function stop() {
      if (stopped) return;
      stopped = true;
      stopWalkthrough = null;
      cancelAnimationFrame(frame);
      clearPress();
      clearHint();
      leaveStep?.();
      guardInput = null;
      skipStep = null;
      raisedMenu?.removeAttribute('data-tutorial-menu');
      surfaceTarget?.removeAttribute('data-tutorial-target');
      state.api.closeContextMenu();
      document.removeEventListener('wheel', guard, true);
      window.removeEventListener('pointerup', releasePointer, true);
      window.removeEventListener('pointercancel', releasePointer, true);
      window.removeEventListener('blur', clearPress);
      window.removeEventListener('scroll', onPageScroll);
      pulse?.cancel();
      nextPulse?.cancel();
      ringPulses.forEach(animation => animation.cancel());
      bar.remove();
      spotlight.remove();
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
    // A cue can supply its own outline without changing which workspace controls accept input.
    function stepCue(step) {
      return step.choices ? { text: step.text, blockedHint: step.text } : step.target(state, back);
    }
    function inputTargets(cue, workArea) {
      return [bar, ...(cue.allow ?? [cue.element]), ...workArea].filter(Boolean);
    }
    function guard(event) {
      spotlight.input();
      if (restoring) {
        block(event);
        return;
      }
      if (event.type === 'wheel' && !event.ctrlKey) return;
      if (event.composedPath().some(node => node.matches?.('[data-knot-detach-dialog]'))) return;
      if (event.type === 'keydown' && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c'
        && bar.contains(document.getSelection()?.anchorNode)) return;
      const detour = completed && steps[index].detour;
      const lockedMenu = detour && detour.menu();
      if (event.type === 'keydown') {
        dismissingMenu = false;
        if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) return;
        if (event.key === 'Escape') {
          // Give an editor that owns Escape the first chance to cancel its draft.
          const field = steps[index].escapeTarget?.(state);
          if (field && event.composedPath().includes(field)) return;
          if (document.querySelector('#workspace-card-picker:not([hidden]), .workspace-reference-picker')) return;
          block(event);
          if (event.repeat) return;
          clearPress();
          if (state.api.closeContextMenu({ restoreFocus: !lockedMenu })) return;
          if (document.querySelector('#workspace-create-dialog[open]')) closeCreationDialog();
          else exit();
          return;
        }
        if (event.key === 'ArrowRight' && event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey) {
          block(event);
          if (!event.repeat) skip();
          return;
        }
      }
      const path = event.composedPath();
      const picking = path.some(node => node.classList?.contains('is-pick-candidate')) && document.querySelector('.workspace-reference-picker');
      if (event.type === 'pointerdown') areaPress = false;
      if (lockedMenu && path.includes(lockedMenu)) {
        block(event);
        if (event.type === 'pointerdown') pulseCue();
        return;
      }
      if (event.type === 'pointerdown') {
        // Let the product dismiss the reference picker, then consume the rest of the press.
        const refs = document.querySelector('.workspace-reference-picker');
        if (refs && !picking && !path.includes(refs) && !path.some(node => node.getAttribute?.('aria-expanded') === 'true' && node.dataset.assetsReference)) {
          dismissingMenu = true;
          clearPress();
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        const menu = document.querySelector('#workspace-assets-context-menu:not([hidden])');
        dismissingMenu = !!menu && !path.includes(menu) && !(lockedMenu && path.includes(next));
        if (dismissingMenu) {
          clearPress();
          state.api.closeContextMenu();
          block(event);
          return;
        }
      }
      // The press dismissed the menu. Consume the rest of that gesture even if the cue has already returned.
      if (dismissingMenu && (['mousedown', 'mouseup', 'auxclick', 'dblclick', 'contextmenu'].includes(event.type)
        || event.type === 'click' && event.detail > 0)) {
        block(event);
        return;
      }
      if (event.type === 'auxclick') return;
      if (event.type === 'workspace-tab-drop') {
        // Dropping a tab on a pane shows it, as a click does. Only a step about the arrangement asks for one pane.
        const goal = currentCue?.dropPane;
        // The product reports a null pane for both tab reordering and a side drop.
        // Only a live drop in Panels has the visible card placeholder.
        const pane = event.detail || (goal?.querySelector?.('.workspace-card-drop-placeholder:not([hidden])') && goal);
        if (!pane || goal && pane !== goal || path[0] !== currentCue?.element) block(event);
        return;
      }
      let targets = allowedTargets;
      let cue = currentCue;
      if (event.type === 'click' && !event.isTrusted) {
        // Skip can reveal a control and activate it in the same call.
        readWorkspace(state);
        const step = steps[index];
        cue = stepCue(step);
        targets = inputTargets(cue, step.workArea?.(state) || []);
      }
      const rightClick = event.button === 2 && !event.workspaceTouch && event.pointerType !== 'touch'
        && ['pointerdown', 'mousedown', 'mouseup', 'contextmenu'].includes(event.type);
      const detourContext = rightClick && detour?.context?.(path);
      const context = detourContext
        || (event.type === 'contextmenu' || event.type === 'pointerdown' && event.pointerType === 'touch' || event.button === 2
          && ['pointerdown', 'mousedown', 'mouseup'].includes(event.type)) && cue?.context?.(path);
      const scroll = path.includes(cue?.scrollArea) && (
        event.type === 'pointerdown' && event.pointerType === 'touch'
        || path[0] === cue.scrollArea && ['pointerdown', 'mousedown', 'mouseup'].includes(event.type));
      const paneBackground = cue?.focusPane && path.includes(cue.focusPane) && event.button === 0
        && !path.some(node => node.matches?.('button, input, select, a, [data-asset-key], [data-object-panel]'));
      const asset = path.find(node => node.dataset?.assetKey && !node.classList?.contains('workspace-reference-option'));
      const drag = asset && cue?.dragFrom && path.includes(cue.dragFrom) && !event.button
        && ['pointerdown', 'mousedown', 'mouseup', 'dragstart'].includes(event.type);
      const assetShortcut = asset && (event.type === 'dragstart' && !drag || event.type === 'keydown'
        && !['Enter', 'ContextMenu'].includes(event.key) && !(event.shiftKey && event.key === 'F10'));
      // The product rebuilds its tab buttons when the canvas changes. The guide's
      // allow-list may still hold the previous button for the same panel.
      const tabId = path.find(node => node.dataset?.canvasTab)?.dataset.canvasTab;
      const closeId = path.find(node => node.dataset?.canvasTabClose)?.dataset.canvasTabClose;
      const targetAllowed = targets.some(target => path.includes(target)
        || tabId && target.dataset?.canvasTab === tabId
        || closeId && target.dataset?.canvasTabClose === closeId);
      // Start inside the shadow root, including clicks on a control's label.
      const control = path[0].closest?.('input, select, button, textarea, summary, label');
      const display = !targetAllowed && (control?.control || control)?.closest?.(DISPLAY_CONTROL);
      const pointer = Number.isFinite(event.clientX) && (event.type !== 'click' || event.detail !== 0);
      const box = !pointer && path[0].getBoundingClientRect?.();
      const x = box ? (box.left + box.right) / 2 : event.clientX;
      const y = box ? (box.top + box.bottom) / 2 : event.clientY;
      const inside = highlightedAreas.find(({ node, rect, joined }) => {
        if (!pointer && !joined && !display) return path.includes(node);
        if (joined && !path.includes(rect.panel.node)) return false;
        return x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom;
      });
      const areaHint = !targetAllowed && typeof cue?.areaHint === 'function' ? cue.areaHint(path) : undefined;
      // A cue can explicitly withhold its target. Its fallback text for a
      // different target (e.g. a canvas) does not govern the rest of the panel.
      const areaAllowed = display ? inside && !path.includes(cue?.element) && !areaHint : inside?.joined;
      const allowed = !assetShortcut && (targetAllowed || areaAllowed || picking && !event.button || drag || context || scroll || paneBackground);
      if (event.type === 'click' && (!allowed || path.includes(cue?.element))) spotlight.flash();
      if (event.type === 'pointerdown' && event.isPrimary) {
        clearPress();
        if (allowed && !scroll) press = { id: event.pointerId, type: event.pointerType };
      }
      if (event.type === 'mouseup' && event.buttons === 0 && press?.type === 'mouse') releaseAfterActivation();
      if (event.type === 'click') {
        if (press?.id === event.pointerId) clearPress();
        if (allowed) nextCheck = 0;
      }
      if (allowed) {
        if (event.type === 'click' && event.isTrusted) {
          const hint = cue?.clickHint?.(event, path);
          if (hint) {
            block(event);
            showHint(hint);
          } else if (cue?.clickHint && (event.ctrlKey || event.metaKey || event.shiftKey)) clearHint();
        }
        if (event.type === 'contextmenu') {
          if (detourContext) event.workspaceMenuDisabled = true;
          nextCheck = 0;
        }
        return;
      }

      block(event);
      if (areaHint && (event.type === 'pointerdown' || event.type === 'click')) {
        areaPress = event.type === 'pointerdown';
        showHint(areaHint);
        return;
      }
      if (event.type === 'click' && areaPress) {
        areaPress = false;
        return;
      }
      if (cue?.blockedHint) {
        if (event.type === 'click' || event.type === 'contextmenu'
          || event.type === 'pointerdown' && event.pointerType === 'touch') showHint(cue.blockedHint);
        return;
      }
      if (event.type === 'click' || event.type === 'pointerdown' && path.includes(cue?.menu)) {
        const doneHint = completed && (steps[index].tip || !steps[index].workArea) && !(inside?.extra && control);
        const action = doneHint ? copy.done(next.textContent) : inside?.extra ? 'Not used in this step.'
          : (typeof cue?.areaHint === 'string' && cue.areaHint) || instruction || cue?.text;
        showHint(inside ? action : copy.blocked);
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
    }
    function following() {
      let to = index + 1;
      while (!steps[index].why && steps[to]?.why || steps[to]?.skip?.(state)) to++;
      return to;
    }
    function advance(explain = false, choice) {
      if (stopped || restoring || !choice && !refresh()) return;
      // Keep the unresolved list in the choice checkpoint so Back can take a different path.
      const branch = choice?.steps || steps[index].branch?.(state);
      if (branch) steps = [...steps.slice(0, index + 1), ...prepare(branch), ...steps.slice(index + 1)];
      const nextIndex = explain ? index + 1 : following();
      if (nextIndex === steps.length) {
        stop();
        finishResult(state, definition, true);
        return;
      }
      state.api.closeContextMenu();
      checkpoints[nextIndex] = checkpoint();
      moveTo(nextIndex);
    }
    function updatePlacement() {
      const modal = document.querySelector('dialog:modal');
      if (modal?.hasAttribute('data-knot-detach-dialog')) return; // Let the product handle the whole modal.
      const host = modal || document.body;
      const typeList = modal?.querySelector('.workspace-create-results');
      if (bar.parentElement !== host) {
        placement = undefined;
        host.append(bar);
        spotlight.attach(host);
      }
      const docked = innerWidth <= 620;
      const bounds = !docked && !typeList && modal ? modal.getBoundingClientRect() : viewport();
      const rect = element => !modal || element instanceof Node && modal.contains(element) ? visibleRect(element) : null;
      const typeGrid = rect(typeList);
      const outlinedNodes = currentCue.outline ?? [target, ...(currentCue.highlights || [])];
      const young = typeList && rect(typeList.querySelector(`[data-create-group] [data-create-kind="${currentCue.createKind || definition.createKind || 'young'}"]`)?.closest('.workspace-create-tile'));
      const tabBar = visibleRect(document.getElementById('workspace-canvas-tabs'));
      const modalControl = typeGrid && target && !typeList.contains(target) && !bar.contains(target) && rect(target);
      const step = steps[index];
      const chrome = [tabBar, young, modalControl].filter(Boolean);
      const protectedAreas = [...chrome, ...(step.protect?.(state) || []).map(rect).filter(Boolean)];
      // Reserve entire blocks first. If they fill the screen, keep the controls and results clear.
      const priority = (step.priority?.(state) || []).map(rect).filter(Boolean);
      // Completing a picker step can hide its anchor while leaving the guide in the same host.
      const keepAnchor = completed && placement && placement.anchor === anchor && !isVisible(anchor);
      const anchorRect = typeGrid || (keepAnchor ? placement.rect : rect(anchor));
      const menuRect = rect(docked ? raisedMenu || currentCue?.menu : currentCue?.menu);
      const box = bar.getBoundingClientRect();
      const overlaps = area => overlapArea(box.left, box.top, box.width, box.height, area) > 0;
      if (docked) {
        const targetRect = target && !bar.contains(target) && rect(target);
        const reserved = [targetRect, menuRect].filter(Boolean);
        const protectedRects = [...protectedAreas, ...(step.avoid?.(state) || []).map(rect),
          ...(currentCue.avoid || []).map(rect), ...allowedTargets.filter(node => !bar.contains(node)).map(rect)].filter(Boolean);
        // Keep placement through completion; the next step can choose a side again.
        if (step.clearOnPhone) {
          const growing = rect(step.growingOutput?.(state));
          if (growing) protectedAreas.push({ ...growing, bottom: bounds.bottom });
          placeClearPhoneGuide(bar, phoneScreen(), reserved, protectedAreas, priority);
        } else if (!placement || !placement.docked || !completed || !sameRect(placement.menuRect, menuRect) || placement.completed && (!sameRect(placement.rect, anchorRect) || !sameRect(placement.bounds, bounds))) {
          placeDockedGuide(bar, reserved, protectedRects, !placement?.docked);
        }
        placement = { anchor, bounds, rect: anchorRect, menuRect, completed, docked };
      } else if (!placement || placement.docked || (!typeGrid && placement.anchor !== anchor) || !sameRect(placement.bounds, bounds)
        || !sameRect(placement.rect, anchorRect) || !sameRect(placement.menuRect, menuRect) || protectedAreas.some(overlaps)) {
        delete bar.dataset.dock;
        bar.style.translate = '';
        const avoid = new Set([currentCue.menu, ...(step.avoid?.(state) || []), ...(currentCue.avoid || []),
          anchor, target, ...outlinedNodes, ...allowedTargets]);
        // A projected point on a canvas has a rectangle but is not a DOM node.
        const reserved = [...avoid].filter(node => node && (!node.nodeType || !bar.contains(node))).map(rect).filter(Boolean);
        reserved.push(...protectedAreas);
        if (typeGrid) reserved.push(typeGrid);
        const growingOutput = rect(step.growingOutput?.(state));
        if (growingOutput) reserved.unshift({ ...growingOutput, bottom: bounds.bottom });
        // Stillness: when only the anchor moved (scroll or reflow), keep the bar on the same side of it, as long
        // as the shifted bar still fits and covers nothing reserved; otherwise choose a new place.
        const shifted = !typeGrid && placement && !placement.docked && placement.anchor === anchor && placement.rect && anchorRect
          && sameRect(placement.bounds, bounds) && sameRect(placement.menuRect, menuRect)
          && { left: box.left + anchorRect.left - placement.rect.left, top: box.top + anchorRect.top - placement.rect.top };
        const fits = shifted && shifted.left >= bounds.left && shifted.top >= bounds.top
          && shifted.left + box.width <= bounds.right && shifted.top + box.height <= bounds.bottom
          && reserved.every(area => shifted.left + box.width <= area.left || shifted.left >= area.right
            || shifted.top + box.height <= area.top || shifted.top >= area.bottom);
        if (fits) moveBox(bar, shifted.left, shifted.top);
        else placeGuide(bar, bounds, anchorRect, reserved, { preferLeft: !typeGrid && !!(currentCue.scrollArea || currentCue.preferLeft),
          protectedAreas: priority.length ? [...chrome, ...priority] : protectedAreas,
          typeGrid, targetRect: target && !bar.contains(target) && rect(target) });
        placement = { anchor, bounds, rect: anchorRect, menuRect };
      }
      const ringRect = rect(target);
      next.toggleAttribute('data-tutorial-target', target === next && !!ringRect);
      back.toggleAttribute('data-tutorial-target', target === back && !!ringRect);
      const areas = nodes => nodes.map(node => ({ node, rect: rect(node) })).filter(area => area.rect);
      const outlined = areas(outlinedNodes);
      const unmasked = areas([currentCue.dropPane, ...(steps[index].unmasked?.(state) || [])]).map(area => ({ ...area, extra: area.node !== currentCue.dropPane }));
      const panels = new Map();
      function panelOf(node) {
        for (; node && node !== document.body; node = parentOf(node)) {
          if (!node.matches?.('.workspace-card, #workspace-cards > *, .workspace-canvas-pane')) continue;
          if (!panels.has(node)) {
            const bounds = rect(node);
            panels.set(node, bounds && { node, ...bounds });
          }
          return panels.get(node);
        }
      }
      // One padded frame reads better than a ring per row when a cue covers adjacent form rows.
      const frames = currentCue.frame && outlined.length ? [{
        left: Math.min(...outlined.map(area => area.rect.left)) - 8, top: Math.min(...outlined.map(area => area.rect.top)) - 4,
        right: Math.max(...outlined.map(area => area.rect.right)) + 8, bottom: Math.max(...outlined.map(area => area.rect.bottom)) + 4
      }].map(r => ({ ...r, width: r.right - r.left, height: r.bottom - r.top })) : outlined.map(({node, rect}) =>
        ({ ...rect, circle: node.circle, points: node.points?.(), band: node.band?.() }));
      if (unmasked.length) frames.forEach((frame, i) => { frame.panel = panelOf(outlined[i].node); });
      const pieces = unmasked.map(area => ({ ...area.rect, panel: panelOf(area.node) }));
      const bright = joinBrightAreas(pieces, frames);
      // A completion cue can drop its outline altogether. Keep its clearance until the pieces change.
      const prior = highlightedAreas.filter(area => area.extra !== undefined);
      if (completed && prior.length === pieces.length && prior.every(({ rect }, i) => sameRect(rect, pieces[i]))) {
        for (const { rect, joined } of highlightedAreas) {
          if (!joined || !sameRect(rect.panel, panels.get(rect.panel.node))) continue;
          const i = bright.findIndex(r => !frames.includes(r) && r.panel === panels.get(rect.panel.node)
            && r.left >= rect.left && r.top >= rect.top && r.right <= rect.right && r.bottom <= rect.bottom);
          if (i >= 0) bright[i] = rect;
        }
      }
      highlightedAreas = [...outlined, ...unmasked];
      for (const rect of bright) if (rect.panel && !frames.includes(rect)) highlightedAreas.push({ rect, joined: true });
      // A bright area that reaches the resize bar goes on across it, and that part of the bar can be dragged.
      const resizer = !docked && document.querySelector('#workspace-canvas-resizer');
      const handle = resizer && rect(resizer);
      if (handle) bright.forEach((area, i) => {
        if (Math.abs(area.bottom - handle.top) > 2 || area.left < handle.left - 2 || area.right > handle.right + 2) return;
        bright[i] = { ...area, bottom: handle.bottom };
        highlightedAreas.push({ rect: { ...bright[i], panel: { node: resizer, ...handle } }, joined: true });
      });
      spotlight.update(frames, bright);
    }
    function refresh() {
      readWorkspace(state);
      definition.refresh(state);
      const step = steps[index];
      const done = !step.choices && step.done(state);
      completed = done;
      const ready = step.tip && !step.why || done;
      const ariaDisabled = ready ? null : 'true';
      const focusNext = !step.keepFocus && !step.tip && done && next.ariaDisabled === 'true' && !focusInTextField();
      const last = following() === steps.length && !(step.branch && prepare(step.branch(state)).length);
      const primaryLabel = step.primaryLabel || (last ? copy.finish : copy.next);
      why.hidden = step.why || !steps[index + 1]?.why;
      why.style.visibility = done ? 'visible' : 'hidden';
      if (next.textContent !== primaryLabel) next.textContent = primaryLabel;
      if (next.ariaDisabled !== ariaDisabled) next.ariaDisabled = ariaDisabled;
      next.classList.toggle('btn-ghost', !ready);
      let cue = stepCue(step);
      back.hidden = index === 0 && !cue.retry;
      const lockedMenu = done && step.detour?.menu();
      const detourText = step.detour && cue.placementAnchor ? step.detour.text : '';
      writeTutorialText(detourSize, detourText);
      detourSize.hidden = !detourText;
      const workArea = step.workArea?.(state) || [];
      allowedTargets = inputTargets(cue, workArea);
      if (!ready && !step.choices && !reachableCue(cue.element) && !document.querySelector('[data-knot-detach-dialog][open]') && !reportedDeadEnds.has(index)) {
        reportedDeadEnds.add(index);
        console.error('tutorial dead end', step);
      }
      const highlighted = done && !step.tip && !cue.menu && !cue.scrollArea
        ? [step.doneSpotlight?.(state), workArea[0]].find(isVisible) : cue.element;
      target = ready && !highlighted ? next : highlighted;
      const doneText = typeof step.doneText === 'function' ? step.doneText(state) : step.doneText;
      const { text, emphasis } = lockedMenu ? step.detour : done && !cue.menu
        ? { text: doneText ?? copy.done(primaryLabel), emphasis: step.tip ? undefined : primaryLabel } : cue;
      const screen = step.clearOnPhone ? phoneScreen() : viewport();
      let scrollText = !cue.scrollArea && !(done && step.showDoneOffscreen)
        && pageScrollInstruction(target, screen, cue.place || step.place);
      const room = scrollText && !done && !pageScrolled && !cue.menu
        && roomCue(target, [...workArea, ...(step.unmasked?.(state) || [])].filter(Boolean), screen);
      if (room) {
        cue = room;
        target = room.element;
        scrollText = room.text;
        allowedTargets.push(target, ...(room.highlights || []));
      }
      const docked = innerWidth <= 620;
      dockSize.hidden = !docked;
      if (docked) {
        // Reserve the completion copy as well as the current instruction. Keep the
        // largest instruction height for this step so completion cannot shrink the bar.
        const alternate = done ? cue.text : doneText ?? copy.done(primaryLabel);
        const alternateEmphasis = done ? cue.emphasis : step.tip ? undefined : primaryLabel;
        writeTutorialText(dockSize, alternate || '', alternateEmphasis);
        if (placement) line.style.minHeight = `${Math.max(line.offsetHeight, parseFloat(line.style.minHeight) || 0)}px`;
      } else line.style.minHeight = '';
      instruction = scrollText || text;
      writeTutorialText(line, instruction, scrollText ? undefined : emphasis);
      if (error.textContent && (error.textContent === line.textContent || currentCue?.hint && (done || cue.hint !== currentCue.hint))) clearHint();
      // Enter at the current cue, including a completed work area when going back.
      // Keep that anchor through completion unless the cue supplies a workspace anchor to return to.
      // A cue inside the bar cannot anchor the bar itself.
      const cueAnchor = cue.placementAnchor || step.placementAnchor?.(state) || cue.element;
      const newAnchor = done && anchor && !cue.placementAnchor && !cue.menu && !currentCue?.menu ? anchor
        : [cueAnchor, highlighted, anchor].find(element => isVisible(element) && !bar.contains(element));
      const menu = lockedMenu || cue.menu;
      // Paint the cue inside a raised surface so its outline stays visible above the viewport rings.
      const surface = cue.menu || cue.scrollArea;
      const newSurfaceTarget = surface?.contains(target) ? target : undefined;
      if (surfaceTarget !== newSurfaceTarget) {
        surfaceTarget?.removeAttribute('data-tutorial-target');
        newSurfaceTarget?.setAttribute('data-tutorial-target', '');
        surfaceTarget = newSurfaceTarget;
      }
      if (raisedMenu !== menu) {
        raisedMenu?.removeAttribute('data-tutorial-menu');
        menu?.setAttribute('data-tutorial-menu', lockedMenu ? 'locked' : '');
        raisedMenu = menu;
        if (lockedMenu) next.focus({ preventScroll: true });
        else nextPulse?.cancel();
        clearHint();
      }
      currentCue = cue;
      anchor = newAnchor;
      updatePlacement();
      if (focusNext) next.focus({ preventScroll: true });
      return ready;
    }
    function draw(time) {
      if (stopped) return;
      try {
        if (!press && !restoring) {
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
    window.addEventListener('scroll', onPageScroll);
    checkpoints[0] = checkpoint();
    enterStep();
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
    const tutorial = findTutorial(id);
    mode ||= tutorial?.steps ? 'guide' : 'result';
    if (!tutorial || !(mode === 'guide' ? tutorial.steps : mode === 'result' && tutorial.result)) {
      note(copy.unknown);
      return;
    }
    const api = window.MathWorkspaceTutorialAPI;
    if (!api || !window.MathWorkspaceObjectPanels || !window.MathWorkspacePanelRegistry) throw new Error(copy.failed);
    const request = ++launchNumber;
    await window.MathWorkspaceLoader.ensure(tutorial.resources);
    await layoutSettled();
    if (pendingRestore) await Promise.allSettled([pendingRestore]);
    if (request !== launchNumber) return;
    stopWalkthrough?.();
    removeNote();
    closeCreationDialog();
    api.beginSession();
    const state = { api, keys: {} };
    readWorkspace(state);
    state.seen = new Set(state.assets.keys());
    const example = mode === 'result' ? tutorial : !tutorial.prepare && !tutorial.startBlank && (tutorial.example || findTutorial(tutorial.parent));
    if (example) {
      example.result(state);
      readWorkspace(state);
      example.showResult(state);
      readWorkspace(state);
      if (mode === 'result') {
        // The picture takes its final height a frame later. The note must clear that height.
        await layoutSettled();
        return request === launchNumber && finishResult(state, tutorial);
      }
    }
    tutorial.prepare?.(state);
    stopWalkthrough = walkthrough(state, tutorial, 'guide');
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
