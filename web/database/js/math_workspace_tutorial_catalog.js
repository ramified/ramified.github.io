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
    blurb: 'Intersect two cubics in projective 5-space and watch the Hodge numbers change as you drag the degrees.',
    resultTitle: 'Two cubics meet in X₃,₃, with h²¹ = 73. ✨',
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
        doneText: 'Two quadrics: h²¹ = 2. Press Next.',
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
          : ciDegrees(state).join() === '3,3' ? 'Two cubics: h²¹ = 73 ✨ Keep dragging, or press Done.' : keepExploring,
        waitingHint: 'Set both degrees to 3.',
        perform: state => setCI(state, [3, 3])
      }
    ],
    result(state) {
      createVariety(state, 'complete-intersection', { dimension: '3', degrees: '3, 3', ambientDimension: '5' });
      openHodge(state);
    },
    showResult: moveInput,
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
  }, ciTutorial];

  const tutorialURL = (id, mode) => `math_workspace.html?${new URLSearchParams({ tutorial: id, mode })}`;

  function element(tag, text, className = '') {
    return Object.assign(document.createElement(tag), { textContent: text, className });
  }

  function link(label, url, className = 'btn btn-ghost') {
    return Object.assign(element('a', label, className), { href: url });
  }

  const catalog = $('#workspace-tutorial-catalog');
  if (catalog) {
    for (const tutorial of tutorials) {
      const card = element('article', '', 'workspace-tutorial-card');
      const actions = element('div', '', 'workspace-tutorial-actions');
      actions.append(
        link(copy.result, tutorialURL(tutorial.id, 'result'), 'btn'),
        link(copy.guide, tutorialURL(tutorial.id, 'guide'))
      );
      card.append(element('h2', tutorial.title), element('p', tutorial.blurb), actions);
      catalog.append(card);
    }
  }
  window.MathWorkspaceTutorialCatalog = { copy, tutorials, element };
})();
