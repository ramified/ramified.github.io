(function (root) {
  'use strict';
  const sheafModel = root.MathWorkspaceSheafModel || (typeof require === 'function' ? require('./math_workspace_sheaf_model.js') : null);
  const rings = root.MathWorkspaceRings || (typeof require === 'function' ? require('./math_workspace_rings.js') : null);
  const diagnostics = root.MathWorkspaceDiagnostics || (typeof require === 'function' ? require('./math_workspace_diagnostics.js') : null);
  const panelRegistry = root.MathWorkspacePanelInstances || (typeof require === 'function' ? require('./math_workspace_panel_registry.js') : null);
  const slicing = root.MathWorkspaceSlicing || (typeof require === 'function' ? require('./math_workspace_slicing.js') : null);
  const places = root.MathWorkspacePlaces || (typeof require === 'function' ? require('./math_workspace_places.js') : null);
  const mosaic = root.MathWorkspaceMosaic || (typeof require === 'function' ? require('./math_workspace_mosaic.js') : null);
  const meromorphic = root.MathWorkspaceMeromorphic || (typeof require === 'function' ? require('./math_workspace_meromorphic.js') : null);
  const topology = root.MathWorkspaceTopology || (typeof require === 'function' ? require('./math_workspace_topology.js') : null);
  const structures = root.MathWorkspaceStructures || (typeof require === 'function' ? require('./math_workspace_structures.js') : null);
  const keyOf = ref => ref ? `${ref.kind}:${ref.id}` : '';
  const types = ['A', 'B', 'C', 'D', 'E6', 'E7', 'E8', 'F4', 'G2'];
  const numbers = root.MathWorkspaceNumbers || (typeof require === 'function' ? require('./math_workspace_numbers.js') : null);
  const inputKinds = ['number', 'young', 'lie', 'field', 'place', 'matrix', 'category', 'functor', 'dynkin', 'strands', ...slicing.kinds, ...mosaic.kinds, ...topology.kinds, ...structures.kinds];
  const kindLabels = { ...topology.labels, ...structures.labels, ...slicing.labels, variety: 'Variety', sheaf:'Sheaf', map:'Map', number:'Number', young: 'Young diagram', lie: 'Lie type', field: 'Ring', place:'Place', matrix: 'Matrix', category: 'Category', functor: 'Functor', dynkin: 'Marked Dynkin diagram', strands: 'Strands' };
  inputKinds.push(...meromorphic.kinds);
  Object.assign(kindLabels,meromorphic.labels);
  const { coefficientTypes, fieldLabel } = rings;
  // Compact notation for reference menus ("R = ℂ"), so ring choices fit the sidebar's inline selects.
  const ringSymbols = { complex: 'ℂ', real: 'ℝ', rational: 'ℚ', integer: 'ℤ' };
  function ringNotation(data) { return ringSymbols[data?.dataType] || fieldLabel(data || {}); }
  const branchingRules = [
    ['diag-gl', 'GL(n) × GL(n) → GL(n)'], ['diag-o', 'O(n) × O(n) → O(n)'], ['diag-sp', 'Sp(2n) × Sp(2n) → Sp(2n)'],
    ['sum-gl', 'GL(n+m) → GL(n) × GL(m)'], ['sum-o', 'O(n+m) → O(n) × O(m)'], ['sum-sp', 'Sp(2n+2m) → Sp(2n) × Sp(2m)'],
    ['pol-o-gl', 'O(2n) → GL(n)'], ['pol-sp-gl', 'Sp(2n) → GL(n)'],
    ['gl-o', 'GL(n) → O(n)'], ['gl-sp', 'GL(2n) → Sp(2n)'],
    ['gl-o-gl', 'GL(2n) → O(2n) → GL(n)'], ['gl-sp-gl', 'GL(2n) → Sp(2n) → GL(n)']
  ];
  function normalize(kind, type, source = {}) {
    if(meromorphic.kinds.includes(kind))return meromorphic.normalize(kind,source);
    if(topology.kinds.includes(kind))return topology.normalize(kind,source);
    if(structures.kinds.includes(kind))return structures.normalize(kind,source);
    if(mosaic.kinds.includes(kind))return mosaic.normalize(kind,source);
    if (slicing.kinds.includes(kind) || kind === 'variety' && type === 'toric') return slicing.normalize(kind,type,source);
    if (kind === 'number') return numbers.normalize(source);
    if (kind === 'field') {
      if(source.dataType==='finite-extension'){
        const base=normalize('field','field',{...source,dataType:'finite-field'}),degree=Number(source.finiteFieldDegree??2);
        if(!Number.isSafeInteger(degree)||degree<1||degree>64)throw new Error('Choose a finite-field degree from 1 to 64.');
        return {...base,dataType:'finite-extension',finiteFieldDegree:degree};
      }
      if(source.dataType==='function-field'){
        const base=normalize('field','field',{...source,dataType:'rational-function'}),variables=base.rationalFunctionVariables.map(v=>v.trim()),generator=String(source.functionFieldGenerator??'u').trim();
        if(variables.some(v=>! /^[A-Za-z][A-Za-z0-9_]*$/.test(v))||new Set(variables).size!==variables.length||! /^[A-Za-z][A-Za-z0-9_]*$/.test(generator)||variables.includes(generator))throw new Error('Use distinct variable names and a separate algebraic generator.');
        return {...base,dataType:'function-field',rationalFunctionVariables:variables,constantField:String(source.constantField??''),functionFieldGenerator:generator,functionFieldPolynomial:String(source.functionFieldPolynomial??'').trim()};
      }
      const { dataType, finiteFieldPrime, rationalFunctionVariables, numberFieldSymbol, numberFieldPolynomial } = normalize('matrix','matrix',source);
      return { dataType, finiteFieldPrime, rationalFunctionVariables, numberFieldSymbol, numberFieldPolynomial };
    }
    if (kind === 'dynkin') {
      const vertices = source.vertices ?? [1];
      if (!Array.isArray(vertices) || !vertices.length || vertices.some(v => !Number.isSafeInteger(v) || v < 1)) throw new Error('Choose one or more positive integer vertex numbers.');
      let quiver = null;
      if (source.quiver != null) {
        if (typeof source.quiver !== 'object' || Array.isArray(source.quiver)) throw new Error('Quiver directions must be an edge map.');
        quiver = {};
        for (const [edge, direction] of Object.entries(source.quiver)) {
          if (!/^\d+-\d+$/.test(edge) || ![-1, 1].includes(direction)) throw new Error('Each quiver edge needs direction 1 or -1.');
          const [i, j] = edge.split('-').map(Number);
          if (!Number.isSafeInteger(i) || !Number.isSafeInteger(j) || i >= j) throw new Error('Invalid quiver edge.');
          quiver[edge] = direction;
        }
      }
      return { lie: String(source.lie || ''), vertices: [...new Set(vertices)].sort((a, b) => a - b), quiver };
    }
    if (kind === 'strands') {
      const generators = source.generators ?? [];
      if (!Array.isArray(generators)) throw new Error('Supply an ordered generator list.');
      return { lie: String(source.lie || ''), generators: generators.map(record => {
        if (!record || !['coxeter','braid','kl','tl'].includes(record.family) || !Number.isSafeInteger(record.index) || record.index < 0) throw new Error('Invalid typed generator.');
        if (record.family === 'braid' && ![1, -1].includes(record.sign)) throw new Error('Braid generators need sign 1 or -1.');
        return { family: record.family, index: record.index, ...(record.family === 'braid' ? { sign: record.sign } : {}) };
      }) };
    }
    if (kind === 'matrix') {
      const rows = Number(source.rows ?? source.entries?.length ?? 5), cols = Number(source.cols ?? source.entries?.[0]?.length ?? 5);
      if (![rows, cols].every(n => Number.isInteger(n) && n >= 1 && n <= 8)) throw new Error('Matrix dimensions must be integers from 1 to 8.');
      const dataType = source.dataType || 'complex';
      if (!['complex','real','rational','integer','finite-field','rational-function','number-field'].includes(dataType)) throw new Error('Unsupported matrix coefficient type.');
      const entries = source.entries || Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => r === c ? '1' : '0'));
      if (entries.length !== rows || entries.some(row => !Array.isArray(row) || row.length !== cols)) throw new Error('Matrix entries must match its dimensions.');
      const finiteFieldPrime = Number(source.finiteFieldPrime ?? 7);
      if (!Number.isSafeInteger(finiteFieldPrime) || finiteFieldPrime < 2 || finiteFieldPrime > 999983 || Array.from({length: Math.floor(Math.sqrt(finiteFieldPrime)) - 1}, (_, i) => i + 2).some(n => finiteFieldPrime % n === 0)) throw new Error('Choose a prime from 2 to 999983.');
      const rationalFunctionVariables = source.rationalFunctionVariables || ['t'];
      if (!Array.isArray(rationalFunctionVariables) || !rationalFunctionVariables.length || rationalFunctionVariables.some(value => typeof value !== 'string' || !value.trim())) throw new Error('Supply a nonempty list of rational function variables.');
      let construction;
      if (source.construction) {
        if (!['simple-roots','fundamental-weights'].includes(source.construction.basis)) throw new Error('Choose a supported Lie basis.');
        construction = { lie: String(source.construction.lie || ''), basis: source.construction.basis };
      }
      return { rows, cols, entries: entries.map(row => row.map(String)), dataType, finiteFieldPrime, rationalFunctionVariables: rationalFunctionVariables.slice(), numberFieldSymbol: String(source.numberFieldSymbol || 'a'), numberFieldPolynomial: String(source.numberFieldPolynomial || 'a^2 - 2'), ...(source.field ? { field: String(source.field) } : {}), ...(construction ? { construction } : {}) };
    }
    if (kind === 'category') return { objectSymbol: String(source.objectSymbol || 'X').trim(), objectCondition: String(source.objectCondition || '').trim(), morphismElement: String(source.morphismElement || 'f:{source}\\to {target}').trim(), morphismCondition: String(source.morphismCondition || '').trim(), opposite: !!source.opposite };
    if (kind === 'functor') {
      if (source.variance && !['covariant','contravariant'].includes(source.variance)) throw new Error('Unsupported functor variance.');
      return { domain: String(source.domain || ''), codomain: String(source.codomain || ''), variance: source.variance || 'covariant' };
    }
    if (kind === 'young') {
      const raw = String(source.partition ?? (source.rows || []).join(', ')).trim().replace(/^\((.*)\)$/, '$1').trim();
      if (raw && !/^[+-]?\d+(?:(?:\s*,\s*|\s+)[+-]?\d+)*$/.test(raw)) throw new Error('Enter a complete list of integer rows, for example 4, 2, 1.');
      const rows = raw ? raw.split(/[,\s]+/).map(Number) : [];
      if (rows.length > 15 || rows.some(value => !Number.isSafeInteger(value) || Math.abs(value) > 25)) throw new Error('The editor supports at most 15 rows and 25 columns.');
      if (type !== 'generalized') {
        if (rows.some((value, index) => value < 0 || (index && value > rows[index - 1]))) throw new Error('Partition rows must be nonnegative and non-increasing.');
        while (rows.at(-1) === 0) rows.pop();
      }
      return { rows, partition: rows.join(', ') };
    }
    if (kind === 'lie') {
      const family = source.family || 'A', exceptional = { E6: 6, E7: 7, E8: 8, F4: 4, G2: 2 };
      if (!types.includes(family)) throw new Error('Choose a supported Lie type.');
      // A0 is the empty root system used by the existing one-strand identity.
      const rank = exceptional[family] || Number(source.rank ?? 3), min = { A: 0, B: 1, C: 1, D: 2 }[family] ?? 1;
      if (!Number.isSafeInteger(rank) || rank < min || rank >= Number.MAX_SAFE_INTEGER) throw new Error(`Rank for ${family} must be an integer at least ${min}.`);
      return { family, rank };
    }
    return source;
  }
  function strandContext(lie) {
    if (!lie || !['A','B','C','D'].includes(lie.family)) throw new Error('Strands requires a Lie type in A–D.');
    return { groupType: lie.family === 'A' ? 'symmetric' : lie.family, strandCount: lie.rank + (lie.family === 'A' ? 1 : 0) };
  }
  function dynkinEdges(lie) {
    const { family, rank } = lie;
    const chainLength = family === 'D' || family.startsWith('E') ? rank - 1 : rank;
    const edges = Array.from({ length: Math.max(0, chainLength - 1) }, (_, i) => i + '-' + (i + 1));
    if (family === 'D' && rank >= 3) edges.push((rank - 3) + '-' + (rank - 1));
    if (family.startsWith('E')) edges.push('2-' + (rank - 1));
    return edges;
  }
  // After a change of the Lie type: drop vertices it does not have and start with the default directions.
  function fitDynkin(data, lie) {
    const vertices = data.vertices.filter(v => v <= lie.rank), edges = dynkinEdges(lie);
    const directed = data.quiver && ['A','D','E6','E7','E8'].includes(lie.family);
    const keep = directed && Object.keys(data.quiver).length === edges.length && edges.every(edge => data.quiver[edge]);
    return { ...data, vertices: vertices.length ? vertices : [1],
      quiver: keep ? data.quiver : directed ? Object.fromEntries(edges.map(edge => [edge, 1])) : null };
  }
  function rootObjectIssues(asset, parent) {
    if (!parent || parent.kind !== 'lie') return ['Choose an existing Lie type asset.'];
    const data = asset.data, lie = parent.data, issues = [];
    if (asset.kind === 'strands') {
      if (!['A','B','C','D'].includes(lie.family)) return ['Strands requires a Lie type in A–D.'];
      const min = lie.family === 'A' ? 1 : 0, max = lie.family === 'A' ? lie.rank : lie.rank - 1;
      if (data.generators.some(record => record.index < min || record.index > max)) issues.push('The generator word contains indices outside this Lie type. Edit the word or its Lie reference; the word has been preserved.');
    } else if (asset.kind === 'dynkin') {
      if (data.vertices.some(v => v > lie.rank)) issues.push('The vertex set exceeds the Lie rank. Edit the vertices or Lie reference; the set has been preserved.');
      if (data.quiver != null) {
        if (!['A','D','E6','E7','E8'].includes(lie.family) && !(lie.rank === 1 && ['B','C'].includes(lie.family))) issues.push('Quiver directions require a simply laced diagram.');
        const edges = Object.keys(data.quiver), chainEnd = lie.family === 'D' || lie.family.startsWith('E') ? lie.rank - 2 : lie.rank - 1;
        const valid = edge => { const [i,j] = edge.split('-').map(Number); return j === i + 1 && j <= chainEnd || lie.family === 'D' && i === lie.rank - 3 && j === lie.rank - 1 || lie.family.startsWith('E') && i === 2 && j === lie.rank - 1; };
        if (edges.length !== (lie.family === 'D' && lie.rank === 2 ? 0 : Math.max(0, lie.rank - 1)) || edges.some(edge => !valid(edge))) issues.push('Stored quiver edges do not match the Lie diagram. Remove or replace the optional directions; they have been preserved.');
      }
    }
    return issues;
  }
  function lieEngineIssues(lie, engine) {
    if (engine === 'strand') {
      if (!['A','B','C','D'].includes(lie.family)) return ['Strands requires a Lie type in A–D.'];
      if (lie.family === 'D' && lie.rank < 2) return ['The Strands calculator supports D ranks starting at 2.'];
      // Bound the native palette allocation, not the mathematical asset.
      if (lie.rank > 1000) return ['This Strands view supports Lie ranks up to 1000. The asset is unchanged.'];
    } else if (['dynkin','young','double-young'].includes(engine)) {
      const min = lie.family === 'D' ? 2 : 1;
      if (lie.rank < min || lie.rank > 12) return ['This ' + engine + ' calculator supports this Lie rank from ' + min + ' to 12. The asset is unchanged.'];
    }
    return [];
  }
  function prepareRootImport(kind, value) {
    let data, lie;
    if (value.kind === kind) {
      if (value.type && value.type !== kind) throw new Error('Unsupported object subtype.');
      data = normalize(kind, kind, value.data);
      if (value.lieAsset) lie = normalize('lie', 'simple', value.lieAsset.data);
    } else if (kind === 'strands' && value.kind === 'strand-diagram-calculator') {
      if (!Number.isInteger(value.version) || value.version < 1 || value.version > 4) throw new Error('Unsupported Strands file version.');
      if (!['symmetric','B','C','D'].includes(value.groupType || 'symmetric')) throw new Error('Unsupported Strands group.');
      const family = value.groupType === 'symmetric' || !value.groupType ? 'A' : value.groupType;
      if (!Number.isSafeInteger(value.strandCount)) throw new Error('Invalid strand count.');
      lie = normalize('lie', 'simple', { family, rank: value.strandCount - (family === 'A' ? 1 : 0) });
      const generators = value.appliedGenerators ?? value.appliedSteps?.map(index => ({ family: 'coxeter', index }));
      if (!Array.isArray(generators)) throw new Error('The file needs a generator list.');
      data = normalize(kind, kind, { generators });
    } else if (kind === 'dynkin' && value.calculator === 'Dynkin diagram calculator') {
      if (value.version !== 1) throw new Error('Unsupported Dynkin file version.');
      lie = normalize('lie', 'simple', { family: value.typeKey || value.family, rank: value.rank });
      data = normalize(kind, kind, { vertices: value.selectedVertices || [value.selectedVertex], quiver: value.quiver?.enabled ? value.quiver.orientations : null });
    } else throw new Error('Imported data has a different object type.');
    if (lie) { const issues = rootObjectIssues({ kind, data }, { kind: 'lie', data: lie }); if (issues.length) throw new Error(issues.join(' ')); }
    return { data, lie };
  }
  const slot = (id, label, kind, extra = {}) => ({ id, label, kind, ...extra });
  function prepareCategoryGraph(value) {
    if (value?.kind !== 'category-calculator-prototype' || !Array.isArray(value.categories) || !Array.isArray(value.functors)) throw new Error('Choose a Category JSON preset containing categories and functors.');
    const ids = new Set();
    const categories = value.categories.map(item => {
      if (!item.id || ids.has(item.id)) throw new Error('Category IDs must be present and unique.');
      ids.add(item.id);
      return { sourceId: item.id, name: String(item.label || '\\mathcal{C}'), data: normalize('category', 'category', item), point: { x: Number(item.x), y: Number(item.y) } };
    });
    const functorIds = new Set();
    const functors = value.functors.map(item => {
      if (!item.id || functorIds.has(item.id) || !ids.has(item.domainId) || !ids.has(item.codomainId)) throw new Error('Every functor needs a unique ID and two existing category endpoints.');
      functorIds.add(item.id);
      return { sourceId: item.id, name: String(item.label || 'F'), data: normalize('functor', 'functor', { domain: item.domainId, codomain: item.codomainId, variance: item.variance }) };
    });
    return { categories, functors };
  }
  const a = () => slot('lambda', 'Young diagram λ', 'young');
  const b = () => slot('mu', 'Young diagram μ', 'young');
  const lie = options => slot('lie', 'Lie type', 'lie', options);
  const classicalLie = () => slot('lie', 'Lie type (A–D)', 'lie', { families: ['A','B','C','D'] });
  const dynkin = () => slot('dynkin', 'Marked Dynkin diagram', 'dynkin');
  const strands = () => slot('strands', 'Strands', 'strands');
  function powerRows(mode, degree) {
    if (!['symmetric','exterior'].includes(mode) || !Number.isInteger(degree) || degree < 0 || degree > 12) throw new Error('Power degree must be an integer from 0 to 12.');
    return degree === 0 ? [] : mode === 'symmetric' ? [degree] : Array(degree).fill(1);
  }
  const assetInputs = { variety: 'variety-input', sheaf: 'sheaf-object-input', map: 'map-input' };
  const definitions = [
    {id:'sheaf-input',label:'Input',engine:'complex',sheafInput:true,light:true,legacy:true,slots:[slot('asset','Modify object',null,{kinds:['variety','sheaf','map'],optional:true,emptyLabel:'Create / construct…'})]},
    ...Object.entries(assetInputs).map(([kind, id]) => ({ id, label: kindLabels[kind] + ' Input', input: kind, assetInput: true })),
    {id:'complex-diagrams',label:'Complexes & Filtrations',engine:'complex',assetView:true,readOnly:true,structureScene:true,light:true,slots:[]},
    ...structures.kinds.map(kind=>({id:kind+'-input',label:structures.labels[kind]+' Input',input:kind})),
    {id:'complex-view',label:'Complex Display',engine:'complex',assetView:true,readOnly:true,viewRole:'asset',light:true,structure:true,slots:[slot('asset','Complex','complex')]},
    {id:'field-extension-view',label:'Place Ramification',engine:'ramification',assetView:true,readOnly:true,viewRole:'asset',light:true,structure:true,slots:[slot('asset','Field extension','field-extension')]},
    {id:'complex-operations',label:'Complex Operations',engine:'complex',structure:true,light:true,slots:[slot('asset','Complex','complex')]},
    {id:'filtration-view',label:'Filtration Display',engine:'complex',assetView:true,readOnly:true,viewRole:'asset',light:true,structure:true,slots:[slot('asset','Filtration','filtration')]},
    {id:'filtration-operations',label:'Filtration Operations',engine:'complex',structure:true,light:true,slots:[slot('asset','Filtration','filtration')]},
    ...[['invariants','Field Invariants'],['decomposition','Place Decomposition'],['selected','Selected Place']].map(([part,label])=>({id:'field-extension-'+part,label,engine:'ramification',structure:true,light:true,slots:[slot('asset','Field extension','field-extension')]})),
    {id:'mosaic-space-input',label:'Mosaic Space Input',input:'mosaic-space'},
    {id:'mosaic-diagram-input',label:'Mosaic Diagram Input',input:'mosaic-diagram'},
    {id:'mosaic-view',label:'Mosaic Canvas',engine:'mosaic',assetView:true,viewRole:'asset',light:true,slots:[slot('asset','Mosaic object',null,{kinds:mosaic.kinds})]},
    ...mosaic.propertyPanels.map(({id,label,marker,owner,canvas,action})=>({id,label,marker,mosaicOwner:owner,mosaicCanvas:!!canvas,mosaicAction:action,...(id==='mosaic-seifert'?{assetView:true,readOnly:true}:{}),engine:'mosaic',viewRole:'asset',light:true,slots:[slot('asset',owner==='mosaic-space'?'Mosaic space':'Mosaic diagram',owner)]})),
    ...topology.kinds.map(kind=>({id:kind+'-input',label:topology.labels[kind]+' Input',input:kind})),
    ...meromorphic.kinds.map(kind=>({id:kind+'-input',label:kindLabels[kind]+' Input',input:kind})),
    {id:'meromorphic-view',label:'Zeros and poles',assetView:true,readOnly:true,viewRole:'asset',light:true,slots:[slot('asset',kindLabels.meromorphic,'meromorphic')]},
    {id:'knot-view',label:'Knot / Link Diagram',topologyView:true,assetView:true,readOnly:true,viewRole:'asset',light:true,slots:[slot('asset','Knot / Link','knot')]},
    {id:'knot-info',label:'Knot / Link Information',topologyView:true,viewRole:'asset',light:true,slots:[slot('asset','Knot / Link','knot')]},
    {id:'dual-graph-view',label:'Graph Display',engine:'mosaic',topology:true,marker:'dual-graph-card',assetView:true,readOnly:true,viewRole:'asset',light:true,slots:[slot('asset','Graph','dual-graph')]},
    {id:'dual-graph-info',label:'Graph Invariants',topologyView:true,viewRole:'asset',light:true,slots:[slot('asset','Graph','dual-graph')]},
    {id:'dual-graph-divisors',label:'Boundary Divisors',engine:'mosaic',topology:true,marker:'dual-graph-degenerations-card',viewRole:'asset',light:true,slots:[slot('asset','Graph','dual-graph',{accept:a=>!a.data.metric})]},
    ...slicing.definitions,
    { id: 'young-input', label: 'Young diagram Input', input: 'young' },
    { id: 'young-view', label: 'Young diagram', engine:'young', assetView:true, viewRole:'lambda', light:true, slots:[slot('lambda','Young diagram','young')] },
    { id: 'dynkin-view', label:'Marked Dynkin diagram', engine:'dynkin', assetView:true, viewRole:'dynkin', light:true, slots:[dynkin()] },
    { id: 'lie-view', label:'Dynkin diagram', engine:'dynkin', assetView:true, readOnly:true, viewRole:'lie', light:true, slots:[lie()] },
    { id: 'strands-view', label:'Strands', engine:'strand', assetView:true, viewRole:'strands', light:true, slots:[strands()] },
    { id: 'sheaf-view', label:'Variety and Sheaf Overview', engine:'complex', assetView:true, sheafView:true, overview:true, readOnly:true, viewRole:'asset', light:true, slots:[slot('asset','Add object',null,{kinds:['variety','sheaf','map'],optional:true,emptyLabel:'Choose an object to add…'})] },
    { id: 'geometry-view', label:'Projection / 2D Slice', engine:'slice', assetView:true, geometryView:true, slicing:true, slicingScene:true, light:true, slots:[slot('asset','Object',null,{kinds:[...slicing.kinds,'variety'],optional:true,emptyLabel:'Choose an object…'}),slot('frame','Frame','frame')] },
    { id: 'lie-input', label: 'Lie type Input', input: 'lie' },
    { id: 'number-input', label: 'Number Input', input: 'number' },
    { id: 'number-view', label: 'Number Display', objectView: true, slots: [slot('asset','Number','number')], light: true },
    { id: 'field-input', label: 'Ring Input', input: 'field' },
    { id: 'field-view', label: 'Ring Display', objectView: true, slots: [slot('asset','Ring','field')], light: true },
    { id: 'place-view', label: 'Place Display', objectView: true, slots: [slot('asset','Place','place')], light: true },
    { id: 'place-input', label: 'Place Input', input: 'place' },
    { id: 'asset-view', label: 'Object Display', objectView: true, slots: [slot('asset','Asset',null,{kinds:['variety','sheaf','map','lie']})], light: true },
    { id: 'matrix-input', label: 'Matrix Input', input: 'matrix', engine: 'matrix' },
    { id: 'matrix-view', label: 'Matrix Display', engine: 'matrix', slots: [slot('matrix', 'Matrix', 'matrix')], light: true },
    { id: 'category-input', label: 'Category Input', input: 'category', engine: 'category' },
    { id: 'functor-input', label: 'Functor Input', input: 'functor', engine: 'category' },
    { id: 'dynkin-input', label: 'Marked Dynkin diagram Input', input: 'dynkin' },
    { id: 'strands-input', label: 'Strands Input', input: 'strands', engine: 'strand' },
    { id: 'dynkin-invariants', label: 'Dynkin Basic Invariants', engine: 'dynkin', marker: 'dynkin-invariants', slots: [lie()], light: true },
    { id: 'dynkin-cartan', label: 'Cartan Matrix', engine: 'dynkin', marker: 'dynkin-cartan', slots: [lie()], light: true },
    { id: 'dynkin-vertex', label: 'Vertex Data', engine: 'dynkin', marker: 'dynkin-vertex-data', slots: [dynkin()], light: true },
    { id: 'dynkin-parabolic', label: 'Parabolic Subalgebra', engine: 'dynkin', marker: 'dynkin-parabolic', slots: [dynkin()], light: true },
    { id: 'dynkin-starting', label: 'Starting Function / AR Quiver', engine: 'dynkin', marker: 'dynkin-starting-function', slots: [dynkin()], light: true },
    { id: 'strands-info', label: 'Strands Basic Info', engine: 'strand', marker: 'strand-basic-info', slots: [strands()], light: true },
    { id: 'strands-calculation', label: 'Strands Calculation', engine: 'strand', marker: 'strand-calculation-card', slots: [strands()] },
    { id: 'strands-relations', label: 'Strands Relations', engine: 'strand', marker: 'strand-calculation-card', slots: [], light: true },
    { id: 'strands-basis', label: 'Strands Basis', engine: 'strand', marker: 'strand-calculation-card', slots: [classicalLie()], light: true },
    { id: 'strands-display', label: 'Strands Display', engine: 'strand', marker: 'strand-direction', slots: [], display: true, viewTypes:['strands-view'], light: true },
    { id: 'matrix-invariants', label: 'Matrix Basic Invariants', engine: 'matrix', marker: 'out-rank', slots: [slot('matrix', 'Matrix', 'matrix')], light: true },
    { id: 'matrix-computation', label: 'Matrix Computation', engine: 'matrix', marker: 'operation-output', slots: [slot('matrix', 'Matrix', 'matrix')] },
    { id: 'matrix-polynomial', label: 'Action on Polynomial', engine: 'matrix', marker: 'polynomial-action-output', slots: [slot('matrix', 'Matrix', 'matrix')] },
    { id: 'category-diagram', label: 'Category and Functor Overview', engine: 'complex', scene: true, overview:true, readOnly:true, light: true, slots: [] },
    { id: 'statistics', label: 'Statistics', engine: 'young', marker: 'out-size', slots: [a()], light: true },
    { id: 'weight', label: 'Lie Algebra Weight', engine: 'young', marker: 'lie-weight', slots: [a(), lie()], light: true },
    { id: 'branching', label: 'Branching Rules', engine: 'young', marker: 'br-output', slots: [a(), b()] },
    { id: 'symmetric', label: 'Symmetric Functions', engine: 'young', marker: 'symfun-output', slots: [a()], light: true },
    { id: 'pair-statistics', label: 'Pair Statistics', engine: 'double-young', marker: 'stats-out', slots: [a(), b(), lie()], light: true },
    { id: 'lr', label: 'Littlewood–Richardson Decomposition', shortLabel: 'LR decomposition', engine: 'double-young', marker: 'schur-out', slots: [a(), b(), slot('nu','Target ν','young',{optional:true,emptyLabel:'None — full decomposition'}), lie({requiredWhen: settings => !!settings?.fixedRank})] },
    { id: 'invariants', label: 'Lie Algebra Invariants', engine: 'double-young', marker: 'invariants-out', slots: [a(), b(), lie()], light: true },
    { id: 'kostka', label: 'Kostka Tableaux', engine: 'double-young', marker: 'kostka-out', slots: [slot('lambda', 'Shape λ', 'young'), slot('mu', 'Weight μ', 'young')] },
    { id: 'kronecker', label: 'Kronecker Decomposition', engine: 'double-young', marker: 'kronecker-out', slots: [a(), b()] },
    { id: 'plethysm', label: 'Plethysm Decomposition', engine: 'double-young', marker: 'plethysm-out', slots: [slot('mu','Representation μ','young'), slot('lambda','Outer diagram λ','young',{optional:true,emptyLabel:'Choose outer diagram λ…'})] },
    { id: 'schur', label: 'Schur Functor', engine: 'double-young', marker: 'schur-functor-out', slots: [slot('lambda', 'Representation λ', 'young'), slot('mu', 'Functor shape μ', 'young'), lie()] },
    { id: 'grassmannian', label: 'Grassmannian Cup Product', engine: 'double-young', marker: 'grassmannian-out', slots: [a(), b(), slot('space', 'Grassmannian', 'variety', { subtype: 'grassmannian' })] },
    { id: 'polynomials', label: 'Symmetric Polynomials', engine: 'double-young', marker: 'sympoly-output', slots: [a(), b()] },
    { id: 'slice', label: '2D Weight Slice', engine: 'double-young', marker: 'slice-card-body', slots: [a(), b(), lie()], light: true }
  ];
  const capabilities=Object.fromEntries(['variety','sheaf','map',...inputKinds].map(kind=>[kind,{
    open:kind==='number'?'number-view':kind==='lie'?'lie-view':kind==='young'?'young-view':kind==='dynkin'?'dynkin-view':kind==='strands'?'strands-view':kind==='matrix'?'matrix-view':kind==='field'?'field-view':['category','functor'].includes(kind)?'category-diagram':['variety','sheaf','map'].includes(kind)?'sheaf-view':slicing.kinds.includes(kind)?'geometry-view':'asset-view',
    modify:assetInputs[kind] || (inputKinds.includes(kind) ? kind+'-input' : null),
    directEdit:['young','dynkin','strands','matrix'].includes(kind),
    properties:definitions.filter(d=>!d.input&&!d.assetView&&!d.objectView&&!d.display&&!d.scene&&!d.slicingScene&&d.id!=='matrix-view'&&(d.slots||[]).some(s=>(s.kinds||[s.kind]).includes(kind))).map(d=>d.id)
  }]));
  capabilities.meromorphic.open='meromorphic-view';
  capabilities.dirichlet.open='dirichlet-input';
  capabilities.place.open='place-view';
  function capabilityFor(asset){
    const base=capabilities[asset?.kind];
    if(asset?.kind==='variety'&&asset.type==='toric')return {...base,modify:'toric-variety-input'};
    if(asset?.kind==='dual-graph'&&asset.data?.metric)return {...base,properties:base.properties.filter(id=>id!=='dual-graph-divisors')};
    return base;
  }
  for(const kind of mosaic.kinds){kindLabels[kind]=kind==='mosaic-space'?'Mosaic Space':'Mosaic Diagram';capabilities[kind].open='mosaic-view';}
  for(const kind of topology.kinds)capabilities[kind].open=kind+'-view';
  for(const kind of structures.kinds)capabilities[kind].open=kind+'-view';
  for(const kind of ['complex','filtration']){capabilities[kind].open='complex-diagrams';capabilities[kind].properties=capabilities[kind].properties.filter(id=>!id.endsWith('-operations'));}
  for(const definition of definitions)if(['complex-view','filtration-view','complex-operations','filtration-operations'].includes(definition.id))definition.legacy=true;
  const openPanelTypes = new Set([...Object.values(capabilities).map(capability => capability.open), 'complex-view', 'filtration-view']);
  const sideGroup = ({ definition }) => definition.input || definition.sheafInput ? 'input'
    : openPanelTypes.has(definition.id) ? 'open' : '';
  const byType = new Map(definitions.map(definition => [definition.id, definition]));
  function panelResources(type, asset) {
    const definition=byType.get(type),engine=definition?.engine||(definition?.sheafInput?'complex':null);
    const resources=engine?[engine]:[];
    if(type==='category-diagram')resources.push('category'); // The overview exports through the category editor.
    if(type==='knot-info'||definition?.mosaicOwner==='mosaic-diagram'||(type==='mosaic-view'&&asset?.kind==='mosaic-diagram'))
      resources.push('knot','link');
    if(asset?.kind==='matrix'&&asset.data.construction)resources.push('slice');
    if(definition?.assetInput)resources.push(...assetResources(asset));
    return resources;
  }
  function assetResources(asset) {
    const {kind,type,data}=asset||{};
    if(kind==='matrix')return data?.construction?['matrix','slice']:['matrix'];
    if(kind==='number'&&data?.hasValue)return ['matrix'];
    if(['formula','tropical','character'].includes(kind))return ['slice'];
    if(kind==='sheaf'&&['tensor','divisor-line'].includes(type))return ['complex'];
    return [];
  }
  function compatible(asset, spec, definition) {
    return !!asset && (spec.kinds || [spec.kind]).includes(asset.kind) && (!spec.subtype || asset.type === spec.subtype)
      && (!spec.accept || spec.accept(asset))
      && (!spec.requiresField || rings.isField(asset))
      && (!(spec.id==='numberField'||spec.numberFieldOnly) || slicing.isNumberField(asset))
      && !(definition.geometryView&&asset.kind==='variety'&&asset.type!=='toric')
      && (!definition.frameFits || definition.frameFits(asset))
      && (!spec.families || spec.families.includes(asset.data.family))
      && !(definition.engine === 'double-young' && asset.kind === 'young' && asset.type === 'generalized');
  }
  const lrForcesFixedRank = lie => ['E6','E7','E8','F4','G2'].includes(lie?.data.family);
  const slotActive = (spec, settings) => spec.requiredWhen?.(settings) ?? true;
  const inputRefs = (definition, computation) => Object.entries(computation.refs || {})
    .filter(([id]) => !definition.slots?.some(spec => spec.id === id && !slotActive(spec, computation.settings)))
    .flatMap(([, value]) => value);
  function sheafOverviewNodes(key,assets) {
    const nodes = key ? [key] : [];
    if (!key?.startsWith('variety:')) return nodes;
    for (const asset of assets) {
      if (asset.kind === 'sheaf' && asset.data.base === key) nodes.push(keyOf(asset));
      if (asset.kind === 'map') {
        let ends = asset.data;
        if (asset.type === 'composition') {
          try { ends = sheafModel.endpoints(asset,assets); } catch { continue; }
        }
        if (ends.domain === key || ends.codomain === key) nodes.push(keyOf(asset));
      }
    }
    return nodes;
  }
  function contextFor(computation, assets, validation = diagnostics.analyze(assets)) {
    const definition = byType.get(computation.type), objects = {}, missing = [];
    if (definition.id === 'lr' && lrForcesFixedRank(assets.find(asset => keyOf(asset) === computation.refs.lie))) {
      computation = { ...computation, settings: { ...computation.settings, fixedRank: true } };
    }
    const invalidMessages=[...new Set(inputRefs(definition, computation).filter(key=>typeof key==='string').flatMap(key=>diagnostics.messages(validation[key],assets)))];
    if (definition.slicing) {
      const context=slicing.context(computation,assets,definition);
      const missing=context.missing.filter(issue=>!invalidMessages.some(message=>message.endsWith(': '+issue)));
      return {...context,missing:[...missing,...invalidMessages],invalid:!!invalidMessages.length};
    }
    if (definition.scene) {
      const keys = new Set(computation.refs.nodes || []);
      for (const key of keys) {
        const asset = assets.find(asset => keyOf(asset) === key);
        if (!asset || !['category', 'functor'].includes(asset.kind)) { missing.push(key); continue; }
        objects[key] = asset;
        if (asset.kind === 'functor') for (const endpoint of ['domain', 'codomain']) {
          const category = assets.find(item => keyOf(item) === asset.data[endpoint] && item.kind === 'category');
          if (category) objects[keyOf(category)] = category;
          else missing.push((asset.plainName || asset.name) + ': ' + endpoint);
        }
      }
    }
    for (const spec of definition.slots || []) {
      if (!slotActive(spec, computation.settings)) continue;
      if (computation.type === 'branching' && spec.id === 'mu' && !(computation.rule || 'diag-gl').startsWith('diag-')) continue;
      const original = assets.find(asset => keyOf(asset) === computation.refs[spec.id]);
      const asset = definition.engine==='mosaic'?mosaic.propertyAsset(definition.id,original,assets):original;
      if (compatible(asset, spec, definition)) {
        if (asset.kind === 'matrix') {
          const deps = slicing.closure([keyOf(asset)],assets); missing.push(...deps.missing);
          deps.assets.filter(a=>a!==asset).forEach(a=>{objects[keyOf(a)]=a;});
          try { objects[spec.id] = slicing.materialize(asset,assets); } catch(error) { missing.push(error.message); }
        } else objects[definition.scene ? keyOf(asset) : spec.id] = asset;
      }
      else if (!spec.optional || computation.refs[spec.id]) missing.push(spec.label);
    }
    if (objects.asset?.kind==='meromorphic') meromorphic.dependencies(objects,assets);
    if (objects.asset?.kind === 'number') {
      const parent=assets.find(a=>keyOf(a)===objects.asset.data.field&&a.kind==='field');
      if(parent)objects.field=parent;else missing.push('Coefficient ring');
    }
    if(definition.structureScene){
      for(const key of computation.refs.nodes||[]){
        const asset=assets.find(a=>keyOf(a)===key&&['complex','filtration'].includes(a.kind));
        if(!asset)continue;
        objects[key]=asset;missing.push(...structures.issues(asset,assets));
        for(const ref of structures.references(asset.kind,asset.data)){const item=assets.find(a=>keyOf(a)===ref);if(item)objects[ref]=item;}
      }
    }
    if(definition.structure&&objects.asset){
      missing.push(...structures.issues(objects.asset,assets));
      const pending=structures.references(objects.asset.kind,objects.asset.data),visited=new Set();
      while(pending.length){const ref=pending.pop();if(visited.has(ref))continue;visited.add(ref);const item=assets.find(a=>keyOf(a)===ref);if(item){objects[ref]=item;if(item.kind==='field'){missing.push(...structures.issues(item,assets));pending.push(...structures.references('field',item.data));}}}
    }
    if (definition.sheafView) {
      // Project the same authoritative records used by the sheaf calculator.
      // A sheaf needs its base, and a map needs both endpoints and their bases.
      const visited = new Set(), pending = [];
      const nodes = computation.refs.nodes || sheafOverviewNodes(computation.refs.asset,assets);
      for (const key of new Set([...nodes,...(objects.asset ? [keyOf(objects.asset)] : [])])) {
        const asset = assets.find(asset => keyOf(asset) === key && ['variety','sheaf','map'].includes(asset.kind));
        if (!asset) { missing.push(key); continue; }
        if (asset !== objects.asset) objects[key] = asset;
        pending.push(asset);
      }
      while (pending.length) for (const ref of pending.pop().dependencies || []) {
        const key = keyOf(ref);
        if (visited.has(key)) continue;
        visited.add(key);
        const dependency = assets.find(asset => keyOf(asset) === key);
        if (!dependency) { missing.push(key); continue; }
        if (dependency !== objects.asset) objects[key] = dependency;
        pending.push(dependency);
      }
    }
    if (definition.sheafView) { try { numbers.validateGraph(Object.values(objects)); } catch(error) { missing.push(error.message); } }
    const dependent = objects.dynkin || objects.strands;
    if (dependent) {
      const parent = assets.find(asset => keyOf(asset) === dependent.data.lie && asset.kind === 'lie');
      if (parent) objects.lie = parent;
      missing.push(...rootObjectIssues(dependent, parent));
    }
    if (objects.lie) missing.push(...lieEngineIssues(objects.lie.data, definition.engine));
    if (objects.space) {
      const { r, n } = objects.space.data;
      for (const id of ['lambda', 'mu']) if (objects[id] && (objects[id].data.rows.length > Number(r) || Math.max(0, ...objects[id].data.rows) > Number(n) - Number(r))) missing.push(`${id === 'lambda' ? 'λ' : 'μ'} must fit inside Gr(${r}, ${n})`);
    }
    if (computation.type === 'plethysm' && !objects.lambda) missing.push('Outer diagram λ');
    if(objects.asset&&topology.kinds.includes(objects.asset.kind)){try{objects.asset={...objects.asset,data:topology.resolve(objects.asset,assets)};}catch(error){missing.push(error.message);}}
    if(definition.engine==='mosaic'&&objects.asset&&!definition.topology){missing.push(...mosaic.issues(objects.asset,assets));const space=assets.find(a=>keyOf(a)===objects.asset.data.space);if(space)objects.mosaicSpace=space;}
    return { objects, missing:[...new Set([...missing,...invalidMessages])], invalid:!!invalidMessages.length, signature: JSON.stringify([computation.rule, computation.settings, Object.entries(objects).map(([role, asset]) => [role, keyOf(asset), asset.type, asset.data, definition.scene || definition.id==='dual-graph-divisors' || definition.assetView || definition.objectView || definition.id==='matrix-view' ? asset.name : null])]) };
  }
  function formulaChange(value,at,end,token,tree,pick,diagram) {
    const whole=!at&&end===value.length;
    if(!pick) at=end;
    const zero=!value.trim()||value.trim()==='0', before=value.slice(0,at);
    const path=[];
    for(let node=tree;node?.op;node=node.args?.find(t=>t.start<=at&&at<=t.end)) path.push(node);
    const terms=[...value.matchAll(/(?<![\p{L}_])[VM]\s*\([^()]*\)?/giu)];
    const here=terms.find(t=>t.index<=at&&at<=t.index+t[0].length);
    const edit=(a,b,text,caret=text.length,length=0)=>({a,b,text,from:a+caret,to:a+caret+length});
    if(pick) {
      const subtract=token==='−', insert=!tree?.op&&/[+−⊗*(-]\s*$/.test(before);
      const term=here||!insert&&terms[0];
      const module=!subtract&&term?term[0][0].toUpperCase():'V';
      const text=module+'('+pick(module).join(', ').replaceAll('-','−')+')';
      if(subtract) return edit(zero?0:value.length,value.length,(zero?'− ':' − ')+text);
      if(term) return edit(term.index,term.index+term[0].length,text);
      return edit(zero?0:at,zero?value.length:end,text);
    }
    if(['V()','M()'].includes(token)) {
      if(here&&at<here.index+here[0].length) return edit(here.index,here.index+1,token[0],at-here.index,end-at);
      const prefix=/\)\s*$/.test(before)?' + ':'';
      return edit(zero?0:at,zero?value.length:end,prefix+token,prefix.length+2);
    }
    const operation=t=>t?.rows||t?.op==='⊗ⁿ';
    if(token.length===1) {
      const inner=path.at(-1);
      const start=zero?0:operation(inner)?inner.end:here&&at===end?here.index+here[0].length:at;
      return edit(start,zero?value.length:Math.max(start,end),' '+token+' ');
    }
    let node=whole&&tree?.op?tree:path.at(-1);
    if(!node&&here) node={start:here.index,end:here.index+here[0].length};
    if(!operation(node)&&operation(path.at(-2))) node=path.at(-2);
    const empty=zero||!node||(!tree?.op&&here&&!/\d/.test(here[0]));
    const n=node?.n||2, inner=operation(node)?node.args[0]:node;
    let body=empty?'V()':value.slice(inner.start,inner.end);
    if(token==='⊗ⁿ'&&['+','⊗','scale'].includes(inner?.op)) body='('+body+')';
    const exponent='^'+n;
    const head=diagram?'S_'+(diagram.plainName||diagram.name):token[0]+exponent;
    const text=token==='⊗ⁿ'?body+exponent:head+'('+body+')';
    const caret=empty?text.indexOf('V()')+2:diagram?head.length+1:(token==='⊗ⁿ'?body.length:1)+1;
    return edit(zero?0:node?.start??at,zero?value.length:node?.end??end,text,caret,empty||diagram?0:exponent.length-1);
  }
  function displayOptions(options = [], label = 'Display options') {
    const details = document.createElement('details'), summary = document.createElement('summary'), controls = document.createElement('div');
    details.className = 'workspace-young-display-options';
    summary.textContent = label;
    controls.className = 'workspace-young-display-options-controls';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', label);
    controls.append(...options);
    details.append(summary, controls);
    return { details, controls };
  }
  function mount(api) {
    const registry=panelRegistry.create(key=>!!get(key));
    const panels = new Map(), computations = new Map(), ioRenderers = new Map(), legacyViews=new Map(), dynkinFocus=new Map(),dynkinSelectionModes=new Map();
    root.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open],.workspace-reference-picker')) return;
      for (const p of panels.values()) if (p.definition.sheafView && !p.node.hidden && p.propertyRenderer?.editor.objectIO('picking')) {
        event.preventDefault(); event.stopPropagation(); p.propertyRenderer.editor.objectIO('pick', null);
      }
    }, true);
    let nextId = 0, snapshot = api.snapshot(), toricFace = null;
    const get = key => snapshot.assets.find(asset => keyOf(asset) === key);
    const spaces=new Map();
    function showSpaceBoard(key){
      const board=find('mosaic-view','',{asset:key});
      if(board?.location==='main'&&!board.node.hidden)return board;
      return open('mosaic-view',key,'main',{beside:true,keepPickerOpen:true});
    }
    function bindSpace(panel){
      const {id,mosaicAction}=panel.definition;
      if(id!=='mosaic-view'&&!mosaicAction)return;
      const key=panel.computation.refs.asset, asset=get(key);
      let session;
      if(asset?.kind==='mosaic-space'){
        if(!spaces.has(key))spaces.set(key,new mosaic.SpaceSession());
        session=spaces.get(key);
        session.update(asset.data);
      }
      if(panel.spaceSession!==session){
        panel.spaceSession?.close(panel.id);
        panel.propertyRenderer?.editor.objectIO('detach-space');
        panel.spaceSession=session;
      }
      if(!session||!mosaicAction)return;
      if(panel.closed&&!panel.relocating)session.close(panel.id);
      else if(!panel.closed&&!session.members.has(panel.id)){
        session.open(panel.id,mosaicAction);
        if(!panel.restoring)showSpaceBoard(key);
      }
    }
    const toricKey = key => {
      const seen=new Set();
      while(get(key)?.data.constructionMode==='dual'&&!seen.has(key)) { seen.add(key); key=get(key).data.cone; }
      return get(key)?.data.fan || key;
    };
    const toricModes = new Map();
    function toricMode(key, value) {
      key = toricKey(key);
      if (value && value !== toricModes.get(key)) {
        toricModes.set(key, value);
        redrawToric('toric-mode');
      }
      return toricModes.get(key) || 'orbit';
    }
    function pickToricFace(key, face) {
      if (!key && !toricFace) return;
      toricFace = key ? {key:toricKey(key), face} : null;
      redrawToric('toric-face');
    }
    function redrawToric(action) {
      for (const panel of panels.values()) {
        const renderer = panel.propertyRenderer;
        if (renderer?.engine === 'slice' && (!panel.closed || !panel.definition.slicingScene)) renderer.editor.objectIO(action);
      }
    }
    const numberFieldLookups = new Map(), sUnitSearches = new Map();
    let loadingPlaceEmbeddings=false;
    const element = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || '', ...(text == null ? {} : { textContent: text }) });
    const button = (text, action, label = text) => { const node = element('button', 'btn btn-ghost', text); node.type = 'button'; node.setAttribute('aria-label', label); node.addEventListener('click', event => { event.stopPropagation(); try { action(); } catch (error) { api.status(error.message, 'error'); } }); return node; };
    const sync = (node, value) => window.CalculatorInputSettings.syncEditableValue(node, value);
    const listen = (node, handler) => window.CalculatorInputSettings.listenEditable(node, 'input', handler);
    const refOf = asset => asset ? { kind: asset.kind, id: asset.id } : null;
    function feedback(panel, text = '', error = false) { panel.message.textContent = text; panel.message.dataset.state = error ? 'error' : ''; panel.node.classList.toggle('is-stale', panel.computation?.status === 'stale'); }
    function computeFeedback(panel, text = '') {
      const { status } = panel.computation;
      if (status === 'pending') return feedback(panel, 'Computing…');
      if (status !== 'uncomputed' && status !== 'stale') return feedback(panel);
      const prompt = status === 'uncomputed' ? 'Press Compute.' : panel.definition.engine === 'matrix' || !text ? 'Inputs changed — press Compute.' : text;
      const nativePrompt = panel.propertyRenderer?.editor.objectIO('compute-prompt', { status, prompt });
      feedback(panel, nativePrompt ? '' : status === 'uncomputed' ? prompt : text);
    }
    function field(label, control) {
      const node = element('label', 'workspace-field workspace-field-inline'); node.append(element('span', 'input-label', label), control); return node;
    }
    function ensureMatrixField(key) {
      const matrix=get(key); if(!matrix || matrix.kind!=='matrix' || matrix.data.field || matrix.data.construction) return;
      const data=normalize('field','field',matrix.data);
      const existing=snapshot.assets.find(a=>a.kind==='field'&&JSON.stringify(a.data)===JSON.stringify(data));
      const parent=existing||api.ensureDefault('field',{data});
      api.update(refOf(matrix),{data:{...matrix.data,field:keyOf(parent)}});
    }
    function latticeBasisMatrix(panel) {
      const asset=get(panel.assetKey);if(!asset)return;
      let matrix=get(asset.data.matrix);
      if(asset.data.basisMode!=='matrix-object') {
        const n=asset.data.ambientDimension,basis=asset.data.basisRows||slicing.identity(n);
        const data=normalize('matrix','matrix',{rows:n,cols:n,entries:basis.map(row=>row.map(String)),dataType:'real'});
        matrix=api.create('matrix',{data});
        api.update(refOf(asset),{data:{...asset.data,basisMode:'matrix-object',matrix:keyOf(matrix)}});
      }
      if(!matrix)throw new Error('Choose or create a basis matrix first.');
      return matrix;
    }
    function findBoundaryGraph(matches) {
      return matches && snapshot.assets.find(a=>a.kind==='dual-graph'&&!a.data.metric&&!a.data.source&&matches(a.data));
    }
    function createNative(panel, engine, role) {
      const host = element('section', 'workspace-object-native'), inspectorHost = element('section', 'workspace-object-native-inspector');
      host.dataset.objectEngine = engine;
      panel.renderArea.append(host, inspectorHost);
      const renderer = { host, inspectorHost, engine, role, editor: null, applying: true };
      renderer.editor = window.MathWorkspaceNativeEditors.factories[engine].mount(host, { workspaceObjectPanel:true,
        id: `${panel.id}-${role}`, inspectorHost,
        onChange: change => nativeChange(panel, renderer, change),
        spaceSession:()=>panel.spaceSession,
        showSpaceBoard:()=>showSpaceBoard(panel.computation.refs.asset),
        boundaryGraphLabel(matches) {
          const asset = findBoundaryGraph(matches);
          return asset ? 'Open ' + (asset.plainName || asset.name) : 'Add as ' + api.nextAssetName('dual-graph');
        },
        onCollectComplexAssets: entries => {
          const added=[];
          for(const entry of entries||[]){if(!['chain-complex','filtration'].includes(entry.kind))continue;const kind=entry.kind==='filtration'?'filtration':'complex',asset=api.create(kind,{data:structures.fromComplexEntry(entry),view:root.MathWorkspacePresentation.split(kind,{legacy:entry}).view});added.push(keyOf(asset));if(!panel.definition.structureScene)open('complex-diagrams',keyOf(asset),'main');}
          if(panel.definition.structureScene){panel.computation.refs.nodes=[...new Set([...panel.computation.refs.nodes,...added])];refreshPanel(panel);}
          return added;
        },
        onEditDiagramAsset:key=>{const asset=get(key);if(asset)open(asset.kind+'-input',key,'side');},
        onMakePlace:data=>{
          const ring=get(data.field),resolved=places.resolve(data,ring);
          if(resolved.issue) {api.status(resolved.issue,'error');return;}
          const existing=snapshot.assets.find(asset=>asset.kind==='place'&&asset.data.field===data.field&&
            JSON.stringify(slicing.placeSource(asset,snapshot.assets).data)===JSON.stringify(resolved.data));
          const place=existing||api.create('place',{data:resolved.data});
          open('place-input',keyOf(place),'side');
        },
        onEditDiagramTerm:(key,part,index)=>{
          const asset=get(key),term=asset?.data[part]?.[index];if(!term)return;
          if(term.ref&&get(term.ref)){api.edit(refOf(get(term.ref)));return;}
          const input=open(asset.kind+'-input',key,'side');input.structureRows?.find(row=>row.kind===part&&row.i===index)?.symbol.focus();
        },
        onRemoveDiagramAssets:keys=>{panel.computation.refs.nodes=panel.computation.refs.nodes.filter(key=>!keys.includes(key));refreshPanel(panel);},
        onSceneAttach:(row,variant)=>attachSceneRow(panel,row,variant),
        toricFace:key=>toricFace && toricKey(key)===toricFace.key ? toricFace.face : null, pickToricFace, toricMode,
        characterInput:key=>[...panels.values()].find(p=>p.insert&&!p.closed&&p.assetKey===key), pickWeight, onCharacterUndo:undoCharacter,
        inlineAssetMath: api.inlineAssetMath,
        onOverviewAction: action => overviewAction(panel,action),
        onOverviewPick: panel.createOverviewObject,
        onOverviewCandidates: api.syncPickCandidates,
        onOverviewVarieties: panel.enableOverviewChoices,
        onOverviewModify: key => open(capabilityFor(get(key)).modify, key, 'side', { beside: true }),
        onOverviewEndpoint(key, field, target) {
          const asset = get(key);
          try { api.update(refOf(asset), { data: { ...asset.data, [field]: target } }); feedback(panel); }
          catch (error) { feedback(panel, error.message, true); }
        },
        onRemoveOverviewAsset: key => removeOverviewAsset(panel,key),
        onExportOverview: format => exportCategoryOverview(panel,format),
        onSelectAsset: ref => {
          if (!panel.definition.overview || renderer.applying || (ref && !get(keyOf(ref)))) return;
          panel.computation.refs.active = keyOf(ref);
          api.selectAsset?.(ref); api.ioChanged();
        },
        onError: error => feedback(panel, error.message, true)
      });
      renderer.editor.listCards().forEach(card => renderer.editor.setCardVisible(card.key, false));
      renderer.editor.configureObjectPanel({ mode: panel.definition.scene || panel.definition.slicingScene ? 'scene' : panel.definition.assetView?'view':role === 'property' ? 'property' : 'modify', compact: role === 'compact', marker: panel.definition.marker, operation: panel.definition.id, assetKind: panel.definition.input });
      renderer.operation=panel.definition.id;
      renderer.applying = false;
      return renderer;
    }
    function nativeChange(panel, renderer, change) {
      if (renderer.applying || panel.refreshing || !renderer.editor) return;
      if(change?.interaction==='graph-points'){
        const graph=get(panel.computation.refs.asset);
        if(graph?.data.metric)api.update(refOf(graph),{data:{...graph.data,points:change.points}});
        return;
      }
      if(change?.interaction==='boundary-graph'){
        const source=find('dual-graph-view','',{asset:panel.computation.refs.asset});
        const asset=findBoundaryGraph(change.matches)||api.create('dual-graph',{data:change.data});
        const key=keyOf(asset), location=source?.location==='side'?'side':'main';
        if(source?.location==='main')api.focusPane(source.node.closest('[data-pane]')?.dataset.pane);
        const display=open('dual-graph-view',key,location,{beside:true});
        if(source?.location==='main')api.tabAfter(display.id,source.id);
        const view=source?.propertyRenderer?.editor.objectIO('graph-view');
        if(view)display.propertyRenderer.editor.objectIO('graph-view',view);
        panel.computation.refs.asset=key;
        refreshPanel(panel);
        return;
      }
      if (change?.interaction === 'mosaic-generate') {
        const {kind,data}=change,source=panel.computation.refs.asset;
        const asset=snapshot.assets.find(a=>a.kind===kind&&a.data.source===source)
          ||api.create(kind,{data:{...data,source,hasSnapshot:true}});
        if(kind==='knot')open('knot-info',keyOf(asset),'side',{beside:true});
        else {open(kind+'-input',keyOf(asset),'side');open(kind+'-view',keyOf(asset),'main');}
        return;
      }
      if (change?.interaction === 'lr-mode') {
        setLRMode(panel, change.fixedRank);
        return;
      }
      if(panel.definition.sheafInput){
        if(!renderer.editor.objectIO('input-changed'))return;
        if(renderer.sourceRevision!==snapshot.revision){feedback(panel,'Assets changed while this draft was open. Reload saved inputs before applying this draft.',true);return;}
        renderer.committing=true;
        try{
          const result=api.commitSheafGraph(renderer.editor.objectIO('input-graph'),renderer.managedKeys||[]);
          renderer.editor.objectIO('input-ack',{ids:result.ids,assets:snapshot.assets});renderer.managedKeys=result.keys;
          renderer.sourceRevision=snapshot.revision;
          panel.computation.signature=JSON.stringify([panel.computation.refs.asset,snapshot.assets.filter(a=>['variety','sheaf','map','number','field','complex'].includes(a.kind)&&snapshot.diagnostics?.[keyOf(a)]?.valid!==false)]);
          feedback(panel,'Saved to Assets.');
        }catch(error){feedback(panel,error.message,true);}
        finally{renderer.committing=false;}
        return;
      }
      const dynkinKey=['dynkin-view','dynkin-starting'].includes(panel.definition.id)?panel.computation.refs.dynkin:null;
      const selectionMode=dynkinKey?renderer.editor.objectIO('selection-mode'):null;
      if(dynkinKey&&change?.interaction==='dynkin-vertex-focus'){
        const key=dynkinKey,vertex=renderer.editor.objectIO('vertex-focus');
        if(Number.isInteger(vertex)){
          dynkinFocus.set(key,vertex);dynkinSelectionModes.set(key,selectionMode);
          for(const target of panels.values())if(['dynkin-vertex','dynkin-view','dynkin-starting'].includes(target.definition.id)&&target.computation.refs.dynkin===key&&target.propertyRenderer&&!['missing','invalid'].includes(target.computation.status)){
            const native=target.propertyRenderer;native.applying=true;
            try{native.editor.objectIO('selection-mode',selectionMode);native.editor.objectIO('vertex-focus',vertex);target.computation.options=native.editor.captureAssetProperties();target.computation.result=native.editor.readObjectResult();}finally{native.applying=false;}
          }
        }
      }
      if(panel.definition.id==='dynkin-starting'&&!['missing','invalid'].includes(panel.computation.status)){
        const asset=get(panel.computation.refs.dynkin),value=renderer.editor.collectAssets();
        if(asset&&value&&(JSON.stringify(asset.data.quiver)!==JSON.stringify(value.data.quiver)||JSON.stringify(asset.data.vertices)!==JSON.stringify(value.data.vertices))){
          // AR header clicks use the same selection rules as the main diagram.
          try{api.update(refOf(asset),{data:{...asset.data,vertices:value.data.vertices,quiver:value.data.quiver}});}catch(error){feedback(panel,error.message,true);return;}
        }
      }
      if (panel.definition.id==='mosaic-metric') {
        const asset=get(panel.computation.refs.asset);
        const backgroundMetric=renderer.editor.objectIO('mosaic-payload')?.backgroundMetric;
        if(asset&&backgroundMetric&&backgroundMetric!==asset.data.backgroundMetric)
          api.update(refOf(asset),{data:{...asset.data,backgroundMetric}});
        return;
      }
      if (panel.definition.display) {
        const target = panels.get(panel.computation.refs.view), targetRenderer = target?.activeRenderer || target?.propertyRenderer;
        if (targetRenderer) { targetRenderer.applying = true; try { targetRenderer.editor.objectIO('view', renderer.editor.objectIO('view')); } finally { targetRenderer.applying = false; } }
        if (target?.computation && targetRenderer) { target.computation.options = targetRenderer.editor.captureAssetProperties(); target.computation.result = targetRenderer.editor.readObjectResult(); api.ioChanged(); }
        return;
      }
      if (panel.definition.input && panel.definition.input !== 'lie' || panel.definition.id==='matrix-view' || panel.definition.assetView&&!panel.definition.geometryView&&!panel.definition.readOnly) {
        const asset = get(panel.definition.id==='matrix-view'?panel.computation.refs.matrix:panel.definition.assetView?panel.computation.refs[panel.definition.viewRole]:panel.assetKey); if (!asset || panel.inputIssues?.length || (panel.definition.input && panel.activeRenderer !== renderer)) return;
        if (asset.kind === 'strands' || panel.definition.slicing) panels.forEach(other => { if (other.definition.display && other.computation.refs.view === panel.id) refreshPanel(other); });
        const value = renderer.editor.collectAssets();
        if (!value) return;
        const data = normalize(asset.kind, value.type || asset.type, value.data || { rows: value.rows });
        if (JSON.stringify(asset.data) === JSON.stringify(data) && (!value.name || asset.name === value.name)) {if(panel.computation)panel.computation.options=renderer.editor.captureAssetProperties();api.ioChanged();return;}
        renderer.signature = '';
        try { api.update(refOf(asset), { type: value.type || asset.type, name: value.name || asset.name, data }); feedback(panel); }
        catch (error) { feedback(panel, error.message, true); }
      } else if (panel.computation && !['missing','invalid'].includes(panel.computation.status) && change?.interaction !== 'card-chrome') {
        if(panel.definition.slicingScene) {
          const value=renderer.editor.collectAssets(),asset=value&&get(value.assetKey);
          if(asset&&JSON.stringify(value.data)!==JSON.stringify(asset.data)) { api.update(refOf(asset),{data:value.data,sliceViewEdit:true}); }
        }
        const options = renderer.editor.captureAssetProperties();
        const optionsChanged = JSON.stringify(options) !== JSON.stringify(panel.computation.options);
        panel.computation.options = options;
        panel.computation.result = renderer.editor.readObjectResult();
        if (panel.computation.result?.hasResult === false && (!panel.definition.light || panel.definition.slicing)) {
          const status = panel.definition.slicing ? 'pending' : panel.computation.hasComputed ? 'stale' : 'uncomputed';
          const statusChanged = panel.computation.status !== status;
          panel.computation.status = status;
          panel.computation.result = null;
          if (change?.interaction === 'object-compute') feedback(panel);
          else if (statusChanged || optionsChanged) computeFeedback(panel, 'Use compute to update the result.');
        } else if (change?.interaction === 'object-compute' || panel.definition.light) {
          if (!panel.definition.light) panel.computation.hasComputed = true;
          panel.computation.status = 'current';
          // A presentation notification follows pointerup, including a refused endpoint change.
          if (!panel.definition.sheafView || panel.message.dataset.state !== 'error') feedback(panel);
        } else if (optionsChanged && !panel.definition.light) {
          panel.computation.status = panel.computation.hasComputed ? 'stale' : 'uncomputed'; panel.computation.result = null;
          computeFeedback(panel, 'Options changed. Use compute to update the result.');
        }
        api.ioChanged();
        if (panel.definition.slicing) panels.forEach(other => { if (other.definition.display && other.computation.refs.view === panel.id) refreshPanel(other); });
      }
    }
    function setRendererVisible(renderer, visible, property = false) {
      if (renderer.operation==='dynkin-cartan') {renderer.editor.setCanvasActive(false);renderer.editor.setInspectorActive(false);renderer.host.hidden=true;renderer.inspectorHost.hidden=true;return;}
      const mosaicCanvas=mosaic.propertyPanels.some(panel=>panel.id===renderer.operation&&panel.canvas);
      const view=['sheaf-input','dual-graph-view','complex-diagrams','complex-operations','filtration-operations','filtration-view'].includes(renderer.operation)||renderer.operation.startsWith('field-extension-')||mosaicCanvas||['complex-view','field-extension-view','mosaic-view','young-view','dynkin-view','lie-view','strands-view','sheaf-view','geometry-view','slice','category-diagram','slicing-scene'].includes(renderer.operation);
      const canvas = !property || view;
      const inspector = mosaicCanvas || property && !view || renderer.role === 'input' && ['matrix', 'category', 'strand','slice'].includes(renderer.engine);
      // Slicing inputs edit Assets; the dedicated slicing scene owns the canvas.
      const inputOnly = renderer.role === 'input' && (['category', 'slice','strand','matrix'].includes(renderer.engine) || renderer.constructedMatrix);
      renderer.editor.setCanvasActive(visible && canvas && !inputOnly);
      renderer.editor.setInspectorActive(visible && inspector && !renderer.hideInputInspector);
      // The runtime sets host.hidden, so apply the property layout after activation.
      renderer.host.hidden = !visible || !canvas || inputOnly;
      renderer.inspectorHost.hidden = !visible || !inspector || renderer.hideInputInspector;
    }
    function sendPanelWidth(panel) {
      if (panel.definition.id === 'dynkin-starting') panel.propertyRenderer?.editor.objectIO('panel-width', panel.node.getBoundingClientRect().width);
      if (panel.definition.id === 'mosaic-poincare' || panel.definition.id === 'mosaic-homology') {
        panel.propertyRenderer?.editor.objectIO('space-resize');
      }
    }
    function updateDensity(panel) {
      panel.resizePlane?.();
      if (root.MathWorkspaceLoader?.needs(resourcesForPanel(panel))) return;
      if (panel.definition.slicing && panel.definition.input) { const asset = get(panel.assetKey); panel.inputIssues = asset ? slicing.inputIssues(asset,snapshot.assets) : []; }
      if(panel.definition.input==='matrix') { const asset=get(panel.assetKey); panel.inputIssues=[]; if(asset) { try {slicing.materialize(asset,snapshot.assets);}catch(error){panel.inputIssues=[error.message];} } }
      if (['dynkin','strands'].includes(panel.definition.input)) {
        const asset = get(panel.assetKey), parent = get(asset?.data.lie);
        panel.inputIssues = asset ? [...rootObjectIssues(asset, parent), ...(parent ? lieEngineIssues(parent.data, panel.definition.engine) : [])] : [];
      }
      const compact = panel.location !== 'main' || api.split() || panel.node.getBoundingClientRect().width < 600;
      sendPanelWidth(panel);
      panel.node.dataset.density = compact ? 'compact' : 'large';
      for(const renderer of [...panel.renderers.values(),panel.propertyRenderer].filter(Boolean)) renderer.editor.setViewportDensity?.(panel.node.dataset.density);
      const visible = !panel.closed && !panel.collapsed && !panel.node.hidden && !panel.inputIssues?.length && (!panel.definition.input || !!get(panel.assetKey));
      if (panel.definition.input && panel.definition.engine && panel.definition.input!=='character') {
        if (visible && get(panel.assetKey) && !panel.activeRenderer) {
          panel.activeRenderer = createNative(panel, panel.definition.engine, 'input');
          panel.renderers.set('input', panel.activeRenderer); projectInput(panel);
        }
        if (panel.activeRenderer) {
          const asset=get(panel.assetKey);
          panel.activeRenderer.constructedMatrix=panel.definition.input==='matrix'&&!!asset?.data.construction;
          panel.activeRenderer.hideInputInspector=panel.activeRenderer.constructedMatrix||panel.definition.input==='lattice';
          setRendererVisible(panel.activeRenderer, visible);
        }
        return;
      }
      if (panel.propertyRenderer) setRendererVisible(panel.propertyRenderer, visible && !['missing','invalid'].includes(panel.computation.status), true);
    }
    function projectInput(panel) {
      const asset = get(panel.assetKey), renderer = panel.activeRenderer;
      if (!renderer || !asset || panel.inputIssues?.length) return;
      const assets = panel.definition.slicing ? snapshot.assets : asset.kind === 'matrix' ? slicing.closure([keyOf(asset)],snapshot.assets).assets : [asset, ...snapshot.assets.filter(item => asset.kind === 'functor' && item.kind === 'category' || ['dynkin','strands'].includes(asset.kind) && keyOf(item) === asset.data.lie)];
      const signature = JSON.stringify(assets);
      if (renderer.signature === signature) return;
      renderer.applying = true;
      try {
        renderer.editor.applyAssets({ assets }, refOf(asset), null, { mode: 'input', compact: renderer.role === 'compact' });
        renderer.signature = signature;
        if (panel.definition.slicing) {
          const inspector = renderer.inspectorHost;
          const content = inspector.shadowRoot?.querySelector('.workspace-slicing-modify');
          const hasRows = content && Array.from(content.children).some(row => getComputedStyle(row).display !== 'none');
          inspector.toggleAttribute('data-empty-modify', !hasRows);
        }
      }
      finally { renderer.applying = false; }
    }
    function shortSlicingReferenceDetail(asset) {
      const { ambientDimension, rows, cols } = asset.data;
      if (slicing.isAsset(asset) && Number.isInteger(ambientDimension)) {
        return 'ℝ' + String(ambientDimension).replace(/\d/g, digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'[digit]);
      }
      if (asset.kind === 'matrix' && rows != null && cols != null) return `${rows} × ${cols}`;
      return api.displayDefinition(asset);
    }
    function updateSelector(select, spec, definition, value, operandSymbol) {
      const candidates = snapshot.assets.filter(asset => compatible(asset, spec, definition));
      const compact = definition.slicing && definition.input;
      const options = candidates.map(asset => {
        const name = asset.plainName || asset.name;
        const full = asset.kind === 'field' ? `${name} = ${ringNotation(asset.data)}` : `${name} · ${api.displayDefinition(asset)}`;
        const text = operandSymbol && asset.kind === 'young' && asset.type === 'partition' ? `${name} (${(asset.data.rows || []).join(',')})`
          : compact && spec.kind === asset.kind && asset.kind !== 'field' ? `${name} · ${shortSlicingReferenceDetail(asset)}` : full;
        return [asset, text, full];
      });
      const canEdit = !!operandSymbol && !!get(value);
      const signature = JSON.stringify([options.map(([asset, text, full]) => [keyOf(asset), text, full]), canEdit]);
      if (select.dataset.signature !== signature || (value && ![...select.options].some(option => option.value === value))) {
        select.replaceChildren(new Option(spec.emptyLabel || (spec.optional ? 'None (when the rule uses one input)' : `Choose ${operandSymbol || spec.label}…`), ''));
        if (definition.sheafView) {
          const separator = new Option('────────');
          separator.disabled = true;
          select.append(new Option('New variety', ':variety'), new Option('New sheaf…', ':sheaf'), new Option('New map…', ':map'), separator);
        }
        const counts = new Map();
        if (compact) for (const [, text] of options) counts.set(text, (counts.get(text) || 0) + 1);
        for (const [asset, text, full] of options) {
          const option = new Option(counts.get(text) > 1 ? `${text} (${asset.id})` : text, keyOf(asset));
          if (compact) option.title = full;
          select.append(option);
        }
        if (value && !candidates.some(asset => keyOf(asset) === value)) {const existing=get(value);select.append(new Option(existing?(existing.plainName||existing.name)+' · incompatible':'Missing asset', value));}
        if (operandSymbol) {
          const separator = new Option('────────');
          separator.disabled = true;
          select.append(separator, new Option('New Young diagram…', ':new'));
          if (canEdit) select.append(new Option(`Edit ${operandSymbol}…`, ':edit'));
        }
        select.dataset.signature = signature;
      }
      select.value = value || '';
      // An ingredient the object needs can be replaced, not taken away.
      if (definition.slicingScene && spec.id==='frame'||definition.input&&!spec.optional) select.options[0].disabled=!!value;
      if (compact) select.title = select.selectedOptions[0]?.title || '';
    }
    function referenceDrop(target,receive) {
      target.addEventListener('dragover', event => { if (event.dataTransfer?.types.includes('application/x-math-workspace-asset')) event.preventDefault(); });
      target.addEventListener('drop', event => {
        event.preventDefault(); let key = event.dataTransfer?.getData('application/x-math-workspace-asset') || '';
        try { const parsed = JSON.parse(key); key = typeof parsed === 'string' ? parsed : keyOf(parsed); } catch (_) {}
        if (get(key)) receive(key);
      });
    }
    function referenceControl(panel, spec, definition, read, write, actions = {}) {
      const row = element('div', 'workspace-object-reference'), select = element('select', 'workspace-control'); select.dataset.objectReference = spec.id;
      select.setAttribute('aria-label', spec.label);
      const operandSymbol = panel.referenceOperands && { lambda: 'λ', mu: 'μ' }[spec.id];
      const entry = { row, select, spec, definition, read, operandSymbol };
      const commit = value => {
        if (definition.sheafView) {
          select.value = '';
          panel.propertyRenderer?.editor.objectIO('pick', null);
          if (!value) return;
          if (value === ':variety') return panel.createOverviewObject('variety');
          if (value.startsWith(':')) return panel.propertyRenderer.editor.objectIO('pick', value.slice(1));
        }
        write(value);
        if(definition.slicingScene) {
          const refs=panel.computation.refs;
          if(spec.id==='asset'&&value&&get(value)?.kind!=='frame') refs.nodes=[...new Set([...(refs.nodes||[]),value])];
          if(spec.id==='asset'&&get(value)?.kind==='frame') refs.frame=value;
          if(spec.id==='frame'||spec.id==='asset'&&get(value)?.kind==='frame') {
            const frame=get(refs.frame);
            refs.nodes=(refs.nodes||[]).filter(key=>key!==refs.frame&&slicing.fitsFrame(get(key),frame,snapshot.assets));
            if(refs.asset&&refs.asset!==refs.frame&&!slicing.fitsFrame(get(refs.asset),frame,snapshot.assets)) refs.asset='';
          }
        }
        if (definition.overview && value) {
          panel.computation.refs.nodes = [...new Set([...(panel.computation.refs.nodes || []),value])];
          panel.computation.refs.active = value;
        }
        refreshPanel(panel);
        if (definition.overview && value) selectOverviewAsset(panel,value,'add');
      };
      if (definition.sheafView) {
        panel.enableOverviewChoices = enabled => {
          panel.hasVarieties = enabled;
          select.options[2].disabled = select.options[3].disabled = !enabled;
        };
        panel.createOverviewObject = (kind, data) => {
          try {
            const asset = data ? api.create(kind, { data }) : api.create(kind);
            commit(keyOf(asset));
            open(capabilityFor(asset).modify, keyOf(asset), 'side');
          } catch (error) { feedback(panel, error.message, true); }
        };
      }
      const beside = ['lie','field'].includes(spec.kind) || definition.input==='character'&&spec.kind==='young';
      const openInput = (asset, created) => open(spec.kind + '-input', keyOf(asset), 'side', { beside: true, created });
      const create = () => {
        if(actions.create)return actions.create();
        const asset = api.create(spec.kind, spec.requiresField ? {data:{dataType:'rational'}} : spec.subtype ? { type: spec.subtype, ...(spec.subtype === 'grassmannian' ? {data: { r: '2', n: '4' }} : {}) } : {});
        write(keyOf(asset)); refreshPanel(panel);
        if (operandSymbol) return api.edit(refOf(asset));
        if (beside) openInput(asset, true);
      };
      const edit = () => {
        const asset = actions.editAsset ? actions.editAsset() : get(read());
        if (!asset) return;
        const owner = definition.input && panel.location === 'side' && !panel.node.classList.contains('is-pinned') ? panel : null;
        if (owner || actions.editAsset) return open(capabilityFor(asset).modify, keyOf(asset), 'side', { owner });
        return beside ? openInput(asset) : api.edit(refOf(asset));
      };
      select.addEventListener('change', async () => {
        const value = select.value;
        if (!operandSymbol || (value !== ':new' && value !== ':edit')) {
          commit(value);
          return;
        }
        select.value = read();
        try { await (value === ':new' ? create() : edit()); }
        catch (error) { api.status(error.message, 'error'); }
      });
      referenceDrop(select,key=>{ if(compatible(get(key),spec,definition)) commit(key); });
      // LR operands read as a formula: the asset name in the select is the label.
      row.append(operandSymbol ? select : field(spec.label, select));
      panel.selectors.push(entry);
      if (operandSymbol) {
        if (spec.id === 'mu') panel.referenceOperands.append(element('span', '', '⊗'));
        panel.referenceOperands.append(row);
        return;
      }
      panel.references.append(row);
      if (definition.objectView || definition.assetView || definition.id === 'matrix-view') return;
      if (!actions.editOnly)
      row.append(button('+', create, `Create ${spec.label}`));
      if (!definition.input || spec.id !== 'asset') {
        const editButton = button('edit', edit, `Edit ${spec.label}`);
        row.append(editButton);
        if (!actions.editAsset) entry.editButton = editButton;
      }
      if (spec.optional && spec.id !== 'asset' && !definition.geometryView && !definition.input
          && !definition.display && !definition.scene && !definition.slicingScene) {
        panel.referenceAdditions ??= element('div', 'workspace-reference-additions');
        entry.addButton = button(panel.referenceOperands && spec.id === 'nu' ? '+ ν' : `+ ${spec.label}`, () => {
          row.hidden = false;
          select.focus();
          refreshReferenceSelectors(panel);
        }, `Add ${spec.label}`);
        panel.referenceAdditions.append(entry.addButton);
        select.addEventListener('blur', () => {
          if (!read()) queueMicrotask(() => refreshReferenceSelectors(panel));
        });
      }
    }
    function inputFields(panel) {
      const definition = panel.definition;
      if (definition.input !== 'meromorphic') {
        const name = element('input', 'workspace-control workspace-code-control'); name.type = 'text'; name.setAttribute('aria-label', 'Asset name');
        if (definition.slicing||definition.input==='place') name.classList.remove('workspace-code-control');
        panel.name = name; panel.controls.append(field('Name', name));
        listen(name, () => {
          const asset = get(panel.assetKey); if (!asset) return;
          try { api.update(refOf(asset), { name: name.value }); feedback(panel); } catch (error) { feedback(panel, error.message, true); }
        });
      }
      if(meromorphic.kinds.includes(definition.input)){
        panel.refreshFunction=meromorphic.mountInput(panel,{api,get,assets:()=>snapshot.assets,element,button,field,feedback,referenceControl,refreshReferenceSelectors});return;
      }
      if(structures.kinds.includes(definition.input)){structureInputFields(panel);return;}
      if(topology.kinds.includes(definition.input)){
        if(definition.input==='dual-graph'){
          const data=()=>get(panel.assetKey).data,commit=patch=>api.update(refOf(get(panel.assetKey)),{data:{...data(),...patch}});
          const type=element('select','workspace-control'),base=element('select','workspace-control');
          type.setAttribute('aria-label','Type');
          type.append(new Option('Dual graph','dual'),new Option('Metric graph','metric'));
          type.onchange=()=>commit({metric:type.value==='metric'});
          panel.controls.append(field('Type',type));
          base.setAttribute('aria-label','Base point');base.onchange=()=>commit({base:base.selectedIndex});
          const lengths=element('div','workspace-graph-lengths'),row=element('div','workspace-field workspace-field-inline');
          row.append(element('span','input-label','Edge lengths'),lengths);
          const controls=element('div','workspace-form-fields'),label=(v,i)=>v+root.MathWorkspacePlaces.subscript(i+1);
          controls.append(row,field('Base point',base),button('Create Jacobian',()=>api.create('lattice',{data:{basisMode:'graph-cycles',graph:panel.assetKey}})));
          panel.controls.append(controls);
          const focus=i=>{for(const p of panels.values())if(p.definition.id==='dual-graph-view'&&p.computation.refs.asset===panel.assetKey)p.propertyRenderer?.editor.objectIO('edge-focus',i);};
          panel.refreshGraph=({data:d})=>{
            type.value=d.metric?'metric':'dual';controls.hidden=!d.metric;row.hidden=!d.edges.length;
            if(base.length!==d.genera.length)base.replaceChildren(...d.genera.map((_,i)=>new Option(label('v',i),i)));
            base.selectedIndex=d.base;
            if(lengths.childElementCount!==d.lengths.length)lengths.replaceChildren(...d.lengths.map((_,i)=>{
              const box=element('input','workspace-control'),name=label('e',i);
              box.type='number';box.step='any';box.min='0';box.setAttribute('aria-label','Length of '+name);
              box.onfocus=()=>focus(i);box.onblur=()=>focus(null);
              listen(box,event=>{
                const x=box.valueAsNumber,values=data().lengths;
                if(x>0&&x!==values[i])commit({lengths:values.with(i,x)});
                else if(event.type==='change')sync(box,values[i]);
              });
              return field(name,box);
            }));
            d.lengths.forEach((value,i)=>sync(lengths.children[i].lastChild,value));
          };
        }
        panel.topologyInput=root.MathWorkspaceTopologyUI.mountInput(panel.controls,{read:()=>get(panel.assetKey),assets:()=>snapshot.assets,update:data=>{const a=get(panel.assetKey);if(a)api.update(refOf(a),{data});},feedback:(text,error)=>feedback(panel,text,error),open,generatePreset,inlineMath:api.inlineAssetMath,kind:definition.input});
        return;
      }
      if (definition.slicing) { slicingInputFields(panel); return; }
      if (definition.input==='place') { placeInputFields(panel); return; }
      if(definition.input==='mosaic-diagram'){
        referenceControl(panel,slot('space','Mosaic space','mosaic-space'),definition,()=>get(panel.assetKey)?.data.space||'',value=>{const asset=get(panel.assetKey);if(asset)api.update(refOf(asset),{data:{...asset.data,space:value}});});
        const type=element('select','workspace-control'),preset=element('select','workspace-control');
        const presets=topology.presets.knot.filter(p=>p.tiles);
        type.dataset.mosaicDiagramType='';preset.dataset.mosaicPreset='';
        type.append(new Option('Knot / link','link'),new Option('Graph','dual'));
        preset.append(new Option('Choose a preset…',''),...presets.map(p=>new Option(p.label,p.id)));
        panel.controls.append(field('Diagram',type),field('Preset',preset));
        panel.refreshMosaic=asset=>{
          type.value=asset.data.diagramType;
          preset.value=mosaic.presetId(asset.data,presets);
          panel.inputIssues=mosaic.issues(asset,snapshot.assets);
          feedback(panel,panel.inputIssues.join(' '),!!panel.inputIssues.length);
        };
        type.addEventListener('change',()=>{
          const asset=get(panel.assetKey);if(!asset)return;
          if(type.value==='link'&&asset.data.diagramType==='dual'&&asset.data.tiles.some(t=>t.tile.type==='vertex')
              &&!root.confirm('All the vertex tiles will be removed. Continue?')){type.value='dual';return;}
          try{api.update(refOf(asset),{data:mosaic.withDiagramType(asset.data,type.value)});}
          catch(error){type.value=asset.data.diagramType;feedback(panel,error.message,true);}
        });
        preset.addEventListener('change',()=>{
          const asset=get(panel.assetKey),choice=presets.find(p=>p.id===preset.value);
          if(!asset||!choice)return;
          try{api.update(refOf(asset),{data:mosaic.presetDiagram(get(asset.data.space),choice)});}
          catch(error){preset.value=mosaic.presetId(asset.data,presets);feedback(panel,error.message,true);}
        });
        return;
      }
      if(definition.input==='mosaic-space'){
        const {tk,spacePresets,spacePreset,spacePresetId}=mosaic;
        const preset=element('select','workspace-control');
        preset.dataset.mosaicPreset='';
        preset.add(new Option(tk('choose'),''));
        for(const [name,ids] of Object.entries(spacePresets)){
          const group=element('optgroup');
          group.label=tk(name);
          group.append(...ids.map(id=>new Option(tk(id),id)));
          preset.append(group);
        }
        panel.controls.prepend(field(tk('preset'),preset));
        preset.onchange=()=>{
          const asset=get(panel.assetKey);
          if(preset.value)api.update(refOf(asset),{data:spacePreset(preset.value)});
          else preset.value=spacePresetId(asset.data);
        };
        const commit=patch=>{
          const asset=get(panel.assetKey);
          if(asset)api.update(refOf(asset),{data:mosaic.reshape(asset.data,patch)});
        };
        const choice=(key,label,values)=>{
          const select=element('select','workspace-control');
          select.dataset.mosaicField=key;
          for(const value of values)select.add(new Option(value[0].toUpperCase()+value.slice(1),value));
          select.addEventListener('change',()=>commit({[key]:select.value}));
          panel.controls.append(field(label,select));
          return select;
        };
        const lattice=choice('lattice','Lattice',['hexagonal','square']);
        const boundary=choice('boundary','Boundary',['grid','wrapped','glued']);
        const size=element('span','workspace-reference-additions');
        size.style.flexWrap='nowrap';
        size.style.alignItems='center';
        const dimension=(key,label)=>{
          const input=element('input','workspace-control');
          Object.assign(input,{type:'number',min:'2',max:'20',step:'1'});
          input.dataset.mosaicField=key;
          input.setAttribute('aria-label',label);
          listen(input,()=>{
            if(input.value&&input.validity.valid)commit({[key]:input.valueAsNumber});
            else sync(input,get(panel.assetKey)?.data[key]);
          });
          return input;
        };
        const rows=dimension('rows','Rows'),cols=dimension('cols','Columns');
        size.append(rows,'×',cols);
        panel.controls.append(field('Size',size));
        panel.refreshMosaic=({data})=>{
          preset.value=spacePresetId(data);
          lattice.value=data.lattice;
          boundary.value=data.boundary;
          sync(rows,data.rows);
          sync(cols,data.cols);
        };
        return;
      }
      if (definition.input === 'number') {
        referenceControl(panel,slot('field','Coefficient ring','field'),definition,()=>get(panel.assetKey)?.data.field||'',value=>{
          const asset=get(panel.assetKey);if(asset)try{api.update(refOf(asset),{data:{...asset.data,field:value}});feedback(panel);}catch(error){feedback(panel,error.message,true);}
        });
        const mode=element('select','workspace-control');mode.setAttribute('aria-label','Number mode');mode.append(new Option('Symbolic','symbolic'),new Option('Value','value'));
        const value=element('input','workspace-control workspace-code-control');value.type='text';value.setAttribute('aria-label','Number value');value.spellcheck=false;
        const replace=element('input');replace.type='checkbox';replace.setAttribute('aria-label','Substitute value in calculations');
        const positive=element('input');positive.type='checkbox';positive.setAttribute('aria-label','Assume positive');
        const commit=()=>{
          const asset=get(panel.assetKey);if(!asset)return;
          panel.numberDraftMode={key:panel.assetKey,mode:mode.value,value:value.value,replace:replace.checked,positive:positive.checked};
          if(mode.value==='value'&&root.MathWorkspaceLoader?.needs(['matrix']))return;
          try{api.update(refOf(asset),{data:{...asset.data,hasValue:mode.value==='value',value:value.value,replaceWithValue:replace.checked,positive:positive.checked}});panel.numberDraftMode=null;feedback(panel);}catch(error){feedback(panel,error.message,true);}
        };
        mode.addEventListener('change',()=>{
          replace.checked=mode.value==='value';panel.numberValueRow.hidden=panel.numberReplaceRow.hidden=mode.value!=='value';panel.numberPositiveRow.hidden=mode.value==='value';commit();
          const loader=root.MathWorkspaceLoader,task='number-value:'+panel.id,key=panel.assetKey;
          loader?.cancel(task);
          if(mode.value==='value'&&loader?.needs(['matrix']))loader.perform(task,['matrix'],'Number arithmetic',()=>{
            if(panels.get(panel.id)===panel&&panel.assetKey===key&&mode.value==='value')commit();
          },error=>feedback(panel,error.message,true));
        });listen(value,commit);replace.addEventListener('change',commit);positive.addEventListener('change',commit);
        panel.numberControls={mode,value,replace,positive};panel.numberValueRow=field('Value',value);panel.numberReplaceRow=field('Substitute value in calculations',replace);panel.numberPositiveRow=field('Assume positive',positive);
        panel.controls.append(field('Mode',mode),panel.numberValueRow,panel.numberReplaceRow,panel.numberPositiveRow,element('p','workspace-card-context','Choose Asset in a variety’s Genus or a sheaf’s Rank to use this Number. References follow renames and shared value changes.'));
      } else if (definition.input === 'field') {
        const type=element('select','workspace-control'); type.setAttribute('aria-label','Coefficient type'); type.append(...coefficientTypes.map(([value,label])=>new Option(label,value))); panel.coefficientType=type;
        const prime=element('input','workspace-control'); prime.type='number'; prime.min='2'; prime.max='999983'; prime.step='1'; prime.setAttribute('aria-label','Prime');
        const variables=element('input','workspace-control'); variables.type='text'; variables.setAttribute('aria-label','Variables');
        const symbol=element('input','workspace-control'); symbol.type='text'; symbol.setAttribute('aria-label','Generator');
        const polynomial=element('input','workspace-control workspace-code-control'); polynomial.type='text'; polynomial.setAttribute('aria-label','Defining polynomial');
        const degree=element('input','workspace-control');degree.type='number';degree.min='1';degree.max='64';degree.step='1';degree.setAttribute('aria-label','Finite-field degree');
        const functionGenerator=element('input','workspace-control');functionGenerator.type='text';functionGenerator.setAttribute('aria-label','Algebraic generator');
        const functionPolynomial=element('input','workspace-control');functionPolynomial.type='text';functionPolynomial.setAttribute('aria-label','Algebraic relation (optional)');
        panel.fieldControls={finiteFieldPrime:prime,finiteFieldDegree:degree,rationalFunctionVariables:variables,numberFieldSymbol:symbol,numberFieldPolynomial:polynomial,functionFieldGenerator:functionGenerator,functionFieldPolynomial:functionPolynomial}; panel.fieldRows={};
        referenceControl(panel,slot('constantField','Constant field','field',{requiresField:true}),definition,()=>get(panel.assetKey)?.data.constantField||'',value=>{const asset=get(panel.assetKey);if(asset)try{api.update(refOf(asset),{data:{...asset.data,constantField:value}});feedback(panel);}catch(error){feedback(panel,error.message,true);}});
        panel.fieldRows.constantField=panel.selectors.find(entry=>entry.spec.id==='constantField').row;
        const commit=()=>{
          const asset=get(panel.assetKey); if(!asset)return;
          try {
            const data={...asset.data,dataType:type.value};
            if(['finite-field','finite-extension'].includes(type.value)) { if(!prime.value.trim())return; data.finiteFieldPrime=Number(prime.value); }
            if(type.value==='finite-extension')data.finiteFieldDegree=degree.value.trim()?Number(degree.value):asset.data.finiteFieldDegree??2;
            if(['rational-function','function-field'].includes(type.value)) { if(!variables.value.trim())return; data.rationalFunctionVariables=variables.value.split(',').map(v=>v.trim()); }
            if(type.value==='function-field'){
              if(!data.constantField)data.constantField=keyOf(api.ensureDefault('field',{data:{dataType:'rational'}}));
              data.functionFieldGenerator=functionGenerator.value||data.functionFieldGenerator||'u';data.functionFieldPolynomial=functionPolynomial.value;
            }
            if(type.value==='number-field') { if(!symbol.value.trim()||!polynomial.value.trim())return; data.numberFieldSymbol=symbol.value;data.numberFieldPolynomial=polynomial.value; }
            api.update(refOf(asset),{data:normalize('field','field',data)}); feedback(panel);
          } catch(error) { feedback(panel,error.message,true); }
        };
        type.addEventListener('change',commit); panel.controls.append(field('Type',type));
        for(const [key,control] of Object.entries(panel.fieldControls)) { listen(control,commit); const row=field(control.getAttribute('aria-label'),control);if(key.endsWith('Polynomial'))row.classList.remove('workspace-field-inline');panel.fieldRows[key]=row;panel.controls.append(row); }
        panel.functionFieldNote=element('p','workspace-card-context','Leave the algebraic relation empty for k(t₁,…,tₙ). Otherwise give a polynomial in the algebraic generator over this rational function field. This is a declared field presentation; irreducibility is not verified.');panel.controls.append(panel.functionFieldNote);
      } else if (definition.input === 'matrix') {
        const mode = element('select','workspace-control'); mode.setAttribute('aria-label','Matrix construction'); mode.append(new Option('Manual matrix','manual'),new Option('Simple roots from Lie type','simple-roots'),new Option('Fundamental weights from Lie type','fundamental-weights')); panel.matrixConstruction = mode;
        mode.addEventListener('change',()=>{
          const key=panel.assetKey,selection=mode.value,loader=root.MathWorkspaceLoader,task='matrix-construction:'+panel.id;
          const apply=()=>{
            const asset=get(key);
            if(!asset||panel.assetKey!==key||mode.value!==selection||panels.get(panel.id)!==panel)return;
            const data={...asset.data};
            if(selection==='manual'){
              try { Object.assign(data,slicing.materialize(asset,snapshot.assets).data); } catch(_) {}
              delete data.construction;delete data.field;
            }else{delete data.field;data.construction={lie:asset.data.construction?.lie||'',basis:selection};}
            api.update(refOf(asset),{data});if(selection==='manual')ensureMatrixField(key);
          };
          if((selection!=='manual'||get(key)?.data.construction)&&loader?.needs(['slice']))loader.perform(task,['slice'],'Lie type matrix construction',apply,error=>feedback(panel,error.message,true));
          else {loader?.cancel(task);apply();}
        });
        panel.controls.append(field('Construction',mode));
        referenceControl(panel,slot('field','Coefficient ring','field'),definition,()=>get(panel.assetKey)?.data.field||'',value=>{
          const asset=get(panel.assetKey); if(!asset)return;
          if(value)api.update(refOf(asset),{data:{...asset.data,field:value}});
          else { const data={...slicing.materialize(asset,snapshot.assets).data};delete data.field;api.update(refOf(asset),{data});ensureMatrixField(panel.assetKey); }
        },{create:()=>{const asset=get(panel.assetKey);if(!asset)return;const data=get(asset.data.field)?.data || normalize('field','field',asset.data);const parent=api.create('field',{data});api.update(refOf(asset),{data:{...asset.data,field:keyOf(parent)}});open('field-input',keyOf(parent),'side',{created:true});}});
        referenceControl(panel,lie(),definition,()=>get(panel.assetKey)?.data.construction?.lie||'',value=>{ const asset=get(panel.assetKey); if(asset?.data.construction) api.update(refOf(asset),{data:{...asset.data,construction:{...asset.data.construction,lie:value}}}); });
        panel.selectors.filter(entry=>['field','lie'].includes(entry.spec.id)).forEach(entry=>panel.controls.append(entry.row));
      } else if (definition.input === 'young') {
        const type = element('select', 'workspace-control'); type.append(new Option('Young diagram', 'partition'), new Option('Generalized rows', 'generalized')); panel.youngType = type;
        const rows = element('input', 'workspace-control workspace-code-control'); rows.type = 'text'; rows.placeholder = 'e.g. 4, 2, 1'; rows.setAttribute('aria-label', 'Young diagram rows'); panel.rows = rows;
        const commit = () => {
          const asset = get(panel.assetKey); if (!asset) return;
          try { api.update(refOf(asset), { type: type.value, data: normalize('young', type.value, { partition: rows.value }) }); feedback(panel); } catch (error) { feedback(panel, error.message, true); }
        };
        listen(rows, commit); type.addEventListener('change', commit);
        panel.controls.append(field('Type', type), field('Rows', rows));
        const actions = element('div', 'workspace-form-actions');
        actions.append(button('clear', () => { const asset = get(panel.assetKey); if (asset) api.update(refOf(asset), { data: normalize('young', asset.type, { rows: [] }) }); }), button('transpose', () => {
          const asset = get(panel.assetKey); if (!asset || asset.type !== 'partition') return;
          const rows = Array.from({ length: asset.data.rows[0] || 0 }, (_, col) => asset.data.rows.filter(row => row > col).length);
          api.update(refOf(asset), { data: normalize('young', 'partition', { rows }) });
        })); panel.controls.append(actions);
      } else if (definition.input === 'lie') {
        const family = element('select', 'workspace-control'); family.append(...types.map(type => new Option(type, type))); panel.family = family;
        const rank = element('input', 'workspace-control'); rank.type = 'number'; rank.min = '0'; rank.step = '1'; rank.value = '3'; panel.rank = rank;
        const commit = () => { const asset = get(panel.assetKey); if (!asset) return; try { api.update(refOf(asset), { data: normalize('lie', 'simple', { family: family.value, rank: rank.value }) }); feedback(panel); } catch (error) { feedback(panel, error.message, true); } };
        listen(rank, commit); family.addEventListener('change', commit);
        panel.controls.append(field('Type', family), field('Rank', rank));
      } else if (['dynkin','strands'].includes(definition.input)) {
        referenceControl(panel, definition.input === 'strands' ? classicalLie() : lie(), definition,
          () => get(panel.assetKey)?.data.lie || '', value => { const asset = get(panel.assetKey); if (asset) api.update(refOf(asset), { data: { ...asset.data, lie: value } }); });
        panel.derivedLabel = element('p', 'workspace-status'); panel.controls.append(panel.derivedLabel);
        if (definition.input === 'strands') {
          const actions = element('div', 'workspace-form-actions'); actions.append(button('clear', () => { const asset = get(panel.assetKey); if (asset) api.update(refOf(asset), { data: { ...asset.data, generators: [] } }); }));
          panel.controls.append(actions);
        }
      } else if (definition.input === 'functor') {
        for (const endpoint of ['domain', 'codomain']) referenceControl(panel, slot(endpoint, endpoint === 'domain' ? 'Domain' : 'Codomain', 'category'), definition,
          () => get(panel.assetKey)?.data[endpoint] || '', value => {
            const asset = get(panel.assetKey); if (asset) api.update(refOf(asset), { data: { ...asset.data, [endpoint]: value } });
          });
      }
    }
    function numberFieldReference(panel,id,write) {
      const read=()=>{
        const key=get(panel.assetKey)?.data[id];
        return slicing.isNumberField(get(key))?key:'';
      };
      referenceControl(panel,slot(id,slicing.numberFieldLabel,'field',{numberFieldOnly:true}),panel.definition,read,write,{
        create:()=>{
          const ring=api.create('field',{data:{dataType:'number-field'}});
          write(keyOf(ring));
          open('field-input',keyOf(ring),'side');
        }
      });
    }
    function placeInputFields(panel) {
      const commit=patch=>{
        const asset=get(panel.assetKey);
        if(asset) api.update(refOf(asset),{data:{...asset.data,...patch}});
      };
      numberFieldReference(panel,'field',field=>commit({field,factor:'',embeddingIndex:null}));
      const type=element('select','workspace-control');
      type.append(...places.types.map(([value,label])=>new Option(label,value)));
      type.addEventListener('change',()=>commit({placeType:type.value,embeddingIndex:null}));
      const prime=element('input','workspace-control'); prime.type='number'; prime.min='2'; prime.step='1';
      prime.setAttribute('aria-label','Rational prime');
      root.CalculatorInputSettings.listenEditable(prime,'change',()=>{
        if(prime.value!==''&&prime.validity.valid) commit({p:Number(prime.value),factor:''});
      });
      const factor=element('select','workspace-control');
      factor.addEventListener('change',()=>commit({factor:factor.value?factor.value.split(','):''}));
      const embedding=element('select','workspace-control');
      embedding.addEventListener('change',()=>{if(embedding.value!=='') commit({embeddingIndex:Number(embedding.value)});});
      const rows=[field('Rational prime',prime),field('Factor mod p',factor),field('Embedding',embedding)];
      panel.placeInput={type,prime,factor,embedding,rows};
      panel.controls.append(field('Type',type),...rows);
    }
    function refreshPlaceInput(panel,asset) {
      const {type,prime,factor,embedding,rows}=panel.placeInput, data=asset.data;
      const {data:resolved,ring,factors,count,offset,embeddings,issue}=slicing.placeSource(asset,snapshot.assets);
      type.value=data.placeType;
      const finite=data.placeType==='finite';
      rows[0].hidden=rows[1].hidden=!finite; rows[2].hidden=finite;
      if(finite) {
        sync(prime,data.p);
        const symbol=ring?.data.numberFieldSymbol||'a';
        const options=(factors||[]).map(({factor,e,f})=>new Option(`${places.factorText(factor,data.p,symbol)} (e=${e}, f=${f})`,factor.join(',')));
        factor.replaceChildren(new Option('Choose a factor…',''),...options);
        factor.value=Array.isArray(resolved.factor)?resolved.factor.join(','):'';
        factor.disabled=!options.length;
      } else {
        const options=Array.from({length:count??0},(_,i)=>{
          const z=embeddings?.[i], detail=typeof z==='number'?z.toPrecision(6):z?`${z.re.toPrecision(5)} + ${z.im.toPrecision(5)}i`:'';
          return new Option('∞'+places.subscript(offset+i+1)+(detail?' · '+detail:''),String(offset+i));
        });
        embedding.replaceChildren(new Option('Choose an embedding…',''),...options);
        embedding.value=data.embeddingIndex==null?'':String(data.embeddingIndex);
        embedding.disabled=!options.length;
      }
      feedback(panel,issue,!!issue);
    }
    const characterLie = data => get(data?.lattice)?.data.lie;
    const characterHistory=[];
    function undoCharacter(e,keys) {
      if(!(e.ctrlKey||e.metaKey)||e.key!=='z') return;
      const i=characterHistory.findLastIndex(h=>keys.includes(h.key));
      if(i<0) return;
      const [{key,before,after}]=characterHistory.splice(i,1), asset=get(key);
      if(asset.data.expression===after) api.update(refOf(asset),{data:{...asset.data,...before}});
      e.preventDefault();
    }
    const parse=(text,data)=>slicing.parseCharacter(text,get(characterLie(data))?.data||{},snapshot.assets,data.diagrams);
    function writeCharacter(key,text,edit) {
      const asset=get(key), {data}=asset, tree=parse(text,data);
      if(typeof tree==='string') return tree;
      const {expression,diagrams}=tree, last=characterHistory.at(-1);
      if(expression===data.expression&&String(diagrams)===String(data.diagrams)) return '';
      try { api.update(refOf(asset),{data:{...data,expression,diagrams,shown:{}}}); }
      catch(error) { return error.message; }
      if(edit&&last?.edit===edit&&last.key===key) last.after=expression;
      else characterHistory.push({key,before:{expression:data.expression,diagrams:data.diagrams,shown:{}},after:expression,edit});
      return '';
    }
    function pickWeight(key,input,pick,subtract,mouse) {
      if(input?.formulaEdit) return input.insert(subtract?'−':'',pick,mouse);
      const asset=get(key), value=slicing.characterText(asset.data,snapshot.assets);
      const {a,b,text}=formulaChange(value,0,0,subtract?'−':'',null,pick);
      const next=value.slice(0,a)+text+value.slice(b);
      return writeCharacter(key,next)||(!input?(asset.plainName||asset.name)+' = '+next:'');
    }
    function characterInput(panel,commit) {
      const list=element('div','workspace-card-options'), tools=element('div','workspace-form-actions');
      const block=element('div','workspace-character-terms workspace-form-fields'), row=element('div','workspace-check');
      const basis=element('div','workspace-reference-additions workspace-card-context','Write in');
      const check=label=>Object.assign(element('input'),{type:'checkbox',ariaLabel:label});
      const all=check('Terms'), header=element('label','workspace-check'), formula=element('input','workspace-control');
      const line=field('',formula);
      header.append(all,'Terms'); formula.ariaLabel='Formula'; tools.hidden=true;
      const current=()=>get(panel.assetKey)?.data, label=t=>t.module+'('+t.weight.join(', ')+')';
      let pointed, terms=[], rendered, writing, error;
      function preview(event) {
        if(panel.formulaEdit) panel.formulaEdit.inserted=!event;
        writing=true;
        error=writeCharacter(panel.assetKey,formula.value,panel.formulaEdit);
        writing=false;
        feedback(panel,panel.characterNote,!!panel.characterNote);
      }
      root.CalculatorInputSettings.listenEditable(formula,'input',preview,{commitHandled:true});
      formula.onblur=()=>feedback(panel,error||panel.characterNote,!!(error||panel.characterNote));
      formula.onfocus=()=>{
        root.CalculatorInputSettings.syncEditableValue(formula,slicing.editPowers(formula.value),{force:true});
        formula.onclick=()=>{
          formula.onclick=null;
          const {value,selectionStart:at,selectionEnd:end}=formula, term=[...value.matchAll(/[VM]\([^()]*\)/g)].find(t=>t.index<at&&at<t.index+t[0].length);
          if(at===end) formula.setSelectionRange(term?.index??0,term?term.index+term[0].length:value.length);
        };
        panel.formulaEdit ||= {}; tools.hidden=false;
        document.addEventListener('pointerdown',finish,true);
        document.addEventListener('keydown',finish,true);
      };
      function finish(e) {
        const scene=e.composedPath().find(n=>n.dataset?.workspaceScene);
        const picture=scene&&[...panels.values()].find(p=>p.propertyRenderer?.editor.shadow===scene.getRootNode());
        if(e.type==='pointerdown' ? panel.node.contains(e.target)||picture?.computation.refs.nodes.includes(panel.assetKey)
          : e.isComposing||!['Escape','Enter'].includes(e.key)) return;
        if(e.key==='Escape'&&error) { error=''; root.CalculatorInputSettings.syncEditableValue(formula,rendered,{force:true}); }
        formula.blur(); tools.hidden=true; panel.formulaEdit=null;
        if(!error) sync(formula,rendered);
        feedback(panel,error||panel.characterNote,!!(error||panel.characterNote));
        document.removeEventListener('pointerdown',finish,true);
        document.removeEventListener('keydown',finish,true);
      }
      block.onkeydown=e=>{
        if(e.target!==formula||panel.formulaEdit?.inserted) undoCharacter(e,[panel.assetKey]);
        if(e.target===formula&&e.defaultPrevented&&e.key==='z') root.CalculatorInputSettings.syncEditableValue(formula,rendered,{force:true});
      };
      for(const [module,name] of [['V','irreducibles V'],['M','Verma modules M']]) {
        const choice=button(module,()=>{
          if(choice.reason) return feedback(panel,choice.reason,true);
          if(module!==current().basis) commit({basis:module,shown:{}});
        },'Write in '+name);
        basis.append(choice);
      }
      function highlight(row,term) {
        if(pointed) pointed.style.background='';
        pointed=row; panel.pointedTerm=term;
        if(row) row.style.background='color-mix(in srgb, var(--accent) 12%, var(--surface))';
        for(const p of panels.values()) if(p.definition.slicingScene&&p.computation.refs.nodes.includes(panel.assetKey))
          p.propertyRenderer?.editor.objectIO('term-focus',term&&panel.assetKey+term.module+term.weight);
      }
      function show(terms,patch) {
        const shown={...current().shown};
        for(const t of terms) {
          const key=t.module+t.weight, value={on:t.on,coefficient:t.shown??t.coefficient,...patch};
          if(value.on&&value.coefficient===t.coefficient) delete shown[key];
          else shown[key]=value;
        }
        commit({shown});
      }
      all.onchange=()=>show(terms,{on:all.checked});
      const diagramSpec=slot('diagram','Diagram','young',{subtype:'partition'});
      panel.insert=(token,pick,mouse,diagram)=>{
        if(token==='S_λ') diagram ||= get(current().diagrams[0])||snapshot.assets.find(a=>compatible(a,diagramSpec,panel.definition))
          ||api.create('young',{type:'partition',data:{rows:[]}});
        const {value,selectionStart:at,selectionEnd:end}=formula;
        const {a,b,text,from,to}=formulaChange(value,at,end,token,parse(value,current()),pick,diagram);
        formula.setRangeText(text,a,b);
        formula.setSelectionRange(from,to);
        preview();
        if(mouse) formula.focus({preventScroll:true});
      };
      tools.onmousedown=e=>e.preventDefault();
      formula.addEventListener('blur',()=>{ if(!error) sync(formula,rendered); });
      for(const tokens of [['V()','M()','+','−','⊗'],['⊗ⁿ','Sⁿ','Λⁿ','S_λ']]) {
        const row=element('div','workspace-form-actions');
        for(const token of tokens) {
          row.append(button(token.replace('()','( )'),()=>panel.insert(token)));
          if(token==='S_λ') row.lastChild.innerHTML='S<sub>λ</sub>';
        }
        tools.append(row);
      }
      referenceDrop(formula,key=>{
        if(!compatible(get(key),diagramSpec,panel.definition)) return;
        formula.focus({preventScroll:true});
        panel.insert('S_λ',null,true,get(key));
      });
      referenceControl(panel,lie(),panel.definition,()=>characterLie(current()),value=>{
        const parent=get(value);
        commit({lattice:parent?keyOf(api.ensureDefault('lattice',root.MathWorkspaceDefaults.weightLattice(parent.data.rank,value))):''});
      });
      const actions=element('div','workspace-form-actions'); actions.hidden=true;
      actions.append(button('Save as new',()=>{
        const expression=terms.filter(t=>t.on&&(t.shown??t.coefficient)).map((t,i)=>{
          const c=t.shown??t.coefficient;
          return (c<0?'− ':i?'+ ':'')+(Math.abs(c)===1?'':Math.abs(c)+' ')+label(t).replaceAll('-','−');
        }).join(' ');
        const asset=api.create('character',{data:{...current(),expression,diagrams:[],shown:{}}});
        open('character-input',keyOf(asset),'side');
      }));
      row.append(header,basis); block.append(line,tools,panel.message,row,list); panel.controls.append(block,actions);
      const fixedRows=panel.selectors.length;
      function diagramRows(ids) {
        if(ids.length===panel.selectors.length-fixedRows) return;
        for(const {row} of panel.selectors.splice(fixedRows)) row.remove();
        ids.forEach((_,i)=>{
          referenceControl(panel,{...diagramSpec,id:'diagram'+i},panel.definition,()=>current().diagrams[i],value=>{
            if(!value) return;
            const data={...current(),diagrams:current().diagrams.map((id,j)=>i===j?value:id)};
            writeCharacter(panel.assetKey,slicing.characterText(data,snapshot.assets));
          });
          block.before(panel.selectors.at(-1).row);
        });
        refreshReferenceSelectors(panel);
      }
      panel.refreshCharacter=(data,name)=>{
        const result=slicing.characterTerms(get(panel.assetKey),snapshot.assets);
        terms=result.terms;
        const count=terms.filter(t=>t.on).length, inM=data.basis==='M'||terms.some(t=>t.module==='M');
        diagramRows(data.diagrams);
        panel.characterNote=result.note;
        const plain=terms.every(t=>t.on&&t.shown===undefined);
        // Once used, the button keeps its place. Otherwise the list jumps when the last term is ticked.
        if(!plain) actions.hidden=false;
        actions.style.visibility=plain?'hidden':'';
        all.checked=count>0&&count===terms.length; all.indeterminate=count>0&&count<terms.length;
        line.firstChild.textContent=name+' =';
        if(list.dataset.rows!==JSON.stringify(terms.map(label))) {
          if(pointed) highlight();
          list.dataset.rows=JSON.stringify(terms.map(label));
          list.replaceChildren(...terms.map((t,i)=>{
            const row=element('div','workspace-check workspace-card-option'), on=check(label(t)), input=element('input','workspace-control');
            row.onpointerenter=()=>highlight(row,terms[i]);
            row.onpointerleave=e=>{if(e.pointerType==='mouse') highlight();};
            input.size=5; input.setAttribute('aria-label','Coefficient of '+label(t));
            const update=patch=>show([terms[i]],patch);
            on.onchange=()=>update({on:on.checked});
            root.CalculatorInputSettings.listenEditable(input,'input',()=>{},{commitHandled:true});
            input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing) input.blur();};
            input.onchange=()=>{
              const shown=Number(input.value), term=terms[i];
              if(input.value.trim()&&Number.isSafeInteger(shown)) update({coefficient:shown});
              else root.CalculatorInputSettings.syncEditableValue(input,term.shown??term.coefficient,{force:true});
            };
            const name=element('label','',label(t)); name.onclick=()=>on.click();
            row.append(on,input,name);
            if(t.module==='V') row.append(element('small'));
            return row;
          }));
        }
        terms.forEach((t,i)=>{
          const row=list.children[i]; row.style.opacity=t.on?'':'.5';
          row.firstChild.checked=t.on; sync(row.children[1],t.shown??t.coefficient);
          if(t.module==='V') row.lastChild.textContent='dim '+t.dimension;
        });
        const text=slicing.characterText(data,snapshot.assets);
        if(!writing&&text!==rendered&&sync(formula,text)) error='';
        rendered=text;
        basis.hidden=!terms.length&&!(result.note&&data.basis==='M');
        for(const choice of basis.children) {
          const m=choice.textContent==='M';
          choice.ariaPressed=String(m===inM);
          choice.reason=!m&&result.inV===false?'These terms are not a finite sum of irreducibles.':'';
          choice.ariaDisabled=String(!!choice.reason);
        }
      };
    }
    function slicingInputFields(panel) {
      const definition=panel.definition,kind=definition.input;
      const commit=patch=>{ const asset=get(panel.assetKey); if(asset) api.update(refOf(asset),{data:normalize(asset.kind,asset.type,{...asset.data,...patch})}); };
      let dimensionRow;
      if(kind!=='variety'&&kind!=='character') {
        const n=element('input','workspace-control'); n.type='number'; n.min='2'; n.max='8'; n.step='1'; n.setAttribute('aria-label','Ambient dimension'); panel.dimension=n;
        const saveDimension=()=>{
          const asset=get(panel.assetKey), value=Number(n.value);
          if(!asset||n.hidden||!n.value||!n.validity.valid) return;
          if(value===asset.data.ambientDimension) {
            if(panel.dimensionError) { panel.dimensionError=''; refreshSlicingInput(panel,asset); }
            return;
          }
          try {
            const data=slicing.resize(asset,value);
            panel.dimensionError='';
            api.update(refOf(asset),{data});
          } catch(error) {
            panel.dimensionError=error.message;
            feedback(panel,error.message,true);
          }
        };
        root.CalculatorInputSettings.listenEditable(n,'input',saveDimension,{commitHandled:true});
        n.addEventListener('blur',()=>{
          const asset=get(panel.assetKey);
          if(asset) sync(n,slicing.derivedDimension(asset,snapshot.assets)?.n??asset.data.ambientDimension);
        });
        const derived=element('span','workspace-dimension-derived'); derived.hidden=true;
        const value=element('span'), hint=element('span','workspace-dimension-hint');
        derived.append(value,hint);
        panel.dimensionDerived=derived; panel.dimensionValue=value; panel.dimensionHint=hint;
        const dimensionField=field('Dimension',n); dimensionField.append(derived);
        dimensionRow=dimensionField; panel.controls.append(dimensionRow);
        if(kind==='cone') {
          panel.chartRing=element('span','workspace-dimension-derived');
          panel.controls.append(Object.assign(field('Ring',panel.chartRing),{hidden:true}));
        }
      }
      if(kind==='polytope') {
        const type=element('select','workspace-control'); type.append(...slicing.subtypes.polytope.map(([v,t])=>new Option(t,v)));
        type.addEventListener('change',()=>{const a=get(panel.assetKey); if(a) api.update(refOf(a),{type:type.value,data:normalize(a.kind,type.value,a.data)});}); panel.controls.insertBefore(field('Type',type),dimensionRow);
        referenceControl(panel,slot('fan','Fan','fan'),definition,()=>get(panel.assetKey)?.data.fan||'',fan=>commit({fan}));
        const row=panel.selectors.find(entry=>entry.spec.id==='fan').row;
        panel.controls.insertBefore(row,dimensionRow);
        const box=element('input','workspace-control'); box.type='text'; box.setAttribute('aria-label','Coefficients');
        const coefficientsRow=field('Coefficients',box); panel.controls.append(coefficientsRow);
        panel.refreshPolytope=asset=>{
          type.value=asset.type;
          row.hidden=coefficientsRow.hidden=asset.type!=='fan-polytope';
          if(!row.hidden) {
            const values=slicing.fanPolytope(asset,snapshot.assets)?.coefficients;
            box.disabled=!values?.length;
            sync(box,values?.join(', ')||'');
          }
        };
        listen(box,event=>{
          const asset=get(panel.assetKey), count=slicing.fanPolytope(asset,snapshot.assets)?.coefficients.length;
          const fields=box.value.trim().split(/\s*,\s*|\s+/), coefficients=fields.map(Number);
          if(fields.length===count&&fields.every(s=>/^[+-]?\d+$/.test(s))&&coefficients.every(Number.isSafeInteger)) {
            if(String(coefficients)!==String(asset.data.coefficients)) commit({coefficients});
            sync(box,coefficients.join(', '));
            feedback(panel);
          } else if(event.type==='change') feedback(panel,'Enter '+count+' whole numbers, one for each ray.',true);
        });
      }
      if(kind==='lattice') {
        const mode=element('select','workspace-control'); mode.append(...[['matrix-input','Stored basis'],['matrix-object','Matrix asset'],['root','Root lattice'],['weight','Weight lattice'],['lmfdb-field',slicing.numberFieldLabel],['s-units',slicing.sUnitLabel],['graph-cycles','Graph']].map(([v,t])=>new Option(t,v))); panel.latticeMode=mode;
        mode.addEventListener('change',()=>{
          const asset=get(panel.assetKey),basisMode=mode.value;
          if(basisMode==='matrix-input'&&asset.data.basisMode==='graph-cycles'&&!panel.inputIssues.length)
            commit({basisMode,basisRows:slicing.materialize(asset,snapshot.assets).data.basisRows});
          else commit(['root','weight'].includes(basisMode)?{basisMode:'dynkin',dynkinLatticeKind:basisMode}:{basisMode});
        }); panel.controls.append(field('Construction',mode));
      }
      const specs=kind==='variety'?[slot('fan','Fan','fan',{optional:true}),slot('cone','Affine cone','cone',{optional:true})]:['roots','weyl','lattice'].includes(kind)?[lie(),...(kind==='lattice'?[slot('matrix','Basis matrix','matrix')]:[])]:kind==='voronoi'?[slot('lattice','Lattice','lattice'),slot('point','Cell center','point')]:['fan','cone'].includes(kind)?[slot('characterLattice','Character lattice','lattice',{optional:true,emptyLabel:'None'})]:[];
      if(kind==='lattice') specs.push(slot('graph','Graph','dual-graph'));
      if(kind==='cone') specs.push(slot('cone','Dual of','cone'));
      specs.forEach(spec=>referenceControl(panel,spec,definition,()=>get(panel.assetKey)?.data[spec.id]||'',value=>commit({[spec.id]:value,...(kind==='variety'?{[spec.id==='fan'?'cone':'fan']:''}:{}),...(kind==='lattice'&&spec.id==='matrix'?{basisMode:'matrix-object'}:{})}),kind==='lattice'&&spec.id==='matrix'?{
        editAsset:()=>latticeBasisMatrix(panel),
        create:()=>{const asset=get(panel.assetKey);if(!asset)return;if(asset.data.basisMode==='matrix-input')latticeBasisMatrix(panel);else{const n=asset.data.ambientDimension,matrix=api.create('matrix',{data:normalize('matrix','matrix',{rows:n,cols:n,dataType:'real'})});commit({basisMode:'matrix-object',matrix:keyOf(matrix)});}}
      }:{}));
      if(kind==='lattice') {
        numberFieldReference(panel,'numberField',key=>commit({numberField:key,places:[],...(!key?{lmfdbField:null,lmfdbQuery:''}:{})}));
        const choices=element('div','workspace-object-scene-choices');
        choices.setAttribute('role','group'); choices.setAttribute('aria-label','Places');
        const controls=element('div','workspace-object-reference'), add=button('+',()=>{
          const lattice=get(panel.assetKey);
          if(lattice?.data.numberField) {
            const place=api.create('place',{data:{field:lattice.data.numberField}});
            open('place-input',keyOf(place),'side');
          }
        },'Create Place');
        const list=element('div','workspace-field workspace-field-inline workspace-place-choices');
        list.append(element('span','input-label','Places'),choices); controls.append(list,add);
        const note=element('p','workspace-card-context',places.embeddingNote), warning=element('p','workspace-card-context');
        const generators=element('details'), summary=element('summary','','Generators'), contents=element('div');
        generators.append(summary,contents);
        panel.sUnits={controls,choices,add,note,warning,generators,contents,commit};
        const embedding=element('select','workspace-control');
        embedding.setAttribute('aria-label','Embedding coordinates');
        embedding.append(new Option('raw Re/Im','raw'),new Option('sqrt(2) scaled','minkowski'));
        embedding.addEventListener('change',()=>commit({embeddingCoordinateMode:embedding.value}));
        panel.latticeEmbedding=embedding;
        panel.latticeEmbeddingRow=field('Embedding',embedding);
        const status=element('span','workspace-dimension-hint');
        status.setAttribute('role','status');
        panel.latticeFieldStatus=status;
        panel.latticeFieldStatusRow=element('div','workspace-field workspace-field-inline');
        panel.latticeFieldStatusRow.append(element('span','input-label','Status'),status);
        panel.controls.insertBefore(controls,dimensionRow);
        panel.controls.append(panel.latticeEmbeddingRow,panel.latticeFieldStatusRow,note,warning,generators);
      }
      if(kind==='fan') {
        const mode=element('select','workspace-control'); mode.append(new Option('Preset','preset'),new Option('Cone assets','cone-list')); panel.fanMode=mode;
        mode.addEventListener('change',()=>commit({constructionMode:mode.value})); panel.controls.append(field('Construction',mode));
        panel.coneChoices=element('div','workspace-object-scene-choices'); panel.controls.append(panel.coneChoices);
      }
      if(kind==='character') characterInput(panel,commit);
      if(kind==='cone'||kind==='fan') {
        const actions=element('div','workspace-form-actions');
        actions.append(button('Create toric variety',()=>{
          const asset=get(panel.assetKey);
          const v=api.create('variety',{type:'toric',data:{[kind]:keyOf(asset),dimension:asset.data.ambientDimension}});
          open('toric-variety-input',keyOf(v),'side');
        }));
        if(kind==='cone') actions.append(button('Create dual cone',()=>{
          api.create('cone',{data:{constructionMode:'dual',cone:panel.assetKey}});
        }));
        if(kind==='fan') actions.append(button('Create polytope',()=>{
          api.create('polytope',{type:'fan-polytope',data:{fan:panel.assetKey}});
        }));
        panel.controls.append(actions);
      }
    }
    function dimensionHint(derived) {
      if(derived.source==='s-units') return derived.n==null?'from K and S':`from K and S (rank ${derived.n})`;
      if(derived.source==='cones') return derived.n==null?'Cone dimensions differ':'from cones';
      const source=get(derived.sourceKey), name=source.plainName||source.name;
      if(derived.source==='field') return `from ${name} (degree ${derived.n})`;
      return derived.source==='lie'?`from ${name} (rank ${derived.n})`:`from ${name}`;
    }
    function refreshSUnits(panel,asset,source) {
      const {controls,choices,add,note,warning,generators,contents,commit}=panel.sUnits;
      const active=asset.data.basisMode==='s-units';
      controls.hidden=note.hidden=!active; generators.hidden=warning.hidden=true;
      if(!active) return;
      const ring=get(asset.data.numberField), labelled=snapshot.assets.filter(a=>a.kind==='place'&&a.data.placeType==='finite'&&a.data.field===asset.data.numberField&&ring);
      add.disabled=!slicing.isNumberField(ring);
      const names=labelled.map(a=>[keyOf(a),places.label(a.data,ring,ring.plainName||ring.name,undefined,a.plainName||a.name)]);
      const stale=asset.data.places.filter(key=>!labelled.some(a=>keyOf(a)===key));
      const signature=JSON.stringify([names,stale]);
      if(signature!==choices.dataset.signature) {
        choices.replaceChildren();
        names.forEach(([key,name])=>{
          const label=element('label','workspace-check workspace-card-option'), check=element('input');
          check.type='checkbox'; check.dataset.place=key; label.append(check,element('span','',name));
          check.addEventListener('change',()=>{
            const keys=new Set(get(panel.assetKey).data.places);
            if(check.checked) keys.add(key); else keys.delete(key);
            commit({places:[...keys]});
          });
          choices.append(label);
        });
        stale.forEach(key=>choices.append(button('Remove unavailable Place',()=>commit({places:get(panel.assetKey).data.places.filter(value=>value!==key)}))));
        choices.dataset.signature=signature;
      }
      choices.querySelectorAll('input').forEach(check=>{check.checked=asset.data.places.includes(check.dataset.place);});
      const {result}=source;
      if(result&&!result.error&&!result.certified) {
        warning.hidden=false;
        warning.textContent=places.uncertified(result);
      }
      if(result?.generators?.length) {
        generators.hidden=false;
        const signature=JSON.stringify(result);
        if(contents.dataset.signature!==signature) {
          const basis=element('p','workspace-card-context',`Coordinates in ${result.powerBasis?'ℤ[a]':'O_K'} basis (${result.integralBasis.join(', ')})`);
          const list=element('ol');
          result.generators.forEach(({coordinates})=>list.append(element('li','',`(${coordinates.join(', ')})`)));
          contents.replaceChildren(basis,list); contents.dataset.signature=signature;
        }
      }
    }
    function refreshSlicingInput(panel,asset) {
      panel.inputIssues=slicing.inputIssues(asset,snapshot.assets);
      if(panel.dimension) {
        const derived=slicing.derivedDimension(asset,snapshot.assets);
        const changedTarget=panel.dimensionAssetKey!==panel.assetKey||panel.dimension.hidden!==!!derived;
        panel.dimensionAssetKey=panel.assetKey;
        if(changedTarget) panel.dimensionError='';
        panel.dimension.hidden=!!derived;
        panel.dimensionDerived.hidden=!derived;
        panel.dimensionValue.textContent=derived?.n==null?'':derived.n+' · ';
        panel.dimensionHint.textContent=derived?dimensionHint(derived):'';
        root.CalculatorInputSettings.syncEditableValue(panel.dimension,derived?.n??asset.data.ambientDimension,{force:changedTarget});
      }
      panel.refreshCharacter?.(asset.data,asset.plainName||asset.name);
      panel.refreshPolytope?.(asset);
      if(panel.latticeMode) {
        panel.latticeMode.value=asset.data.basisMode==='dynkin'?asset.data.dynkinLatticeKind:asset.data.basisMode;
        const numberFieldMode=asset.data.basisMode==='lmfdb-field';
        const sUnitMode=asset.data.basisMode==='s-units', source=sUnitMode?slicing.sUnitSource(asset,snapshot.assets):null;
        panel.latticeEmbeddingRow.hidden=!numberFieldMode;
        panel.latticeFieldStatusRow.hidden=!numberFieldMode&&!sUnitMode;
        refreshSUnits(panel,asset,source);
        if(sUnitMode) {
          panel.latticeFieldStatus.textContent=numberFieldLookups.get(keyOf(asset))?.error||source.result?.error||slicing.sUnitStatus(source);
        }
        if(numberFieldMode) {
          panel.latticeEmbedding.value=asset.data.embeddingCoordinateMode;
          const {cached,issue}=slicing.numberFieldLatticeSource(asset,snapshot.assets);
          const lookup=numberFieldLookups.get(keyOf(asset));
          panel.latticeFieldStatus.textContent=issue||lookup?.error||(cached
            ? cached.powerBasis
              ? `Using ℤ[${get(asset.data.numberField)?.data.numberFieldSymbol||'a'}]; it may be smaller than O_K (LMFDB unavailable).`
              : `LMFDB ${cached.label}, degree ${cached.degree}, signature (${cached.r1}, ${cached.r2})`
            : slicing.searchNumberField);
        }
      }
      if(panel.fanMode) panel.fanMode.value=asset.data.constructionMode;
      panel.selectors.forEach(({row,spec,select})=>{
        if(asset.kind==='cone'&&spec.id!=='asset') row.hidden=(spec.id==='cone')!==(asset.data.constructionMode==='dual');
        if(asset.kind==='lattice'&&spec.id!=='asset') {
          if(spec.id==='numberField') row.hidden=!['lmfdb-field','s-units'].includes(asset.data.basisMode);
          else if(spec.id==='graph') row.hidden=asset.data.basisMode!=='graph-cycles';
          else if(spec.id==='lie') row.hidden=asset.data.basisMode!=='dynkin';
          else row.hidden=!['matrix-input','matrix-object'].includes(asset.data.basisMode);
          if(spec.id==='matrix')select.options[0].textContent=asset.data.basisMode==='matrix-input'?'Stored basis':`Choose ${spec.label}…`;
        }
      });
      if(panel.coneChoices) {
        panel.coneChoices.hidden=asset.data.constructionMode!=='cone-list';
        const choices=[...snapshot.assets.filter(a=>a.kind==='cone'),...(asset.data.cones||[]).filter(key=>!get(key)).map(key=>({kind:'cone',id:key.slice(key.indexOf(':')+1),name:'Missing cone: '+key}))],signature=JSON.stringify(choices.map(a=>[keyOf(a),a.name]));
        if(signature!==panel.coneChoices.dataset.signature) {
          panel.coneChoices.replaceChildren();
          choices.forEach(a=>{ const label=element('label','workspace-check workspace-card-option'),check=element('input'); check.type='checkbox'; check.dataset.cone=keyOf(a); label.append(check,element('span','',a.plainName||a.name)); panel.coneChoices.append(label);
            check.addEventListener('change',()=>{const current=get(panel.assetKey),keys=new Set(current.data.cones); if(check.checked) keys.add(keyOf(a)); else keys.delete(keyOf(a)); api.update(refOf(current),{data:{...current.data,cones:[...keys]}});});
          }); panel.coneChoices.dataset.signature=signature;
        }
        panel.coneChoices.querySelectorAll('input').forEach(check=>{check.checked=(asset.data.cones||[]).includes(check.dataset.cone);});
      }
      const message=[panel.dimensionError,...panel.inputIssues,panel.characterNote].filter(Boolean).join(' ');
      feedback(panel,message,!!message);
    }
    function ioEntries() {
      const entries = [{ id: 'workspace', label: 'Complete workspace backup (JSON)', canImport: true, filename: 'math-workspace.json' }, ...snapshot.assets.map(asset => ({
        id: keyOf(asset), label: (asset.plainName || asset.name) + ' · ' + asset.typeLabel,
        canImport: true, filename: asset.kind + '-' + asset.id + '.json'
      }))];
      for (const panel of panels.values()) if (!panel.closed && panel.computation && !panel.definition.display) entries.push({
        id: 'property:' + panel.computation.id,
        label: panel.definition.label + ' · ' + Object.values(panel.computation.refs).flat().filter(Boolean).map(key => get(key)?.plainName || get(key)?.name || 'Missing asset').join(', ') + ' · ' + panel.computation.id,
        canImport: false, filename: panel.definition.id + '.json'
      });
      for (const {type,key,label} of api.exportCards?.() || []) entries.push({
        id: 'property:' + type, label: label + ' · ' + (get(key)?.plainName || get(key)?.name),
        canImport: false, filename: type + '.json'
      });
      entries.push({ id: 'category-graph', label: 'Category / Functor graph (new assets)', canImport: true, importOnly: true });
      entries.push({ id: 'slicing-graph', label: 'Slicing experiment (new assets)', canImport: true, importOnly: true });
      return entries;
    }
    const helperKey = (kind,lie,n,variant) => keyOf(api.ensureDefault(kind,slicing.helperOptions(kind,lie,n,variant)));
    function sceneRows(panel) {
      const {frame,nodes}=panel.computation.refs, n=get(frame)?.data.ambientDimension;
      const groups=new Map(), others=[], frames=[];
      for(const asset of snapshot.assets) {
        if(asset.kind==='lie' && asset.data.rank===n && !groups.has(keyOf(asset))) groups.set(keyOf(asset),[]);
        if(keyOf(asset)===frame||!slicing.fitsFrame(asset,get(frame),snapshot.assets)) continue;
        if(asset.kind==='frame') { frames.push(asset);continue; }
        const lie=get(asset.data.lie)||slicing.closure([keyOf(asset)],snapshot.assets).assets.find(a=>a.kind==='lie');
        if(!lie) others.push(asset);
        else {
          const key=keyOf(lie);
          if(!groups.has(key)) groups.set(key,[]);
          groups.get(key).push(asset);
        }
      }
      const rows=[];
      const item=a=>({key:keyOf(a),name:a.plainName||a.name,kind:a.kind,type:a.type});
      for(const [lie,assets] of groups) {
        const g=get(lie), list=assets.filter(a=>!a.isDefault||!slicing.helpers[a.kind]).map(item);
        if(g.data.rank===n) for(const [kind,{name,field}] of Object.entries(slicing.helpers)) {
          const variants=assets.filter(a=>a.kind===kind&&a.isDefault);
          const active=variants.find(a=>nodes.includes(keyOf(a)))||variants[0];
          // A helper without variants is the same picture as the user's own asset.
          if(!field&&!nodes.includes(active&&keyOf(active))&&assets.some(a=>a.kind===kind&&!a.isDefault)) continue;
          list.push({kind,name,lie,key:active?keyOf(active):kind+':'+lie,variant:active?.data[field]});
        }
        rows.push({title:(g.plainName||g.name)+' · '+g.data.family+g.data.rank,list});
      }
      if(others.length||!rows.length&&!frames.length) rows.push({title:'Objects',list:others.map(item)});
      if(frames.length) rows.push({title:'Other frames',list:frames.map(item)});
      return rows;
    }
    function attachSceneRow(panel,row,variant) {
      const refs=panel.computation.refs, nodes=new Set(refs.nodes);
      const key=row.lie?helperKey(row.kind,row.lie,get(refs.frame).data.ambientDimension,variant||row.variant):row.key;
      if(variant) {
        nodes.delete(row.key);
        if(refs.asset===row.key) refs.asset=key;
      }
      nodes.add(key);
      refs.nodes=[...nodes];
      if(!get(key)) api.publishDefaults(); else refreshPanel(panel);
      return key;
    }
    function refreshSceneChoices(panel) {
      const {nodes}=panel.computation.refs;
      const assets=panel.definition.slicingScene?[]:snapshot.assets.filter(a=>['category','functor'].includes(a.kind));
      const signature=JSON.stringify([nodes,assets.map(a=>[keyOf(a),a.name])]);
      if(panel.sceneSignature===signature) return;
      panel.sceneSignature=signature;
      panel.controls.replaceChildren();
      panel.controls.classList.add('workspace-object-scene-choices');
      for(const asset of assets) {
        const label=element('label','workspace-check workspace-card-option'),check=element('input'),key=keyOf(asset);
        check.type='checkbox';check.dataset.sceneAsset=key;check.checked=nodes.includes(key);
        check.onchange=()=>{panel.computation.refs.nodes=check.checked?[...nodes,key]:nodes.filter(k=>k!==key);refreshPanel(panel);};
        label.append(check,element('span','',asset.plainName||asset.name));panel.controls.append(label);
      }
      for(const key of nodes.filter(k=>!get(k))) panel.controls.append(button('Remove missing '+key,()=>{
        panel.computation.refs.nodes=nodes.filter(k=>k!==key);refreshPanel(panel);
      }));
    }
    function placeSceneControls(panel, inMenu) {
      const host=panel.propertyRenderer?.host;
      const parent=inMenu?host:panel.body;
      if(panel.references.parentNode!==parent) {
        if(inMenu) { panel.references.slot='scene-references';host.append(panel.references); }
        else { panel.references.removeAttribute('slot');panel.body.insertBefore(panel.references,panel.message); }
      }
      panel.controls.hidden=inMenu;
      if(inMenu) panel.propertyRenderer.editor.objectIO('choices',sceneRows(panel));
    }
    function ioRenderer(asset) {
      const engine = slicing.isAsset(asset) ? 'slice' : asset.kind === 'strands' ? 'strand' : asset.kind === 'dynkin' ? 'dynkin' : asset.kind === 'matrix' ? 'matrix' : 'category';
      if (['dynkin','strands'].includes(asset.kind)) { const parent = get(asset.data.lie), issues = [...rootObjectIssues(asset, parent), ...(parent ? lieEngineIssues(parent.data, engine) : [])]; if (issues.length) throw new Error(issues.join(' ')); }
      let editor = ioRenderers.get(engine);
      if (!editor) {
        const host = element('section'), inspectorHost = element('section'); api.parking.append(host, inspectorHost);
        editor = window.MathWorkspaceNativeEditors.factories[engine].mount(host, { id: 'object-io-' + engine, inspectorHost });
        editor.listCards().forEach(card => editor.setCardVisible(card.key, false)); editor.configureObjectPanel({ mode: 'io' });
        editor.setCanvasActive(false); editor.setInspectorActive(false); ioRenderers.set(engine, editor);
      }
      const assets = engine === 'slice' || asset.kind === 'matrix' ? slicing.closure([keyOf(asset)],snapshot.assets).assets : [asset, ...snapshot.assets.filter(item => asset.kind === 'functor' && item.kind === 'category' && [asset.data.domain, asset.data.codomain].includes(keyOf(item)) || ['dynkin','strands'].includes(asset.kind) && keyOf(item) === asset.data.lie)];
      editor.applyAssets({ assets }, refOf(asset)); return editor;
    }
    function exportCategoryOverview(panel, format) {
      const assets = Object.values(contextFor(panel.computation,snapshot.assets,snapshot.diagnostics).objects);
      // Reuse the category calculator's formulas and graph formats for IO.
      const editor = ioRenderer(assets[0] || {kind:'category',id:'overview-empty',data:{}});
      editor.applyAssets({assets},refOf(get(panel.computation.refs.active)));
      editor.objectIO('layout',panel.propertyRenderer.editor.captureAssetLayout().filter(entry=>entry.key.startsWith('category:')).map(entry=>({id:entry.key,x:entry.point.x,y:entry.point.y})));
      return editor.objectIO('export',format);
    }
    const exportCard = key => api.exportCards?.().find(card => 'property:' + card.type === key);
    function exportFormats(key) {
      if (exportCard(key)) return [{id:'latex',label:'LaTeX'}, {id:'plain',label:'Plain text'}];
      if (key === 'workspace') return [{ id: 'json', label: 'Workspace JSON backup' }];
      const asset = get(key), panel = [...panels.values()].find(panel => 'property:' + panel.computation?.id === key);
      const kind = asset?.kind || panel?.definition.engine;
      const formats = slicing.isAsset(asset) || panel?.definition.slicing ? (asset?.kind==='frame'?['json','latex','plain']:['json','plain']) : ['strands','strand','dynkin'].includes(kind) ? ['json','latex','plain'] : kind === 'matrix' && panel?.definition.id !== 'matrix-invariants' ? ['json','latex','python','sage','macaulay2','mathematica','matlab','rows'] : ['category','functor'].includes(kind) ? ['json','latex','plain','preset'] : ['json'];
      return [...new Set([...formats.filter(id => !asset || !['sage','macaulay2'].includes(id)), ...(asset ? window.MathWorkspaceIO.casFormats(asset) : [])])].map(id => ({ id, label: { json: 'JSON asset / result', sage: 'SageMath', macaulay2: 'Macaulay2', python: 'Python', mathematica: 'Mathematica', matlab: 'MATLAB', latex: 'LaTeX', plain: 'Plain text', preset: 'Category JSON preset', rows: 'Rows' }[id] || id }));
    }
    function matrixSageCode(asset) {
      const field = get(asset.data.field).data;
      return root.MathWorkspaceIO.sageMatrix(asset, field, get(field.constantField)?.data);
    }
    function exportText(key, format = 'json') {
      if (key === 'workspace') return JSON.stringify(api.captureWorkspace(), null, 2);
      const card = exportCard(key);
      if (card) return card.editor.objectIO('export', format === 'plain' ? 'plain' : 'latex');
      const asset = get(key);
      const diagnostic = snapshot.diagnostics?.[key];
      if (asset && format !== 'json' && diagnostic?.valid === false) {
        if (diagnostic.matrixUnsupported) {
          const code = format === 'sage' && matrixSageCode(asset);
          if (code) return code;
          throw new Error(diagnostic.issues[0].message);
        }
        throw new Error('Needs repair: '+diagnostics.messages(diagnostic,snapshot.assets).join(' '));
      }
      if (asset && ['sage','macaulay2'].includes(format)) {
        if (!window.MathWorkspaceIO.casFormats(asset).includes(format)) throw new Error('This object has no supported native definition in the selected computer algebra system.');
        if (asset.data.constructionMode==='dual') {
          const loader=root.MathWorkspaceLoader;
          if(loader?.needs(['slice'])) return loader.ensure(['slice']).then(()=>exportText(key,format));
          return window.MathWorkspaceIO.casExport(slicing.materialize(asset,snapshot.assets),format);
        }
        if (asset.kind !== 'matrix') return window.MathWorkspaceIO.casExport(asset, format);
      }
      if (asset) {
        if (format !== 'json') {
          if(asset.kind==='place') return api.displayDefinition(asset);
          const loader=root.MathWorkspaceLoader,engine=slicing.isAsset(asset)?'slice':({strands:'strand',dynkin:'dynkin',matrix:'matrix'})[asset.kind]||'category';
          const resources=[...new Set([engine,...assetResources(asset)])];
          if(loader?.needs(resources))return loader.ensure(resources).then(()=>exportText(key,format));
          return ioRenderer(asset).objectIO('export', format);
        }
        if (asset.kind==='dual-graph') return topology.definitionText(asset.kind,asset.data);
        const parent = ['dynkin','strands'].includes(asset.kind) ? get(asset.data.lie) : null;
        const dependencies = dependencyRecords(asset);
        return JSON.stringify({ kind: asset.kind, id: asset.id, name: asset.name, type: asset.type, data: asset.data, properties: asset.properties || {}, ...(dependencies.length ? { dependencies } : {}), ...(parent ? { lieAsset: { kind: 'lie', type: parent.type, data: parent.data } } : {}) }, null, 2);
      }
      const panel = [...panels.values()].find(panel => panel.computation && 'property:' + panel.computation.id === key);
      if (!panel) throw new Error('Choose an asset or property to export.');
      const computation = panel.computation;
      if(panel.definition.id==='dual-graph-divisors'&&computation.status==='current')return panel.propertyRenderer.editor.objectIO('export');
      if (format !== 'json') {
        if (computation.status !== 'current') throw new Error('Update the property result before exporting it.');
        return panel.propertyRenderer.editor.objectIO('export', format);
      }
      return JSON.stringify({ property: computation.type, refs: computation.refs, rule: computation.rule, settings: computation.settings, options: computation.options, result: computation.status === 'current' ? panel.propertyRenderer?.editor.readObjectResult() || computation.result || null : null, status: computation.status }, null, 2);
    }
    function dependencyRecords(asset) {
      const found = new Set([keyOf(asset)]), result = [];
      const visit = item => {
        for (const ref of item.dependencies || []) {
          const key = keyOf(ref), dependency = get(key);
          if (!dependency || found.has(key)) continue;
          found.add(key); visit(dependency);
          result.push({ kind: dependency.kind, id: dependency.id, name: dependency.name, type: dependency.type, data: dependency.data, properties: dependency.properties || {} });
        }
      };
      visit(asset); return result;
    }
    function importText(key, text) {
      if (key === 'workspace') return api.restoreWorkspace(text);
      const loader=root.MathWorkspaceLoader;
      if (key === 'category-graph' || key === 'slicing-graph') {
        const value=JSON.parse(text),category=key==='category-graph',ids=category?['category']:['slice','matrix'];
        const apply=()=>category?api.importCategoryGraph(value):api.importSlicing(value);
        return loader?.needs(ids)?loader.ensure(ids).then(apply):apply();
      }
      const asset = get(key);
      if (!asset) throw new Error('Choose the destination asset first.');
      if (asset.kind==='dual-graph') return api.update(refOf(asset),{data:topology.importGraph(text,asset.data.metric)});
      if (asset.kind === 'matrix' && !text.trim().startsWith('{')) {
        if(loader?.needs(['matrix']))return loader.ensure(['matrix']).then(()=>importText(key,text));
        return api.update(refOf(asset), { data: normalize('matrix', 'matrix', ioRenderer(asset).objectIO('parse', text)) });
      }
      const raw = text.trim(), value = raw.startsWith('{') ? JSON.parse(raw) : { kind: 'young', type: asset.type, data: { partition: raw } };
      const resources=[...new Set([value,...(Array.isArray(value.dependencies)?value.dependencies:[])].flatMap(assetResources))];
      if(asset.kind==='matrix'&&!resources.includes('matrix'))resources.push('matrix');
      if(loader?.needs(resources))return loader.ensure(resources).then(()=>importText(key,text));
      if (slicing.isAsset(asset) || asset.kind === 'matrix' && (value.data?.construction || value.data?.field || value.dependencies)) return api.importSlicing(value,refOf(asset));
      if (asset.kind === 'number') return api.importNumberAsset(refOf(asset),value);
      if (['dynkin','strands'].includes(asset.kind)) return api.importRootObject(refOf(asset), value);
      if (value.kind !== asset.kind) throw new Error('Imported data has a different object type.');
      if (asset.kind==='meromorphic' && value.dependencies) return api.importMeromorphic(value,refOf(asset));
      if (!inputKinds.includes(asset.kind)) return api.importAsset(refOf(asset), value);
      const type = value.type || asset.type;
      if (!(asset.kind === 'young' ? ['partition', 'generalized'] : asset.kind === 'lie' ? ['simple'] : [asset.kind]).includes(type)) throw new Error('Imported data has an unsupported object subtype.');
      const data = normalize(asset.kind, type, value.data || {});
      if (asset.kind === 'matrix') ioRenderer({ ...asset, data }).objectIO('validate');
      api.update(refOf(asset), { type, data });
      if (asset.kind === 'mosaic-diagram') return {importNote:mosaic.importNote([value])};
    }
    function structureInputFields(panel){
      const commit=patch=>{const asset=get(panel.assetKey);if(!asset)return;try{api.update(refOf(asset),{data:{...asset.data,...patch}});feedback(panel);}catch(error){feedback(panel,error.message,true);}};
      panel.structureControls={};
      const text=(key,label,type='text')=>{
        const input=element('input','workspace-control');input.type=type;input.setAttribute('aria-label',label);panel.structureControls[key]=input;const row=field(label,input);if(key==='polynomial'||key==='embedding')row.classList.remove('workspace-field-inline');panel.controls.append(row);
        listen(input,()=>{if(type==='number'&&(input.value.trim()===''||!Number.isFinite(Number(input.value))))return;commit({[key]:type==='number'?Number(input.value):input.value});});return input;
      };
      if(panel.definition.input==='field-extension'){
        for(const [id,label,optional]of [['base','Base field',false],['target','Target field (optional)',true]])referenceControl(panel,slot(id,label,'field',{optional,requiresField:true}),panel.definition,()=>get(panel.assetKey)?.data[id]||'',value=>commit({[id]:value}));
        text('generator','Generator');text('polynomial','Defining polynomial over the base field');text('embedding','Base embedding (optional)');
        panel.controls.append(element('p','workspace-card-context','The polynomial defines the extension over the selected base. A target field reference records a chosen presentation; it does not certify an isomorphism. Unsupported bases or embeddings are retained and reported by the display.'));
      }else{
        const filtration=panel.definition.input==='filtration';
        text('startDegree',filtration?'Starting index':'Starting degree','number');
        const direction=element('select','workspace-control');direction.append(...(filtration?[new Option('Increasing filtration','increasing'),new Option('Decreasing filtration','decreasing')]:[new Option('Cochain: degrees increase','cochain'),new Option('Chain: degrees decrease','chain')]));direction.setAttribute('aria-label','Degree direction');direction.addEventListener('change',()=>commit({direction:direction.value}));panel.structureControls.direction=direction;panel.controls.append(field('Direction',direction));
        const condition=element('select','workspace-control');condition.append(new Option('Diagram only — not verified','diagram'),new Option(filtration?'Filtration condition declared by user':'Complex condition declared by user','declared'));condition.setAttribute('aria-label','Complex condition');condition.addEventListener('change',()=>commit({condition:condition.value}));panel.structureControls.condition=condition;panel.controls.append(field('Condition',condition));
        panel.structureTerms=element('div','workspace-structure-terms');panel.controls.append(panel.structureTerms);
        const relation=filtration?'quotients':'maps';
        panel.controls.append(button('Add term',()=>{const a=get(panel.assetKey);commit({objects:[...a.data.objects,{symbol:(filtration?'F_':'A_')+a.data.objects.length,ref:''}],[relation]:[...a.data[relation],{symbol:(filtration?'G_':'d_')+a.data[relation].length,ref:''}]});}),button('Remove last term',()=>{const a=get(panel.assetKey);if(a.data.objects.length>1)commit({objects:a.data.objects.slice(0,-1),[relation]:a.data[relation].slice(0,-1)});}));
        panel.controls.append(element('p','workspace-card-context',filtration?'Link terms and subquotients to existing objects or enter symbols. Inclusions and subquotient identifications are declared, not verified. Decreasing filtrations are displayed in reverse order to keep inclusion arrows correct.':'Use symbols directly or link existing assets. Linked labels follow their assets. Neither a diagram nor a declaration proves that consecutive differentials compose to zero.'));
      }
      panel.structureCommit=commit;
    }
    function refreshStructureInput(panel,asset){
      for(const [key,control]of Object.entries(panel.structureControls))sync(control,asset.data[key]);
      if(!['complex','filtration'].includes(asset.kind))return;
      const d=asset.data,signature=JSON.stringify([panel.assetKey,d.objects.length,snapshot.assets.filter(a=>['sheaf','variety','matrix','map'].includes(a.kind)).map(a=>[keyOf(a),a.name])]);
      if(panel.structureSignature!==signature){
        panel.structureSignature=signature;panel.structureRows=[];panel.structureTerms.replaceChildren();
        const relation=asset.kind==='filtration'?'quotients':'maps';
        for(let i=0;i<d.objects.length;i++)for(const kind of (i<d[relation].length?['objects',relation]:['objects'])){
          const row=element('div','workspace-object-reference'),symbol=element('input','workspace-control'),select=element('select','workspace-control'),label=(kind==='objects'?'Term ':kind==='quotients'?'Subquotient ':'Differential ')+(i+1);
          symbol.type='text';symbol.setAttribute('aria-label',label+' symbol');select.setAttribute('aria-label',label+' asset');select.append(new Option('Symbol only',''));
          snapshot.assets.filter(a=>kind==='maps'?a.kind==='map':['sheaf','variety','matrix'].includes(a.kind)).forEach(a=>select.append(new Option(a.plainName||a.name,keyOf(a))));
          const update=()=>{const current=get(panel.assetKey);const list=current.data[kind].map((t,index)=>index===i?{symbol:symbol.value,ref:select.value}:t);panel.structureCommit({[kind]:list});};
          listen(symbol,update);select.addEventListener('change',update);row.append(field(label,symbol),field('Link',select));panel.structureTerms.append(row);panel.structureRows.push({kind,i,symbol,select});
        }
      }
      for(const row of panel.structureRows){sync(row.symbol,d[row.kind][row.i].symbol);row.select.value=d[row.kind][row.i].ref;}
    }
    function refreshObjectView(panel) {
      const asset=get(panel.computation.refs.asset),computation=panel.computation;
      computation.status=asset?'current':'missing';panel.renderArea.hidden=!asset;
      if(!asset) {feedback(panel,'Choose an asset to display.');return;}
      panel.title.textContent=(asset.plainName||asset.name)+' · Display';
      const diagnostic=snapshot.diagnostics?.[keyOf(asset)];
      if(diagnostic&&!diagnostic.valid){computation.status='invalid';computation.signature='';computation.result=null;panel.renderArea.replaceChildren();feedback(panel,'⚠ Needs repair: '+diagnostics.messages(diagnostic,snapshot.assets).join(' '),true);return;}
      if(asset.kind==='number') {
        try {
          const result=numbers.evaluate(asset,snapshot.assets),title=element('p','workspace-object-display-title');
          title.textContent='\\('+asset.name+(asset.data.hasValue?' = '+result.latex:'')+'\\)';
          const fieldText=element('p','workspace-card-context',(result.field.plainName||result.field.name)+' · '+fieldLabel(result.field.data));
          const usage=element('p','workspace-card-context',asset.data.hasValue?(asset.data.replaceWithValue?'Values are substituted in linked calculations.':'Linked calculations retain the symbol.'):(asset.data.positive?'Symbolic; assumed positive.':'Symbolic.'));
          const signature=JSON.stringify([asset,result.field]);if(signature!==computation.signature){computation.signature=signature;panel.renderArea.replaceChildren(title,fieldText,usage);window.MathJax?.typesetPromise?.([title]).catch(()=>{});}
          computation.result={text:(asset.name+(asset.data.hasValue?' = '+result.text:''))+' in '+fieldLabel(result.field.data)};feedback(panel);
        } catch(error){computation.status='missing';panel.renderArea.replaceChildren();feedback(panel,error.message,true);}
        return;
      }
      const signature=JSON.stringify([asset.name,asset.type,asset.data,asset.dependencies?.map(ref=>get(keyOf(ref))?.name)]);
      if(signature!==computation.signature) {
        computation.signature=signature;
        const title=element('p','workspace-object-display-title',api.displayDefinition(asset)||asset.kind),details=element('dl','workspace-object-display-details');
        const valueNode=value=>{
          if(Array.isArray(value)) {
            if(!value.length)return element('span','','∅');
            if(value.every(row=>Array.isArray(row))) {const table=element('table','workspace-object-display-grid');for(const row of value){const tr=element('tr');for(const cell of row)tr.append(element('td','',String(cell)));table.append(tr);}return table;}
            return element('span','',value.map(item=>typeof item==='object'?Object.entries(item).map(([key,v])=>key+': '+v).join(', '):String(item)).join('; '));
          }
          if(value&&typeof value==='object') {const dl=element('dl','workspace-object-display-details');for(const [key,item] of Object.entries(value)){dl.append(element('dt','',key.replace(/([A-Z])/g,' $1')),valueNode(item));}return dl;}
          return element('span','',get(value)?.plainName||get(value)?.name||(value==null?'—':String(value)));
        };
        const data=asset.kind==='field'&&asset.data.dataType==='function-field'?{structure:rings.classification(asset.data),constantField:asset.data.constantField,variables:asset.data.rationalFunctionVariables,...(asset.data.functionFieldPolynomial?{generator:asset.data.functionFieldGenerator,relation:asset.data.functionFieldPolynomial,verification:'Declared field presentation; irreducibility not verified.'}:{})}:asset.kind==='field'?{structure:rings.classification(asset.data)}:asset.kind==='lie'?{}:Object.fromEntries(Object.entries(asset.data).filter(([,value])=>value!==''&&value!=null));
        for(const [key,value] of Object.entries(data)) {const term=key.replace(/([A-Z])/g,' $1');const description=element('dd');description.append(valueNode(value));details.append(element('dt','',term[0].toUpperCase()+term.slice(1)),description);}
        panel.renderArea.replaceChildren(title,...(Object.keys(data).length?[details]:[]));computation.result={text:panel.renderArea.textContent};
        if(asset.kind==='field'&&asset.data.dataType==='number-field')panel.renderArea.append(button('Ramification over ℚ',()=>{
          const base=api.ensureDefault('field',{data:{dataType:'rational'}});
          const definition={base:keyOf(base),target:keyOf(asset),polynomial:asset.data.numberFieldPolynomial,generator:asset.data.numberFieldSymbol,embedding:''};
          const existing=api.snapshot().assets.find(a=>a.kind==='field-extension'&&JSON.stringify(a.data)===JSON.stringify(structures.normalize('field-extension',definition)));
          const extension=existing||api.create('field-extension',{data:definition});
          open('field-extension-view',keyOf(extension),'main');
        },'Open the explicit extension of this field over the rationals'));
        if(asset.kind==='field'&&asset.data.dataType==='function-field'){
          const algebraic=!!asset.data.functionFieldPolynomial;
          panel.renderArea.append(button(algebraic?'Ramification of the defining extension':'New extension over this field',()=>{
            const base=algebraic?api.ensureDefault('field',{data:{...asset.data,functionFieldPolynomial:''}}):asset;
            const polynomial=algebraic?asset.data.functionFieldPolynomial.replace(/[A-Za-z][A-Za-z0-9_]*/g,token=>token===asset.data.functionFieldGenerator?'x':token):'x^2-t';
            const definition={base:keyOf(base),target:algebraic?keyOf(asset):'',polynomial,generator:algebraic?asset.data.functionFieldGenerator:'a'};
            const existing=algebraic&&api.snapshot().assets.find(a=>a.kind==='field-extension'&&JSON.stringify(a.data)===JSON.stringify(structures.normalize('field-extension',definition)));
            const extension=existing||api.create('field-extension',{data:definition});open('field-extension-view',keyOf(extension),'main');if(!algebraic)open('field-extension-input',keyOf(extension),'side');
          }));
        }
      }
      feedback(panel);
    }
    function refreshDisplayPanel(panel) {
      const select = panel.viewSelect, selected = panel.computation.refs.view || '';
      const views = [...panels.values()].filter(other => (panel.definition.viewTypes || ['strands-input']).includes(other.definition.id));
      select.replaceChildren(new Option('Choose a view…', ''), ...views.map((other, index) => new Option((get(other.assetKey)?.plainName || other.definition.label) + ' · View ' + (index + 1) + ' · ' + ({ main: 'Main area', side: 'Side panel', hidden: 'Hidden' }[other.location]), other.id))); select.value = selected;
      const target = panels.get(selected), source = target?.activeRenderer || target?.propertyRenderer;
      const valid = source && !target.inputIssues?.length && (target.computation ? !['missing','invalid'].includes(target.computation.status) : get(target.assetKey));
      panel.computation.status = valid ? 'current' : 'missing'; panel.renderArea.hidden = !valid;
      if (valid) {
        if (!panel.propertyRenderer) { panel.propertyRenderer = createNative(panel, panel.definition.engine, 'property'); panel.propertyRenderer.operation = panel.definition.id; }
        const renderer = panel.propertyRenderer; renderer.applying = true;
        try { renderer.editor.objectIO('view', source.editor.objectIO('view')); } finally { renderer.applying = false; }
      }
      if (panel.propertyRenderer) setRendererVisible(panel.propertyRenderer, !!valid && !panel.closed && !panel.collapsed && !panel.node.hidden, true);
      feedback(panel, valid ? '' : 'Choose an available view. Display settings belong to that view.');
    }
    function bindPower(panel) {
      const settings = panel.computation.settings;
      if (settings.mode === 'advanced' || !get(panel.computation.refs.mu)) return;
      const rows = powerRows(settings.mode, settings.degree), revision = snapshot.revision;
      const asset = api.ensureDefault('young',{type:'partition',data:{rows}});
      panel.computation.refs.lambda = keyOf(asset);
      panel.powerBinding = JSON.stringify(rows);
      snapshot = api.snapshot();
      if (snapshot.revision !== revision) api.publishDefaults();
    }
    function powerControls(panel) {
      const mode = element('select','workspace-control'); mode.dataset.plethysmMode='';mode.setAttribute('aria-label','Plethysm mode');
      mode.append(new Option('Symmetric power','symmetric'),new Option('Exterior power','exterior'),new Option('Advanced','advanced'));
      const degree = element('input','workspace-control'); degree.type='number';degree.min='0';degree.max='12';degree.step='1';degree.setAttribute('aria-label','Power degree');degree.dataset.powerDegree='';
      panel.powerMode=mode;panel.powerDegree=degree;panel.powerDegreeRow=field('Degree n',degree);panel.controls.append(field('Operation',mode),panel.powerDegreeRow);
      mode.addEventListener('change',()=>{panel.computation.settings.mode=mode.value;if(mode.value!=='advanced')bindPower(panel);refreshPanel(panel);});
      listen(degree,()=>{const n=Number(degree.value);if(!Number.isInteger(n)||n<0||n>12)return;panel.computation.settings.degree=n;bindPower(panel);refreshPanel(panel);});
    }
    function refreshDiagramMembers(panel){
      if(!panel.diagramMembers){panel.diagramMembers=element('details');const title=element('summary','','Assets in this display');panel.diagramChoices=element('div','workspace-form-fields');panel.diagramMembers.append(title,panel.diagramChoices);panel.references.append(panel.diagramMembers);}
      const candidates=snapshot.assets.filter(a=>['complex','filtration'].includes(a.kind)),nodes=panel.computation.refs.nodes||[];
      const signature=JSON.stringify([nodes,candidates.map(a=>[keyOf(a),a.name])]);if(signature===panel.memberSignature)return;panel.memberSignature=signature;
      panel.diagramChoices.replaceChildren();
      for(const a of candidates){const check=element('input');check.type='checkbox';check.checked=nodes.includes(keyOf(a));check.dataset.diagramMember=keyOf(a);const row=element('label');row.append(check,document.createTextNode(' '+a.name+' · '+kindLabels[a.kind]));check.addEventListener('change',()=>{panel.computation.refs.nodes=check.checked?[...new Set([...panel.computation.refs.nodes,keyOf(a)])]:panel.computation.refs.nodes.filter(key=>key!==keyOf(a));refreshPanel(panel);});panel.diagramChoices.append(row);}
      if(!candidates.length)panel.diagramChoices.append(element('p','','Create a Complex or Filtration asset, or save a preview from this panel.'));
    }
    function resourcesForPanel(panel) {
      const refs=panel.computation?.refs;
      const key=panel.definition.id==='mosaic-view' ? refs?.asset : panel.assetKey || refs?.asset || refs?.matrix;
      return panelResources(panel.definition.id,get(key));
    }
    function loadPanelResources(panel,ids) {
      const loader=root.MathWorkspaceLoader;
      panel.loadingResources=true;
      panel.renderArea.hidden=true;
      panel.resourceRetry?.remove();
      feedback(panel,loader.loadingMessage(panel.definition.label));
      loader.ensure(ids).then(()=>{
        panel.loadingResources=false;
        if(panels.get(panel.id)!==panel)return;
        try {
          snapshot=api.snapshot();feedback(panel);refreshPanel(panel);
          if(!panel.definition.display)panels.forEach(other=>{if(other.definition.display)refreshPanel(other);});
        } catch(error){feedback(panel,error.message,true);}
      },()=>{
        panel.loadingResources=false;
        if(panels.get(panel.id)!==panel)return;
        feedback(panel,loader.failureMessage(panel.definition.label),true);
        panel.resourceRetry=button(loader.retryLabel,()=>loadPanelResources(panel,resourcesForPanel(panel)));
        panel.message.after(panel.resourceRetry);
      });
    }
    function syncLRMode(panel) {
      if (!panel.lrModeButtons) return;
      const computation = panel.computation, forced = lrForcesFixedRank(get(computation.refs.lie));
      for (const [node, fixedRank] of panel.lrModeButtons) {
        node.setAttribute('aria-pressed', String(computation.settings.fixedRank === fixedRank));
        node.setAttribute('aria-selected', String(computation.settings.fixedRank === fixedRank));
        node.disabled = forced && !fixedRank;
      }
    }
    function setLRMode(panel, fixedRank) {
      if (fixedRank === panel.computation.settings.fixedRank) return;
      panel.computation.settings.fixedRank = fixedRank;
      refreshPanel(panel);
    }
    function frameSource(refs) {
      return [refs.asset,...refs.nodes].map(get).find(a=>slicing.toricSide(a,snapshot.assets)!=null) || get(refs.asset);
    }
    function refreshReferenceSelectors(panel) {
      panel.selectors.forEach(({ row, select, spec, definition, read, operandSymbol, addButton, editButton }) => {
        const source = definition.slicingScene && spec.id === 'frame' && frameSource(panel.computation.refs);
        const view = source
          ? { ...definition, frameFits: frame => slicing.fitsFrame(source,frame,snapshot.assets) } : definition;
        const value = definition.sheafView ? '' : read();
        updateSelector(select, spec, view, value, operandSymbol);
        if (definition.sheafView) panel.enableOverviewChoices(panel.hasVarieties);
        if (editButton) editButton.disabled = !get(value);
        const hiddenByRule = !slotActive(spec, panel.computation?.settings)
          || definition.id === 'branching' && spec.id === 'mu' && !panel.computation.rule.startsWith('diag-')
          || definition.id === 'plethysm' && spec.id === 'lambda' && panel.computation.settings.mode !== 'advanced'
          || definition.slicingScene && spec.id === 'asset' && !!get(panel.computation.refs.frame)
          || !!definition.input && spec.id === 'asset' && !!get(panel.assetKey)
          || (definition.assetView || definition.objectView || definition.id === 'matrix-view') && spec.id !== 'frame' && !!get(value);
        const collapsed = !!addButton && !value && document.activeElement !== select;
        row.hidden = hiddenByRule || collapsed;
        if (addButton) addButton.hidden = hiddenByRule || !collapsed;
      });
      if (panel.referenceAdditions) {
        panel.referenceAdditions.hidden = !panel.selectors.some(({ addButton }) => addButton && !addButton.hidden);
      }
    }
    function refreshPanel(panel) {
      if (panel.refreshing) return;
      if (panel.closed && panel.definition.sheafView) panel.propertyRenderer?.editor.objectIO('pick', null);
      if (panel.definition.id === 'lr' && lrForcesFixedRank(get(panel.computation.refs.lie))) {
        panel.computation.settings.fixedRank = true;
      }
      if(panel.definition.mosaicOwner==='mosaic-space'&&panel.computation){
        const asset=get(panel.computation.refs.asset),space=mosaic.propertyAsset(panel.definition.id,asset,snapshot.assets);
        if(space&&space!==asset)panel.computation.refs.asset=keyOf(space);
      }
      bindSpace(panel);
      const resources=resourcesForPanel(panel);
      if (root.MathWorkspaceLoader?.needs(resources)) {
        // Reference choices come from Assets and can be used before the editor mounts.
        refreshReferenceSelectors(panel);
        if(!panel.loadingResources&&!panel.resourceRetry?.isConnected&&(!panel.closed||panel.location!=='hidden'))loadPanelResources(panel,resources);
        return;
      }
      if(panel.resourceRetry?.isConnected){panel.resourceRetry.remove();feedback(panel);}
      panel.refreshing = true;
      try {
        if(panel.definition.sheafInput){
          if(!panel.propertyRenderer)panel.propertyRenderer=createNative(panel,'complex','property');
          const renderer=panel.propertyRenderer,assets=snapshot.assets.filter(a=>['variety','sheaf','map','number','field','complex'].includes(a.kind)&&snapshot.diagnostics?.[keyOf(a)]?.valid!==false),signature=JSON.stringify([panel.computation.refs.asset,assets]);
          if(!renderer.committing&&signature!==panel.computation.signature&&(!renderer.editor.objectIO('input-dirty')||renderer.sourceTarget!==panel.computation.refs.asset)){
            renderer.applying=true;
            try{renderer.editor.objectIO('input-reset');renderer.editor.applyAssets({assets},refOf(get(panel.computation.refs.asset)));renderer.managedKeys=assets.filter(a=>['variety','sheaf','map','number'].includes(a.kind)).map(keyOf);renderer.sourceRevision=snapshot.revision;renderer.sourceTarget=panel.computation.refs.asset;panel.computation.signature=signature;feedback(panel);}
            catch(error){feedback(panel,error.message,true);}
            finally{renderer.applying=false;}
          }
          setRendererVisible(renderer,!panel.closed&&!panel.collapsed&&!panel.node.hidden,true);
          panel.title.textContent=panel.definition.label;registry.register(panel);api.title(panel.id,panel.title.textContent);return;
        }
        if (panel.definition.id === 'plethysm') {
          const settings=panel.computation.settings, outer=get(panel.computation.refs.lambda);
          if(settings.mode!=='advanced') {
            if(panel.powerBinding && (!outer || outer.type!=='partition' || JSON.stringify(outer.data.rows)!==panel.powerBinding)) settings.mode='advanced';
            else if(!panel.powerBinding) bindPower(panel);
          }
          panel.powerMode.value=settings.mode;sync(panel.powerDegree,settings.degree);panel.powerDegreeRow.hidden=settings.mode==='advanced';
        }
        refreshReferenceSelectors(panel);
        if (panel.definition.assetInput) {
          api.refreshAssetInput(panel, get(panel.assetKey));
        } else if (panel.definition.input) {
          const asset = get(panel.assetKey);
          panel.controls.querySelectorAll('input,select,button').forEach(node => { node.disabled = !asset; });
          if (asset) {
            if(panel.name)sync(panel.name, asset.name);
            if(panel.refreshMosaic)panel.refreshMosaic(asset);
            else if(panel.refreshFunction)panel.refreshFunction(asset);
            else if(panel.topologyInput){panel.refreshGraph?.(asset);panel.topologyInput.refresh();}
            else if (panel.definition.slicing) refreshSlicingInput(panel,asset);
            else if (asset.kind==='place') refreshPlaceInput(panel,asset);
            else if (asset.kind === 'number') {
              const controls=panel.numberControls,pending=panel.numberDraftMode?.key===panel.assetKey?panel.numberDraftMode:null;controls.mode.value=pending?.mode||(asset.data.hasValue?'value':'symbolic');sync(controls.value,pending?.value??asset.data.value);controls.replace.checked=pending?pending.replace:asset.data.replaceWithValue;controls.positive.checked=pending?pending.positive:asset.data.positive;
              panel.numberValueRow.hidden=panel.numberReplaceRow.hidden=controls.mode.value!=='value';panel.numberPositiveRow.hidden=controls.mode.value==='value';
            } else if (asset.kind === 'field') {
              panel.coefficientType.value=asset.data.dataType;
              const visible={finiteFieldPrime:['finite-field','finite-extension'],finiteFieldDegree:['finite-extension'],rationalFunctionVariables:['rational-function','function-field'],numberFieldSymbol:['number-field'],numberFieldPolynomial:['number-field'],functionFieldGenerator:['function-field'],functionFieldPolynomial:['function-field']};
              for(const [key,control] of Object.entries(panel.fieldControls)) { sync(control,key==='rationalFunctionVariables'?asset.data[key].join(', '):asset.data[key]??(key==='finiteFieldDegree'?2:key==='functionFieldGenerator'?'u':''));panel.fieldRows[key].hidden=!visible[key].includes(asset.data.dataType); }
              panel.fieldRows.constantField.hidden=panel.functionFieldNote.hidden=asset.data.dataType!=='function-field';
            } else if (asset.kind === 'matrix') {
              panel.matrixConstruction.value=asset.data.construction?.basis||'manual'; panel.inputIssues=[];
              panel.selectors.filter(entry=>entry.spec.id==='lie').forEach(entry=>{entry.row.hidden=!asset.data.construction;});
              panel.selectors.filter(entry=>entry.spec.id==='field').forEach(entry=>{entry.row.hidden=!!asset.data.construction;});
              try { slicing.materialize(asset,snapshot.assets); } catch(error) { panel.inputIssues=[error.message]; }
              feedback(panel,panel.inputIssues.join(' '),!!panel.inputIssues.length && !snapshot.diagnostics?.[panel.assetKey]?.matrixUnsupported);
            } else if (asset.kind === 'young') { sync(panel.rows, asset.data.partition); panel.youngType.value = asset.type; }
            else if (asset.kind === 'lie') { panel.family.value = asset.data.family; sync(panel.rank, asset.data.rank); panel.rank.disabled = !['A','B','C','D'].includes(asset.data.family); }
            else if (['dynkin','strands'].includes(asset.kind)) {
              const parent = get(asset.data.lie);
              panel.inputIssues = [...rootObjectIssues(asset, parent), ...(parent ? lieEngineIssues(parent.data, panel.definition.engine) : [])];
              panel.derivedLabel.textContent = parent ? (parent.plainName || parent.name) + ' · ' + parent.data.family + parent.data.rank + (asset.kind === 'strands' && ['A','B','C','D'].includes(parent.data.family) ? ' · ' + (parent.data.family === 'A' ? 'S' + (parent.data.rank + 1) : parent.data.family + parent.data.rank) : '') : 'Choose a Lie type for this object.';
              feedback(panel, panel.inputIssues.join(' '), !!panel.inputIssues.length);
            }
          }
          if(panel.chartRing) {
            const chart=asset?.data.constructionMode==='dual'&&!panel.inputIssues.length ? slicing.materialize(asset,snapshot.assets).data.dual.chart : null;
            panel.chartRing.parentElement.hidden=!chart;
            panel.chartRing.textContent=chart?.ring||'';
          }
          if(asset&&structures.kinds.includes(asset.kind))refreshStructureInput(panel,asset);
          panel.title.textContent = `${asset?.plainName || asset?.name || 'Choose an asset'} · Modify`;
          updateDensity(panel); projectInput(panel);
          panel.renderArea.hidden = !asset || asset.data.constructionMode==='dual' || !!panel.inputIssues?.length || !panel.definition.engine;
          if (!asset) feedback(panel, panel.assetKey ? 'The referenced asset was deleted. Choose another asset.' : 'Choose or create an asset to edit.');
        } else if(panel.definition.id==='meromorphic-view'){
          meromorphic.render(panel,contextFor(panel.computation,snapshot.assets,snapshot.diagnostics),feedback,api.inlineAssetMath);
        } else if(panel.definition.topologyView){
          const context=contextFor(panel.computation,snapshot.assets,snapshot.diagnostics),asset=context.objects.asset;
          panel.computation.status=context.missing.length?'invalid':'current';panel.renderArea.hidden=!!context.missing.length;
          panel.title.textContent=(asset?(asset.plainName||asset.name)+' · ':'')+panel.definition.label;
          if(context.missing.length){panel.renderArea.replaceChildren();panel.computation.result=null;panel.computation.signature='';feedback(panel,context.missing.join(' '),true);}
          else{const signature=context.signature+(panel.definition.id==='knot-view'?'|'+JSON.stringify(root.MathWorkspaceKnotDrawing.settings())+'|'+root.MathWorkspaceKnotEditing.signature(asset):'');if(panel.computation.signature!==signature){panel.computation.signature=signature;panel.computation.result=root.MathWorkspaceTopologyUI.render(panel.renderArea,asset,panel.definition.id,{read:()=>get(keyOf(asset)),assets:()=>snapshot.assets,update:api.update,refresh});feedback(panel);}}
        } else if (panel.definition.objectView) { refreshObjectView(panel); }
        else if (panel.definition.display) { refreshDisplayPanel(panel); } else {
          if(panel.definition.structureScene)refreshDiagramMembers(panel);
          if (panel.definition.slicingScene || panel.definition.scene&&!panel.definition.assetView&&!panel.definition.overview) refreshSceneChoices(panel);
          const computation = panel.computation, context = contextFor(computation, snapshot.assets,snapshot.diagnostics);
          syncLRMode(panel);
          if (panel.definition.overview && computation.refs.active && !Object.values(context.objects).some(asset=>keyOf(asset)===computation.refs.active)) computation.refs.active = '';
          const bound=get(computation.refs[panel.definition.viewRole||'asset']);
          panel.title.textContent = panel.definition.assetView&&!panel.definition.overview&&bound?(bound.plainName||bound.name)+' · '+panel.definition.label:panel.definition.shortLabel||panel.definition.label;
          if (panel.definition.shortLabel) panel.title.title = panel.definition.label;
          if (context.missing.length) {
            if(panel.definition.slicingScene) placeSceneControls(panel, false);
            computation.status = context.invalid ? 'invalid' : 'missing'; computation.signature = ''; computation.result = null; panel.renderArea.hidden = true;
            if (panel.propertyRenderer) setRendererVisible(panel.propertyRenderer, false, true);
            const diagnostic = snapshot.diagnostics?.[computation.refs.matrix];
            if (panel.definition.engine === 'matrix' && diagnostic?.matrixUnsupported) {
              feedback(panel, diagnostic.issues[0].message);
              const code = panel.definition.id === 'matrix-view' && matrixSageCode(get(computation.refs.matrix));
              if (code) {
                const link = element('a', 'btn btn-ghost', 'Open in SageMathCell');
                link.target = '_blank'; link.rel = 'noopener'; link.href = root.MathWorkspaceIO.sageCellUrl('sage', code);
                panel.message.append(' ', link);
              }
            } else feedback(panel, (context.invalid ? '⚠ Needs repair: ' : 'Required inputs: ') + context.missing.join('; '), context.invalid);
          } else {
            panel.renderArea.hidden = false;
            if (!panel.propertyRenderer) {
              panel.propertyRenderer = createNative(panel, panel.definition.engine, 'property'); panel.propertyRenderer.operation = panel.definition.id;
              sendPanelWidth(panel);
              const legacy=panel.definition.assetView&&legacyViews.get(keyOf(bound));
              if(legacy){const renderer=panel.propertyRenderer;renderer.applying=true;try{renderer.editor.restore(legacy.engine===renderer.engine?legacy.snapshot:{ui:legacy.snapshot.ui});}finally{renderer.applying=false;}legacyViews.delete(keyOf(bound));}
            }
            const renderer = panel.propertyRenderer;
            const inputsChanged = computation.signature !== context.signature;
            if (inputsChanged) {
              computation.signature = context.signature;
              computation.result = null;
              computation.status = panel.definition.light ? 'current' : computation.hasComputed ? 'stale' : 'uncomputed';
              const layout = panel.definition.overview ? new Map(renderer.editor.captureAssetLayout().map(entry => [entry.key, entry.point])) : null;
              const projectedAssets = Object.values(context.objects).map(asset => layout ? {...asset,viewPosition:layout.get(keyOf(asset)) || (!panel.clearedLayout && root.MathWorkspacePresentation.layout(api.viewDefaults?.(asset)?.sheaf))} : asset);
              renderer.applying = true;
              const overviewActive = Object.hasOwn(computation.refs,'active') ? get(computation.refs.active) : bound;
              const active = panel.definition.overview ? overviewActive : panel.definition.geometryView || panel.definition.structure ? get(computation.refs.asset) : context.objects[panel.definition.viewRole||'lambda'];
              try { renderer.editor.applyAssets({ assets: projectedAssets }, refOf(active), null, { mode: panel.definition.assetView?'view':'property', operation: panel.definition.id, vertexFocus:dynkinFocus.get(computation.refs.dynkin), multiSelect:dynkinSelectionModes.get(computation.refs.dynkin), rule: computation.rule, settings: computation.settings, light: panel.definition.light, viewDefaults:api.viewDefaults?.(active), references: computation.refs, refs: Object.fromEntries(Object.entries(context.objects).map(([role, asset]) => [role, refOf(asset)])) }); }
              finally { renderer.applying = false; }
              if(['dynkin-view','dynkin-starting'].includes(panel.definition.id)&&!dynkinSelectionModes.has(computation.refs.dynkin))dynkinSelectionModes.set(computation.refs.dynkin,renderer.editor.objectIO('selection-mode'));
              computation.options = renderer.editor.captureAssetProperties();
              if (panel.definition.light) computation.result = renderer.editor.readObjectResult();
              if(panel.definition.slicing&&computation.result?.hasResult===false){computation.result=null;computation.status='pending';}
              computeFeedback(panel);
            }
            if(panel.definition.id==='dual-graph-divisors')renderer.editor.objectIO('boundary-action');
            if(panel.definition.slicingScene) placeSceneControls(panel, true);
            setRendererVisible(renderer, !panel.closed && !panel.collapsed && !panel.node.hidden, true);
          }
        }
        if(panel.definition.id==='dynkin-cartan') {
          const matrix=panel.computation.status==='current'&&panel.computation.result?.cartan,lie=get(panel.computation.refs.lie);
          panel.addCartan.disabled=!matrix?.length;
          if(matrix&&lie) {
            if(!panel.cartanView){panel.cartanView=element('div');panel.renderArea.append(panel.cartanView);}
            window.MathWorkspaceCartan.renderInto(panel.cartanView,matrix,lie.data.family[0]+lie.data.rank);
          }
        }
        const targets=panel.definition.input?[panel.assetKey]:inputRefs(panel.definition, panel.computation);
        const messages=[...new Set(targets.flatMap(key=>diagnostics.messages(snapshot.diagnostics?.[key],snapshot.assets)))];
        if(!panel.diagnosticBadge){panel.diagnosticBadge=element('span','workspace-panel-warning','⚠');panel.diagnosticBadge.setAttribute('role','img');panel.title.after(panel.diagnosticBadge);}
        panel.diagnosticBadge.hidden=!messages.length;panel.diagnosticBadge.title=messages.join(' ');panel.diagnosticBadge.setAttribute('aria-label','Needs repair: '+messages.join(' '));
        panel.node.dataset.validation=messages.length?'invalid':'valid';
        if(panel.definition.input&&!panel.definition.assetInput&&messages.length)feedback(panel,'⚠ Needs repair: '+messages.join(' '),true);
        registry.register(panel);
        if(panel.comparison)panel.title.textContent=panel.title.textContent.replace(/ · (?:Comparison|Saved copy) \d+$/,'')+' · '+(panel.definition.input?'Saved copy ':'Comparison ')+(panel.comparisonIndex||2);
        api.title(panel.id, panel.node.dataset.workspaceLabel || panel.title.textContent);
      } finally { panel.refreshing = false; }
      api.ioChanged(); api.pickerChanged();
    }
    function unpinnedSidePeers(panel) {
      const group = sideGroup(panel);
      if (!group || panel.node.classList.contains('is-pinned')) return [];
      return [...api.side.children].map(node => panels.get(node.dataset.objectPanel))
        .filter(other => other && other !== panel && other.location === 'side'
          && sideGroup(other) === group && !other.node.classList.contains('is-pinned'));
    }
    function placeSide(panel, { before, restoring, owner }) {
      const peers = restoring ? [] : unpinnedSidePeers(panel);
      if (peers.includes(owner)) {
        // Keep only the editor from which this reference was opened.
        if (owner.node.nextSibling !== panel.node) api.side.insertBefore(panel.node, owner.node.nextSibling);
      } else if (panel.node.parentElement !== api.side) {
        const lastPinned = restoring || !sideGroup(panel) ? null
          : [...api.side.children].findLast(node => !node.hidden && node.classList.contains('is-pinned'));
        const head = peers[0]?.head.getBoundingClientRect();
        const replace = head && head.bottom > 0 && head.top < innerHeight;
        api.side.insertBefore(panel.node, replace ? peers[0].node : lastPinned ? lastPinned.nextSibling : before || api.side.firstChild);
      }
      for (const other of peers) if (other !== owner) move(other, 'hidden');
    }
    function move(panel, location, options = {}) {
      if(panel.definition.mosaicAction&&!options.restoring&&panel.location==='hidden'&&location!=='hidden')location='side';
      if (panel.location === 'side' && location === 'side') return;
      if (location === 'hidden' && panel.location !== 'hidden' && sideGroup(panel) === 'input') {
        // Blur the innermost editor control before parking its panel.
        let focused = document.activeElement;
        if (panel.node.contains(focused)) {
          while (focused.shadowRoot?.activeElement) focused = focused.shadowRoot.activeElement;
          focused.blur();
        }
        if (panel.assetInput) api.flushAssetInput(panel.assetInput);
      }
      if (panel.location !== 'hidden') panel.lastLocation = panel.location;
      if (panel.location === 'main') {
        panel.relocating=location!=='hidden';
        api.removeMain(panel.id);
        panel.relocating=false;
      }
      panel.location = location; panel.closed = location === 'hidden'; panel.node.hidden = panel.closed;
      panel.node.dataset.location = location;
      if(location==='main'){panel.collapsed=false;panel.node.classList.remove('collapsed');panel.head.setAttribute('aria-expanded','true');}
      if (location === 'main') api.placeMain(panel);
      else if (location === 'side') placeSide(panel, options);
      else api.parking.append(panel.node);
      if (location !== 'hidden') api.installChrome(panel);
      panel.restoring=options.restoring;
      refreshPanel(panel);
      panel.restoring=false;
      requestAnimationFrame(() => updateDensity(panel)); api.pickerChanged();
      if (!panel.definition.display) panels.forEach(other => { if (other.definition.display) refreshPanel(other); });
    }
    function open(type, assetKey = '', location = 'side', options = {}) {
      const definition = byType.get(type); if (!definition) throw new Error('Unknown mathematical panel.');
      // Creating an object must not take away the Modify panel in use.
      if (options.created && [...panels.values()].some(panel => panel.location === 'side' && sideGroup(panel) === 'input' && !panel.node.classList.contains('is-pinned'))) return;
      if(definition.mosaicOwner==='mosaic-space')assetKey=keyOf(mosaic.propertyAsset(type,get(assetKey),snapshot.assets))||assetKey;
      let refs = JSON.parse(JSON.stringify(options.refs || {}));
      if (!definition.input) {
        if(definition.structureScene&&!refs.nodes)refs.nodes=get(assetKey)&&['complex','filtration'].includes(get(assetKey).kind)?[assetKey]:[];
        const firstSlot = definition.slots?.find(spec => compatible(get(assetKey), spec, definition));
        if (firstSlot && !options.id) refs[firstSlot.id] = assetKey;
        else if (!options.id && !definition.slicing && definition.fromKinds?.includes(get(assetKey)?.kind)) refs.lie = get(assetKey).data.lie;
        if (definition.scene && !refs.nodes) refs.nodes = assetKey ? [assetKey] : snapshot.assets.filter(asset => ['category', 'functor'].includes(asset.kind) && !asset.isDefault).map(keyOf);
        if (definition.sheafView && !refs.nodes) refs.nodes = sheafOverviewNodes(refs.asset,snapshot.assets);
        if (definition.slicingScene && !refs.nodes) {
          const asset=get(assetKey);
          refs.nodes=asset?.kind==='character'?[assetKey,asset.data.lattice].filter(Boolean):asset&&asset.kind!=='frame'?[assetKey]:[];
        }
        if (definition.geometryView && get(refs.asset)?.kind === 'frame') refs.frame = refs.asset;
      }
      if(!options.id&&(!options.newInstance||definition.input)){
        const existing=find(type,assetKey,refs,options.rule);
        if(existing){
          if(definition.structureScene){
            const nodes=[...new Set([...(existing.computation.refs.nodes||[]),...(refs.nodes||[])])];
            if(JSON.stringify(nodes)!==JSON.stringify(existing.computation.refs.nodes)){existing.computation.refs.nodes=nodes;refreshPanel(existing);}
          }
          if(definition.mosaicAction&&location!=='hidden'){
            location='side';
            const closed=existing.closed;
            if(existing.location!=='side')move(existing,location);
            if(!closed&&existing.spaceSession){
              existing.spaceSession.open(existing.id,definition.mosaicAction);
              showSpaceBoard(existing.computation.refs.asset);
            }
          }
          if (options.beside && existing.location !== location) move(existing, location);
          if(!options.keepPickerOpen)api.closePicker();return location==='hidden'?existing:reveal(existing,location,options.owner);
        }
      }
      if(type==='matrix-input' && !options.id)ensureMatrixField(assetKey);
      // Older pictures put both lattices in one frame. Keep the primary object's side.
      const source = definition.slicingScene && frameSource(refs);
      const side = source && slicing.toricSide(source,snapshot.assets);
      const migrate = source && side!=null && get(refs.frame) && side!==!!get(refs.frame).data.dual;
      if (migrate) delete refs.frame;
      if (!definition.input&&(!options.id||migrate)) {
          const revision = snapshot.revision;
          refs = root.MathWorkspaceDefaults.panelRefs(definition, refs, snapshot.assets, api.ensureDefault);
          if (api.snapshot().revision !== revision) api.publishDefaults();
          snapshot = api.snapshot();
      }
      if (definition.slicingScene && get(refs.frame)) refs.nodes=refs.nodes.filter(key=>{
        const dual=slicing.toricSide(get(key),snapshot.assets);
        return dual==null||dual===!!get(refs.frame).data.dual;
      });
      const id = options.id || `object-panel-${nextId + 1}`;
      nextId = Math.max(nextId, Number(id.match(/\d+$/)[0]));
      const node = element('section', 'card workspace-object-panel workspace-assets-inspector-card'), head = element('div', 'card-head'), title = element('span', 'card-head-label', definition.label);
      node.dataset.objectPanel = id; node.dataset.panelType = type;
      if(meromorphic.kinds.includes(definition.input))node.dataset.formGrammar='slicing';
      if (definition.input && (definition.slicing||definition.input==='place')) node.dataset.formGrammar = 'slicing';
      head.setAttribute('role', 'button'); head.tabIndex = 0; head.setAttribute('aria-expanded', 'true');
      const body = element('div', 'card-body workspace-card-form'), references = element('div', 'workspace-object-references'), controls = element('div', 'workspace-form-fields'), message = element('p', 'workspace-status'), renderArea = element('div', 'workspace-object-render-area'); message.setAttribute('role', 'status');
      if (type==='category-diagram') references.hidden=true;
      const panel = { id, definition, node, head, title, body, references, controls, message, renderArea, selectors: [], renderers: new Map(), assetKey:definition.overview||definition.structureScene?'':assetKey, location: 'hidden', closed: false, collapsed: false, refreshing: false, comparison:!!(options.newInstance||options.comparison),comparisonIndex:options.comparisonIndex };
      node.dataset.panelRole=definition.input?'modify':definition.assetView||definition.scene||definition.slicingScene||['matrix-view','slice'].includes(type)?'view':'property';
      panels.set(id, panel); head.append(title, element('em', 'toggle-icon', '▾')); body.append(references, controls, message, renderArea); node.append(head, body);
      if(definition.sheafInput)controls.append(button('Reload saved inputs',()=>{panel.propertyRenderer?.editor.objectIO('input-reset');panel.computation.signature='';refreshPanel(panel);},'Discard this draft and reload the saved Assets'));
      if(definition.slicingScene) body.append(references,controls,message);
      if (definition.assetInput) {
        references.hidden = renderArea.hidden = true;
      } else if (definition.input) {
        referenceControl(panel, slot('asset', kindLabels[definition.input], definition.input, {subtype:definition.subtype}), definition, () => panel.assetKey, value => { panel.assetKey = value; if(definition.input==='matrix')ensureMatrixField(value); });
        inputFields(panel);
        const rows=[...panel.controls.children],primary=rows.filter(row=>['Name','Type','Construction'].includes(row.querySelector('.input-label')?.textContent)),dependencies=panel.selectors.filter(entry=>entry.spec.id!=='asset').map(entry=>entry.row);
        panel.controls.append(...primary,...dependencies,...rows.filter(row=>!primary.includes(row)&&!dependencies.includes(row)));
        if(panel.derivedLabel)panel.derivedLabel.hidden=true;
      } else {
        const computation = { id: options.computationId || `computation-${nextId}`, type, refs, options: {}, result: null, status: 'missing', signature: '', hasComputed: false };
        if (type === 'lr') {
          computation.settings = { fixedRank: options.settings?.fixedRank ?? false };
          panel.referenceOperands = element('div', 'workspace-reference-operands');
          panel.references.append(panel.referenceOperands);
          // Stable / Fixed rank switch (same look as the Export / Import tabs); the native checkbox is hidden state.
          const modes = element('div', 'import-export-tabs workspace-lr-mode');
          modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', 'Rank mode');
          panel.lrModeButtons = [['Stable (GL)', false], ['Fixed rank', true]].map(([text, fixedRank]) => {
            const node = element('button', 'import-export-tab', text); node.type = 'button';
            node.addEventListener('click', event => { event.stopPropagation(); setLRMode(panel, fixedRank); });
            modes.append(node); return [node, fixedRank];
          });
          panel.references.append(modes);
        }
        if(type==='plethysm') computation.settings = options.settings ? {...options.settings} : {mode:options.id || refs.lambda ? 'advanced' : 'symmetric',degree:2};
        if (definition.display) {
          const select = element('select', 'workspace-control'); select.setAttribute('aria-label', 'Target view'); panel.viewSelect = select;
          select.addEventListener('change', () => { computation.refs.view = select.value; refreshPanel(panel); });
          panel.references.append(field('View', select));
        }
        computations.set(computation.id, computation); panel.computation = computation; syncLRMode(panel);
        if(type==='dynkin-cartan') {
          panel.addCartan=button('Add to Assets',()=>{
            const matrix=panel.computation.status==='current'&&panel.computation.result?.cartan;
            if(!matrix?.length)return;
            const asset=api.create('matrix',{data:normalize('matrix','matrix',{rows:matrix.length,cols:matrix.length,entries:matrix.map(row=>row.map(String)),dataType:'integer'})});
            api.selectAsset?.(refOf(asset));feedback(panel,'Added '+(asset.plainName||asset.name)+' to Assets.');
          },'Add the displayed Cartan matrix to Assets');panel.addCartan.dataset.addCartanAsset='';panel.body.append(panel.addCartan);
        }
        if(type==='plethysm'){powerControls(panel);if(options.id&&computation.settings.mode!=='advanced')panel.powerBinding=JSON.stringify(powerRows(computation.settings.mode,computation.settings.degree));}
        if (type === 'branching') {
          computation.rule = options.rule || 'diag-gl';
          const rule = element('select', 'workspace-control'); rule.dataset.branchingRule = '';
          rule.append(...branchingRules.map(([value, label]) => new Option(label, value)));
          rule.value = computation.rule;
          rule.addEventListener('change', () => { computation.rule = rule.value; refreshPanel(panel); });
          panel.references.append(field('Rule', rule));
        }
        definition.slots.forEach(spec => referenceControl(panel, spec, definition, () => computation.refs[spec.id] || '', value => { computation.refs[spec.id] = value; }));
        if (panel.referenceAdditions) (panel.referenceOperands || panel.references).append(panel.referenceAdditions);
      }
      move(panel, location, { restoring: !!options.id, owner: options.owner }); if (!options.keepPickerOpen) api.closePicker();
      panel.observer = new ResizeObserver(() => {updateDensity(panel);}); panel.observer.observe(node);
      return panel;
    }
    function find(type,assetKey='',refs={},rule){
      const definition=byType.get(type);if(!definition)return null;
      registry.sync(panels.values());return registry.find(definition,assetKey,refs,rule);
    }
    function reveal(panel,location=panel.lastLocation||'side',owner){
      if(panel.closed||panel.location==='hidden')move(panel,panel.lastLocation|| (location==='hidden'?'side':location),{owner});
      else if(panel.location==='side' && panel.definition.input)placeSide(panel,{owner});
      else if(panel.location==='main')api.placeMain(panel);
      panel.collapsed=false;panel.node.classList.remove('collapsed');panel.head.setAttribute('aria-expanded','true');
      // Reuse must not rebuild controls or replace a focused editing draft.
      updateDensity(panel);panel.node.scrollIntoView({block:'nearest'});
      if(!panel.node.contains(document.activeElement))panel.head.focus({preventScroll:true});
      return panel;
    }
    function compare(panel){
      if(panel.definition.input)return reveal(panel);
      const clone=open(panel.definition.id,'',panel.location==='hidden'?'side':panel.location,{newInstance:true,refs:panel.computation?.refs,rule:panel.computation?.rule,settings:panel.computation?.settings});
      for(const [source,target] of [[panel.propertyRenderer,clone.propertyRenderer],...[...panel.renderers].map(([role,renderer])=>[renderer,clone.renderers.get(role)])]){
        if(!source||!target)continue;target.applying=true;
        try{target.editor.restore(source.editor.capture());if(panel.definition.structure||panel.definition.structureScene)target.editor.objectIO('presentation',source.editor.captureAssetProperties()?.presentation);}finally{target.applying=false;}
      }
      if(clone.computation&&panel.computation){clone.computation.options=JSON.parse(JSON.stringify(panel.computation.options||{}));clone.computation.status=panel.computation.status;clone.computation.result=clone.propertyRenderer?.editor.readObjectResult()||clone.computation.result;}
      refreshPanel(clone);return clone;
    }
    function overviewAction(panel, action) {
      if(panel.definition.structureScene){
        if(action!=='collect')return;
        const refs=panel.computation.refs;
        refs.nodes=[...new Set([...(refs.nodes||[]),...snapshot.assets.filter(asset=>['complex','filtration'].includes(asset.kind)).map(keyOf)])];
        refreshPanel(panel);return;
      }
      if(panel.definition.slicingScene) {
        const refs=panel.computation.refs,frame=get(refs.frame);
        if(action==='clear') { refs.nodes=[];refs.asset=''; }
        else if(action==='collect') {
          if(!frame)return;
          refs.nodes=sceneRows(panel).flatMap(group=>group.list.map(row=>row.key)).filter(get);
          if(refs.asset&&refs.asset!==refs.frame&&!refs.nodes.includes(refs.asset))refs.asset='';
        } else return;
        refreshPanel(panel);return;
      }
      if (!panel.definition.overview) return;
      if (panel.definition.sheafView) panel.propertyRenderer?.editor.objectIO('pick', null);
      const refs = panel.computation.refs;
      if (action === 'clear') {
        if (panel.definition.sheafView) panel.clearedLayout = true;
        refs.nodes = []; refs.active = '';
        refs.asset = '';
      } else if (action === 'collect') {
        const kinds = panel.definition.sheafView ? ['variety','sheaf','map'] : ['category','functor'];
        refs.nodes = [...new Set([...(refs.nodes || []),...snapshot.assets.filter(asset=>kinds.includes(asset.kind)).map(keyOf)])];
      }
      refreshPanel(panel);
    }
    function removeOverviewAsset(panel, key) {
      if (!panel.definition.overview || !get(key)) return false;
      const refs = panel.computation.refs;
      // Keep the other displayed objects, including implicit endpoints/bases.
      // Remove dependent drawings too so their projection cannot re-add key.
      const displayed = Object.values(contextFor(panel.computation,snapshot.assets,snapshot.diagnostics).objects);
      refs.nodes = [...new Set(displayed.filter(asset => {
        const context = contextFor({type:panel.definition.id,refs:{nodes:[keyOf(asset)]}},snapshot.assets);
        return !Object.values(context.objects).some(item=>keyOf(item)===key);
      }).map(keyOf))];
      if (!refs.nodes.includes(refs.asset)) refs.asset = '';
      if (!refs.nodes.includes(refs.active)) refs.active = '';
      refreshPanel(panel);
      return true;
    }
    function selectOverviewAsset(panel, key, action = 'select') {
      const asset = get(key), editor = panel.propertyRenderer?.editor;
      if (!asset || !editor || !Object.values(contextFor(panel.computation,snapshot.assets,snapshot.diagnostics).objects).some(item=>keyOf(item)===key)) return false;
      panel.computation.refs.active = key;
      editor.objectIO(action,refOf(asset)); api.ioChanged(); return true;
    }
    function openOverview(type, key) {
      const definition = byType.get(type);
      if (!definition?.overview) return open(type,key,'hidden');
      let panel = find(type);
      if (!panel) panel = open(type,key,'hidden',{refs:{active:key}});
      else {
        const refs = panel.computation.refs;
        const added = definition.sheafView ? sheafOverviewNodes(key,snapshot.assets) : [key];
        refs.nodes = [...new Set([...(refs.nodes || (refs.asset ? [refs.asset] : [])),...added])];
        refs.active = key;
        if (definition.sheafView) refs.asset = key;
        refreshPanel(panel);
      }
      selectOverviewAsset(panel,key);
      return panel;
    }
    function selectAsset(key) {
      for (const panel of panels.values()) if (panel.definition.overview && !panel.closed && !panel.node.hidden) selectOverviewAsset(panel,key);
    }
    const bindDrop = (target, location) => {
      target.addEventListener('dragover', event => { if (event.dataTransfer?.types.includes('application/x-math-workspace-panel')) event.preventDefault(); });
      target.addEventListener('drop', event => { const panel = panels.get(event.dataTransfer?.getData('application/x-math-workspace-panel')); if (panel) { event.preventDefault(); if (location === 'main') api.focusPane(target.dataset.pane); move(panel, location); } });
    };
    bindDrop(api.side, 'side'); document.querySelectorAll('[data-pane]').forEach(pane => bindDrop(pane, 'main'));
    function refreshNumberFieldLookups() {
      const current=new Set();
      for(const asset of snapshot.assets) {
        if(asset.kind!=='lattice'||!['lmfdb-field','s-units'].includes(asset.data.basisMode)) continue;
        const sUnits=asset.data.basisMode==='s-units';
        const source=sUnits?slicing.sUnitSource(asset,snapshot.assets):slicing.numberFieldLatticeSource(asset,snapshot.assets);
        if(source.issue||source.cached) continue;
        const key=keyOf(asset);
        current.add(key);
        const previous=numberFieldLookups.get(key);
        if(previous?.query===source.query&&previous.requireExact===sUnits) continue;
        previous?.controller.abort();
        const lookup={query:source.query,requireExact:sUnits,controller:new AbortController()};
        numberFieldLookups.set(key,lookup);
        const stillCurrent=()=>numberFieldLookups.get(key)===lookup;
        root.MathWorkspaceLoader.ensure(['slice']).then(()=>{
          if(stillCurrent()) return slicing.math('number-field-lattice',{...source,requireExact:sUnits,
            signal:lookup.controller.signal,proxyUrl:root.SLICE_LMFDB_PROXY_URL});
        }).then(lmfdbField=>{
          if(!stillCurrent()||!lmfdbField) return;
          const lattice=get(key);
          api.update(refOf(lattice),{data:{...lattice.data,lmfdbField,lmfdbQuery:source.query}});
        }).catch(error=>{
          if(!stillCurrent()) return;
          lookup.error=error.message;
          panels.forEach(panel=>{if(panel.assetKey===key) refreshPanel(panel);});
        });
      }
      for(const [key,lookup] of numberFieldLookups) if(!current.has(key)) {
        lookup.controller.abort(); numberFieldLookups.delete(key);
      }
    }
    function searchSUnits(inputs,signal) {
      if(typeof root.Worker!=='function') return places.search(inputs,{signal});
      let worker;
      try { worker=new root.Worker('js/math_workspace_s_units_worker.js?v=20261204-places-1'); }
      catch(_) { return places.search(inputs,{signal}); }
      return new Promise((resolve,reject)=>{
        const stop=()=>{worker.terminate();signal.removeEventListener('abort',cancel);};
        const cancel=()=>{stop();resolve(null);};
        signal.addEventListener('abort',cancel,{once:true});
        worker.onmessage=({data})=>{stop();if(data.error) reject(new Error(data.error));else resolve(data.result);};
        worker.onerror=event=>{stop();reject(new Error(event.message||'S-unit search failed.'));};
        worker.postMessage(inputs);
      });
    }
    function refreshSUnitSearches() {
      const pending=new Set();
      for(const asset of snapshot.assets) {
        if(asset.kind!=='lattice'||asset.data.basisMode!=='s-units') continue;
        const {inputs,issue,result,rank}=slicing.sUnitSource(asset,snapshot.assets);
        if(issue||!inputs||result) continue;
        const key=keyOf(asset), signature=JSON.stringify(inputs), previous=sUnitSearches.get(key);
        pending.add(key);
        if(previous?.signature===signature) continue;
        previous?.controller.abort();
        const controller=new AbortController(), search={signature,controller};
        sUnitSearches.set(key,search);
        const save=result=>{
          if(!result||sUnitSearches.get(key)!==search) return;
          const current=get(key);
          api.update(refOf(current),{data:{...current.data,ambientDimension:rank,sUnitResult:{inputs,...result}}});
        };
        searchSUnits(inputs,controller.signal).then(save,error=>save({error:error.message}));
      }
      for(const [key,search] of sUnitSearches) if(!pending.has(key)) {
        search.controller.abort(); sUnitSearches.delete(key);
      }
    }
    function loadPlaceEmbeddings() {
      if(loadingPlaceEmbeddings||root.MathWorkspaceNativeEditors?.factories.slice||
          !snapshot.assets.some(a=>a.kind==='place'&&a.data.placeType!=='finite')) return;
      loadingPlaceEmbeddings=true;
      root.MathWorkspaceLoader.ensure(['slice']).then(()=>refresh(),error=>api.status(error.message,'error'))
        .finally(()=>{loadingPlaceEmbeddings=false;});
    }
    function refresh(value = api.snapshot()) {
      const previous=snapshot;
      snapshot = value;
      for(const [key,session] of spaces)if(!get(key)){session.dispose();spaces.delete(key);}
      refreshNumberFieldLookups();
      refreshSUnitSearches();
      loadPlaceEmbeddings();
      for (const panel of [...panels.values()]) {
        if(panel.definition.slicingScene) {
          const refs=panel.computation.refs, source=get(refs.asset), {lattice,ambientDimension}=source?.data||{};
          const old=source&&previous.assets.find(a=>keyOf(a)===refs.asset)?.data;
          if(source?.kind==='character') {
            const lie=characterLie(source.data), oldLie=previous.assets.find(a=>keyOf(a)===old?.lattice)?.data.lie;
            if(old&&(old.lattice!==lattice||oldLie!==lie||old.ambientDimension!==ambientDimension)) {
              const nodes=new Set(refs.nodes);
              if(old.lattice!==lattice&&(nodes.delete(old.lattice)||!old.lattice&&nodes.has(refs.asset))&&lattice) nodes.add(lattice);
              if(oldLie!==lie||ambientDimension<2) for(const key of [...nodes]) {
                const helper=get(key), spec=slicing.helpers[helper?.kind];
                if(!spec||!helper.isDefault||helper.data.lie!==oldLie) continue;
                nodes.delete(key);
                if(lie&&ambientDimension>=2) nodes.add(helperKey(helper.kind,lie,ambientDimension,helper.data[spec.field]));
                snapshot=api.snapshot();
              }
              refs.nodes=[...nodes];
            }
          }
          const frame=get(refs.frame), dual=slicing.toricSide(source,snapshot.assets);
          if(frame && old && ambientDimension<=8 && (frame.isDefault && old.ambientDimension!==ambientDimension || dual!=null && dual!==!!frame.data.dual)) {
            refs.frame=keyOf(api.ensureDefault('frame',{data:{ambientDimension:Math.max(2,ambientDimension),dual}}));
            snapshot=api.snapshot();
          }
        }
        if(panel.definition.input==='mosaic-diagram'&&panel.message.textContent){
          const old=previous.assets.find(a=>keyOf(a)===panel.assetKey);
          if(panel.inputIssues?.length||JSON.stringify(old?.data)!==JSON.stringify(get(panel.assetKey)?.data))feedback(panel);
        }
        const asset = panel.definition.assetInput && get(panel.assetKey);
        const modify = capabilityFor(asset)?.modify;
        if (panel.definition.assetInput && modify !== panel.definition.id) {
          const { location, assetKey } = panel;
          panels.delete(panel.id);
          if (panel.location === 'main') api.removeMain(panel.id);
          api.unmountAssetInput(panel);
          panel.observer?.disconnect();
          panel.node.remove();
          if (modify && location !== 'hidden') open(modify, assetKey, location, { keepPickerOpen: true });
          api.pickerChanged();
          continue;
        }
        if (panel.definition.overview) {
          const refs = panel.computation.refs;
          if (refs.nodes) refs.nodes = refs.nodes.filter(key=>get(key));
          if (refs.asset && !get(refs.asset)) refs.asset = refs.nodes?.at(-1) || '';
          if (refs.active && !get(refs.active)) refs.active = '';
        }
        refreshPanel(panel);
      }
      api.ioChanged();
    }
    function listCards() {
      return definitions.filter(definition => !definition.input).flatMap(definition => {
        const instances = [...panels.values()].filter(panel => panel.definition === definition);
        if(definition.legacy&&!instances.length)return [];
        if (!instances.length) return [{ key: 'new:' + definition.id, label: definition.label, visible: false }];
        return instances.map((panel, index) => ({
          key: panel.id, label: definition.label + (definition.input && get(panel.assetKey) ? ' · ' + (get(panel.assetKey).plainName || get(panel.assetKey).name) : '') + (instances.length > 1 ? ' · ' + (index + 1) : ''),
          visible: !panel.closed
        }));
      });
    }
    function setVisible(key, visible) {
      const panel = panels.get(key);
      if (panel) move(panel, visible ? panel.lastLocation || 'side' : 'hidden');
      else if (visible && key.startsWith('new:')) open(key.slice(4), '', 'side', { keepPickerOpen: true });
    }
    function syncPresentation(id) {
      const panel = panels.get(id); if (!panel) return;
      panel.collapsed = panel.node.classList.contains('collapsed'); updateDensity(panel);
    }
    function syncSidePin(panel) {
      if (panel.location !== 'side') return;
      for (const other of unpinnedSidePeers(panel)) move(other, 'hidden');
    }
    function capturePanels() {
      return [...panels.values()].map(panel => ({
        id: panel.id, type: panel.definition.id, assetKey: panel.assetKey, location: panel.location, lastLocation: panel.lastLocation,
        ...(panel.selectedPoint && {selectedPoint:panel.selectedPoint}),
        comparison:!!panel.comparison,comparisonIndex:panel.comparisonIndex,
        canvasHeight:panel.canvasHeight, canvasHeightMode:panel.canvasHeightMode,
        presentation: { collapsed: panel.node.classList.contains('collapsed'), pinned: panel.node.classList.contains('is-pinned'), displayMode: panel.node.dataset.cardWideState || 'normal' },
        computation: panel.computation ? { id: panel.computation.id, refs: panel.computation.refs, rule: panel.computation.rule, settings: panel.computation.settings, options: panel.computation.options, status: panel.computation.status, hasComputed: panel.computation.hasComputed } : null,
        drafts:panel.definition.assetInput ? [] : [...panel.controls.querySelectorAll('input:not([type="checkbox"]),textarea')].map((control,index)=>({index,value:control.value})),
        legacyView:legacyViews.get(panel.assetKey)||null,
        renderers: [...panel.renderers.entries()].map(([role, renderer]) => ({ role, snapshot: renderer.editor.capture() })).concat(panel.propertyRenderer ? [{ role: 'property', snapshot: panel.propertyRenderer.editor.capture(), ...(panel.definition.overview ? {overviewLayout:panel.propertyRenderer.editor.captureAssetLayout()} : {}) }] : [])
      }));
    }
    function clearPanels() {
      root.MathWorkspaceKnotEditing?.clear();
      spaces.forEach(session=>session.dispose());
      for (const panel of panels.values()) {
        panel.observer?.disconnect();
        if (panel.definition.assetInput) api.unmountAssetInput(panel);
        for (const renderer of new Set([...panel.renderers.values(), panel.propertyRenderer].filter(Boolean))) renderer.editor.dispose();
        panel.node.remove();
      }
      toricFace = null;
      toricModes.clear();
      panels.clear(); computations.clear(); legacyViews.clear(); dynkinFocus.clear();dynkinSelectionModes.clear(); registry.clear(); nextId = 0;
    }
    function restorePanels(saved) {
      snapshot = api.snapshot();
      for(const key of spaces.keys())if(!get(key))spaces.delete(key);
      for(const item of saved)if(['dynkin-view','dynkin-starting'].includes(item.type)){
        if(Number.isInteger(item.computation?.options?.vertex))dynkinFocus.set(item.computation.refs.dynkin,item.computation.options.vertex);
        if(typeof item.computation?.options?.multiSelect==='boolean')dynkinSelectionModes.set(item.computation.refs.dynkin,item.computation.options.multiSelect);
      }
      for(const item of saved){const definition=byType.get(item.type),kind=definition?.input,view=capabilities[kind]?.open,role=byType.get(view)?.viewRole;
        if(item.legacyView)legacyViews.set(item.assetKey,item.legacyView);
        else if(['young','dynkin','strands'].includes(kind)&&!saved.some(other=>other.type===view&&other.computation?.refs[role]===item.assetKey)){
          const native=item.renderers.find(renderer=>['input','large','compact'].includes(renderer.role));
          if(native)legacyViews.set(item.assetKey,{engine:native.role==='compact'?'double-young':kind==='strands'?'strand':kind,snapshot:native.snapshot});
        }
      }
      const savedControl = (item, id) => item.renderers.find(renderer => renderer.role === 'property')?.snapshot.ui?.controls?.find(control => control.id === id);
      for (const item of saved) {
        let settings = item.computation?.settings;
        // Older backups saved the checkbox only in the native renderer.
        if (item.type === 'lr' && !settings) settings = { fixedRank: savedControl(item, 'fixed-rank-mode')?.checked === true };
        open(item.type, item.assetKey, item.location, { id: item.id, comparison:item.comparison,comparisonIndex:item.comparisonIndex,computationId: item.computation?.id, refs: item.computation?.refs, rule: item.computation?.rule, settings, keepPickerOpen: true });
      }
      for(const panel of [...panels.values()])if(panel.definition.display){const old=panels.get(panel.computation.refs.view);if(old?.definition.input==='strands'){const view=open('strands-view',old.assetKey,'hidden',{keepPickerOpen:true});panel.computation.refs.view=view.id;}}
      panels.forEach(refreshPanel);
      for (const item of saved) {
        const panel = panels.get(item.id); panel.lastLocation = item.lastLocation;
        if(item.selectedPoint)panel.selectPoint?.(item.selectedPoint);
        panel.canvasHeight=item.canvasHeight; panel.canvasHeightMode=item.canvasHeightMode==='manual'?'manual':'auto';
        const savedFamily = item.type === 'lr' && savedControl(item, 'lie-type')?.value;
        // Older stable-mode results could use a bound classical family other than A.
        const obsoleteLRResult = savedFamily && savedFamily !== 'A' && !panel.computation.settings.fixedRank;
        for (const savedRenderer of item.renderers) {
          if (obsoleteLRResult && savedRenderer.role === 'property') continue;
          let renderer = savedRenderer.role === 'property' ? panel.propertyRenderer : panel.renderers.get(savedRenderer.role);
          if(savedRenderer.role==='property'&&panel.computation?.status==='invalid')continue;
          if (!renderer && panel.definition.input && panel.definition.engine && savedRenderer.role === 'input') { renderer = createNative(panel, panel.definition.engine, 'input'); panel.renderers.set('input', renderer); panel.activeRenderer = renderer; projectInput(panel); }
          if (!renderer) continue;
          renderer.applying = true;
          try {
            const savedEntry = (value,key) => value?.$kind==='object' ? value.entries.find(entry=>entry[0]===key)?.[1] : value?.[key];
            const legacyCategories = panel.definition.id==='category-diagram' && savedEntry(savedEntry(savedRenderer.snapshot?.model,'state'),'categories');
            if (legacyCategories) renderer.editor.objectIO('layout',legacyCategories.map(item=>({id:savedEntry(item,'id'),x:savedEntry(item,'x'),y:savedEntry(item,'y')})));
            else renderer.editor.restore(savedRenderer.snapshot);
            // Restore diagram geometry as complete values. The historical
            // state merge can otherwise retain a stale straight-curve tag.
            const overviewLayout=savedRenderer.overviewLayout || item.computation?.options?.layout;
            if (panel.definition.overview && !legacyCategories && overviewLayout) renderer.editor.objectIO('layout',overviewLayout);
            const selected = panel.definition.overview && get(Object.hasOwn(panel.computation.refs,'active') ? panel.computation.refs.active : panel.computation.refs.asset);
            if (selected) renderer.editor.objectIO('select',refOf(selected));
          } finally { renderer.applying = false; }
        }
        if(panel.definition.structure||panel.definition.structureScene)panel.propertyRenderer?.editor.objectIO('presentation',item.computation?.options?.presentation);
        if(panel.definition.topology){panel.propertyRenderer?.editor.objectIO('invalidate-projection');panel.computation.signature='';refreshPanel(panel);}
        if(panel.definition.structureScene){panel.computation.signature='';refreshPanel(panel);}
        if (panel.computation && !obsoleteLRResult) {
          const computation = panel.computation, saved = item.computation;
          computation.options = saved.options;
          const result = panel.propertyRenderer?.editor.readObjectResult();
          // A legacy Compute click could save "current" even when the calculator rejected the input.
          const emptyCurrent = !panel.definition.light && !saved.hasComputed
            && saved.status === 'current' && result?.hasResult === false;
          computation.hasComputed = saved.hasComputed ?? (!panel.definition.light && saved.status === 'current' && !emptyCurrent);
          if (!['missing', 'invalid'].includes(computation.status)) {
            // Older backups also used "stale" for new panels, so that status alone is not a result history.
            if (saved.hasComputed === undefined && saved.status === 'stale' && result?.hasResult === true) computation.hasComputed = true;
            computation.status = emptyCurrent || (saved.status === 'stale' && !computation.hasComputed) ? 'uncomputed' : saved.status;
            computation.result = computation.status === 'current' ? result || computation.result : null;
            computeFeedback(panel);
          }
        }
        const collapsed=panel.location!=='main'&&!!item.presentation.collapsed;
        panel.node.classList.toggle('collapsed', collapsed); panel.node.classList.toggle('is-pinned', !!item.presentation.pinned); panel.node.dataset.cardWideState = item.presentation.displayMode;
        panel.head.setAttribute('aria-expanded', String(!collapsed)); panel.collapsed = collapsed;
        for(const draft of item.drafts||[]){const control=[...panel.controls.querySelectorAll('input:not([type="checkbox"]),textarea')][draft.index];if(control)window.CalculatorInputSettings.syncEditableValue(control,draft.value,{force:true});}
        panel.topologyInput?.restoreDraft();
        if(panel.numberControls&&panel.numberControls.value.value!==get(panel.assetKey)?.data.value){const controls=panel.numberControls;panel.numberDraftMode={key:panel.assetKey,mode:controls.mode.value,value:controls.value.value,replace:controls.replace.checked,positive:controls.positive.checked};}
        updateDensity(panel);
      }
      // Older AR snapshots always enabled multi-select. Restore the main
      // diagram's actual mode before reconciling those historical snapshots.
      const restoredModes=new Set();
      for(const panel of panels.values())if(panel.definition.id==='dynkin-view'&&panel.propertyRenderer&&!['missing','invalid'].includes(panel.computation.status)){
        const key=panel.computation.refs.dynkin;
        if(!restoredModes.has(key)){dynkinSelectionModes.set(key,panel.propertyRenderer.editor.objectIO('selection-mode'));restoredModes.add(key);}
      }
      for(const panel of panels.values())if(['dynkin-vertex','dynkin-view','dynkin-starting'].includes(panel.definition.id)&&panel.propertyRenderer&&!['missing','invalid'].includes(panel.computation.status)){
        const key=panel.computation.refs.dynkin,renderer=panel.propertyRenderer;renderer.applying=true;
        try{
          renderer.editor.objectIO('selection-mode',dynkinSelectionModes.get(key));
          const focus=dynkinFocus.get(key);if(focus)renderer.editor.objectIO('vertex-focus',focus);
          panel.computation.options=renderer.editor.captureAssetProperties();panel.computation.result=renderer.editor.readObjectResult();
        }finally{renderer.applying=false;}
      }
    }
    function generatePreset(id){
      if(id!=='random-stable-curve')throw new Error('Unknown topology preset generator.');
      let editor=ioRenderers.get('topology-preset-kernel');
      if(!editor){const host=element('section'),inspectorHost=element('section');api.parking.append(host,inspectorHost);editor=window.MathWorkspaceNativeEditors.factories.mosaic.mount(host,{id:'topology-preset-kernel',inspectorHost});editor.listCards().forEach(card=>editor.setCardVisible(card.key,false));editor.configureObjectPanel({mode:'topology-preset-kernel'});editor.setCanvasActive(false);editor.setInspectorActive(false);ioRenderers.set('topology-preset-kernel',editor);}
      const payload=editor.objectIO('random-stable-curve'),space={kind:'mosaic-space',id:'preset-space',data:mosaic.fromPayload('mosaic-space',payload)},diagram={kind:'mosaic-diagram',id:'preset-diagram',data:mosaic.fromPayload('mosaic-diagram',payload,keyOf(space))};
      return topology.fromMosaic('dual-graph',diagram,[space,diagram]);
    }
    window.MathWorkspaceSheafModel.setTensorExponentParser(value=>{
      let editor=ioRenderers.get('tensor-exponent-kernel');
      if(!editor){const host=element('section'),inspectorHost=element('section');api.parking.append(host,inspectorHost);editor=window.MathWorkspaceNativeEditors.factories.complex.mount(host,{id:'tensor-exponent-mathematics',inspectorHost});editor.listCards().forEach(card=>editor.setCardVisible(card.key,false));editor.setCanvasActive(false);editor.setInspectorActive(false);ioRenderers.set('tensor-exponent-kernel',editor);}
      return editor.objectIO('tensor-exponent',value);
    });
    const divisorBases=new Map();
    window.MathWorkspaceSheafModel.setDivisorBasisProvider((baseKey,assets)=>{
      const closure=[],seen=new Set();
      const visit=key=>{if(seen.has(key))return;seen.add(key);const asset=assets.find(a=>keyOf(a)===key);if(!asset)throw new Error('Choose an existing base variety.');for(const ref of asset.dependencies||[])visit(keyOf(ref));closure.push(asset);};
      visit(baseKey);
      const signature=JSON.stringify(closure.map(a=>[a.kind,a.id,a.type,a.name,a.data,a.properties]));
      const cached=divisorBases.get(baseKey);if(cached?.signature===signature)return cached.basis;
      let editor=ioRenderers.get('divisor-basis-kernel');
      if(!editor){const host=element('section'),inspectorHost=element('section');api.parking.append(host,inspectorHost);editor=window.MathWorkspaceNativeEditors.factories.complex.mount(host,{id:'divisor-basis-mathematics',inspectorHost});editor.listCards().forEach(card=>editor.setCardVisible(card.key,false));editor.setCanvasActive(false);editor.setInspectorActive(false);ioRenderers.set('divisor-basis-kernel',editor);}
      const base=closure.find(a=>keyOf(a)===baseKey);if(base?.kind!=='variety')throw new Error('Choose a base variety.');
      editor.applyAssets({assets:closure},refOf(base));
      const basis=editor.objectIO('divisor-basis',baseKey);divisorBases.set(baseKey,{signature,basis});return basis;
    });
    numbers.setKernel((value,field)=>{
      let editor=ioRenderers.get('number-kernel');
      if(!editor){const host=element('section'),inspectorHost=element('section');api.parking.append(host,inspectorHost);editor=window.MathWorkspaceNativeEditors.factories.matrix.mount(host,{id:'number-mathematics',inspectorHost});editor.listCards().forEach(card=>editor.setCardVisible(card.key,false));editor.setCanvasActive(false);editor.setInspectorActive(false);ioRenderers.set('number-kernel',editor);}
      return editor.objectIO('number',{value,field});
    });
    slicing.setKernel((action,value)=>{
      if(action==='number-field-embeddings'&&!root.MathWorkspaceNativeEditors?.factories.slice) return null;
      let editor=ioRenderers.get('slice-kernel');
      if(!editor) { const host=element('section'),inspectorHost=element('section'); api.parking.append(host,inspectorHost); editor=window.MathWorkspaceNativeEditors.factories.slice.mount(host,{id:'slicing-mathematics',inspectorHost}); editor.listCards().forEach(card=>editor.setCardVisible(card.key,false)); editor.configureObjectPanel({mode:'kernel'}); editor.setCanvasActive(false); editor.setInspectorActive(false); ioRenderers.set('slice-kernel',editor); }
      return editor.objectIO(action,value);
    });
    return { panels, computations, registry,find,reveal,compare,open, openOverview, selectAsset, move, refresh, listCards, setVisible, syncPresentation, syncSidePin, capturePanels, clearPanels, restorePanels, ioEntries, exportFormats, exportText, importText, resize: () => panels.forEach(updateDensity), closed: id => { const panel = panels.get(id); if (panel) { panel.lastLocation = 'main'; panel.location = 'hidden'; panel.closed = true; refreshPanel(panel); api.pickerChanged(); } } };
  }
  const api = { normalize, kindLabels, powerRows, fieldLabel, definitions, capabilities, capabilityFor, contextFor, sheafOverviewNodes, compatible, keyOf, mount, displayOptions, inputKinds, prepareCategoryGraph, strandContext, dynkinEdges, fitDynkin, rootObjectIssues, lieEngineIssues, prepareRootImport, panelResources, assetResources };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MathWorkspaceObjects = api;
}(typeof window !== 'undefined' ? window : globalThis));
