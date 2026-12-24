(function () {
  'use strict';

  const copy = {
    result: 'Show me the result', guide: 'Guide me',
    back: '‹ Back', next: 'Next', finish: 'Done', tip: 'Tip', closeTutorial: 'Close tutorial',
    done: action => `Nice — that's done! Press ${action}${action === 'Next' ? ' to continue' : ''}.`,
    showHow: 'Show me how',
    blocked: 'Try the highlighted spot.',
    missingDiagrams: 'The example diagrams are missing. Use Guide me to start from scratch.',
    missingPanels: 'Open a Young diagram display and the Littlewood–Richardson panel, then try again.',
    unknown: 'This tutorial or mode is unavailable.', failed: 'The tutorial could not start.',
    failedStep: 'This step could not be completed. Try it in the workspace or exit.',
    failedBack: 'Could not go back. Try again.'
  };
  const $ = (selector, root = document) => root?.querySelector(selector);
  const contextMenu = '#workspace-assets-context-menu:not([hidden])';
  const addPanel = () => $('#workspace-add-card');
  const picker = () => $('#workspace-card-picker:not([hidden])');
  const assetsContent = () => $('[data-assets-content]');
  const assetsView = () => assetsContent()?.closest('.workspace-assets-view');
  const addTab = () => $('[data-workspace-add-tab]');
  const assetTile = key => $(`[data-asset-key="${CSS.escape(key || '')}"]`);
  const canvasTab = id => $(`[data-canvas-tab="${CSS.escape(id)}"]`);
  const menuItem = (text, owner) => {
    const menu = $(contextMenu);
    if (menu?.dataset.menuOwner === owner) return [...menu.querySelectorAll(':scope > button')]
      .find(button => !button.disabled && button.textContent === text);
  };
  const coarse = () => matchMedia('(pointer: coarse)').matches;
  const activate = () => coarse() ? 'Tap' : 'Click';
  const assetsBackground = path => path.includes(assetsContent())
    && !path.some(node => node.matches?.('[data-asset-key], input, select, button, a'));
  const createDetour = {
    context: assetsBackground,
    menu: () => {
      const menu = $(contextMenu);
      return menu?.dataset.menuOwner === 'asset-background' ? menu : null;
    },
    text: 'Sneaky! 🕵️ We locked this menu before you got here — tap outside to back out.'
  };
  const shown = element => element?.checkVisibility({ visibilityProperty: true }) && !element.closest('[inert]');
  const cue = (element, text, emphasis, allow) => ({ element, text, emphasis, allow });
  const menuCue = (item, text, ...alsoAllow) =>
    ({ ...cue(item, text, undefined, [item, ...alsoAllow]), menu: item.closest(contextMenu) });
  const parts = [
    { role: 'lambda', name: '\\lambda', rows: [3, 1], symbol: 'λ' },
    { role: 'mu', name: '\\mu', rows: [2], symbol: 'μ' }
  ];
  const operandKeys = state => parts.map(part => state.keys[part.role]);
  const asset = (state, part) => state.assets.get(state.keys[part.role]);
  const youngView = (state, key) => state.panels.find(panel => !panel.closed && panel.definition.id === 'young-view'
    && panel.computation.refs.lambda === key);
  const matchingPanel = (state, panel) => {
    const [lambda, mu] = operandKeys(state), refs = panel.computation?.refs;
    return panel.definition.id === 'lr' && refs.lambda === lambda && refs.mu === mu && !refs.nu;
  };
  const lrPanel = state => state.panels.find(panel => !panel.closed && matchingPanel(state, panel));
  const native = (panel, id) => {
    const editor = panel?.propertyRenderer?.editor;
    return editor?.inspectorShadow?.getElementById(id) || editor?.shadow?.getElementById(id);
  };
  const outputEquation = output => output?.querySelector('.decomp-formula');
  const lrOutput = state => native(lrPanel(state), 'schur-out');
  // The stable GL engine keeps this cap private to double_young_diagram.js.
  const MAX_STABLE_LR_BOXES = 15;
  const MAX_LAMBDA_BOXES = MAX_STABLE_LR_BOXES - 1;
  const tooBig = `That's too big to compute — keep λ and μ to ${MAX_STABLE_LR_BOXES} boxes in total.`;
  const lambdaTooBig = `That's too big — keep λ to ${MAX_LAMBDA_BOXES} boxes or fewer.`;
  const goBack = "That's too big — go back and make λ or μ smaller.";
  const boxCount = (state, operands = parts) => operands.reduce((total, part) =>
    total + (asset(state, part)?.data.rows || []).reduce((size, row) => size + row, 0), 0);
  const overBoxLimit = state => boxCount(state) > MAX_STABLE_LR_BOXES;
  const computed = state => lrPanel(state)?.computation.status === 'current' && !!outputEquation(lrOutput(state));
  const operandsSelected = state => state.api.selected().join() === operandKeys(state).join();
  const computeControl = panel => native(panel, 'compute-schur');
  const stableControl = panel => panel?.lrModeButtons?.find(([, fixed]) => !fixed)?.[0];
  const needsStable = panel => panel?.computation.settings.fixedRank && !shown(computeControl(panel));
  const needsSmallerDiagrams = state => {
    const panel = lrPanel(state);
    return !needsStable(panel) && (overBoxLimit(state)
      || (panel?.computation.status === 'current' && !outputEquation(lrOutput(state))));
  };
  const diagramControl = panel => native(panel, 'yd-canvas');
  const canDraw = panel => shown(diagramControl(panel));
  const drawControls = panel => ['yd-canvas', 'grid-rows', 'grid-cols'].map(id => native(panel, id)).filter(Boolean);

  function createYoung(state, part, rows = []) {
    const record = state.api.create('young', part.name, { rows });
    const key = state.api.assetKey(record);
    state.keys[part.role] = key;
    state.seen.add(key);
    return key;
  }

  function openLR(state) {
    const [lambda, mu] = operandKeys(state);
    return state.api.openPanel('lr', '', 'side', { refs: { lambda, mu, nu: '' } });
  }

  function selectBoth(state) {
    const [lambda, mu] = operandKeys(state);
    state.api.select(lambda);
    state.api.select(mu, { ctrlKey: true });
  }

  function compute(state, panel = lrPanel(state)) {
    state.api.closePicker();
    state.api.revealPanel(panel);
    if (needsStable(panel)) stableControl(panel).click();
    computeControl(panel).click();
  }

  function panelCue(panel, control, instruction, label, emphasis) {
    if (!shown(panel.node)) return cue(canvasTab(panel.id), `Select the ${label} tab to continue.`);
    if (panel.node.classList.contains('collapsed')) return cue(panel.head, `Expand ${label} to continue.`);
    return cue(control, instruction, emphasis);
  }

  function computeCue(panel, instruction) {
    const recover = needsStable(panel);
    return panelCue(panel, recover ? stableControl(panel) : computeControl(panel),
      recover ? 'Switch back to Stable (GL) to compute.' : instruction, 'Littlewood–Richardson',
      recover ? 'Stable (GL)' : 'Compute');
  }

  function createCue(part, created) {
    return createObjectCue('young', 'Young', `Young for ${part.symbol}`, part.symbol, part === parts[0], created);
  }

  function createObjectCue(kind, label, choice, name, first, created) {
    const view = assetsView();
    const plus = addTab();
    // The empty-state button disappears on creation. Keep its surrounding work area outlined.
    const placementAnchor = first && shown(view) ? view : plus;
    const outline = placementAnchor === view || (created && !first) ? [view] : [plus, view];
    const workspaceCue = { outline, placementAnchor };
    if (created) return { ...workspaceCue, blockedHint: 'Press Next to continue.' };

    const dialog = $('#workspace-create-dialog[open]');
    if (dialog) {
      const young = $(`[data-create-group] [data-create-kind="${kind}"]`, dialog);
      const list = $('.workspace-create-results', dialog);
      if (shown(young)) {
        const bounds = list.getBoundingClientRect(), row = young.getBoundingClientRect();
        const middle = (row.top + row.bottom) / 2;
        const inView = middle >= bounds.top && middle <= bounds.bottom;
        const scroll = coarse() ? 'Swipe' : 'Scroll';
        return { ...cue(inView ? young : list, inView ? `Now choose ${choice}.`
          : `${scroll} the list to find ${label}.`, undefined, inView ? [young] : []), scrollArea: list,
          areaHint: inView ? undefined : `${scroll} to find ${label} first.` };
      }
      const search = $('[data-create-search]', dialog);
      return shown(search) ? cue(search, `Clear the search or filters to find ${label}.`)
        : cue($('.workspace-create-filter-details > summary', dialog), `Open Filters to find ${label}.`);
    }
    const newObject = menuItem('New object…', 'add-tab') || menuItem('New…', 'asset-background');
    const instruction = `${activate()} New object, then choose ${choice}.`;
    if (newObject) return menuCue(newObject, newObject.textContent === 'New…'
      ? `${activate()} New, then choose ${choice}.` : instruction);
    const button = [...document.querySelectorAll('[data-assets-create], [data-canvas-empty-action="new-object"]')].find(shown);
    const alternative = !button && shown(assetsContent()) ? `, or ${coarse() ? 'long-press' : 'right-click'} empty space in Assets,` : '';
    const primary = button || plus;
    const text = button ? instruction : `${activate()} + next to the tabs${alternative} to create ${name}.`;
    return { ...cue(primary, text, undefined, [button, plus]),
      ...workspaceCue,
      areaHint: alternative ? `${coarse() ? 'Long-press' : 'Right-click'} empty space in Assets.` : undefined,
      context: assetsBackground };
  }

  function assetsCue() {
    const tab = canvasTab('assets');
    if (tab) return cue(tab, 'Open the Assets tab to find the diagrams.');
    const entry = menuItem('Assets', 'add-tab');
    if (entry) return menuCue(entry, 'Choose Assets to find the diagrams.');
    return cue(addTab(), 'Open + to bring Assets back.');
  }

  function diagramSteps(part) {
    const [lambda] = parts;
    const drawingLambda = part === lambda;
    const created = state => !!asset(state, part);
    const limitHint = drawingLambda ? lambdaTooBig : tooBig;
    const tooBigToDraw = drawingLambda ? state => boxCount(state, [lambda]) > MAX_LAMBDA_BOXES : overBoxLimit;
    const mustShrinkLambda = state => !drawingLambda && boxCount(state, [lambda]) > MAX_LAMBDA_BOXES;
    const shrinkLambdaHint = 'Leave room for μ — go back and make λ smaller.';
    return [
      {
        done: created,
        detour: createDetour,
        avoid: () => [assetsView()],
        waitingHint: `Create the ${part.symbol} diagram first.`,
        target: state => createCue(part, created(state)),
        perform(state) {
          createYoung(state, part);
          $('#workspace-create-dialog[open]')?.close();
        }
      },
      {
        backTo: 'done',
        done: state => {
          const diagram = asset(state, part);
          return diagram?.type === 'partition' && diagram.data.rows.length > 0 && !tooBigToDraw(state);
        },
        workArea: state => {
          const panel = youngView(state, state.keys[part.role]);
          return canDraw(panel) ? drawControls(panel) : [];
        },
        doneSpotlight: state => diagramControl(youngView(state, state.keys[part.role])),
        avoid(state) {
          const panel = youngView(state, state.keys[part.role]);
          // A display opens into the canvas beside Assets. Use the canvas bounds before that pane exists.
          return panel && canDraw(panel) ? [panel.node] : [canvasPanes()];
        },
        doneText: 'Nice! Keep drawing, or press Next.',
        waitingHint: state => mustShrinkLambda(state) ? shrinkLambdaHint
          : tooBigToDraw(state) ? limitHint : `Draw a non-empty ${part.symbol} diagram first.`,
        target(state, back) {
          if (mustShrinkLambda(state)) return cue(back, shrinkLambdaHint);
          const key = state.keys[part.role], panel = youngView(state, key);
          if (panel) {
            return panelCue(panel, diagramControl(panel),
              tooBigToDraw(state) ? limitHint : `${activate()} cells to draw ${part.symbol}, for example (${part.rows.join(',')}).`,
              `${part.symbol} diagram`);
          }
          const tile = assetTile(key);
          if (!shown(tile)) return assetsCue();
          const text = coarse()
            ? `Double-tap ${part.symbol}, or long-press it and choose Open.`
            : `Double-click ${part.symbol}, or right-click it and choose Open.`;
          const open = state.api.selected().join() === key && menuItem('Open', 'asset-item');
          return open ? menuCue(open, 'Choose Open.', tile) : cue(tile, text);
        },
        perform: state => state.api.update(asset(state, part), {
          data: { rows: part.rows }
        })
      }
    ];
  }

  const resultRows = state => parts.map(part => asset(state, part).data.rows);
  const reshaped = state => operandKeys(state).some((key, index) => state.api.youngRowsRevision(key) !== state.reshapeRevisions[index])
    && resultRows(state).every(row => row.length) && !overBoxLimit(state);
  const walkPanels = state => operandKeys(state).map(key => youngView(state, key));
  // Only the controls the lesson needs (I3). Display options opens a top-layer popover that would cover the bar.
  const visibleWalkPanels = state => walkPanels(state).filter(canDraw);
  const walkCards = state => visibleWalkPanels(state).flatMap(drawControls);
  const canvasPanes = () => $('#workspace-canvas-panes');
  const operandTabs = state => operandKeys(state).map(key => canvasTab(youngView(state, key)?.id || ''));
  const sideBySide = state => {
    const [lambda, mu] = operandTabs(state);
    return lambda?.dataset.shownIn === 'primary' && mu?.dataset.shownIn === 'secondary';
  };
  const splitTip = {
    tip: true,
    when: state => state.api.panelsFit('young-view', 'young-view'),
    done: sideBySide,
    doneText: 'Nice — both at once!',
    unmasked: state => [lrOutput(state)],
    workArea: state => operandTabs(state).filter(Boolean),
    target(state) {
      const [lambda, mu] = operandTabs(state);
      if (!lambda || !mu) return cue(null, 'Your result is ready.');
      const restoreMu = mu.dataset.shownIn !== 'secondary';
      const tab = restoreMu ? mu : lambda;
      const pane = $(restoreMu ? '#workspace-canvas-pane-secondary' : '#workspace-canvas-pane-primary');
      const text = restoreMu ? 'Drag the μ tab onto the right pane to bring it back.'
        : 'Drag the λ tab onto the left pane to see both shapes beside the result.';
      return { ...cue(tab, text, undefined, []), dropPane: pane, focusPane: pane,
        areaHint: `Drag the ${restoreMu ? 'μ' : 'λ'} tab onto the ${restoreMu ? 'right' : 'left'} pane.`,
        avoid: [canvasPanes(), lrOutput(state)].filter(Boolean) };
    }
  };

  function selectCue(state) {
    const selected = state.api.selected(), [lambda, mu] = operandKeys(state);
    const first = assetTile(lambda), second = assetTile(mu);
    if (!shown(first) || !shown(second)) return assetsCue();
    const addSecond = selected[0] === lambda;
    const multiple = first.closest('.workspace-assets-view').dataset.touchMultiselect === 'true';
    const menu = menuItem(multiple ? 'Finish multiple selection' : 'Select multiple', 'asset-item');
    if (menu) return menuCue(menu, multiple ? 'Tap Finish multiple selection.' : 'Tap Select multiple.', first, second);
    if (!addSecond) return cue(first, `${activate()} λ to select it.`);
    if (coarse()) {
      if (!multiple) return cue(first, 'Long-press λ to find Select multiple.');
      return cue(second, 'Tap μ to select both factors.', undefined, [first, second]);
    }
    return { ...cue(second, 'Ctrl/Cmd-click or Shift-click μ to select both factors.', undefined, [first, second]),
      clickHint: (event, path) => path.includes(second) && !event.ctrlKey && !event.metaKey && !event.shiftKey
        && 'Hold Ctrl/Cmd or Shift while clicking μ.' };
  }

  function addLRCue() {
    return addPropertyCue('lr', 'Littlewood–Richardson', 'Littlewood–Richardson Decomposition', `${activate()} Add panel to add the LR decomposition.`);
  }

  function addPropertyCue(type, label, choiceLabel, text) {
    const popover = picker();
    const list = $('#workspace-card-options', popover);
    const choice = $(`#workspace-card-options > label input[data-panel-type="${type}"]`)?.closest('label');
    if (list && choice) {
      const bounds = list.getBoundingClientRect(), row = choice.getBoundingClientRect();
      // Clickable counts as in view: the row's centre is inside the list's visible part.
      const middle = (row.top + row.bottom) / 2;
      const inView = middle >= Math.max(0, bounds.top) && middle <= Math.min(innerHeight, bounds.bottom);
      const scroll = coarse() ? 'Swipe' : 'Scroll';
      return {
        ...cue(inView ? choice : list, inView ? `Tick ${choiceLabel}.`
          : `${scroll} the list to find ${label}.`, undefined, [inView ? choice : null, addPanel()]),
        areaHint: inView ? undefined : `${scroll} to find ${label} first.`,
        scrollArea: list, avoid: [popover, addPanel()], placementAnchor: popover, popover
      };
    }
    const entry = menuItem('Add panel…', 'add-tab');
    if (entry) return menuCue(entry, text);
    const plus = addTab(), button = addPanel();
    return cue(button, text, undefined, [button, plus]);
  }

  const reshapeControl = state => {
    const panels = walkPanels(state).filter(canDraw);
    const panes = canvasPanes();
    return panels.length === 2 && panels.every(panel => panes.contains(panel.node))
      ? panes : diagramControl(panels[0]);
  };

  const walkthroughSteps = [
    {
      backTo: 'done',
      done: reshaped,
      workArea: walkCards,
      avoid: state => visibleWalkPanels(state).map(panel => panel.node),
      doneSpotlight: reshapeControl,
      doneText: 'Nice! Keep reshaping, or press Next.',
      waitingHint: state => overBoxLimit(state) ? tooBig : 'Change a diagram first.',
      target(state) {
        // The spotlight covers both panes; only the work area (cells, rows, cols) is clickable.
        return cue(reshapeControl(state), overBoxLimit(state) ? tooBig : `Your turn — ${activate().toLowerCase()} some boxes to reshape λ or μ.`, undefined, []);
      },
      perform(state) {
        const rows = [resultRows(state)[0].join() === '4,1' ? [3, 1] : [4, 1], parts[1].rows];
        parts.forEach((part, i) => state.api.update(asset(state, part), { data: { rows: rows[i] } }));
      }
    },
    {
      done: computed,
      doneText: 'See how it changed? Try another shape, or press Done.',
      workArea: state => [...walkCards(state), computeControl(lrPanel(state))].filter(Boolean),
      doneSpotlight: state => lrOutput(state)?.closest('.card-body'),
      avoid: state => [lrOutput(state), ...walkCards(state)],
      growingOutput: state => lrPanel(state)?.node,
      waitingHint: state => needsSmallerDiagrams(state) ? tooBig : 'Compute the new result first.',
      target(state) {
        if (needsSmallerDiagrams(state)) return cue(reshapeControl(state), tooBig, undefined, []);
        return computeCue(lrPanel(state), 'Now hit Compute and watch the result change.');
      },
      perform: compute
    }
  ];

  const variety = state => state.assets.get(state.keys.variety);
  const ciInput = state => state.panels.find(panel => !panel.closed && panel.definition.id === 'variety-input'
    && panel.assetKey === state.keys.variety);
  const ciControl = (state, selector) => ciInput(state)?.node.querySelector(selector);
  const ciType = state => ciControl(state, '[data-assets-subtype]');
  const dimension = state => ciControl(state, '[data-assets-field="dimension"]');
  const equations = state => ciControl(state, '[data-assets-ci-count]');
  const degreesText = state => ciControl(state, '[data-assets-field="degrees"]');
  const degrees = state => [...(ciInput(state)?.node.querySelectorAll('[data-assets-ci-degree]') || [])];
  const hodge = state => state.api.assetProperty('hodge', state.keys.variety);
  const diamond = state => hodge(state)?.editor.inspectorShadow?.getElementById('hodge-chart');
  const ciData = state => variety(state)?.data;
  const ciDegrees = state => (ciData(state)?.degrees || '').split(',').map(d => d.trim()).filter(Boolean).map(Number);
  // The whole Input pane stays clear: new Degree sliders appear in it when Equations changes.
  const ciAvoid = state => [ciInput(state)?.node, hodge(state)?.inspectorHost, $('#workspace-split-view').parentElement, assetTile(state.keys.variety), diamond(state), dimension(state), equations(state), ...degrees(state)].filter(Boolean);
  // Above dimension 12 the panel replaces the Hodge table with a note. Keep whichever is there lit.
  const ciResult = state => [shown(diamond(state)) ? diamond(state) : hodge(state)?.inspectorHost].filter(Boolean);
  function createVariety(state, type, data) {
    const record = state.api.createVariety(type, data);
    state.keys.variety = state.api.assetKey(record);
    state.seen.add(state.keys.variety);
    return state.api.openPanel('variety-input', state.keys.variety, 'side');
  }
  function setCI(state, ds, dim = 3) {
    const type = ciType(state);
    if (type.value !== 'complete-intersection') {
      type.value = 'complete-intersection';
      type.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const change = (control, value) => {
      control.value = String(value);
      control.dispatchEvent(new Event('input', { bubbles: true }));
    };
    change(dimension(state), dim);
    change(equations(state), ds.length);
    degrees(state).forEach((slider, i) => change(slider, ds[i]));
    state.api.commitInput(ciInput(state));
  }
  const openHodge = state => {
    state.api.closePicker();
    state.api.openAssetProperty('hodge', state.keys.variety);
  };
  const moveInput = state => state.api.moveToMain(ciInput(state));
  const moveButton = state => ciInput(state)?.moveButton;
  const inputInMain = state => ciInput(state)?.location === 'main';
  const editControls = state => [dimension(state), equations(state), degreesText(state), ...degrees(state)].filter(Boolean);
  const ciEditCue = (state, control, instruction, controls) => {
    const panel = ciInput(state);
    if (!shown(panel?.node)) return cue(canvasTab(panel?.id || ''), 'Select the Input tab to continue.');
    return { ...cue(control, instruction, undefined, []), placementAnchor: panel.node, preferLeft: true, frame: true, outline: controls.filter(Boolean).map(node => node.closest('.workspace-field') || node) };
  };
  const ciUnfinished = state => !!equations(state)?.disabled;
  const finishList = 'Finish the Degrees list, for example 3, 3.';
  const keepExploring = 'See the Hodge numbers change? Keep exploring, or press Done.';
  const ciTutorial = {
    id: 'hodge-ci',
    createKind: 'variety',
    title: 'Hodge numbers of complete intersections',
    blurb: 'Intersect two cubic hypersurfaces in projective 5-space and watch the Hodge numbers change as you drag the degrees.',
    resultTitle: 'A smooth intersection of two cubics in ℙ⁵ has h^{2,1} = 73. ✨',
    resources: ['complex'],
    refresh(state) {
      if (!variety(state)) delete state.keys.variety;
      for (const [key, record] of state.assets) {
        if (!state.keys.variety && !state.seen.has(key) && record.kind === 'variety') state.keys.variety = key;
        state.seen.add(key);
      }
    },
    steps: [
      {
        done: state => !!variety(state),
        detour: createDetour,
        avoid: () => [assetsView()],
        waitingHint: 'Create a Variety first.',
        target: state => createObjectCue('variety', 'Variety', 'Variety', 'a Variety', true, !!variety(state)),
        perform(state) {
          createVariety(state, 'abstract');
          $('#workspace-create-dialog[open]')?.close();
        }
      },
      {
        done: state => variety(state)?.type === 'complete-intersection',
        target: state => ciEditCue(state, ciType(state), 'Set Type to Complete intersection.', [ciType(state)]),
        workArea: state => [ciType(state)],
        doneSpotlight: ciType,
        avoid: ciAvoid,
        // The card grows when the type changes. Reserve that space so the bar does not move.
        growingOutput: state => ciInput(state)?.node,
        waitingHint: 'Set Type to Complete intersection.',
        perform: state => setCI(state, [])
      },
      {
        done: state => !!hodge(state),
        target: state => hodge(state) ? { ...cue(addPanel(), '', undefined, []), outline: [addPanel()] }
          : addPropertyCue('asset:hodge', 'Hodge Numbers', 'Hodge Numbers', `${activate()} Add panel, then tick Hodge Numbers.`),
        doneText: "Those are the Hodge numbers of projective 3-space. Press Next.",
        unmasked: ciResult,
        avoid: ciAvoid,
        protect: ciResult,
        growingOutput: () => $('#workspace-cards'),
        waitingHint: 'Add the Hodge Numbers panel first.',
        perform: openHodge
      },
      {
        when: state => state.api.panelsFit('assets', 'variety-input'),
        done: inputInMain,
        target(state) {
          if (inputInMain(state)) return { ...cue(ciInput(state).node, '', undefined, []), outline: [ciInput(state).node] };
          return cue(moveButton(state), `${activate()} ↗ on the Input card to move it beside Assets.`);
        },
        unmasked: ciResult,
        avoid: ciAvoid,
        protect: ciResult,
        waitingHint: 'Move the Input card beside Assets.',
        perform: moveInput
      },
      {
        backTo: 'done',
        keepFocus: true,
        done: state => ciDegrees(state).length === 2,
        target(state) {
          state.cubicsReached = false;
          return ciEditCue(state, equations(state), 'Drag Equations to 2.', [equations(state)]);
        },
        workArea: state => shown(ciInput(state)?.node) ? [equations(state)] : [],
        doneSpotlight: equations,
        unmasked: ciResult,
        avoid: ciAvoid,
        protect: ciAvoid,
        doneText: 'Smooth intersection of two quadrics: h^{2,1} = 2. Press Next.',
        waitingHint: 'Set Equations to 2.',
        perform: state => setCI(state, [2, 2])
      },
      {
        backTo: 'done',
        keepFocus: true,
        // Reaching 3, 3 once is enough: the copy then invites the user to keep changing the degrees.
        done: state => (state.cubicsReached ||= ciDegrees(state).join() === '3,3'),
        target(state) {
          const sliders = degrees(state), firstDone = ciDegrees(state)[0] === 3;
          // An unfinished list, such as "3,", disables the sliders until it is complete.
          const slider = sliders[firstDone ? 1 : 0];
          if (ciUnfinished(state) || sliders.length !== 2) {
            return ciEditCue(state, degreesText(state), 'Type two degrees: 3, 3.', [degreesText(state), ...sliders]);
          }
          return ciEditCue(state, slider, firstDone && ciDegrees(state)[1] !== 3
            ? 'Now Degree 2.' : 'Drag Degree 1 and Degree 2 to 3.', [degreesText(state), ...sliders]);
        },
        // Typing the list is an equivalent path to dragging the sliders.
        workArea: state => shown(ciInput(state)?.node) ? [degreesText(state), ...degrees(state)].filter(Boolean) : [],
        unmasked: ciResult,
        avoid: ciAvoid,
        protect: ciAvoid,
        doneText: state => ciUnfinished(state) ? finishList
          : ciDegrees(state).join() === '3,3' ? 'Smooth intersection of two cubics: h^{2,1} = 73 ✨ Keep dragging, or press Done.' : keepExploring,
        waitingHint: 'Set both degrees to 3.',
        perform: state => setCI(state, [3, 3])
      }
    ],
    result(state) {
      createVariety(state, 'complete-intersection', { dimension: '3', degrees: '3, 3', ambientDimension: '5' });
      openHodge(state);
    },
    showResult(state) {
      if (state.api.panelsFit('assets', 'variety-input')) moveInput(state);
    },
    readResult: state => ({ output: diamond(state) }),
    prepareWalkthrough(state) {
      if (!variety(state) || !ciInput(state) || !hodge(state)) return 'Open the complete intersection Input and Hodge Numbers panels first.';
      state.ciRevision = state.api.varietyRevision(state.keys.variety);
    },
    walkthroughSteps: [{
      backTo: 'done',
      keepFocus: true,
      done: state => state.api.varietyRevision(state.keys.variety) !== state.ciRevision,
      target: state => ciEditCue(state, dimension(state), 'Your turn — change the degrees, equations or dimension and watch the Hodge numbers.', editControls(state)),
      workArea: state => shown(ciInput(state)?.node) ? editControls(state) : [],
      unmasked: ciResult,
      avoid: ciAvoid,
      protect: ciAvoid,
      growingOutput: state => hodge(state)?.inspectorHost,
      doneText: state => ciUnfinished(state) ? finishList : shown(diamond(state)) ? keepExploring
        : 'The full table stops at dimension 12. Try a smaller one, or press Done.',
      waitingHint: 'Change a degree, the number of equations or the dimension.',
      perform: state => setCI(state, ciDegrees(state), Number(ciData(state).dimension) === 3 ? 2 : 3)
    }]
  };

  const labelOf = control => control?.closest('label') || control;
  const singleView = () => $('#workspace-split-view');
  const assetsClose = () => $('[data-canvas-tab-close="assets"]');
  const identity3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  function sceneAngle(before, after) {
    if (!before || !after) return 0;
    // Relative rotation angle for two orthonormal 3D frames, from the trace.
    const trace = before.reduce((sum, row, i) => sum + row.reduce((dot, value, j) => dot + value * after[i][j], 0), 0);
    return Math.acos(Math.max(-1, Math.min(1, (trace - 1) / 2))) * 180 / Math.PI;
  }
  function setSceneRange(control, value) {
    control.value = String(value);
    control.dispatchEvent(new Event('input', { bubbles: true }));
    control.dispatchEvent(new Event('change', { bubbles: true }));
  }
  // Resolve by the lesson's asset key on every lookup. Back can replace the entire scene.
  function sceneLesson(role, kind, name, label) {
    const key = state => state.keys[role];
    const record = state => state.assets.get(key(state));
    const input = state => state.panels.find(panel => !panel.closed && panel.definition.id === kind + '-input'
      && panel.assetKey === key(state));
    const dimension = state => input(state)?.dimension;
    const view = state => state.panels.find(panel => !panel.closed && panel.definition.id === 'geometry-view'
      && panel.computation.refs.nodes?.includes(key(state)));
    const frame = state => state.assets.get(view(state)?.computation.refs.frame);
    const canvas = state => native(view(state), 'slice-viewport');
    const depth = state => native(view(state), 'move-slice');
    const control = selector => state => view(state)?.propertyRenderer?.editor?.shadow?.querySelector(selector);
    const projection = control('[data-layer-control="visibleProjection"]');
    const slice = control('[data-layer-control="visibleSlice"]');
    const menu = control('.workspace-young-display-options-controls');
    const result = state => [canvas(state)].filter(Boolean);
    const visible = state => shown(view(state)?.node) && shown(canvas(state));
    const earlyDrag = state => path => path.includes(canvas(state)) ? "Hold on — you'll turn it in a moment." : undefined;
    const avoid = state => [view(state)?.node, canvas(state), labelOf(depth(state)), menu(state)].filter(Boolean);
    const editing = { keepFocus: true, backTo: 'done', avoid, unmasked: result, placementAnchor: state => view(state)?.node };
    function refresh(state) {
      if (!record(state)) delete state.keys[role];
      for (const [id, asset] of state.assets) {
        if (!key(state) && !state.seen.has(id) && asset.kind === kind) state.keys[role] = id;
        state.seen.add(id);
      }
    }
    function create(state, data = {}) {
      const asset = state.api.create(kind, name, data);
      state.keys[role] = state.api.assetKey(asset);
      state.seen.add(key(state));
    }
    const open = state => state.api.openPanel('geometry-view', key(state), 'main');
    const createStep = {
      done: state => !!record(state), detour: createDetour,
      avoid: () => [assetsView()],
      target: state => createObjectCue(kind, label, label, 'a ' + label, true, !!record(state)),
      waitingHint: 'Create a ' + label + ' first.',
      perform(state) {
        create(state);
        state.api.openPanel(kind + '-input', key(state), 'side');
        $('#workspace-create-dialog[open]')?.close();
      }
    };
    const dimensionStep = {
      done: state => record(state)?.data.ambientDimension === 3,
      target: state => ({ ...cue(dimension(state), 'Set Dimension to 3.', undefined, []), placementAnchor: input(state)?.node }),
      workArea: state => [dimension(state)].filter(Boolean),
      doneSpotlight: dimension,
      avoid: state => [input(state)?.node, dimension(state)],
      waitingHint: 'Set Dimension to 3 first.',
      perform(state) { const field = dimension(state); field.value = '3'; field.dispatchEvent(new Event('input', { bubbles: true })); }
    };
    const openStep = {
      done: visible,
      target(state) {
        if (visible(state)) return { ...cue(canvas(state), '', undefined, []), outline: [canvas(state)], areaHint: earlyDrag(state) };
        const tile = assetTile(key(state));
        const action = state.api.selected().join() === key(state) && menuItem('Open', 'asset-item');
        return action ? menuCue(action, 'Choose Open.', tile) : cue(tile, (coarse() ? 'Double-tap ' : 'Double-click ') + name + ' to open it.');
      },
      avoid: state => [assetsView(), view(state)?.node],
      unmasked: result,
      waitingHint: 'Open ' + name + ' first.',
      perform: open
    };
    const rotation = {
      enter(state, restoredDone) {
        state.basisStart = frame(state)?.data.basis.map(row => [...row]);
        state.turned = restoredDone;
      },
      done: state => (state.turned ||= sceneAngle(state.basisStart, frame(state)?.data.basis) >= 10),
      perform(state) {
        const a = Math.PI / 6, b = 25 * Math.PI / 180;
        const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        const f = frame(state);
        const matrix = [[ca, sa * sb, -sa * cb], [0, cb, sb], [sa, -ca * sb, ca * cb]];
        const basis = f.data.basis.map(row => matrix[0].map((_, j) =>
          row.reduce((sum, value, i) => sum + value * matrix[i][j], 0)));
        state.api.update(f, { sliceViewEdit: true, data: { ...f.data, basis } });
      }
    };
    function moveStep(layer, layerName, doneText) {
      const step = {
        ...editing,
        enter(state, restoredDone) {
          const slider = depth(state);
          let last = Number(slider.value);
          state.sceneMoved = restoredDone;
          // Neither rotating nor moving with one layer off counts.
          const onInput = () => {
            const value = Number(slider.value);
            if (projection(state).checked && slice(state).checked && value !== last) state.sceneMoved = true;
            last = value;
          };
          slider.addEventListener('input', onInput);
          return () => slider.removeEventListener('input', onInput);
        },
        done: state => state.sceneMoved,
        target: state => layer(state)?.checked
          ? cue(labelOf(depth(state)), 'Now drag Move slice.', undefined, [])
          : cue(labelOf(layer(state)), 'Tick ' + layerName + ' again, then drag Move slice.', undefined, []),
        workArea: state => [labelOf(layer(state)), labelOf(depth(state)), canvas(state)].filter(Boolean),
        doneSpotlight: state => step.target(state).element,
        doneText,
        waitingHint: state => layer(state)?.checked ? 'Drag Move slice.' : 'Tick ' + layerName + ' first.',
        perform(state) {
          if (!layer(state).checked) layer(state).click();
          const slider = depth(state);
          setSceneRange(slider, Number(slider.value) === 0 ? 0.6 : 0);
        }
      };
      return step;
    }
    return { key, record, input, dimension, view, canvas, depth, control, projection, slice, menu, result, visible, earlyDrag,
      avoid, editing, refresh, create, open, createStep, dimensionStep, openStep, rotation, moveStep };
  }

  const cubeScene = sceneLesson('cube', 'polytope', 'P', 'Polytope');
  const { view: cubeView, canvas: cubeCanvas, depth: cubeDepth, projection: cubeProjection, slice: cubeSlice,
    menu: cubeMenu, result: cubeResult, visible: cubeShown, earlyDrag: cubeEarlyDrag, avoid: cubeAvoid, editing: cubeEditing } = cubeScene;
  const cubeZoom = state => native(cubeView(state), 'screen-zoom');
  const cubeSummary = cubeScene.control('.workspace-young-display-options > summary');
  const cubeAlone = state => cubeShown(state) && singleView()?.getAttribute('aria-pressed') === 'false';
  const cubeLayers = [
    {
      ...cubeEditing,
      done: state => cubeProjection(state)?.checked && !cubeSlice(state)?.checked,
      target: state => cue(labelOf(cubeSlice(state)), 'Untick 2D slice.', undefined, []),
      workArea: state => [labelOf(cubeSlice(state)), cubeCanvas(state)].filter(Boolean),
      doneText: 'Projection: the whole cube, flattened onto the screen. Press Next.',
      waitingHint: 'Untick 2D slice first.',
      perform: state => cubeSlice(state).click()
    },
    {
      ...cubeEditing,
      enter(state) { state.cubeLayerCue = 'slice'; },
      done: state => cubeSlice(state)?.checked && !cubeProjection(state)?.checked,
      target(state) {
        const sliceOn = cubeSlice(state)?.checked, projectionOn = cubeProjection(state)?.checked;
        if (!sliceOn || projectionOn) state.cubeLayerCue = !sliceOn ? 'slice' : 'projection';
        const control = state.cubeLayerCue === 'slice' ? cubeSlice(state) : cubeProjection(state);
        const text = sliceOn ? 'Now untick Projection.' : projectionOn ? 'Now tick 2D slice and untick Projection.' : 'Tick 2D slice.';
        return cue(labelOf(control), text, undefined, []);
      },
      workArea: state => [labelOf(cubeSlice(state)), labelOf(cubeProjection(state)), cubeCanvas(state)].filter(Boolean),
      doneText: '2D slice: only what a flat cut goes through. Press Next.',
      waitingHint: state => !cubeSlice(state)?.checked ? 'Tick 2D slice first.' : 'Untick Projection first.',
      perform(state) {
        if (!cubeSlice(state).checked) cubeSlice(state).click();
        if (cubeProjection(state).checked) cubeProjection(state).click();
      }
    },
    cubeScene.moveStep(cubeProjection, 'Projection', "The slice changes; the projection doesn't. Most geometric objects have both.")
  ];
  // Keep the focus on the last cued control through completion, including after an equivalent action.
  for (const step of cubeLayers) step.doneSpotlight = state => step.target(state).element;
  const cubeTurn = {
    ...cubeEditing,
    ...cubeScene.rotation,
    target: state => cue(cubeCanvas(state), coarse() && sceneAngle(identity3, state.basisStart) > 0.1
      ? 'Drag the cube to turn it.' : 'A square? Drag it to turn it.', undefined, []),
    workArea: cubeResult,
    waitingHint: 'Turn the cube first.',
    doneText: 'It was a cube all along. Keep turning, or press Next.'
  };
  const cubeTutorial = {
    id: 'cube', createKind: 'polytope',
    title: 'Two ways to see a cube',
    blurb: 'Turn a cube, then compare its projection with a flat slice through it.',
    resultTitle: 'One cube, two ways to see it. ✨',
    resultInstruction: 'Drag the cube to turn it.',
    resources: ['slice'],
    refresh: cubeScene.refresh,
    steps: [
      cubeScene.createStep,
      { ...cubeScene.dimensionStep, doneText: 'That makes it a cube. Press Next.' },
      cubeScene.openStep,
      {
        when: state => state.api.panelsFit('assets', 'geometry-view'),
        done: cubeAlone,
        target(state) {
          const done = cubeAlone(state), controls = done ? [] : [singleView(), assetsClose()].filter(Boolean);
          return { ...cue(done ? cubeCanvas(state) : singleView(), `${activate()} Single view, or close Assets, to give the cube more room.`, undefined, controls),
            outline: controls, areaHint: cubeEarlyDrag(state), placementAnchor: $('#workspace-canvas-panes') };
        },
        avoid: state => [$('#workspace-canvas-panes'), ...cubeAvoid(state)],
        unmasked: cubeResult,
        waitingHint: () => `${activate()} Single view first.`,
        perform: () => singleView().click()
      },
      {
        ...cubeEditing,
        enter(state, restoredDone) {
          state.cubeZoomStart = Number(cubeZoom(state).value);
          state.cubeZoomed = restoredDone;
        },
        done: state => (state.cubeZoomed ||= Number(cubeZoom(state)?.value) !== state.cubeZoomStart),
        target(state) {
          const popover = cubeMenu(state), open = popover?.matches(':popover-open');
          const control = open ? cubeZoom(state) : coarse() ? cubeCanvas(state) : cubeSummary(state);
          return { ...cue(control, open ? 'Drag Zoom.' : coarse() ? 'Too small? Pinch to zoom in.'
            : 'Too small? Open Display options and drag Zoom.', undefined, []), popover, areaHint: coarse() ? undefined : cubeEarlyDrag(state) };
        },
        workArea: state => [cubeSummary(state), labelOf(cubeZoom(state)), coarse() && cubeCanvas(state)].filter(Boolean),
        doneSpotlight: state => cubeMenu(state)?.matches(':popover-open') ? cubeZoom(state) : coarse() ? cubeCanvas(state) : cubeSummary(state),
        waitingHint: 'Change the zoom first.',
        doneText: 'Zoom in or out any time. Press Next.',
        perform: state => setSceneRange(cubeZoom(state), 1.7)
      },
      cubeTurn,
      ...cubeLayers
    ],
    result(state) {
      cubeScene.create(state, { ambientDimension: 3 });
      cubeScene.open(state);
    },
    showResult(state) {
      state.api.focusPanels([cubeView(state)]);
      state.api.revealPanel(cubeView(state));
      cubeScene.rotation.perform(state);
      setSceneRange(cubeZoom(state), 1.7);
    },
    // The note must clear the slider under the picture too.
    readResult: state => ({ output: labelOf(cubeDepth(state)) }),
    prepareWalkthrough(state) {
      if (!cubeShown(state)) return 'Open the cube display first.';
      if (!cubeProjection(state).checked || !cubeSlice(state).checked) return 'Turn on Projection and 2D slice first.';
    },
    walkthroughSteps: [{ ...cubeTurn, target: state => cue(cubeCanvas(state), 'Drag the cube to turn it.', undefined, []),
      doneText: 'Keep turning, or press Next.' }, ...cubeLayers]
  };

  const tropical = sceneLesson('tropical', 'tropical', 'T', 'Tropical polynomial');
  const modifyRoot = state => tropical.input(state)?.activeRenderer?.editor?.inspectorShadow;
  const notation = (state, mode) => modifyRoot(state)?.querySelector(`[data-tropical-notation="${mode}"]`);
  const notations = state => ['u', 'affine', 'tropical'].map(mode => notation(state, mode)).filter(Boolean);
  const polynomialBox = state => modifyRoot(state)?.querySelector('[data-tropical-input]');
  const applyPolynomial = state => modifyRoot(state)?.querySelector('[data-tropical-apply]');
  const polynomialControls = state => [polynomialBox(state), applyPolynomial(state)].filter(Boolean);
  const tropicalScene = {
    ...tropical.editing,
    protect: state => [...tropical.result(state), labelOf(tropical.slice(state)), labelOf(tropical.depth(state))].filter(Boolean),
    clearOnPhone: true,
    place: 'the picture'
  };
  const discoverDepth = {
    ...tropicalScene,
    enter(state, restoredDone) {
      const depth = tropical.depth(state);
      state.foundThird = restoredDone;
      const moved = () => { if (Number(depth.value) > 0) state.foundThird = true; };
      depth.addEventListener('input', moved);
      return () => depth.removeEventListener('input', moved);
    },
    done: state => state.foundThird,
    target(state) {
      const depth = tropical.depth(state);
      return { ...cue(labelOf(depth), Number(depth.value) < 0 ? 'Not on this side. Try the other way.'
        : 'Four terms, but only three colours. Drag Move slice to find x₃.', undefined, []), areaHint: tropical.earlyDrag(state) };
    },
    workArea: state => [labelOf(tropical.depth(state))],
    doneText: state => Number(tropical.depth(state).value) > 0
      ? 'There is x₃, in place of 0. Keep sliding, or press Next.' : 'Slide right to see x₃ again, or press Next.',
    waitingHint: 'Drag Move slice to the right.',
    perform: state => setSceneRange(tropical.depth(state), 0.84)
  };

  const signedVariables = [
    ['x_1', '1,0,0'], ['x_2', '0,1,0'], ['x_3', '0,0,1'],
    ['-x_1', '-1,0,0'], ['-x_2', '0,-1,0'], ['-x_3', '0,0,-1']
  ];
  const polynomialText = constant => `max{${constant}, ${signedVariables.map(([name]) => name).join(', ')}}`;
  // The parser merges duplicate exponents. Compare the resulting terms, including
  // coefficients and convention, without depending on spelling or list order.
  function polynomialMatch(state, text, constant) {
    const asset = tropical.record(state);
    const { ambientDimension, tropicalConvention } = asset.data;
    const cache = state.polynomialCache ||= new Map();
    const key = JSON.stringify([constant, ambientDimension, tropicalConvention, text]);
    if (cache.has(key)) return cache.get(key);
    let match;
    try {
      const parsed = window.MathWorkspaceSlicing.math('validate', { asset: { ...asset, data: { ...asset.data, tropicalInput: text } } });
      const terms = new Map(parsed.terms.map(term => [term.exponent.join(), term.coefficient]));
      const expected = [[String(constant), '0,0,0', constant], ...signedVariables];
      const missing = expected.filter(([, exponent, value = 0]) => terms.get(exponent) !== value);
      const subset = parsed.tropicalConvention === 'max' && terms.size + missing.length === expected.length;
      match = { correct: subset && !missing.length, other: !subset,
        missing: parsed.tropicalConvention === 'max' ? missing.map(([name]) => name).filter(name => name !== String(constant)) : [] };
    } catch {
      match = { unreadable: true };
    }
    // Keep only recent drafts and the stored value.
    if (cache.size >= 8) cache.delete(cache.keys().next().value);
    cache.set(key, match);
    return match;
  }
  function pictureHint(state) {
    const rect = tropical.canvas(state)?.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0;
    const bottom = top + (viewport?.height ?? window.innerHeight);
    if (rect && Math.min(bottom, rect.bottom) - Math.max(top, rect.top) < rect.height / 2) {
      return coarse() ? ' Swipe down to the picture.' : ' Scroll up to the picture.';
    }
    return '';
  }
  function polynomialStep(constant) {
    const stored = state => polynomialMatch(state, tropical.record(state).data.tropicalInput, constant);
    const instruction = () => constant
      ? `Change 0 to 1, then ${activate().toLowerCase()} apply tropical.`
      : `Add -x_1, -x_2, -x_3 to the list, then ${activate().toLowerCase()} apply tropical.`;
    const step = {
      ...tropical.editing,
      placementAnchor: state => tropical.input(state)?.node,
      protect: state => [...polynomialControls(state), ...tropical.result(state)],
      clearOnPhone: true,
      showDoneOffscreen: true,
      place: 'the polynomial',
      escapeTarget: polynomialBox,
      enter(state, restoredDone) {
        state.openedCube = restoredDone;
        state.polynomialFeedback = '';
        // Observe the product's apply gestures before it can replace the form.
        // Draft text, composition, caret and Escape restoration belong to the editor.
        const root = modifyRoot(state);
        const observe = event => {
          const box = polynomialBox(state);
          const apply = event.type === 'click' && event.target === applyPolynomial(state)
            || event.type === 'keydown' && event.target === box && event.key === 'Enter' && (event.ctrlKey || event.metaKey);
          if (apply) {
            const match = polynomialMatch(state, box.value, constant);
            state.polynomialFeedback = match.unreadable ? "That can't be read yet. Check the commas and braces."
              : match.missing.length && !state.openedCube
                ? 'Still missing: ' + match.missing.join(', ') + '.' + (match.other ? ' Check the commas.' : '') : '';
          } else if (event.target === box && (event.type === 'input' || event.key === 'Escape')) {
            state.polynomialFeedback = '';
          }
        };
        const events = ['click', 'keydown', 'input'];
        for (const type of events) root.addEventListener(type, observe, true);
        return () => { for (const type of events) root.removeEventListener(type, observe, true); };
      },
      done(state) {
        const correct = stored(state).correct;
        if (constant && correct) state.openedCube = true;
        return !!correct || !!(constant && state.openedCube);
      },
      target(state) {
        const box = polynomialBox(state);
        const ready = polynomialMatch(state, box?.value, constant).correct;
        const text = ready ? `Now ${activate().toLowerCase()} apply tropical.` : state.polynomialFeedback || instruction();
        return { ...cue(ready ? applyPolynomial(state) : box, text, undefined, []), areaHint: tropical.earlyDrag(state) };
      },
      workArea: polynomialControls,
      doneSpotlight: state => step.target(state).element,
      unmasked: state => [...tropical.result(state), ...polynomialControls(state)],
      doneText(state) {
        if (state.polynomialFeedback) return state.polynomialFeedback;
        if (constant && state.openedCube && !stored(state).correct) return 'See it change? Keep trying, or press Next.';
        return (constant ? 'The point opens into a cube. Inside it, 1 is the largest.'
          : 'Seven terms now, but no slice shows them all.') + pictureHint(state);
      },
      waitingHint: state => step.target(state).text,
      perform(state) {
        polynomialBox(state).value = polynomialText(constant);
        applyPolynomial(state).click();
      }
    };
    return step;
  }

  const turnTropical = {
    ...tropicalScene,
    enter(state, restoredDone) {
      tropical.rotation.enter(state, restoredDone);
      if (!restoredDone) state.turnCue = 'slice';
    },
    done(state) {
      const turned = tropical.rotation.done(state);
      return turned && tropical.projection(state)?.checked && !tropical.slice(state)?.checked;
    },
    target(state) {
      const slice = tropical.slice(state);
      // A turn before the untick is equally valid. Retain the last ring on completion.
      if (slice.checked || !state.turned) state.turnCue = slice.checked ? 'slice' : 'canvas';
      return state.turnCue === 'slice'
        ? cue(labelOf(slice), state.turned ? 'Now untick 2D slice.' : 'Untick 2D slice, then drag to turn it.', undefined, [])
        : cue(tropical.canvas(state), 'Now drag to turn it.', undefined, []);
    },
    workArea: state => [labelOf(tropical.slice(state)), tropical.canvas(state)],
    doneSpotlight: state => turnTropical.target(state).element,
    doneText: 'On each line, three terms tie. At the centre, all seven do.',
    waitingHint: state => tropical.slice(state).checked ? 'Untick 2D slice.' : 'Drag the picture to turn it.',
    perform(state) {
      if (tropical.slice(state).checked) tropical.slice(state).click();
      if (!state.turned) tropical.rotation.perform(state);
    }
  };
  const moveTropical = {
    ...tropicalScene,
    ...tropical.moveStep(tropical.slice, '2D slice', 'The corners of the slice slide along the edges. ✨')
  };
  const tropicalTutorial = {
    id: 'tropical', createKind: 'tropical',
    title: 'Regions of a tropical polynomial',
    blurb: 'See which term is the largest where, then open a point into a cube.',
    resultTitle: 'Where 1 is the largest: a cube. ✨',
    resultInstruction: 'Drag the picture to turn it.',
    resources: ['slice'],
    refresh: tropical.refresh,
    steps: [
      tropical.createStep,
      {
        ...tropical.dimensionStep,
        target(state) {
          const instruction = tropical.dimensionStep.target(state);
          // Typing without selecting the old value gives 43.
          return Number(tropical.dimension(state)?.value) > 9 ? { ...instruction, text: 'Just 3. Delete the other digit.' } : instruction;
        },
        doneText: 'Now it has three variables. Press Next.'
      },
      {
        done: state => tropical.record(state)?.data.tropicalNotationMode === 'affine',
        target: state => cue(notation(state, 'affine'), `${activate()} affine to read it as a maximum.`, undefined, []),
        workArea: notations,
        doneSpotlight: state => notation(state, 'affine'),
        placementAnchor: state => tropical.input(state)?.node,
        unmasked: state => [...notations(state), polynomialBox(state)],
        protect: state => [...notations(state), polynomialBox(state)],
        clearOnPhone: true,
        waitingHint: 'Choose affine first.',
        doneText: 'Its value is the largest of 0, x₁, x₂ and x₃. Press Next.',
        perform: state => notation(state, 'affine').click()
      },
      { ...tropical.openStep, protect: tropical.result, clearOnPhone: true, place: 'T in Assets',
        doneText: 'At x₃ = 0, each colour shows which term is the largest. Press Next.' },
      discoverDepth,
      polynomialStep(0),
      turnTropical,
      polynomialStep(1),
      moveTropical
    ],
    result(state) {
      tropical.create(state, { ambientDimension: 3, tropicalNotationMode: 'affine', tropicalInput: polynomialText(1) });
      state.api.openPanel('tropical-input', tropical.key(state), 'side');
      tropical.open(state);
    },
    showResult(state) {
      state.api.focusPanels([tropical.view(state), tropical.input(state)]);
      state.api.promoteSidePanel(tropical.input(state));
      state.api.revealPanel(tropical.view(state));
      tropical.rotation.perform(state);
    },
    readResult: state => ({ output: labelOf(tropical.depth(state)) }),
    prepareWalkthrough(state) {
      if (!tropical.visible(state)) return 'Open the tropical polynomial display first.';
      if (!tropical.projection(state).checked || !tropical.slice(state).checked) return 'Turn on Projection and 2D slice first.';
    },
    walkthroughSteps: [{ ...turnTropical, doneText: 'On each line, three terms tie. At each dot, four do.' }, moveTropical]
  };

  const tutorials = [{
    id: 'young-lr',
    title: 'Littlewood–Richardson product of Young diagrams',
    blurb: 'Multiply the Schur functions for λ = (3,1) and μ = (2). The Littlewood–Richardson rule tells you which partitions appear and how often.',
    resultTitle: 'λ ⊗ μ splits into five pieces. ✨',
    resources: ['double-young', 'young'],
    walkthroughSteps,
    prepareWalkthrough(state) {
      if (!parts.every(part => asset(state, part)?.type === 'partition')) return copy.missingDiagrams;
      if (!walkPanels(state).some(canDraw) || !lrPanel(state)) return copy.missingPanels;
      state.reshapeRevisions = operandKeys(state).map(state.api.youngRowsRevision);
    },
    refresh(state) {
      for (const part of parts) {
        if (!asset(state, part)) delete state.keys[part.role];
      }
      const next = parts.find(part => !asset(state, part));
      for (const [key, record] of state.assets) {
        if (next && !state.keys[next.role] && !state.seen.has(key) && record.kind === 'young' && record.type === 'partition') {
          state.keys[next.role] = key;
        }
        state.seen.add(key);
      }
    },
    steps: [
      ...parts.flatMap(diagramSteps),
      {
        done: operandsSelected,
        placementAnchor: assetsView,
        avoid: () => [assetsView()],
        unmasked: () => [assetsView()],
        waitingHint: 'Select both diagrams first.',
        target: selectCue,
        doneSpotlight: state => assetTile(state.keys.mu),
        doneText: 'Nice — both selected! Press Next.',
        perform: selectBoth
      },
      {
        done: state => !!lrPanel(state),
        growingOutput: () => $('#workspace-cards'),
        waitingHint: 'Add the Littlewood–Richardson panel first.',
        target: addLRCue,
        perform: openLR
      },
      {
        done: computed,
        avoid: state => [lrOutput(state)],
        growingOutput: state => lrPanel(state)?.node,
        doneSpotlight: state => computeControl(lrPanel(state)),
        unmasked: state => computed(state) ? [lrOutput(state)] : [],
        doneText: 'These are the LR coefficients — how often each shape appears. Press Next.',
        waitingHint: state => needsSmallerDiagrams(state) ? goBack : 'Compute the Littlewood–Richardson product first.',
        target(state, back) {
          if (needsSmallerDiagrams(state)) return cue(back, goBack);
          return computeCue(lrPanel(state), `${activate()} Compute to see which summands appear.`);
        },
        perform: compute
      },
      splitTip
    ],
    result(state) {
      for (const part of parts) createYoung(state, part, part.rows);
      selectBoth(state);
      const panel = openLR(state);
      compute(state, panel);
    },
    showResult(state) {
      const panel = lrPanel(state);
      const views = operandKeys(state).map(key => state.api.openPanel('young-view', key, 'main'));
      state.api.focusPanels([...views, panel]);
      state.api.showSplit(...views);
      state.api.promoteSidePanel(panel);
    },
    readResult(state) {
      const output = lrOutput(state);
      return { output, equation: outputEquation(output) };
    }
  }, ciTutorial, cubeTutorial, tropicalTutorial];

  const tutorialURL = (id, mode) => `math_workspace.html?${new URLSearchParams({ tutorial: id, mode })}`;

  function element(tag, text, className = '') {
    return Object.assign(document.createElement(tag), { textContent: text, className });
  }

  function splitTutorialMath(text) {
    const partition = String.raw`\(\d+(?:, *\d+)*\)`;
    const formulas = new RegExp(String.raw`λ *⊗ *μ|[λμ](?: *= *${partition})?|${partition}|h\^\{2,1\}(?: *= *\d+)?|ℙ⁵|\bP\b`, 'g');
    const segments = [];
    let start = 0;
    for (const match of text.matchAll(formulas)) {
      if (match.index > start) segments.push({ text: text.slice(start, match.index) });
      const plain = match[0];
      const tex = plain.replaceAll('λ', '\\lambda').replaceAll('μ', '\\mu')
        .replaceAll('⊗', '\\otimes').replaceAll('ℙ⁵', '\\mathbb{P}^{5}');
      segments.push({ text: plain, tex });
      start = match.index + plain.length;
    }
    if (start < text.length) segments.push({ text: text.slice(start) });
    return segments;
  }

  const renderedText = new WeakMap();
  function writeTutorialText(node, text = '', emphasis) {
    const mathJax = window.MathJax;
    const converter = mathJax?.tex2chtml;
    const previous = renderedText.get(node);
    if (previous?.text === text && previous.emphasis === emphasis && previous.converter === converter) return;
    const formulas = [];
    function render(part) {
      const segments = splitTutorialMath(part);
      return segments.map(({ text, tex }, index) => {
        if (tex && converter) {
          try {
            const math = mathJax.tex2chtml(tex, { display: false });
            if (math) {
              math.querySelector('mjx-assistive-mml')?.remove();
              math.setAttribute('aria-hidden', 'true');
              const formula = element('span', '', 'workspace-tutorial-math');
              formula.append(element('span', text, 'workspace-tutorial-math-plain'), math);
              formulas.push([formula, text]);
              // Keep closing punctuation on the formula's line.
              const next = segments[index + 1], punctuation = !next?.tex && next?.text.match(/^[.,;:!?]+/)?.[0];
              if (!punctuation) return formula;
              next.text = next.text.slice(punctuation.length);
              const unbroken = element('span', '', 'workspace-tutorial-math-unbroken');
              unbroken.append(formula, punctuation);
              return unbroken;
            }
          } catch (_) { /* Keep the original text if conversion is unavailable. */ }
        }
        return text;
      });
    }
    const word = emphasis ? text.indexOf(emphasis) : -1;
    if (word < 0) node.replaceChildren(...render(text));
    else {
      const strong = element('strong', '');
      strong.append(...render(emphasis));
      node.replaceChildren(...render(text.slice(0, word)), strong, ...render(text.slice(word + emphasis.length)));
    }
    // CHTML creates character rules on demand, even after the initial page typeset.
    if (formulas.length) {
      try {
        const stylesheet = mathJax.chtmlStylesheet();
        if (!stylesheet.isConnected) document.head.append(stylesheet);
      } catch (_) {
        for (const [formula, plain] of formulas) {
          formula.className = '';
          formula.replaceChildren(plain);
        }
      }
    }
    renderedText.set(node, { text, emphasis, converter });
  }

  function link(label, url, className = 'btn btn-ghost') {
    return Object.assign(element('a', label, className), { href: url });
  }

  const catalog = $('#workspace-tutorial-catalog');
  if (catalog) {
    const textNodes = [];
    for (const tutorial of tutorials) {
      const card = element('article', '', 'workspace-tutorial-card');
      const actions = element('div', '', 'workspace-tutorial-actions');
      actions.append(
        link(copy.result, tutorialURL(tutorial.id, 'result'), 'btn'),
        link(copy.guide, tutorialURL(tutorial.id, 'guide'))
      );
      const title = element('h2', '');
      const blurb = element('p', '');
      textNodes.push([title, tutorial.title], [blurb, tutorial.blurb]);
      card.append(title, blurb, actions);
      catalog.append(card);
    }
    const renderCatalog = () => textNodes.forEach(([node, text]) => writeTutorialText(node, text));
    renderCatalog();
    window.addEventListener('workspace-mathjax-ready', renderCatalog, { once: true });
  }
  window.MathWorkspaceTutorialCatalog = { copy, tutorials, element, splitTutorialMath, writeTutorialText };
})();
