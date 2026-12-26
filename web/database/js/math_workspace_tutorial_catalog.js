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

  function assetsCue(name = 'the diagrams') {
    const tab = canvasTab('assets');
    if (tab) return cue(tab, `Open the Assets tab to find ${name}.`);
    const entry = menuItem('Assets', 'add-tab');
    if (entry) return menuCue(entry, `Choose Assets to find ${name}.`);
    return cue(addTab(), 'Open + to bring Assets back.');
  }

  function openDiagramCue(state, key, name) {
    const tile = assetTile(key);
    if (!shown(tile)) return assetsCue(name);
    const text = coarse() ? `Double-tap ${name}, or long-press it and choose Open.`
      : `Double-click ${name}, or right-click it and choose Open.`;
    const open = state.api.selected().join() === key && menuItem('Open', 'asset-item');
    return open ? menuCue(open, 'Choose Open.', tile) : cue(tile, text);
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
          return openDiagramCue(state, key, part.symbol);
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
  // Only the controls the lesson needs (I3).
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
    const panelPicker = picker();
    const list = $('#workspace-card-options', panelPicker);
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
        scrollArea: list, avoid: [panelPicker, addPanel()], placementAnchor: panelPicker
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
  // The first thing on the Input card that the learner has to set right again, and how.
  const ciRepair = state => variety(state)?.type !== 'complete-intersection' ? [ciType(state), 'Set Type to Complete intersection.']
    : ciUnfinished(state) ? [degreesText(state), finishList]
    : Number(ciData(state).dimension) !== 3 ? [dimension(state), 'Set Dimension back to 3.'] : undefined;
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
        workArea: state => inputInMain(state) ? [ciInput(state).node] : [],
        unmasked: ciResult,
        avoid: ciAvoid,
        protect: ciResult,
        waitingHint: 'Move the Input card beside Assets.',
        perform: moveInput
      },
      {
        backTo: 'done',
        keepFocus: true,
        done: state => !ciRepair(state) && ciDegrees(state).length === 2,
        target(state) {
          state.cubicsReached = false;
          const [control, text] = ciRepair(state) || [equations(state), 'Drag Equations to 2.'];
          return ciEditCue(state, control, text, [control]);
        },
        workArea: state => shown(ciInput(state)?.node) ? [ciType(state), ...editControls(state)] : [],
        doneSpotlight: equations,
        unmasked: ciResult,
        avoid: ciAvoid,
        protect: ciAvoid,
        doneText: state => ciDegrees(state).join() === '2,2' ? 'Smooth intersection of two quadrics: h^{2,1} = 2. Press Next.'
          : 'Two equations, so two degrees. Press Next.',
        waitingHint: state => ciRepair(state) ? 'Fix the highlighted field first.' : 'Set Equations to 2.',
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
  function sceneLesson(role, kind, name, label, early = "Hold on — you'll turn it in a moment.") {
    const key = state => state.keys[role];
    const record = state => state.assets.get(key(state));
    const input = state => state.panels.find(panel => !panel.closed && panel.definition.id === kind + '-input'
      && panel.assetKey === key(state));
    const dimension = state => input(state)?.dimension;
    function view(state) {
      const current = state.panels.find(p => !p.closed && p.definition.id === 'geometry-view'
        && p.computation.refs.nodes?.includes(key(state)));
      if (current) state.sceneView = current;
      return state.panels.find(p => p === state.sceneView && !p.closed);
    }
    const frame = state => state.assets.get(view(state)?.computation.refs.frame);
    const canvas = state => native(view(state), 'slice-viewport');
    const depth = state => native(view(state), 'move-slice');
    const control = selector => state => view(state)?.propertyRenderer?.editor?.shadow?.querySelector(selector);
    const box = layer => state => control(`[data-scene-asset="${key(state)}"][data-layer-control="${layer}"]`)(state);
    const projection = box('visibleProjection'), slice = box('visibleSlice');
    const layerCue = (state, node, text) => shown(node) ? cue(labelOf(node), text, undefined, [])
      : cue(summary(state), 'Open Display options.', undefined, []);
    const menu = control('.workspace-young-display-options-controls');
    const result = state => [canvas(state)].filter(Boolean);
    const visible = state => shown(view(state)?.node) && shown(canvas(state));
    const earlyDrag = state => path => path.includes(canvas(state)) ? early : undefined;
    const avoid = state => [view(state)?.node, canvas(state), labelOf(depth(state)), menu(state)].filter(Boolean);
    // The guide may cover the options that a step does not use, never the picture or the rows of objects.
    const protect = state => [...result(state), labelOf(depth(state)), summary(state), slice(state)?.closest('[role="group"]')].filter(Boolean);
    const editing = { keepFocus: true, backTo: 'done', avoid, unmasked: result, protect, clearOnPhone: true, placementAnchor: state => view(state)?.node };
    const surface = state => [control('.workspace-native-surface')(state)];
    const collect = control('[data-scene-action="collect"]');
    function options(step, extra) {
      const area = extra ? state => [...surface(state), ...extra(state)].filter(Boolean) : surface;
      const cleared = state => {
        const { nodes, asset } = view(state).computation.refs;
        return !nodes.length && !asset;
      };
      const target = state => cleared(state) ? layerCue(state, collect(state), 'Press Collect to bring ' + name + ' back.') : step.target(state);
      return {
        ...editing, ...step, workArea: area, unmasked: area, target,
        done: state => !cleared(state) && step.done(state),
        doneSpotlight: state => target(state).element,
        perform(state) {
          if (cleared(state)) collect(state).click();
          step.perform(state);
        }
      };
    }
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
    const objectName = kind === 'weyl' ? label : 'a ' + label;
    const createStep = {
      done: state => !!record(state), detour: createDetour,
      avoid: () => [assetsView()],
      target: state => createObjectCue(kind, label, label, objectName, true, !!record(state)),
      waitingHint: 'Create ' + objectName + ' first.',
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
    function moveStep(doneText) {
      const missing = state => !projection(state)?.checked ? projection : !slice(state)?.checked && slice;
      return options({
        enter(state, restoredDone) {
          const slider = depth(state);
          let last = Number(slider.value);
          state.sceneMoved = restoredDone;
          // Neither rotating nor moving with one layer off counts.
          const onInput = () => {
            const value = Number(slider.value);
            if (!missing(state) && value !== last) state.sceneMoved = true;
            last = value;
          };
          slider.addEventListener('input', onInput);
          return () => slider.removeEventListener('input', onInput);
        },
        done: state => state.sceneMoved && !missing(state),
        target(state) {
          const layer = missing(state);
          return layer ? layerCue(state, layer(state), 'Tick ' + (layer === slice ? 'Slice' : 'Proj.') + ' again, then drag Move slice.')
            : cue(labelOf(depth(state)), 'Now drag Move slice.', undefined, []);
        },
        doneText, waitingHint: 'Drag Move slice.',
        perform(state) {
          for (const layer of [projection, slice]) if (!layer(state).checked) layer(state).click();
          const slider = depth(state);
          setSceneRange(slider, Number(slider.value) === 0 ? 0.6 : 0);
        }
      });
    }
    const zoom = state => native(view(state), 'screen-zoom');
    const summary = control('.workspace-young-display-options > summary');
    const alone = state => visible(state) && singleView()?.getAttribute('aria-pressed') === 'false';
    function singleStep(subject) {
      return {
        when: state => state.api.panelsFit('assets', 'geometry-view'),
        done: alone,
        target(state) {
          const done = alone(state), controls = done ? [] : [singleView(), assetsClose()].filter(Boolean);
          return { ...cue(done ? canvas(state) : singleView(), `${activate()} Single view, or close Assets, to give the ${subject} more room.`, undefined, controls),
            outline: controls, areaHint: earlyDrag(state), placementAnchor: $('#workspace-canvas-panes') };
        },
        avoid: state => [$('#workspace-canvas-panes'), ...avoid(state)],
        unmasked: result,
        waitingHint: () => `${activate()} Single view first.`,
        perform: () => singleView().click()
      };
    }
    const zoomStep = options({
      enter(state, restoredDone) {
        state.sliderStart = zoom(state).value;
        state.sliderDone = restoredDone;
      },
      done: state => projection(state)?.checked && slice(state)?.checked && (state.sliderDone ||= zoom(state).value !== state.sliderStart),
      target(state) {
        if (!projection(state)?.checked) return layerCue(state, projection(state), 'Tick Proj.');
        if (!slice(state)?.checked) return layerCue(state, slice(state), 'Tick Slice.');
        return coarse() && !shown(menu(state)) ? cue(canvas(state), 'Too small? Pinch to zoom in.', undefined, [])
          : layerCue(state, zoom(state), 'Drag Zoom.');
      },
      waitingHint: 'Change the zoom first.', doneText: 'Zoom in or out any time. Press Next.',
      perform: state => setSceneRange(zoom(state), 1.7)
    });
    function showWithInput(state) {
      state.api.focusPanels([view(state), input(state)]);
      state.api.promoteSidePanel(input(state));
      state.api.revealPanel(view(state));
    }
    return { key, record, input, dimension, view, canvas, depth, control, projection, slice, menu, summary, layerCue, result, visible, earlyDrag,
      avoid, editing, refresh, create, open, createStep, dimensionStep, openStep, rotation, moveStep, zoom, singleStep, options, zoomStep, showWithInput };
  }

  const cubeScene = sceneLesson('cube', 'polytope', 'P', 'Polytope');
  const { view: cubeView, canvas: cubeCanvas, depth: cubeDepth, projection: cubeProjection, slice: cubeSlice,
    result: cubeResult, visible: cubeShown, editing: cubeEditing } = cubeScene;
  const cubeLayers = [
    cubeScene.options({
      done: state => cubeProjection(state)?.checked && !cubeSlice(state)?.checked,
      target: state => cubeProjection(state)?.checked ? cubeScene.layerCue(state, cubeSlice(state), 'Untick Slice.')
        : cubeScene.layerCue(state, cubeProjection(state), 'Tick Proj.'),
      doneText: 'Projection: the whole cube, flattened onto the screen. Press Next.',
      waitingHint: 'Untick Slice first.',
      perform: state => cubeSlice(state).click()
    }),
    cubeScene.options({
      enter(state) { state.cubeLayerCue = cubeSlice; },
      done: state => cubeSlice(state)?.checked && !cubeProjection(state)?.checked,
      target(state) {
        const sliceOn = cubeSlice(state)?.checked, projectionOn = cubeProjection(state)?.checked;
        if (!sliceOn || projectionOn) state.cubeLayerCue = sliceOn ? cubeProjection : cubeSlice;
        const text = sliceOn ? 'Now untick Proj.' : projectionOn ? 'Now tick Slice and untick Proj.' : 'Tick Slice.';
        return cubeScene.layerCue(state, state.cubeLayerCue(state), text);
      },
      doneText: '2D slice: only what a flat cut goes through. Press Next.',
      waitingHint: state => !cubeSlice(state)?.checked ? 'Tick Slice first.' : 'Untick Proj. first.',
      perform(state) {
        if (!cubeSlice(state).checked) cubeSlice(state).click();
        if (cubeProjection(state).checked) cubeProjection(state).click();
      }
    }),
    cubeScene.moveStep("The slice changes; the projection doesn't. Most geometric objects have both.")
  ];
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
      cubeScene.singleStep('cube'),
      cubeScene.zoomStep,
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
      setSceneRange(cubeScene.zoom(state), 1.7);
    },
    // The note must clear the slider under the picture too.
    readResult: state => ({ output: labelOf(cubeDepth(state)) }),
    prepareWalkthrough(state) {
      if (!cubeShown(state)) return 'Open the cube display first.';
      if (!cubeProjection(state).checked || !cubeSlice(state).checked) return 'Turn on Proj. and Slice in Display options first.';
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
  const discoverDepth = {
    ...tropical.editing, place: 'the picture',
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
  function pictureHint(state, scene) {
    const rect = scene.canvas(state)?.getBoundingClientRect();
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
          : 'Seven terms now, but no slice shows them all.') + pictureHint(state, tropical);
      },
      waitingHint: state => step.target(state).text,
      perform(state) {
        polynomialBox(state).value = polynomialText(constant);
        applyPolynomial(state).click();
      }
    };
    return step;
  }

  const turnTropical = tropical.options({
    place: 'the picture',
    enter(state, restoredDone) {
      tropical.rotation.enter(state, restoredDone);
      if (!restoredDone) state.turnCue = 'slice';
    },
    done(state) {
      const turned = tropical.rotation.done(state);
      return turned && tropical.projection(state)?.checked && !tropical.slice(state)?.checked;
    },
    target(state) {
      if (!tropical.projection(state)?.checked) return tropical.layerCue(state, tropical.projection(state), 'Tick Proj.');
      const slice = tropical.slice(state);
      // A turn before the untick is equally valid. Retain the last ring on completion.
      if (slice.checked || !state.turned) state.turnCue = slice.checked ? 'slice' : 'canvas';
      return state.turnCue === 'slice'
        ? tropical.layerCue(state, slice, state.turned ? 'Now untick Slice.' : 'Untick Slice, then drag to turn it.')
        : cue(tropical.canvas(state), 'Now drag to turn it.', undefined, []);
    },
    doneText: 'On each line, three terms tie. At the centre, all seven do.',
    waitingHint: state => tropical.slice(state)?.checked ? 'Untick Slice.' : 'Drag the picture to turn it.',
    perform(state) {
      if (tropical.slice(state).checked) tropical.slice(state).click();
      if (!state.turned) tropical.rotation.perform(state);
    }
  });
  const moveTropical = tropical.moveStep('The corners of the slice slide along the edges. ✨');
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
        target: state => ({ ...cue(notation(state, 'affine'), `${activate()} affine to read it as a maximum.`, undefined, []),
          areaHint: 'Just read it. You will change it soon.' }),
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
      tropical.showWithInput(state);
      tropical.rotation.perform(state);
    },
    readResult: state => ({ output: labelOf(tropical.depth(state)) }),
    prepareWalkthrough(state) {
      if (!tropical.visible(state)) return 'Open the tropical polynomial display first.';
      if (!tropical.projection(state).checked || !tropical.slice(state).checked) return 'Turn on Proj. and Slice in Display options first.';
    },
    walkthroughSteps: [{ ...turnTropical, doneText: 'On each line, three terms tie. At each dot, four do.' }, moveTropical]
  };

  const verma = sceneLesson('verma', 'character', 'χ', 'Formal character', "Hold on — you'll click a weight in a moment.");
  const weyl = sceneLesson('weyl', 'weyl', 'W', 'Weyl chambers', 'Press Next to choose a chamber.');
  const bound = verma.control('[aria-label="Point bound"]'), range = verma.control('#box-radius-slider');
  const tickCharacter = state => verma.control(`[data-scene-asset="${verma.key(state)}"]`)(state);
  const lieKey = state => weyl.record(state)?.data.lie || state.assets.get(verma.record(state)?.data.lattice)?.data.lie;
  const lieType = state => state.assets.get(lieKey(state))?.data;
  const tickW = state => verma.control(`[data-scene-asset^="weyl:"][data-helper-lie="${lieKey(state)}"]`)(state);
  const shift = verma.control('[data-choice="wallsThrough"][value="−ρ"]');
  const pointSize = verma.control('[aria-label="Point size"]');
  const pressDots = verma.control('[data-choice="weightMode"][value="dots"]');
  const pressNumbers = verma.control('[data-choice="weightMode"][value="numbers"]');
  const phone = () => window.innerWidth <= 620;
  const six = [[1, 2], [-3, 4], [4, -4], [-6, 1], [2, -6], [-4, -3]].map((weight, i) =>
    ({ weight, coefficient: [1, -1, -1, 1, 1, -1][i], module: 'M', on: true }));
  const chi = state => verma.record(state) ? window.MathWorkspaceSlicing.characterTerms(verma.record(state), [...state.assets.values()]) : { terms: [] };
  const terms = state => chi(state).terms;
  const initialCharacter = { expression: 'V(1, 2)', diagrams: [], basis: 'V', shown: {} };
  const sameWeight = (t, u) => u.module === t.module && String(u.weight) === String(t.weight);
  const rows = state => six.map(t => terms(state).find(u => sameWeight(t, u)));
  const fullList = state => terms(state).length === six.length && rows(state).every(Boolean);
  const completeList = (state, n) => terms(state).length === six.length && rows(state).every((t, i) =>
    (t?.shown ?? t?.coefficient) === six[i].coefficient && (n === undefined || t.on === (i < n)));
  const modify = state => verma.input(state)?.controls;
  const formula = state => $('input[aria-label="Formula"]', modify(state));
  const picture = { ...verma.editing, clearOnPhone: true, protect: verma.result, place: 'the picture' };
  const termLabel = i => i < 0 ? 'Terms' : `M(${six[i].weight.join(', ')})`;
  const checkbox = (state, i) => $(`input[aria-label="${termLabel(i)}"]`, modify(state));
  const termBlock = state => modify(state)?.querySelector('.workspace-character-terms');
  const termControls = state => Array.from(termBlock(state)?.querySelectorAll('.workspace-check label, .workspace-check input, button[aria-pressed="false"], button[aria-disabled="true"], .workspace-card-options') || []);
  const display = state => [...verma.result(state), termBlock(state)].filter(Boolean);
  const withTerms = { ...picture, unmasked: display, protect: display };
  const highest = { ...six[0], module: 'V' };
  const inV = state => terms(state).length === 1 && terms(state).some(t => t.on && (t.shown ?? t.coefficient) === 1 && sameWeight(t, highest));
  function weightBox(state, [a, b]) {
    const canvas = verma.canvas(state), r = canvas.getBoundingClientRect();
    const editor = verma.view(state).propertyRenderer.editor, { p, frame } = editor.objectIO('geometry');
    const scale = Math.min(canvas.width, canvas.height) / 9.2 * editor.objectIO('view').viewport.zoom;
    const u = (a + b) / Math.SQRT2, v = (b - a) / Math.sqrt(6);
    const project = j => scale * ((u - p[0]) * frame[0][j] + (v - p[1]) * frame[1][j]);
    const x = r.left + r.width * (0.5 + project(0) / canvas.width), y = r.top + r.height * (0.5 - project(1) / canvas.height);
    if (x < r.left || x > r.right || y < r.top || y > r.bottom || Math.hypot(u, v) > Number(bound(state).value)
      || Math.max(Math.abs(project(0)), Math.abs(project(1))) > scale * Number(range(state).value)) return {};
    return { left: x - 14, right: x + 14, top: y - 14, bottom: y + 14 };
  }
  const pictureRing = (canvas, box, visible = () => true) => ({ parentElement: canvas, circle: true,
    checkVisibility: () => shown(canvas) && visible(), getBoundingClientRect: box });
  const weightRing = (state, weight, always) => pictureRing(verma.canvas(state), () => weightBox(state, weight),
    () => always || ![...terms(state).filter(t => t.on), verma.input(state)?.pointedTerm].some(t => String(t?.weight) === String(weight)));
  const dominant = state => terms(state).find(t => t.on && t.coefficient === 1 && t.weight.every(x => x >= 0));
  function weightCue(state, weight, instruction) {
    const items = terms(state), top = dominant(state);
    const wrong = top && items.length === (top.module === 'V' ? 1 : 6) && String(top.weight) !== String(highest.weight);
    const text = (wrong ? `That was V(${top.weight.join(', ')}). ` : '') + activate() + ` the dashed circle, (${weight.join(', ')})${weight === highest.weight ? ' = ω₁ + 2ω₂' : ''}.`;
    return { ...cue(verma.canvas(state), instruction || text, undefined, instruction ? undefined : []),
      outline: [weightRing(state, weight, !!instruction)] };
  }
  // A click on a weight changes one term, so a sum or a product cannot become one V( ).
  function oneTermCue(state) {
    const { tree } = chi(state);
    if (tree?.op === 'M') return cue(formula(state), 'Write V(1, 0) in the highlighted box.');
    if (tree && !tree.weight && verma.record(state).data.expression)
      return cue(formula(state), 'Leave only one V( ) in the highlighted box.');
  }
  const pickWeight = {
    ...withTerms,
    enter(state) { state.termCue = null; },
    done: state => inV(state) || completeList(state, 6),
    target(state) {
      if (fullList(state) && (state.termCue || !completeList(state, 6))) return termCue(state, 6);
      state.termCue = null;
      return oneTermCue(state) || weightCue(state, highest.weight);
    },
    workArea: state => [...verma.result(state), ...termControls(state)],
    doneSpotlight: state => state.termCue?.element || verma.canvas(state),
    waitingHint: state => state.termCue?.hint || oneTermCue(state)?.text || activate() + ' the dashed circle first.',
    doneText: 'V(1, 2) has highest weight ω₁ + 2ω₂. Numbers are dimensions. Press Next.',
    perform(state) {
      const asset = verma.record(state);
      state.api.update(asset, { data: { ...asset.data, ...initialCharacter } });
    }
  };
  function hiddenWeight(state) {
    const r = verma.canvas(state).getBoundingClientRect();
    for (const { weight } of six) {
      const dot = weightBox(state, weight);
      if (!(dot.left >= r.left && dot.top >= r.top && dot.bottom <= r.bottom && dot.right <= r.right)) return verma.zoom;
    }
  }
  function vermaSlider(slider, doneText) {
    const zoom = slider === verma.zoom, walls = slider === shift;
    function needed(state) {
      if (!tickCharacter(state)?.checked) return tickCharacter;
      if (slider === tickW) return !tickW(state)?.checked && tickW;
      if (slider === pressDots || slider === pressNumbers) {
        if (slider === pressDots) state.sliderDone ||= Number(pointSize(state)?.value) <= 2;
        if (slider(state)?.ariaPressed !== 'true') return slider;
        if (slider === pressDots && !state.sliderDone) return pointSize;
        return;
      }
      // (-4, -3) is farthest from zero, and has the largest absolute frame coordinate.
      if (Number(bound(state).value) < Math.sqrt(74 / 3)) return bound;
      if (slider === bound) return;
      const extent = range(state);
      if (slider === range && !(state.sliderDone ||= extent.value === extent.max) || Number(extent.value) < 7 / Math.SQRT2) return range;
      if ((zoom || walls || !phone()) && hiddenWeight(state)) return verma.zoom;
      if (walls && !tickW(state)?.checked) return tickW;
      if (walls && shift(state)?.ariaPressed !== 'true') return shift;
    }
    function instruction(control) {
      if (control === tickCharacter) return 'Tick χ to bring it back.';
      if (control === tickW) return walls ? 'Why these six? Tick Chambers.' : 'Tick Chambers, the Weyl chambers of 𝔤.';
      if (control === pressDots) return 'Press Dots.';
      if (control === pointSize) return 'Lattice points look like weights. Drag Size left.';
      if (control === pressNumbers) return 'Press Numbers.';
      if (control === shift) return 'Put the walls through −ρ = (-1, -1).';
      if (control === verma.zoom) return 'Now drag Zoom left.';
      return control === bound ? 'Drag Point bound right.' : 'Drag Range all the way right.';
    }
    return verma.options({
      showDoneOffscreen: [shift, tickW, pressDots, pressNumbers].includes(slider),
      protect: state => [...verma.result(state), verma.summary(state), verma.menu(state)],
      enter(state, restoredDone) { state.sliderDone = restoredDone; state.sliderTarget = slider; },
      done: state => !needed(state),
      target(state) {
        const control = state.sliderTarget = needed(state) || state.sliderTarget;
        if (shown(verma.menu(state)) && shown(control(state))) return cue(control(state), instruction(control), undefined, []);
        if (zoom && coarse() && control === verma.zoom) return cue(verma.canvas(state),
          Number(control(state).value) < 1 ? 'Pinch in a bit more.' : 'Pinch in to see more on the left.', undefined, []);
        if (slider === pressNumbers) return cue(verma.summary(state), 'To read the dimensions, open Display options.', undefined, []);
        return cue(verma.summary(state), (walls ? 'Why these six? ' : slider === pressDots ? 'Now see it without numbers. ' : '') + 'Open Display options.', undefined, []);
      },
      waitingHint: state => !shown(verma.menu(state)) ? 'Open Display options first.'
        : needed(state) === bound ? 'Increase Point bound first.' : instruction(needed(state)), doneText,
      perform(state) {
        for (const control of [tickCharacter, bound, range, verma.zoom, tickW, shift, pressDots, pressNumbers, pointSize]) {
          if (needed(state) !== control) continue;
          const node = control(state);
          if (node.type === 'range') setSceneRange(node, control === verma.zoom ? 0.8 : control === pointSize ? 2 : node.max);
          else node.click();
        }
      }
    });
  }
  const zoomOut = { ...vermaSlider(verma.zoom, 'To the left, a Verma module never ends. Press Next.'), when: phone };
  function termCue(state, n, instruction) {
    const list = rows(state);
    const wrong = list.findIndex((t, i) => (t.shown ?? t.coefficient) !== six[i].coefficient);
    const extra = list.findIndex((t, i) => i >= n && t.on);
    const missing = list.findIndex((t, i) => i < n && !t.on);
    // Keep the last pair of rings on completion. Back can enter an already complete step.
    if (wrong >= 0 || extra >= 0 || missing >= 0 || !state.termCue) {
      let i = missing < 0 ? n - 1 : missing;
      if (extra >= 0) i = n === 1 && list.every(t => t.on) ? -1 : extra;
      if (wrong >= 0) i = wrong;
      const name = termLabel(i), box = checkbox(state, i);
      const control = wrong >= 0 ? box.nextElementSibling : box;
      const action = wrong >= 0 ? `Set ${name} back to ${six[i].coefficient}` : (extra >= 0 ? 'Untick ' : 'Tick ') + name;
      const start = n === 6 ? i === 5 : i === n - 2 && !list[n - 1].on;
      let text = wrong >= 0 || extra >= 0 ? action + '.' : `Now tick ${name}.`;
      if (instruction && (i < 0 || n > 1 && wrong < 0 && extra < 0 && start)) text = instruction;
      state.termCue = { ...cue(control, text, undefined, []), name, hint: action + ' first.', place: 'the Terms list',
        areaHint: path => path.includes(verma.canvas(state)) ? action + ' first.' : undefined,
        outline: i < 0 ? [control] : [control, weightRing(state, six[i].weight)] };
    }
    const { element, name } = state.termCue, scroller = element.closest('.workspace-card-options');
    if (scroller) {
      const r = element.getBoundingClientRect(), b = scroller.getBoundingClientRect();
      if (r.top < b.top || r.bottom > b.bottom) return { ...state.termCue, element: scroller, scrollArea: scroller,
        text: `${coarse() ? 'Swipe' : 'Scroll'} the list to find ${name}.`, outline: [scroller, state.termCue.outline[1]] };
    }
    return state.termCue;
  }
  function tickStep(n, instruction, conclusion, write = false) {
    return {
      ...withTerms, showDoneOffscreen: true, growingOutput: write ? termBlock : undefined,
      enter(state) { state.termCue = null; },
      workArea: state => fullList(state) || inV(state) ? termControls(state) : pickWeight.workArea(state),
      done: state => completeList(state, n),
      target(state) {
        if (inV(state) || write && !state.termCue?.outline && completeList(state, n)) {
          const button = $('button[aria-label="Write in Verma modules M"]', modify(state));
          return state.termCue = { ...cue(button, write ? instruction : 'Press M to see the Verma modules.', undefined, []),
            hint: 'Press M first.', place: 'the Terms list' };
        }
        return fullList(state) ? termCue(state, n, write ? '' : instruction) : pickWeight.target(state);
      },
      doneSpotlight: state => state.termCue?.element,
      waitingHint: pickWeight.waitingHint,
      doneText: state => write ? conclusion : conclusion + (pictureHint(state, verma) || ' Press Next.'),
      perform(state) {
        const asset = verma.record(state);
        state.api.update(asset, { data: { ...asset.data, ...initialCharacter, basis: 'M',
          shown: Object.fromEntries(six.slice(n).map(t => ['M' + t.weight, { on: false, coefficient: t.coefficient }])) } });
      }
    };
  }
  const rebuild = [
    tickStep(1, 'Untick Terms, then tick M(1, 2).', 'A Verma module, M(1, 2). Is that all of it?'),
    tickStep(3, 'Subtract the two that start just outside the hexagon.', 'The hexagon is back. The left is negative.'),
    tickStep(5, 'Their overlap was subtracted twice. Add it back.', 'Almost. One extra Verma module remains.'),
    tickStep(6, 'These two overlap as well. Subtract that once.', 'Only the hexagon is left: V(1, 2).')
  ];
  const pictureConclusion = (text, scene = verma) => state => pictureHint(state, scene).trim() || (text.call ? text(state) : text);
  const weight = state => dominant(state)?.weight;
  const oneV = state => terms(state).length === 1 && dominant(state)?.module === 'V';
  const suggestion = state => state.startWeight === '1,1' ? highest.weight : [1, 1];
  const anotherWeight = {
    ...picture, backTo: 'start',
    enter(state, restoredDone) { state.startWeight = String(weight(state)); state.changedWeight = restoredDone; },
    done: state => (state.changedWeight ||= oneV(state) && String(weight(state)) !== state.startWeight),
    target(state) {
      const extra = oneTermCue(state);
      if (extra) return extra;
      if (terms(state).some(t => t.module === 'M')) return cue(
        $('button[aria-label="Write in irreducibles V"]', modify(state)), 'Press V in Terms to write it as one term.');
      const c = weightCue(state, suggestion(state));
      return { ...c, text: 'Now another weight: ' + activate().toLowerCase() + ' the dashed circle.', outline: anotherWeight.done(state) ? [] : c.outline };
    },
    workArea: verma.result, doneSpotlight: verma.canvas, waitingHint: pickWeight.waitingHint,
    doneText: 'Same mirrors. Every λ lies in this chamber. Press Next.',
    perform(state) {
      const asset = verma.record(state);
      state.api.update(asset, { data: { ...asset.data, ...initialCharacter, expression: 'V(' + suggestion(state).join(', ') + ')' } });
    }
  };
  const lieEditor = state => state.panels.find(p => !p.closed && p.definition.id === 'lie-input' && p.assetKey === lieKey(state));
  function lieCue(state, scene, family, rank, prefix = '') {
    const panel = lieEditor(state);
    if (!panel) return cue($('[aria-label="Edit Lie type"]', scene.input(state)?.node), prefix + 'Press Edit next to Lie type.');
    return lieType(state).family === family && lieType(state).rank !== rank ? cue(panel.rank, 'Set Rank to ' + rank + '.')
      : cue(panel.family, 'Choose type ' + family + '.');
  }
  const typeB = {
    ...picture, protect: display, showDoneOffscreen: true, place: 'Lie type',
    done: state => lieType(state)?.family === 'B' && lieType(state).rank === 2,
    target(state) {
      if (!lieEditor(state) && typeB.done(state)) return cue(verma.canvas(state), typeB.doneText(state));
      return lieCue(state, verma, 'B', 2, 'Chambers depend on 𝔤. ');
    },
    workArea: state => [lieEditor(state)?.family, lieEditor(state)?.rank, ...(typeB.done(state)
      ? [...display(state), verma.control('#tropical-projection-note')(state)] : [])].filter(Boolean),
    unmasked: state => typeB.done(state) ? typeB.workArea(state) : [...verma.result(state), ...typeB.workArea(state)],
    doneSpotlight: state => typeB.target(state).element,
    doneText: pictureConclusion('Type B2: four mirrors, eight chambers. ✨'),
    waitingHint: state => lieEditor(state) ? 'Choose B with Rank 2.' : 'Press Edit first.',
    perform: state => state.api.update(state.assets.get(lieKey(state)), { data: { family: 'B', rank: 2 } })
  };
  function dots(state) {
    pressDots(state).click();
    setSceneRange(pointSize(state), 2);
  }
  function lieLesson(scene, kind, data, displayResult) {
    return {
      createKind: kind, resources: ['slice'], refresh: scene.refresh,
      result(state) {
        scene.create(state, data);
        state.api.openPanel(kind + '-input', scene.key(state), 'side');
        scene.open(state);
      },
      showResult(state) { scene.showWithInput(state); displayResult(state); },
      readResult: state => ({ output: scene.canvas(state), above: true }),
      prepareWalkthrough(state, picture = scene.visible(state)) {
        const lie = lieType(state);
        if (!picture || !shown(scene.input(state)?.controls) || lie?.family !== 'A' || lie.rank !== 2)
          return 'This lesson needs the original example.';
      }
    };
  }
  const character = lieLesson(verma, 'character', initialCharacter, dots);
  const irreducible = {
    ...character, id: 'irreducible', title: 'Irreducible representations',
    blurb: 'The irreducible representation V(1, 2) of type A2, with highest weight ω₁ + 2ω₂: its weights and their dimensions.',
    resultTitle: 'V(1, 2): highest weight ω₁ + 2ω₂, dimension 15. ✨', finishedTitle: 'Now you can read any irreducible representation of A2. ✨',
    resultInstruction: 'Click another weight to see its representation.',
    steps: [
      verma.createStep,
      { ...verma.openStep, protect: verma.result, clearOnPhone: true, place: 'χ in Assets', doneText: 'Each dot is a weight (a, b) = aω₁ + bω₂. Press Next.' },
      verma.singleStep('picture'), pickWeight,
      vermaSlider(pressDots, pictureConclusion('Bigger dots, larger dimensions. ✨'))
    ],
    walkthroughSteps: [
      { ...anotherWeight, doneText: 'V(a, b) has highest weight aω₁ + bω₂, for any a, b ≥ 0. Press Next.' },
      vermaSlider(pressNumbers, pictureConclusion('Each number is the dimension of that weight space. ✨'))
    ]
  };
  const mirrors = {
    ...character, id: 'mirrors', title: 'Mirror symmetry', parent: irreducible.id,
    resultTitle: 'Three mirrors, six chambers. ✨', resultInstruction: 'Mirrored weights have the same dimension.',
    steps: [
      vermaSlider(tickW, pictureConclusion('Each wall is a mirror: the dimensions match. Press Next.')),
      anotherWeight, typeB
    ],
    showResult(state) {
      character.showResult(state);
      tickW(state).click();
    },
    walkthroughSteps: [anotherWeight, typeB]
  };
  const vermaTutorial = {
    ...character, id: 'verma', title: 'Verma modules', parent: irreducible.id,
    resultTitle: 'Six Verma modules make a hexagon. ✨', resultInstruction: 'Untick a term to see what it does. Weights:\u00a0w(λ+ρ)\u00a0−\u00a0ρ.\u00a0Signs:\u00a0det\u00a0w.',
    steps: [
      tickStep(6, 'How is it built? Press M.', 'The same χ, written in six Verma modules. Press Next.', true), rebuild[0],
      vermaSlider(bound, 'More weights, but they stop at the frame. Press Next.'),
      vermaSlider(range, 'Point bound: how far we compute. Range: how much we show. Press Next.'),
      zoomOut, ...rebuild.slice(1),
      vermaSlider(shift, pictureConclusion('One start in each chamber. Each wall you cross changes the sign. ✨'))
    ],
    showResult(state) {
      mirrors.showResult(state);
      $('button[aria-label="Write in Verma modules M"]', modify(state)).click();
      for (const slider of [bound(state), range(state)]) setSceneRange(slider, slider.max);
      if (phone()) setSceneRange(verma.zoom(state), 0.8);
      shift(state).click();
    },
    walkthroughSteps: rebuild
  };
  const diagram = state => state.assets.get(verma.record(state)?.data.diagrams?.[0])
    || [...state.assets.values()].find(a => a.kind === 'young' && a.type === 'partition');
  const drawing = state => diagram(state) && diagramControl(youngView(state, state.api.assetKey(diagram(state))));
  const fits = state => state.api.panelsFit('geometry-view', 'young-view');
  const makeDiagram = created => createObjectCue('young', 'Young', 'Young', 'a Young diagram', true, created);
  const nameOf = asset => asset?.plainName || asset?.name || 'λ';
  const counting = verma.control('[data-layer-control="count"]');
  const v = a => 'V(' + a + ', 0)', zeroPair = 'V(0, 0) ⊗ V(0, 0)';
  const isV = (node, a) => node?.op === 'V' && String(node.weight) === a + ',0';
  function productStep(n, doneText, schur = false) {
    const why = n === 'why' || n === 'off', draw = schur && n >= 3, a = schur ? 2 : 0;
    const area = state => [...(draw || schur && why ? [drawing(state)] : []), ...(why ? [...verma.result(state), verma.summary(state), verma.menu(state)] : display(state))];
    function needed(state) {
      const field = formula(state), asset = schur && diagram(state);
      if (why) {
        if (!verma.visible(state)) return cue(canvasTab(verma.view(state).id), 'Select the χ tab to continue.');
        const box = counting(state), on = box?.checked;
        if (n === 'off' ? !on : verma.view(state).propertyRenderer.editor.objectIO('asked', { id: verma.key(state) })) return;
        if (n !== 'off' && on) return cue(verma.canvas(state), 'Now ' + activate().toLowerCase() + ' a dot.');
        return shown(box) ? { ...cue(box, n === 'off' ? 'Untick Count. Then clicks change χ again.' : 'Tick Count.'), place: 'Count' }
          : cue(verma.summary(state), (n === 'off' ? '' : 'Where do dimensions come from? ') + 'Open Display options.');
      }
      if (schur && !asset) return makeDiagram(false);
      const root = window.MathWorkspaceSlicing.parseCharacter(field.value, lieType(state), [...state.assets.values()]);
      const factors = root.op === '⊗' && root.args.length === 2 ? root.args : [];
      const singles = factors.length && factors.every(t => t.op === 'V');
      const write = text => cue(field, 'Write ' + text + ' in the highlighted box.');
      const press = label => {
        const button = $('button[aria-label="' + label + '"]', termBlock(state));
        return shown(button) ? cue(button, 'Press ' + label + '.') : cue(field, activate() + ' the highlighted box to edit χ.');
      };
      if (!schur && state.reached && (n === 1 || singles)) return;
      if (!schur && n >= 3) {
        if (!singles) return write(zeroPair);
        const trivial = factors.filter(t => isV(t, 0));
        if (trivial.length < 5 - n) return;
        return document.activeElement === field && trivial.some(t => field.selectionStart >= t.start && field.selectionEnd <= t.end)
          ? cue(verma.canvas(state), 'Now ' + activate().toLowerCase() + ' any other weight.')
          : cue(field, `${activate()} ${n === 3 ? 'either' : 'the other'} V(0, 0) in the highlighted box.`);
      }
      if (!schur && n === 2 && singles) return factors.every(t => isV(t, 0)) ? undefined : write(zeroPair);
      if (!schur && n === 2 && /[⊗*]\s*$/.test(field.value))
        return weightCue(state, [0, 0], activate() + ' the dashed circle, (0, 0), again.');
      if (!(schur && root.op === 'S_λ' && root.args[0].op === 'V')) {
        if (!root.op) return cue(field, 'Finish typing, or write ' + v(a) + '.');
        if (root.expression && root.op !== 'V') return root.weight ? write(v(a)) : oneTermCue(state);
        if (!isV(root, a)) return verma.visible(state) ? weightCue(state, [a, 0], activate() + ' the dashed circle, (' + a + ', 0).')
          : cue(canvasTab(verma.view(state).id), 'Select the χ tab to continue.');
        if (n > 1) return press(schur ? 'S_λ' : '⊗');
      }
      if (!draw) return;
      const key = state.api.assetKey(asset), panel = youngView(state, key), canvas = diagramControl(panel), name = nameOf(asset);
      if (!panel) return openDiagramCue(state, key, name);
      if (!shown(canvas)) return panelCue(panel, canvas, '', name);
      if (fits(state) && !verma.visible(state)) {
        if (singleView().getAttribute('aria-pressed') !== 'true') return cue(singleView(), 'Press Split view.');
        const left = canvasTab(panel.id).dataset.shownIn !== 'primary';
        const pane = $(left ? '#workspace-canvas-pane-primary' : '#workspace-canvas-pane-secondary');
        const text = 'Drag the χ tab onto the ' + (left ? 'left' : 'right') + ' pane.';
        return { ...cue(canvasTab(verma.view(state).id), text), dropPane: pane, focusPane: pane, areaHint: text };
      }
      const shape = String(asset.data.rows);
      if (n === 3 || state.reached) return;
      if (n === 5) return ['', '1', '2', '1,1'].includes(shape) ? cue(canvas, 'Now add one more box to ' + name + '.') : undefined;
      state.shapes.add(shape);
      const seen = state.shapes.has('2');
      if (seen && shape === '1,1') return;
      return cue(canvas, { 1: seen ? 'Now click the box below the first.'
        : 'λ = (1): χ is V(' + root.args[0].weight.join(', ') + ') itself. Click the box to its right.',
        2: 'λ = (2): χ is the symmetric square. Click the right box again to remove it.',
        '1,1': 'λ = (1, 1): χ is the exterior square. Click the lower box again to remove it.'
      }[shape] || activate() + ' the first box of ' + name + '.');
    }
    return {
      ...withTerms, why, workArea: area,
      unmasked: area, protect: area, escapeTarget: formula, showDoneOffscreen: true,
      enter(state, restored) { state.reached = restored; state.shapes = new Set(); },
      done: state => !needed(state) && (state.reached = true),
      doneText,
      target(state) {
        const next = needed(state);
        if (!next) return draw ? cue(drawing(state)) : { element: verma.canvas(state), outline: [] };
        return { place: modify(state)?.contains(next.element) ? 'χ · Modify' : next.element === drawing(state) ? nameOf(diagram(state)) : '', ...next };
      },
      waitingHint: state => needed(state)?.text,
      perform(state) {
        const asset = verma.record(state);
        const expression = schur ? 'S_{0}(V(2, 0))'
          : [null, v(0), zeroPair, v(0) + ' ⊗ ' + v(1), v(1) + ' ⊗ ' + v(1)][n];
        const d = schur && (diagram(state) || state.api.create('young', '', { rows: [] }));
        state.api.update(asset, { data: { ...asset.data, ...initialCharacter, expression, diagrams: d ? [state.api.assetKey(d)] : [] } });
        if (draw) {
          if (n > 3) state.api.update(d, { data: { rows: n === 4 ? [1, 1] : [2, 1] } });
          const panel = state.api.openPanel('young-view', state.api.assetKey(d), 'main');
          if (fits(state)) state.api.showSplit(verma.view(state), panel);
          if (n === 4) state.shapes.add('2');
        }
      }
    };
  }
  const tensorProducts = {
    ...character, parent: irreducible.id, id: 'tensor-products', title: 'Tensor products', resultTitle: 'V(0, 0) ⊗ V(0, 0). Change either side. ✨',
    resultInstruction: 'Click a V(0, 0) in χ · Modify, then a weight in the picture.',
    steps: [
      productStep(1, 'V(0, 0) has dimension 1. Press Next.'),
      productStep(2, 'V(0, 0) ⊗ V(0, 0): still dimension 1. Press Next.'),
      productStep(3, 'Multiplying by V(0, 0) changes nothing. Press Next.'),
      productStep(4, 'Change either side, and χ follows. ✨'),
      productStep('why', 'Each path adds a weight of the left and one of the right. Count the paths for the dimension.'),
      productStep('off', 'Clicks change χ again. ✨')
    ],
    get walkthroughSteps() { return this.steps.slice(2); },
    showResult(state) { character.showResult(state); this.steps[1].perform(state); }
  };
  const plethysm = {
    ...character, parent: irreducible.id, id: 'plethysm', title: 'Plethysm', createKind: 'young', resources: ['slice', 'young'],
    resultTitle: 'λ = (1): χ is V(2, 0) itself. ✨', resultInstruction: 'Click boxes of λ and watch χ change.',
    steps: [
      { ...diagramSteps(parts[0])[0], when: state => !diagram(state), done: state => !!diagram(state),
        target: state => makeDiagram(!!diagram(state)), doneText: 'λ is an empty Young diagram. Press Next.' },
      productStep(2, state => diagram(state)?.data.rows.length ? 'Now χ follows ' + nameOf(diagram(state)) + '. Press Next.'
        : 'An empty ' + nameOf(diagram(state)) + ' gives one dot. Press Next.', true),
      productStep(3, state => nameOf(diagram(state)) + (fits(state)
        ? ' and χ, side by side. Press Next.' : ' is open. Terms below show χ. Press Next.'), true),
      productStep(4, 'λ = (1, 1): χ is the exterior square. Press Next.', true),
      productStep(5, 'Every shape of λ gives its own χ. ✨', true),
      ...['Each filling of λ at the bottom adds up to this dot. Count them for the dimension.',
        state => 'The letters are the weights of V(' + chi(state).tree.args[0].weight.join(', ') + '), in an order we chose.',
        'Rows may repeat a letter but never go back. Columns must go up.'
      ].map(text => productStep('why', text, true)), productStep('off', 'Clicks change χ again. ✨', true)
    ],
    get walkthroughSteps() { return this.steps.slice(3); },
    prepareWalkthrough: state => character.prepareWalkthrough(state, verma.visible(state) || !fits(state) && shown(drawing(state))),
    result(state) { character.result(state); state.api.create('young', '', { rows: [1] }); },
    showResult(state) { character.showResult(state); this.steps[2].perform(state); },
    readResult: () => ({ output: canvasPanes(), above: true })
  };

  const geometry = state => weyl.view(state).propertyRenderer.editor.objectIO('geometry');
  const chamberAt = (state, word) => geometry(state).chambers.find(c => c.objectId === weyl.key(state) && String(c.word) === word);
  function chamberPoints(state, word) {
    const canvas = weyl.canvas(state), r = canvas.getBoundingClientRect();
    return (chamberAt(state, word)?.polygon || []).map(([x, y]) =>
      [r.left + x * r.width / canvas.width, r.top + y * r.height / canvas.height]);
  }
  function clickChamber(state, word) {
    const points = chamberPoints(state, word), mean = i => points.reduce((sum, p) => sum + p[i], 0) / points.length;
    if (!points.length) throw new Error('Chamber not visible: ' + word);
    weyl.canvas(state).dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: mean(0), clientY: mean(1) }));
  }
  const tickWeyl = state => weyl.control(`[data-scene-asset="${weyl.key(state)}"]:not([data-layer-control="visibleProjection"])`)(state);
  const inRow = (state, selector) => tickWeyl(state)?.closest('.workspace-scene-choice-row')?.querySelector(selector);
  const labels = state => inRow(state, 'select');
  const density = (state, value) => inRow(state, `[data-choice="weylLabelDensity"][value="${value}"]`);
  function setLabels(state, mode, amount) {
    const select = labels(state);
    select.value = mode;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    if (amount) density(state, amount).click();
  }
  const specialWord = '1,2,3,2,1';
  function chamberStep(mode, amount, doneText, pick) {
    const last = pick === 'the highlighted chamber', another = pick === 'another chamber';
    const editors = state => last ? [weyl.input(state)?.controls, lieEditor(state)?.controls] : [];
    function needed(state) {
      const canvas = weyl.canvas(state), clicked = geometry(state).chamber;
      const option = (element, text) => shown(weyl.menu(state)) && shown(element) ? cue(element, text)
        : cue(weyl.summary(state), 'Open Display options.');
      if (!tickWeyl(state)?.checked) return option(tickWeyl(state), 'Tick W to bring it back.');
      if (labels(state)?.value !== mode) return option(labels(state), 'Set Labels to ' + (mode === 'kl' ? 'KL' : mode) + '.');
      if (amount && density(state, amount)?.ariaPressed !== 'true')
        return option(density(state, amount), amount === 'all' ? 'Press All.' : 'Press On click.');
      if (!pick) return;
      const text = activate() + ' ' + pick + '.';
      if (last) {
        if (lieType(state)?.family !== 'A' || lieType(state).rank !== 3) return lieCue(state, weyl, 'A', 3);
        if (clicked?.objectId === weyl.key(state) && String(clicked.word) === specialWord) return;
        if (!chamberAt(state, specialWord)) return Number(weyl.depth(state)?.value) ? cue(weyl.depth(state), 'Drag Move slice back to the middle.')
          : cue(canvas, 'Turn the slice to find the highlighted chamber.');
        const points = () => chamberPoints(state, specialWord);
        return { ...cue(canvas, text), outline: [{ points, ...pictureRing(canvas, () => {
          const [xs, ys] = [0, 1].map(i => points().map(p => p[i]));
          return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
        }) }] };
      }
      // A click makes a fresh target even if the user picks the same word again.
      if (clicked?.objectId !== weyl.key(state) || clicked === state.startChamber
        || another && clicked.chamberKey === state.startChamber?.chamberKey) return cue(canvas, text);
    }
    return weyl.options({
      backTo: pick ? 'start' : 'done', showDoneOffscreen: true,
      protect: state => [...weyl.result(state), labelOf(weyl.depth(state)), weyl.summary(state), weyl.menu(state), ...editors(state)],
      enter(state) { state.startChamber = geometry(state).chamber; state.chamberCue = null; },
      done: state => !needed(state), doneText: pictureConclusion(doneText, weyl),
      target(state) {
        const next = needed(state);
        if (next) return state.chamberCue = next;
        return !last && shown(state.chamberCue?.element) ? state.chamberCue : { element: weyl.canvas(state), outline: [] };
      },
      waitingHint: state => needed(state)?.text || 'Press Collect to bring W back.',
      perform(state) {
        if (!tickWeyl(state).checked) tickWeyl(state).click();
        setLabels(state, mode, amount);
        if (last) state.api.update(state.assets.get(lieKey(state)), { data: { family: 'A', rank: 3 } });
        if (pick) clickChamber(state, last ? specialWord : another && !state.startChamber?.length ? '1' : '');
      }
    }, editors);
  }
  const chambers = {
    ...lieLesson(weyl, 'weyl', {}, state => setLabels(state, 'word', 'all')), id: 'weyl-chambers', title: 'Weyl chambers',
    blurb: 'Each Weyl chamber of type A2 is an element of the Weyl group. Read the labels as words and as permutations.',
    resultTitle: 'Six chambers, six elements of the Weyl group. ✨', finishedTitle: 'Now you can name every chamber. ✨',
    resultInstruction: 'Open Display options to change the labels.',
    steps: [
      { ...weyl.createStep, doneText: 'W holds the Weyl chambers of type A2. Press Next.' },
      { ...weyl.openStep, protect: weyl.result, clearOnPhone: true, place: 'W in Assets', doneText: 'Three mirrors cut the plane into six chambers. Press Next.' },
      chamberStep('word', 'active', state => {
        const word = geometry(state).chamber?.word.map(i => 's' + '₀₁₂₃₄₅₆₇₈'[i]).join('');
        return 'This chamber is ' + (word ? word + ', an element' : 'e, the identity') + ' of the Weyl group. Press Next.';
      }, 'a chamber'),
      chamberStep('word', 'all', 'We chose which chamber is e. s₁ and s₂ are the mirrors next to it. Press Next.'),
      chamberStep('permutation', 'all', '(2 3 1) sends 1 to 2, 2 to 3, 3 to 1. So (1 2 3) is e. ✨')
    ],
    get walkthroughSteps() { return this.steps.slice(2); }
  };
  const kl = {
    ...chambers, id: 'kl-polynomials', title: 'KL polynomials', parent: chambers.id,
    resultTitle: 'x = s₁s₂s₁: every chamber shows a power of v. ✨', resultInstruction: 'Click another chamber to change x.',
    steps: [
      chamberStep('length', 'all', 'The length ℓ(w) counts the walls between chamber w and e. Press Next.'),
      chamberStep('kl', null, 'Each chamber w shows its coefficient in the KL basis element of x. Press Next.', 'a chamber x'),
      chamberStep('kl', null, 'In A2, chamber w shows v^{ℓ(x)−ℓ(w)}, or 0 if w is not below x. Press Next.', 'another chamber'),
      chamberStep('kl', null, 'Two terms: v⁵ + v³. That never happens in A2. ✨', 'the highlighted chamber')
    ],
    get walkthroughSteps() { return this.steps.slice(2); },
    showResult(state) { weyl.showWithInput(state); setLabels(state, 'kl'); clickChamber(state, '1,2,1'); }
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
  }, ciTutorial, cubeTutorial, tropicalTutorial, irreducible, mirrors, vermaTutorial, tensorProducts, plethysm, chambers, kl];

  const findTutorial = id => tutorials.find(entry => entry.id === id);
  const tutorialURL = (id, mode) => `math_workspace.html?${new URLSearchParams({ tutorial: id, mode })}`;

  function element(tag, text, className = '') {
    return Object.assign(document.createElement(tag), { textContent: text, className });
  }

  function splitTutorialMath(text) {
    const partition = String.raw`\(-?\d+(?:, *-?\d+)*\)`;
    const formulas = new RegExp(String.raw`(?:s[₁-₈])+|v[²³⁴⁵](?: \+ v[²³⁴⁵])?|v\^\{[^}]+\}|ℓ\(w\)|\b[evwx]\b(?![₀-₉])|S_λ|χ|[MV](?:\(λ\)|${partition})|λ *⊗ *μ|[λμ](?: *= *${partition})?|${partition}|h\^\{2,1\}(?: *= *\d+)?|V?\(a, b\)|a, b ≥ 0|[ab\d]*ω[₁₂](?: \+ [ab\d]*ω[₁₂])?|ℙ⁵|\bP\b`, 'g');
    const segments = [];
    let start = 0;
    for (const match of text.matchAll(formulas)) {
      if (match.index > start) segments.push({ text: text.slice(start, match.index) });
      const plain = match[0];
      const tex = plain.replace(/s([₁-₈])/g, (_, i) => 's_' + '₀₁₂₃₄₅₆₇₈'.indexOf(i))
        .replace(/v([²³⁴⁵])/g, (_, i) => 'v^' + '⁰¹²³⁴⁵'.indexOf(i))
        .replaceAll('ℓ', '\\ell ').replaceAll('−', '-').replaceAll('χ', '\\chi').replaceAll('λ', '\\lambda').replaceAll('μ', '\\mu')
        .replaceAll('⊗', '\\otimes').replaceAll('ω₁', '\\omega_1').replaceAll('ω₂', '\\omega_2').replaceAll('≥', '\\ge').replaceAll('ℙ⁵', '\\mathbb{P}^{5}');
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
      const card = element('article'), body = element('div'), actions = element('div', '', 'workspace-tutorial-actions');
      if (tutorial.parent) {
        const heading = element('h3');
        heading.append(element('span', 'Postscript: '), tutorial.title);
        body.append(heading);
      } else {
        const title = element('h2'), blurb = element('p');
        textNodes.push([title, tutorial.title], [blurb, tutorial.blurb]);
        body.append(title, blurb);
      }
      actions.append(
        link(copy.result, tutorialURL(tutorial.id, 'result'), tutorial.parent ? 'btn btn-ghost' : 'btn'),
        link(copy.guide, tutorialURL(tutorial.id, 'guide'))
      );
      card.append(body, actions);
      catalog.append(card);
    }
    const renderCatalog = () => textNodes.forEach(([node, text]) => writeTutorialText(node, text));
    renderCatalog();
    window.addEventListener('workspace-mathjax-ready', renderCatalog, { once: true });
  }
  window.MathWorkspaceTutorialCatalog = { copy, tutorials, findTutorial, element, splitTutorialMath, writeTutorialText };
})();
