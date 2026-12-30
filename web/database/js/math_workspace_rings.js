(function(root){
  'use strict';
  // `field` remains the historical storage kind and reference prefix. Both
  // fields and the integer ring use this single coefficient-ring asset model.
  const fieldTypes = new Set(['complex','real','rational','finite-field','finite-extension','rational-function','function-field','number-field']);
  const isRing = asset => asset?.kind === 'field' && (asset.data?.dataType === 'integer' || fieldTypes.has(asset.data?.dataType));
  const isField = asset => isRing(asset) && fieldTypes.has(asset.data.dataType);
  const classification = data => data.dataType === 'integer' ? 'Integral domain · not a field' : fieldTypes.has(data.dataType) ? 'Field' : 'Unsupported coefficient ring';
  const places = root.MathWorkspacePlaces || (typeof require === 'function' ? require('./math_workspace_places.js') : null);
  const finiteOrder = data => BigInt(data.finiteFieldPrime) ** BigInt(data.finiteFieldDegree ?? 1);
  const matrixUnsupported = data => data?.dataType === 'function-field' || data?.dataType === 'finite-extension';
  const coefficientTypes = [['complex','Complex numbers ℂ'],['real','Real numbers ℝ'],['rational','Rational numbers ℚ'],['integer','Integer ring ℤ'],['finite-field','Prime field 𝔽ₚ'],['finite-extension','Finite extension of 𝔽ₚ'],['rational-function','Rational function field over ℚ'],['function-field','Function field over a constant field'],['number-field','Number field']];
  function fieldLabel(data) {
    if (data.dataType === 'finite-field' || data.dataType === 'finite-extension') return '𝔽' + places.subscript(finiteOrder(data));
    if (data.dataType === 'function-field') return 'k(' + data.rationalFunctionVariables.join(', ') + ')' + (data.functionFieldPolynomial?'['+data.functionFieldGenerator+'] / ('+data.functionFieldPolynomial+')':'');
    if (data.dataType === 'rational-function') return 'ℚ(' + data.rationalFunctionVariables.join(', ') + ')';
    if (data.dataType === 'number-field') return 'ℚ(' + data.numberFieldSymbol + ') / (' + data.numberFieldPolynomial + ')';
    return coefficientTypes.find(([type]) => type === data.dataType)?.[1] || data.dataType;
  }
  function issues(asset, assets) {
    const data = asset.data, get = ref => assets.find(item => item.kind + ':' + item.id === ref);
    if (asset.kind === 'field' && data.dataType === 'function-field' && !isField(get(data.constantField))) return ['Choose a field as the constant field; the integer ring is not a field.'];
    if (asset.kind !== 'field-extension') return [];
    const out = [];
    if (!isField(get(data.base))) out.push('A field extension requires a base field; the integer ring is not a field.');
    if (data.target && !isField(get(data.target))) out.push('A field extension requires a field as its target.');
    if (data.target && data.base === data.target) out.push('An extension needs distinct base and target field assets.');
    return out;
  }
  function validateGraph(assets) {
    for (const asset of assets) {
      const failures = issues(asset, assets);
      if (failures.length) throw new Error(failures.join(' '));
    }
  }
  const api = { isRing, isField, classification, coefficientTypes, fieldLabel, finiteOrder, matrixUnsupported, issues, validateGraph };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MathWorkspaceRings = api;
})(typeof window !== 'undefined' ? window : globalThis);
