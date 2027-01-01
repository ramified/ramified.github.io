'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const MAP = { width: 1280, height: 760, minScale: 0.85, maxScale: 1.15, radius: 38, firstDot: 60, row: 26, branch: 24 };
  // Give each new root tutorial a position in PLACES and artwork in PICTURES.
  // Postscripts use their catalogue parent automatically. Add related roots in RELATED.
  const REGIONS = {
    rep: {
      title: 'Representation theory', x: 60, y: 52, fill: '#E8EFE8',
      land: 'M35 88C55 31 189 24 285 40S493 20 547 70 585 185 650 276 540 366 410 352 289 370 171 356 44 322 42 261 9 153 35 88Z',
      terrain: 'M56 270l34-29 17 12 26-28 15 14m-88 42 18-12 9 5 20-16m358-186 24-19 28 25 14-9 24 24m-66-36 5 11 8-2'
    },
    poly: {
      title: 'Polyhedra and tropical geometry', x: 760, y: 52, fill: '#E9EEEA',
      land: 'M683 100C717 34 841 25 920 40S1100 41 1171 70 1250 159 1243 215 1230 301 1130 329 978 331 911 359 748 359 703 309 675 230 675 181 670 126 683 100Z',
      terrain: 'M704 209l16-22 31 7 11 24-37 12Zm8 4 12-15 19 3 6 13-22 6Zm415 66 27-32 31 10 26 18-27 21Zm14-1 16-21 25 8 15 9-16 12Z'
    },
    ag: {
      title: 'Algebraic geometry', x: 420, y: 412, fill: '#EBEEE7',
      land: 'M377 470C406 417 458 388 541 400S678 401 759 410 928 413 952 472 970 560 962 640 880 715 793 732 641 732 576 740 452 747 416 712 380 620 369 583 358 509 377 470Z',
      terrain: 'M600 542c0-10 21-10 21 0s-21 10-21 0m61-31c-14 9-26 18-26 31s12 22 26 31'
    },
    topology: {
      title: 'Topology', x: 1000, y: 396, fill: '#E9EFE9',
      land: 'M985 440C1000 378 1075 392 1125 384S1235 380 1262 438 1256 545 1268 610 1262 722 1190 736 1060 748 1010 734 974 660 980 590 966 505 985 440Z',
      terrain: 'M1205 540q18-4 28-20m-20 31q20-6 32-24'
    },
    isles: { title: 'More topics', fill: '#E9EFE9' }
  };
  const PLACES = {
    'young-lr': { region: 'rep', x: 110, y: 150 },
    irreducible: { region: 'rep', x: 400, y: 120 },
    'weyl-chambers': { region: 'rep', x: 160, y: 290 },
    'ar-quiver': { region: 'rep', x: 425, y: 312 },
    cube: { region: 'poly', x: 800, y: 130 },
    tropical: { region: 'poly', x: 1050, y: 192 },
    'tropical-jacobian': { region: 'poly', x: 830, y: 285 },
    'hodge-ci': { region: 'ag', x: 460, y: 480 },
    'sheaf-classes': { region: 'ag', x: 480, y: 605 },
    'stable-curves': { region: 'ag', x: 755, y: 640 },
    toric: { region: 'ag', x: 750, y: 470 },
    matrix: { region: 'isles', x: 110, y: 430, island: [296, 250, 54, 42] },
    'zeros-and-poles': { region: 'isles', x: 110, y: 690, island: [257, 96, 54, 46] },
    knots: { region: 'topology', x: 1030, y: 472 },
    'closed-surfaces': { region: 'topology', x: 1030, y: 606 }
  };
  // Bézier handles are offsets from the two circle centres.
  const RELATED = [
    ['young-lr', 'irreducible', [105, -98], [-104, -42]],
    ['irreducible', 'weyl-chambers', [-18, 100], [120, -69]],
    ['irreducible', 'ar-quiver', [-62, 88], [-75, -32]],
    ['cube', 'tropical', [74, 72], [-104, 33]],
    ['tropical', 'tropical-jacobian', [-43, 120], [115, -79]],
    ['tropical-jacobian', 'stable-curves', [-130, 106], [-96, -108]],
    ['tropical', 'toric', [87, 155], [103, -112]],
    ['hodge-ci', 'sheaf-classes', [-55, 80], [-65, -28]]
  ];

  const PICTURES = {
    'young-lr': `<path d="M17 25h42v14H31v14H17Zm14 0v14m14-14v14M17 39h14"
      fill="var(--map-green)" stroke="var(--accent)" stroke-width="1.5"/>`,
    matrix: `<path d="M22 19h-5v38h5m32-38h5v38h-5" fill="none" stroke="var(--accent)" stroke-width="1.6"/>
      <text fill="var(--accent)" font-family="STIX Two Text, Georgia, serif" font-size="18" text-anchor="middle">
        <tspan x="29.5 46.5" y="35">11</tspan><tspan x="29.5 46.5" y="53">01</tspan>
      </text>`,
    'hodge-ci': `<g fill="var(--accent)" opacity=".5">
        <circle cx="38" cy="17" r="2"/><circle cx="31" cy="27.5" r="2"/><circle cx="45" cy="27.5" r="2"/>
        <circle cx="31" cy="48.5" r="2"/><circle cx="45" cy="48.5" r="2"/><circle cx="38" cy="59" r="2"/>
      </g><g fill="var(--accent)">
        <circle cx="24" cy="38" r="3"/><circle cx="38" cy="38" r="3.5"/><circle cx="52" cy="38" r="3"/>
      </g>`,
    'sheaf-classes': `<text x="23" y="49" fill="var(--accent)" font-family="Cambria Math, STIX Two Text, serif" font-size="35">𝒯</text>
      <text x="41" y="55" fill="var(--accent)" font-family="STIX Two Text, Georgia, serif" font-size="15" font-style="italic">X</text>`,
    cube: `<g stroke="var(--accent)" stroke-width="1.5" stroke-linejoin="round">
        <path d="M19 29l26 7v25l-26-8Z" fill="var(--map-green)"/>
        <path d="M19 29l12-13 26 7v25L45 61m0-25 12-13" fill="none"/>
        <path d="m31 16v25l26 7m-26-7L19 53" fill="none" stroke-dasharray="2 2" opacity=".5"/>
      </g>`,
    tropical: `<path d="M0 0h76L47 29H29Z" fill="var(--map-lilac)"/>
      <path d="M76 0v76L47 47V29Z" fill="var(--map-green)"/><path d="M76 76H0l29-29h18Z" fill="var(--map-sand)"/>
      <path d="M0 76V0l29 29v18Z" fill="var(--map-rose)"/>
      <path d="M29 29h18v18H29Zm0 0L0 0m47 29L76 0M47 47l29 29M29 47 0 76"
        fill="none" stroke="var(--accent)" stroke-width="1.45"/>`,
    'tropical-jacobian': `<path d="M18 38c8-20 32-20 40 0-8 20-32 20-40 0h40" fill="none"
        stroke="var(--accent)" stroke-width="1.8"/>
      <g fill="var(--accent)"><circle cx="18" cy="38" r="3"/><circle cx="58" cy="38" r="3"/></g>`,
    'stable-curves': `<g stroke="var(--accent)" stroke-width="1.6" fill="var(--map-green)">
        <path d="M20 22c8-14 28-14 36 0-8 14-28 14-36 0h36" fill="none"/>
        <circle cx="20" cy="22" r="2.8"/><circle cx="56" cy="22" r="2.8"/>
        <path d="M38 40C23 31 16 42 16 50s7 19 22 10l-6-6 6-4-6-4Z M38 40C53 31 60 42 60 50s-7 19-22 10l6-6-6-4 6-4Z"/>
        <g fill="#F8FAF7"><circle cx="38" cy="40" r="2.2"/><circle cx="38" cy="50" r="2.2"/><circle cx="38" cy="60" r="2.2"/></g>
      </g>`,
    toric: `<path d="M37 39V0h39v39Z" fill="var(--map-green)"/><path d="M37 39 0 76h76V39Z" fill="var(--map-sand)"/>
      <path d="M37 39 0 76V0h37Z" fill="var(--map-lilac)"/>
      <path d="M37 0v39h39M37 39 0 76" fill="none" stroke="var(--accent)" stroke-width="1.5"/>
      <circle cx="37" cy="39" r="2" fill="var(--accent)"/>`,
    'ar-quiver': `<g fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linejoin="round">
        <path d="M16 38 38 17 60 38 38 59Z M26 23h6v6M26 53h6v-6M48 32h6v-6M48 44h6v6"/>
        <path d="M55 38H21" stroke-dasharray="3 3"/><path d="m26 34-5 4 5 4"/>
      </g><g fill="var(--accent)">
        <circle cx="16" cy="38" r="3"/><circle cx="38" cy="17" r="3"/>
        <circle cx="60" cy="38" r="3"/><circle cx="38" cy="59" r="3"/>
      </g>`,
    irreducible: `<g fill="var(--accent)" opacity=".6">
        <circle cx="38" cy="15" r="2"/><circle cx="58" cy="26.5" r="2"/><circle cx="58" cy="49.5" r="2"/>
        <circle cx="38" cy="61" r="2"/><circle cx="18" cy="49.5" r="2"/><circle cx="18" cy="26.5" r="2"/>
        <circle cx="48" cy="20.75" r="2"/><circle cx="58" cy="38" r="2"/><circle cx="48" cy="55.25" r="2"/>
        <circle cx="28" cy="55.25" r="2"/><circle cx="18" cy="38" r="2"/><circle cx="28" cy="20.75" r="2"/>
        <circle cx="38" cy="26.5" r="2.5"/><circle cx="48" cy="32.25" r="2.5"/><circle cx="48" cy="43.75" r="2.5"/>
        <circle cx="38" cy="49.5" r="2.5"/><circle cx="28" cy="43.75" r="2.5"/><circle cx="28" cy="32.25" r="2.5"/>
      </g><circle cx="38" cy="38" r="3.6" fill="var(--accent)"/>`,
    'weyl-chambers': `<path d="M38 38 16 0h44ZM38 38h38v38H60ZM38 38 16 76H0V38Z" fill="var(--map-green)"/>
      <path d="M38 38 60 0h16v38ZM38 38l22 38H16ZM38 38H0V0h16Z" fill="var(--map-lilac)"/>
      <path d="M0 38h76M16 0l44 76M60 0 16 76" stroke="var(--accent)" stroke-width="1.35"/>`,
    'zeros-and-poles': `<path d="M8 41h60" stroke="var(--accent)" stroke-width="1.4"/>
      <path d="M39 11v60" stroke="var(--accent)" stroke-width="1.25" stroke-dasharray="3 3"/>
      <g fill="#F8FAF7" stroke="var(--accent)" stroke-width="1.5">
        <circle cx="15" cy="41" r="3.2"/><circle cx="26" cy="41" r="3.2"/><circle cx="39" cy="22" r="3.2"/><circle cx="39" cy="60" r="3.2"/>
      </g><path d="m53 36 10 10m0-10L53 46" stroke="var(--map-brown)" stroke-width="1.8"/>`,
    // Red crosses over teal, teal crosses over purple, and purple crosses over red.
    'closed-surfaces': `<g stroke="#37776E" stroke-width="1.5" stroke-linejoin="round">
      <path fill="var(--map-green)" fill-rule="evenodd" d="M7 39C7 26 19 18 31 24Q38 28 45 24C57 18 69 26 69 39S55 58 44 53Q38 50 32 53C21 58 7 52 7 39Z
        M16 36Q24 29 32 36Q24 43 16 36ZM44 36Q52 29 60 36Q52 43 44 36Z"/>
      <path fill="none" d="M13 34Q24 44 35 34M41 34Q52 44 63 34"/>
    </g>`,
    knots: `<defs>
        <mask id="map-ring-red"><rect width="76" height="76" fill="white"/><circle cx="55.58" cy="29.89" r="4.3"/><circle cx="32.42" cy="43.11" r="4.3"/></mask>
        <mask id="map-ring-teal"><rect width="76" height="76" fill="white"/><circle cx="20.42" cy="29.89" r="4.3"/><circle cx="43.58" cy="43.11" r="4.3"/></mask>
        <mask id="map-ring-purple"><rect width="76" height="76" fill="white"/><circle cx="38" cy="60.42" r="4.3"/><circle cx="38" cy="33.58" r="4.3"/></mask>
      </defs><g fill="none" stroke-width="3">
        <circle cx="38" cy="26" r="18" stroke="#B95052" mask="url(#map-ring-red)"/>
        <circle cx="26" cy="47" r="18" stroke="var(--accent)" mask="url(#map-ring-teal)"/>
        <circle cx="50" cy="47" r="18" stroke="#77559D" mask="url(#map-ring-purple)"/>
      </g>`,
    other: `<path d="M19 43c9-17 17-17 23-5s11 12 15-3" fill="none" stroke="var(--accent)" stroke-width="1.6"/>`
  };

  const { tutorials, copy, tutorialURL, writeTutorialText } = window.MathWorkspaceTutorialCatalog;
  const byId = new Map(tutorials.map(tutorial => [tutorial.id, tutorial]));
  const children = new Map(tutorials.map(tutorial => [tutorial.id, []]));
  const roots = [];
  for (const tutorial of tutorials) {
    if (children.has(tutorial.parent)) children.get(tutorial.parent).push(tutorial);
    else roots.push(tutorial);
  }

  const header = document.querySelector('header');
  const map = document.querySelector('#tutorial-map');
  const frame = document.querySelector('#tutorial-map-frame');
  const stage = document.querySelector('#tutorial-map-stage');
  const card = document.querySelector('#tutorial-map-card');
  const cardTitle = document.querySelector('#tutorial-map-card-title');
  const blurb = document.querySelector('#tutorial-map-card-blurb');
  const actions = card.querySelector('.tutorial-map-actions');
  const close = document.querySelector('#tutorial-map-close');
  const wide = matchMedia('(min-width: 1100px)');
  const phone = matchMedia('(width < 600px)');
  const labels = [];
  let activeNode;

  const html = (tag, className) => Object.assign(document.createElement(tag), { className });
  function svg(tag, attributes = {}) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  }
  function at(element, { x, y }) {
    element.style.setProperty('--x', x + 'px');
    element.style.setProperty('--y', y + 'px');
  }
  function path(group, d, attributes = {}) {
    group.append(svg('path', { d, ...attributes }));
  }
  function region(title, place) {
    const section = html('section', place ? 'tutorial-map-region' : 'tutorial-map-more');
    const heading = html('h2', '');
    heading.textContent = title;
    if (place) at(heading, place);
    section.append(heading);
    return section;
  }
  function node(tutorial, depth, place) {
    const button = html('button', 'tutorial-map-node');
    button.type = 'button';
    button.dataset.tutorial = tutorial.id;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', card.id);
    button.setAttribute('aria-haspopup', 'dialog');
    button.style.setProperty('--mark-size', (depth ? 10 : 2 * MAP.radius) + 'px');
    if (place) at(button, place);
    const mark = html('span', 'tutorial-map-mark');
    mark.setAttribute('aria-hidden', 'true');
    if (depth) {
      button.classList.add('tutorial-map-postscript');
      button.style.setProperty('--depth', depth);
    } else {
      const picture = svg('svg', { viewBox: '0 0 76 76', focusable: 'false' });
      const artwork = PICTURES[tutorial.id];
      picture.toggleAttribute('data-fallback', !artwork);
      picture.innerHTML = artwork || PICTURES.other;
      mark.append(picture);
    }
    const title = html('span', 'tutorial-map-title');
    labels.push([title, tutorial.title]);
    button.append(mark, title);
    return button;
  }

  const art = svg('svg', { class: 'tutorial-map-art', viewBox: `0 0 ${MAP.width} ${MAP.height}`, 'aria-hidden': 'true', focusable: 'false' });
  const lands = svg('g');
  const terrain = svg('g', { class: 'tutorial-map-terrain' });
  const related = svg('g', { class: 'tutorial-map-related' });
  const parents = svg('g', { class: 'tutorial-map-parents' });
  art.append(lands, terrain, related, parents);
  stage.append(art);
  const sections = new Map();
  for (const [key, config] of Object.entries(REGIONS)) {
    const section = region(config.title, config);
    if (config.land) {
      path(lands, config.land, { fill: config.fill });
      path(terrain, config.terrain);
    } else {
      section.classList.add('tutorial-map-region--isles');
    }
    sections.set(key, section);
    stage.append(section);
  }
  for (const { x, y, island, region: key } of Object.values(PLACES)) {
    if (!island) continue;
    const [width, height, left, above] = island;
    const transform = `translate(${x - left} ${y - above}) scale(${width / 200} ${height / 120})`;
    path(lands, 'M3 47C6 13 29 3 67 5s70-5 97 7 43 23 30 55-16 43-50 47-49-6-75 1S12 107 7 82 0 66 3 47Z', { transform, fill: REGIONS[key].fill });
    path(terrain, 'M12 47C16 26 23 16 40 14m-23 36c3-16 8-23 20-28m121 79c15-3 24-11 30-22m-29 16c10-3 16-9 20-15', { transform });
  }
  for (const [from, to, outgoing, incoming] of RELATED) {
    const a = PLACES[from];
    const b = PLACES[to];
    if (!a || !b || !byId.has(from) || !byId.has(to)) continue;
    const edge = ({ x, y }, [dx, dy]) => {
      const scale = MAP.radius / Math.hypot(dx, dy);
      return `${x + dx * scale} ${y + dy * scale}`;
    };
    path(related, `M${edge(a, outgoing)}C${a.x + outgoing[0]} ${a.y + outgoing[1]} ${b.x + incoming[0]} ${b.y + incoming[1]} ${edge(b, incoming)}`, { 'data-ends': `${from} ${to}` });
  }

  // Each subtree returns its next free row so sibling branches clear its descendants.
  function appendTree(group, tutorial, depth, place, root = tutorial.id) {
    group.append(node(tutorial, depth, place));
    const postscripts = children.get(tutorial.id);
    if (!place) {
      for (const child of postscripts) appendTree(group, child, depth + 1, null, root);
      return;
    }
    const { x, y } = place;
    if (!postscripts.length) return y + MAP.row;
    const start = y + (depth ? 5 : MAP.radius);
    let next = y + (depth ? MAP.row : MAP.firstDot);
    let last = next;
    for (const child of postscripts) {
      last = next;
      const childX = x + MAP.branch;
      path(parents, `M${x} ${last}H${childX}`, { 'data-ends': root });
      next = appendTree(group, child, depth + 1, { x: childX, y: last }, root);
    }
    path(parents, `M${x} ${start}V${last}`, { 'data-ends': root });
    return next;
  }
  for (const tutorial of roots) {
    const place = PLACES[tutorial.id];
    const section = place ? sections.get(place.region) : null;
    const group = html('div', 'tutorial-map-root');
    appendTree(group, tutorial, 0, section ? place : null);
    if (section) section.append(group);
    else {
      let more = map.querySelector('.tutorial-map-more');
      if (!more) {
        more = region('More');
        map.append(more);
      }
      more.append(group);
    }
  }

  // An open card keeps its own trace; otherwise the pointer or keyboard focus sets it.
  let pointed, traceTimer;
  function trace() {
    const target = activeNode || pointed;
    stage.classList.toggle('is-tracing', !!target && stage.contains(target));
    if (!target) return;
    let root = byId.get(target.dataset.tutorial);
    while (byId.has(root.parent)) root = byId.get(root.parent);
    const near = new Set([root.id]);
    for (const line of stage.querySelectorAll('[data-ends]')) {
      const ends = line.dataset.ends.split(' ');
      line.classList.toggle('is-near', ends.includes(root.id));
      if (ends.includes(root.id)) ends.forEach(id => near.add(id));
    }
    for (const button of stage.querySelectorAll('.tutorial-map-node')) {
      const family = button.closest('.tutorial-map-root').contains(target);
      button.classList.toggle('is-near', family || near.has(button.dataset.tutorial));
    }
  }
  function point(button) {
    clearTimeout(traceTimer);
    pointed = button;
    // The pause stops the map from flashing while the pointer crosses a gap.
    if (button) trace();
    else traceTimer = setTimeout(trace, 120);
  }
  const nodeAt = event => event.target.closest?.('.tutorial-map-node');
  stage.addEventListener('pointerover', event => { if (event.pointerType === 'mouse') point(nodeAt(event)); });
  stage.addEventListener('pointerleave', () => point());
  stage.addEventListener('focusin', event => { if (event.target.matches(':focus-visible')) point(nodeAt(event)); });
  stage.addEventListener('focusout', () => point());

  function positionCard() {
    if (!activeNode) return;
    const circle = activeNode.querySelector('.tutorial-map-mark').getBoundingClientRect();
    const row = activeNode.getBoundingClientRect();
    const margin = 12;
    const gap = 14;
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    Object.assign(card.style, { left: '', top: '', right: '', bottom: '', width: '', maxHeight: '' });
    if (phone.matches) {
      Object.assign(card.style, { left: margin + 'px', right: margin + 'px', bottom: margin + 'px', width: 'auto' });
      if (card.getBoundingClientRect().top < circle.bottom + gap && circle.top < height - margin) {
        const inset = circle.right + gap;
        if (width - margin - inset >= 220) card.style.left = inset + 'px';
        else Object.assign(card.style, { top: margin + 'px', bottom: '', maxHeight: Math.max(0, circle.top - gap - margin) + 'px' });
      }
      return;
    }
    const { width: cardWidth, height: cardHeight } = card.getBoundingClientRect();
    const right = row.right + gap;
    const left = circle.left - gap - cardWidth;
    const top = clamp(circle.top + (circle.height - cardHeight) / 2, margin, height - margin - cardHeight);
    const maxLeft = width - margin - cardWidth;
    if (right <= maxLeft || left >= margin || circle.right + gap <= maxLeft) {
      card.style.left = clamp(right <= maxLeft ? right : left >= margin ? left : circle.right + gap, margin, maxLeft) + 'px';
      card.style.top = top + 'px';
    } else {
      const above = Math.max(0, circle.top - gap - margin);
      const below = Math.max(0, height - margin - circle.bottom - gap);
      const space = Math.max(above, below);
      card.style.left = clamp(circle.left, margin, maxLeft) + 'px';
      card.style.maxHeight = space + 'px';
      card.style.top = (above >= below ? margin + above - Math.min(space, cardHeight) : height - margin - below) + 'px';
    }
  }
  function closeCard(restoreFocus) {
    if (!activeNode) return;
    const previous = activeNode;
    activeNode = null;
    previous.setAttribute('aria-expanded', 'false');
    card.hidden = true;
    trace();
    if (restoreFocus) previous.focus({ preventScroll: true });
  }
  function renderCardText() {
    const tutorial = byId.get(activeNode.dataset.tutorial);
    writeTutorialText(cardTitle, tutorial.title);
    blurb.hidden = !tutorial.blurb;
    if (tutorial.blurb) writeTutorialText(blurb, tutorial.blurb);
  }
  function openCard(button) {
    if (button === activeNode) {
      closeCard(true);
      return;
    }
    closeCard(false);
    activeNode = button;
    button.setAttribute('aria-expanded', 'true');
    const tutorial = byId.get(button.dataset.tutorial);
    renderCardText();
    actions.replaceChildren();
    for (const [mode, available] of [['result', tutorial.result], ['guide', tutorial.steps]]) {
      if (!available) continue;
      const link = html('a', actions.childElementCount ? 'btn btn-ghost' : 'btn');
      link.textContent = copy[mode];
      link.href = tutorialURL(tutorial.id, mode);
      actions.append(link);
    }
    card.hidden = false;
    trace();
    positionCard();
    (actions.firstElementChild || close).focus({ preventScroll: true });
  }
  function renderText() {
    for (const [label, title] of labels) writeTutorialText(label, title);
    if (activeNode) {
      renderCardText();
      positionCard();
    }
  }
  function fitStage() {
    if (wide.matches) {
      const { paddingLeft, paddingRight, paddingTop, paddingBottom } = getComputedStyle(map);
      const width = map.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
      const height = document.documentElement.clientHeight - header.getBoundingClientRect().height
        - parseFloat(paddingTop) - parseFloat(paddingBottom);
      const scale = Math.max(MAP.minScale, Math.min(width / MAP.width, height / MAP.height, MAP.maxScale));
      frame.style.setProperty('--stage-scale', scale);
    }
    positionCard();
  }

  frame.style.setProperty('--stage-width', MAP.width + 'px');
  frame.style.setProperty('--stage-height', MAP.height + 'px');
  fitStage();
  new ResizeObserver(fitStage).observe(header);
  window.addEventListener('resize', fitStage);
  window.addEventListener('scroll', positionCard, { passive: true });
  document.fonts.ready.then(positionCard);
  document.addEventListener('click', event => {
    const button = event.target.closest('.tutorial-map-node');
    if (button) openCard(button);
    else if (!card.contains(event.target)) closeCard(false);
  });
  close.addEventListener('click', () => closeCard(true));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && activeNode) {
      event.preventDefault();
      closeCard(true);
    }
  });
  window.addEventListener('workspace-mathjax-ready', renderText);
  renderText();
});
