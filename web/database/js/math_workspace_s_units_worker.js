'use strict';

importScripts('place_ramification_engine.js?v=20261204-places-1','math_workspace_places.js?v=20261204-places-3');
self.addEventListener('message',async event=>{
  try { self.postMessage({result:await self.MathWorkspacePlaces.search(event.data)}); }
  catch(error) { self.postMessage({error:error.message}); }
});
