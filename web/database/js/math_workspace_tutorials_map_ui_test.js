'use strict';

const assert = require('node:assert/strict');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate, mouse } = require('./math_workspace_drag_regression_test.js');

const nodeSelector = '#tutorial-map button[data-tutorial]';
const selectorFor = id => nodeSelector + '[data-tutorial="' + id + '"]';
const cardSelector = '#tutorial-map-card';
const desktop = { width: 1400, height: 900 };
const phone = { width: 390, height: 844 };

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

async function checkLayout(read, tutorials, viewport, isMap, fitsHeight = isMap) {
  const layout = await read(selector => {
    const root = document.documentElement;
    return {
      viewportWidth: innerWidth,
      clientWidth: root.clientWidth,
      width: root.scrollWidth,
      height: root.scrollHeight,
      mapVisible: document.querySelector('.tutorial-map-art').checkVisibility(),
      ids: Array.from(document.querySelectorAll('[id]'), element => element.id),
      nodes: Array.from(document.querySelectorAll(selector), button => ({
        id: button.dataset.tutorial,
        visible: button.checkVisibility({ visibilityProperty: true }),
        placed: !!button.closest('.tutorial-map-region'),
        pictured: !!button.querySelector('.tutorial-map-mark svg:not([data-fallback])'),
        mark: button.querySelector('.tutorial-map-mark').getBoundingClientRect().toJSON(),
        parts: Array.from(button.children, child => child.getBoundingClientRect().toJSON())
      }))
    };
  }, nodeSelector);

  assert.equal(layout.mapVisible, isMap, 'map visibility');
  const ids = tutorials.map(tutorial => tutorial.id).sort();
  assert.deepEqual(layout.nodes.map(node => node.id).sort(), ids, 'one button per catalogue entry');
  assert.deepEqual(layout.nodes.filter(node => node.visible).map(node => node.id).sort(), ids, 'every button is visible');
  assert.equal(new Set(layout.ids).size, layout.ids.length, 'all element IDs are unique');
  assert.equal(layout.viewportWidth, viewport.width, 'viewport width');
  assert.equal(layout.width, layout.clientWidth, 'no horizontal scrolling');
  assert(await read(selector => {
    const title = document.querySelector(selector+' .tutorial-map-title');
    return title.textContent === 'Characteristic classes of a sheaf' &&
      title.scrollWidth <= title.clientWidth+1 && title.scrollHeight <= title.clientHeight+1;
  },selectorFor('sheaf-classes')), 'the full sheaf lesson title fits in map and list layouts');
  if (fitsHeight) assert.equal(layout.height, viewport.height, 'no vertical scrolling on the map');
  if (!isMap) return;

  const knownIds = new Set(ids);
  for (const tutorial of tutorials.filter(tutorial => !knownIds.has(tutorial.parent))) {
    const node = layout.nodes.find(node => node.id === tutorial.id);
    assert(node.placed, tutorial.id + ' needs an entry in PLACES');
    assert(node.pictured, tutorial.id + ' needs an entry in PICTURES');
  }
  const middle = id => { const { mark } = layout.nodes.find(node => node.id === id); return mark.left + mark.width / 2; };
  const steps = new Set(tutorials.filter(tutorial => knownIds.has(tutorial.parent))
    .map(tutorial => Math.round(middle(tutorial.id) - middle(tutorial.parent))));
  assert(steps.size === 1 && [...steps][0] > 0, 'every postscript stands the same step to the right of its parent');
  for (const [index, node] of layout.nodes.entries()) {
    for (const part of node.parts) {
      assert(part.left >= 0 && part.top >= 0 && part.right <= viewport.width && (!fitsHeight || part.bottom <= viewport.height),
        node.id + ' mark/title lies outside the map');
    }
    for (const other of layout.nodes.slice(index + 1)) {
      assert(!node.parts.some(part => other.parts.some(otherPart => overlaps(part, otherPart))),
        node.id + ' and ' + other.id + ' have overlapping marks or titles');
    }
  }
}

async function checkCards(read, tutorials, viewport, { press, key, touch = false, docked = false }) {
  for (const tutorial of tutorials) {
    const node = selectorFor(tutorial.id);
    await press(node + ' .tutorial-map-mark', { touch, scroll: docked });
    const state = await read((node, cardSelector) => {
      const button = document.querySelector(node);
      const card = document.querySelector(cardSelector);
      const blurb = card.querySelector('p');
      return {
        visible: card.checkVisibility(),
        expanded: button.getAttribute('aria-expanded'),
        title: card.querySelector('h2').textContent,
        blurbVisible: blurb.checkVisibility(),
        blurb: blurb.textContent,
        links: Array.from(card.querySelectorAll('.tutorial-map-actions a'), link => ({
          href: link.getAttribute('href'), label: link.textContent
        })),
        cardRect: card.getBoundingClientRect().toJSON(),
        markRect: button.querySelector('.tutorial-map-mark').getBoundingClientRect().toJSON()
      };
    }, node, cardSelector);
    assert.equal(state.visible, true, tutorial.id + ' opens a card');
    assert.equal(state.expanded, 'true');
    assert.equal(state.title, tutorial.title, tutorial.id + ' title');
    assert.equal(state.blurbVisible, Boolean(tutorial.blurb), tutorial.id + ' blurb visibility');
    if (tutorial.blurb) assert.equal(state.blurb, tutorial.blurb);
    assert.deepEqual(state.links, tutorial.links, tutorial.id + ' mode links');

    const { cardRect, markRect } = state;
    assert(cardRect.left >= 0 && cardRect.top >= 0 && cardRect.right <= viewport.width && cardRect.bottom <= viewport.height,
      tutorial.id + ' card lies outside the viewport');
    assert(!overlaps(cardRect, markRect), tutorial.id + ' card covers the selected mark');
    if (docked) assert.equal(cardRect.bottom, viewport.height - 12, tutorial.id + ' card is docked at the bottom');
    await key('Escape', 'Escape', 27);
    assert.deepEqual(await read((node, cardSelector) => [
      document.querySelector(cardSelector).checkVisibility(),
      document.querySelector(node).getAttribute('aria-expanded'),
      document.querySelector(node) === document.activeElement
    ], node, cardSelector), [false, 'false', true], tutorial.id + ' closes and regains focus on Escape');
  }
}

async function main() {
  const server = await startServer();
  const origin = 'http://127.0.0.1:' + server.address().port;
  let session;
  try {
    session = await launchBrowser('about:blank');
    const { client } = session;
    const read = (fn, ...args) => evaluate(client, '(' + fn + ')(...' + JSON.stringify(args) + ')');
    const errors = [];
    await client.send('Runtime.enable');
    await client.send('Page.enable');
    client.socket.addEventListener('message', event => {
      const { method, params } = JSON.parse(String(event.data));
      if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error') errors.push(params.args.map(arg => arg.value || arg.description).join(' '));
    });
    // Keep the catalogue copy and geometry checks independent of fonts and MathJax CDNs.
    await client.send('Network.enable');
    await client.send('Network.setBlockedURLs', { urls: ['https://*'] });

    const painted = () => read(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    async function resize({ width, height }, touch = false) {
      await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
      await client.send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 });
      await painted();
    }
    const point = selector => waitFor(() => read(selector => {
      const element = document.querySelector(selector);
      const rect = element?.getBoundingClientRect();
      if (!rect?.width || !rect.height) return null;
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
      return element.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
    }, selector), 2500, 'hit-testable ' + selector);
    async function press(selector, { touch, scroll } = {}) {
      if (scroll) {
        await read(selector => document.querySelector(selector).scrollIntoView({ block: 'center', inline: 'nearest' }), selector);
        await painted();
      }
      const { x, y } = await point(selector);
      if (touch) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await mouse(client, 'mouseMoved', x, y, 0);
        await mouse(client, 'mousePressed', x, y, 1);
        await mouse(client, 'mouseReleased', x, y, 0);
      }
    }
    async function key(key, code, windowsVirtualKeyCode, text) {
      const fields = { key, code, windowsVirtualKeyCode };
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', ...fields, text });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', ...fields });
    }

    await resize(desktop);
    await client.send('Page.navigate', { url: origin + '/math_workspace_tutorials.html' });
    await waitFor(() => read(selector => !!document.querySelector(selector), nodeSelector), 8000, 'tutorial map');
    await painted();
    const tutorials = await read(() => {
      const { tutorials, copy } = window.MathWorkspaceTutorialCatalog;
      return tutorials.map(({ id, parent, title, blurb, result, steps }) => ({
        id, parent, title, blurb, links: [
          ...(result ? [{ href: 'math_workspace.html?tutorial=' + id + '&mode=result', label: copy.result }] : []),
          ...(steps ? [{ href: 'math_workspace.html?tutorial=' + id + '&mode=guide', label: copy.guide }] : [])
        ]
      }));
    });

    assert.deepEqual(tutorials.filter(t => t.parent === 'sheaf-classes').map(t => t.id),
      ['ideal-sheaf-classes', 'class-extra-information', 'new-sheaves']);
    await checkLayout(read, tutorials, desktop, true);
    await checkCards(read, tutorials, desktop, { press, key });

    const first = selectorFor(tutorials[0].id);
    const second = selectorFor('cube');
    const expanded = selector => read(selector => document.querySelector(selector).getAttribute('aria-expanded'), selector);
    const focus = selector => read(selector => document.querySelector(selector).focus({ preventScroll: true }), selector);
    const cardVisible = () => read(selector => document.querySelector(selector).checkVisibility(), cardSelector);
    await focus(first);
    await key('Enter', 'Enter', 13, '\r');
    assert.equal(await expanded(first), 'true', 'Enter opens the card');
    await press(second + ' .tutorial-map-mark');
    assert.equal(await expanded(first), 'false', 'another node replaces the selection');
    assert.equal(await expanded(second), 'true');
    await press('#tutorial-map-close');
    assert(await read(selector => document.activeElement === document.querySelector(selector), second), 'Close restores focus');
    await focus(first);
    await key(' ', 'Space', 32, ' ');
    assert.equal(await expanded(first), 'true', 'Space opens the card');
    await press('header h1');
    assert.equal(await cardVisible(), false, 'outside click closes the card');

    const wideShort = { width: 1495, height: 746 };
    await resize(wideShort);
    await checkLayout(read, tutorials, wideShort, true);

    const trace = () => read(() => ({
      active: document.querySelector('#tutorial-map-stage').classList.contains('is-tracing'),
      near: Array.from(document.querySelectorAll('.tutorial-map-node.is-near'), node => node.dataset.tutorial).sort()
    }));
    async function hover(id) {
      const { x, y } = await point(selectorFor(id) + ' .tutorial-map-mark');
      await mouse(client, 'mouseMoved', x, y, 0);
    }
    const tropical = ['cube', 'toric', 'tropical', 'tropical-jacobian'];
    const sheaves = ['class-extra-information', 'hodge-ci', 'ideal-sheaf-classes', 'new-sheaves', 'sheaf-classes'];
    await hover('ar-quiver');
    assert.deepEqual(await trace(), { active: true, near: ['ar-quiver', 'irreducible'] }, 'the AR quiver is related to irreducibles');
    await hover('marked-points');
    assert.deepEqual(await trace(), { active: true, near: ['marked-points', 'stable-curves', 'tropical-jacobian'] });
    assert.equal(await read(s => document.querySelector(s).closest('section').querySelector('h2').textContent,
      selectorFor('stable-curves')), 'Algebraic geometry');
    await hover('tropical');
    assert.deepEqual(await trace(), { active: true, near: tropical }, 'tropical keeps its related tutorials');
    await hover('new-sheaves');
    assert.deepEqual(await trace(), { active: true, near: sheaves }, 'a postscript keeps the whole family');
    await mouse(client, 'mouseMoved', 10, 10, 0);
    await waitFor(async () => !(await trace()).active, 2500, 'leaving clears the trace');
    await press(selectorFor('tropical') + ' .tutorial-map-mark');
    await hover('new-sheaves');
    assert.equal(await expanded(selectorFor('tropical')), 'true', 'hover leaves the selected card open');
    assert.deepEqual(await trace(), { active: true, near: tropical }, 'an open card keeps its own trace');
    await key('Escape', 'Escape', 27);

    const short = { width: 1140, height: 480 };
    await resize(short);
    await checkLayout(read, tutorials, short, true, false);
    assert(await read(() => document.documentElement.scrollHeight > innerHeight), 'the map can scroll below the scale floor');
    assert.equal(await read(() => Number(getComputedStyle(document.querySelector('#tutorial-map-stage')).scale)), 0.85);

    const cutoff = { width: 1100, height: 900 };
    await resize(cutoff);
    await checkLayout(read, tutorials, cutoff, true);
    await focus(first);
    await key('Enter', 'Enter', 13, '\r');
    await resize(phone, true);
    await checkLayout(read, tutorials, phone, false);
    assert.equal(await expanded(first), 'true', 'the open card survives the live breakpoint');
    await key('Escape', 'Escape', 27);
    await checkCards(read, tutorials, phone, { press, key, touch: true, docked: true });

    const tablet = { width: 1180, height: 820 };
    await resize(tablet, true);
    await checkLayout(read, tutorials, tablet, true);
    assert(await read(() => matchMedia('(pointer: coarse)').matches), 'tablet uses touch emulation');
    const touchLessons = ['tropical', 'tropical-jacobian', 'stable-curves', 'marked-points', 'ar-quiver'];
    await checkCards(read, tutorials.filter(tutorial => touchLessons.includes(tutorial.id)), tablet, { press, key, touch: true });

    await resize(desktop);
    await checkLayout(read, tutorials, desktop, true);
    assert.deepEqual(errors, []);
    console.log('PASS tutorial map layout, cards, traces and touch for ' + tutorials.length + ' tutorials');
  } finally {
    if (session) {
      session.client.close();
      await stopBrowser(session.browser, session.profile);
    }
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
