'use strict';

importScripts('mosaic_hyperbolic_metric.js?v=20260909-1', 'mosaic_universal_cover.js?v=20270101-motion-1');

self.addEventListener('message', (event) => {
  const message = event.data || {};
  if (message.type === 'cover') {
    try {
      const C = self.UniversalCover;
      const model = C.create(message.surface);
      if (model.boundary) C.conformal(model);
      const result = C.pack(model);
      self.postMessage({ result }, [result.faces.buffer]);
    } catch (error) {
      self.postMessage({ error: error.message });
    }
    return;
  }
  if (message.type !== 'solve') return;
  const requestId = message.requestId;
  try {
    const result = self.MosaicHyperbolicMetric.solve(message.surface, message.options || {});
    result.topologyKey = String(message.topologyKey || '');
    self.postMessage({ type: 'result', requestId, result });
  } catch (error) {
    self.postMessage({
      type: 'error',
      requestId,
      topologyKey: String(message.topologyKey || ''),
      message: error && error.message ? error.message : String(error)
    });
  }
});
