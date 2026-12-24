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

  const cube = state => state.assets.get(state.keys.cube);
  const cubeInput = state => state.panels.find(panel => !panel.closed && panel.definition.id === 'polytope-input'
    && panel.assetKey === state.keys.cube);
  const cubeView = state => state.panels.find(panel => !panel.closed && panel.definition.id === 'geometry-view'
    && panel.computation.refs.nodes?.includes(state.keys.cube));
  const cubeFrame = state => state.assets.get(cubeView(state)?.computation.refs.frame);
  const cubeCanvas = state => native(cubeView(state), 'slice-viewport');
  const cubeZoom = state => native(cubeView(state), 'screen-zoom');
  const cubeDepth = state => native(cubeView(state), 'move-slice');
  const cubeShadow = state => cubeView(state)?.propertyRenderer?.editor?.shadow;
  const cubeSummary = state => $('.workspace-young-display-options > summary', cubeShadow(state));
  const cubeMenu = state => $('.workspace-young-display-options-controls', cubeShadow(state));
  const cubeProjection = state => $('[data-layer-control="visibleProjection"]', cubeShadow(state));
  const cubeSlice = state => $('[data-layer-control="visibleSlice"]', cubeShadow(state));
  const labelOf = control => control?.closest('label') || control;
  const cubeAvoid = state => [cubeView(state)?.node, cubeCanvas(state), labelOf(cubeDepth(state)), cubeMenu(state)].filter(Boolean);
  const cubeResult = state => [cubeCanvas(state)].filter(Boolean);
  const cubeDimension = state => cubeInput(state)?.dimension;
  const cubeDimensionControls = state => [cubeDimension(state)].filter(Boolean);
  const cubeEarlyDrag = state => path => path.includes(cubeCanvas(state)) ? "Hold on — you'll turn it in a moment." : undefined;
  const singleView = () => $('#workspace-split-view');
  const assetsClose = () => $('[data-canvas-tab-close="assets"]');
  const cubeAlone = state => cubeShown(state) && singleView()?.getAttribute('aria-pressed') === 'false';
  const cubeShown = state => shown(cubeView(state)?.node) && shown(cubeCanvas(state));
  const cubeBasis = state => cubeFrame(state)?.data.basis;
  const cubeAngle = (before, after) => {
    if (!before || !after) return 0;
    // Relative rotation angle for two orthonormal 3D frames, from the trace.
    const trace = before.reduce((sum, row, i) => sum + row.reduce((dot, value, j) => dot + value * after[i][j], 0), 0);
    return Math.acos(Math.max(-1, Math.min(1, (trace - 1) / 2))) * 180 / Math.PI;
  };
  const identity3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  function turnCube(state) {
    const a = Math.PI / 6, b = 25 * Math.PI / 180;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const frame = cubeFrame(state);
    const rotation = [[ca, sa * sb, -sa * cb], [0, cb, sb], [sa, -ca * sb, ca * cb]];
    const basis = frame.data.basis.map(row => rotation[0].map((_, j) =>
      row.reduce((sum, value, i) => sum + value * rotation[i][j], 0)));
    state.api.update(frame, { sliceViewEdit: true, data: { ...frame.data,
      basis } });
  }
  function createCube(state, data = {}) {
    const record = state.api.create('polytope', 'P', data);
    state.keys.cube = state.api.assetKey(record);
    state.seen.add(state.keys.cube);
    return record;
  }
  const openCube = state => state.api.openPanel('geometry-view', state.keys.cube, 'main');
  function setCubeRange(control, value) {
    control.value = String(value);
    control.dispatchEvent(new Event('input', { bubbles: true }));
    control.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const cubeEditing = {
    keepFocus: true, backTo: 'done', avoid: cubeAvoid, unmasked: cubeResult,
    placementAnchor: state => cubeView(state)?.node
  };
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
    {
      ...cubeEditing,
      enter(state, restoredDone) {
        const depth = cubeDepth(state);
        let last = Number(depth.value);
        state.cubeMoved = restoredDone;
        // Observe the slider itself so rotation or movement with Projection off cannot finish this step.
        const onInput = () => {
          const value = Number(depth.value);
          if (cubeProjection(state).checked && cubeSlice(state).checked && value !== last) state.cubeMoved = true;
          last = value;
        };
        depth.addEventListener('input', onInput);
        return () => depth.removeEventListener('input', onInput);
      },
      done: state => state.cubeMoved,
      target: state => cubeProjection(state)?.checked
        ? cue(labelOf(cubeDepth(state)), 'Now drag Move slice.', undefined, [])
        : cue(labelOf(cubeProjection(state)), 'Tick Projection again, then drag Move slice.', undefined, []),
      workArea: state => [labelOf(cubeProjection(state)), labelOf(cubeDepth(state)), cubeCanvas(state)].filter(Boolean),
      doneText: "The slice changes; the projection doesn't. Most geometric objects have both.",
      waitingHint: state => cubeProjection(state)?.checked ? 'Drag Move slice.' : 'Tick Projection first.',
      perform(state) {
        if (!cubeProjection(state).checked) cubeProjection(state).click();
        const depth = cubeDepth(state);
        setCubeRange(depth, Number(depth.value) === 0 ? 0.6 : 0); // 0.6 still cuts the cube
      }
    }
  ];
  // Keep the focus on the last cued control through completion, including after an equivalent action.
  for (const step of cubeLayers) step.doneSpotlight = state => step.target(state).element;
  const cubeTurn = {
    ...cubeEditing,
    enter(state, restoredDone) {
      state.cubeBasisStart = cubeBasis(state)?.map(row => [...row]);
      state.cubeTurned = restoredDone;
    },
    done: state => (state.cubeTurned ||= cubeAngle(state.cubeBasisStart, cubeBasis(state)) >= 10),
    target: state => cue(cubeCanvas(state), coarse() && cubeAngle(identity3, state.cubeBasisStart) > 0.1
      ? 'Drag the cube to turn it.' : 'A square? Drag it to turn it.', undefined, []),
    workArea: cubeResult,
    waitingHint: 'Turn the cube first.',
    doneText: 'It was a cube all along. Keep turning, or press Next.',
    perform: turnCube
  };
  const cubeTutorial = {
    id: 'cube', createKind: 'polytope',
    title: 'Two ways to see a cube',
    blurb: 'Turn a cube, then compare its projection with a flat slice through it.',
    resultTitle: 'One cube, two ways to see it. ✨',
    resultInstruction: 'Drag the cube to turn it.',
    resources: ['slice'],
    refresh(state) {
      if (!cube(state)) delete state.keys.cube;
      for (const [key, record] of state.assets) {
        if (!state.keys.cube && !state.seen.has(key) && record.kind === 'polytope') state.keys.cube = key;
        state.seen.add(key);
      }
    },
    steps: [
      {
        done: state => !!cube(state), detour: createDetour,
        avoid: () => [assetsView()],
        target: state => createObjectCue('polytope', 'Polytope', 'Polytope', 'a Polytope', true, !!cube(state)),
        waitingHint: 'Create a Polytope first.',
        perform(state) {
          createCube(state);
          state.api.openPanel('polytope-input', state.keys.cube, 'side');
          $('#workspace-create-dialog[open]')?.close();
        }
      },
      {
        done: state => cube(state)?.data.ambientDimension === 3,
        target: state => ({ ...cue(cubeDimension(state), 'Set Dimension to 3.', undefined, []), placementAnchor: cubeInput(state)?.node }),
        workArea: cubeDimensionControls,
        doneSpotlight: cubeDimension,
        avoid: state => [cubeInput(state)?.node, ...cubeDimensionControls(state)],
        waitingHint: 'Set Dimension to 3 first.',
        doneText: 'That makes it a cube. Press Next.',
        perform(state) { const field = cubeDimension(state); field.value = '3'; field.dispatchEvent(new Event('input', { bubbles: true })); }
      },
      {
        done: cubeShown,
        target(state) {
          if (cubeShown(state)) return { ...cue(cubeCanvas(state), '', undefined, []), outline: [cubeCanvas(state)], areaHint: cubeEarlyDrag(state) };
          const tile = assetTile(state.keys.cube);
          const open = state.api.selected().join() === state.keys.cube && menuItem('Open', 'asset-item');
          return open ? menuCue(open, 'Choose Open.', tile) : cue(tile, coarse()
            ? 'Double-tap P to open it.' : 'Double-click P to open it.');
        },
        avoid: state => [assetsView(), cubeView(state)?.node],
        unmasked: cubeResult,
        waitingHint: 'Open P first.',
        perform: openCube
      },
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
        perform: state => setCubeRange(cubeZoom(state), 1.7)
      },
      cubeTurn,
      ...cubeLayers
    ],
    result(state) {
      createCube(state, { ambientDimension: 3 });
      openCube(state);
    },
    showResult(state) {
      state.api.focusPanels([cubeView(state)]);
      state.api.revealPanel(cubeView(state));
      turnCube(state);
      setCubeRange(cubeZoom(state), 1.7);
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
  }, ciTutorial, cubeTutorial];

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
