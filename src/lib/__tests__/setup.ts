// src/lib/__tests__/setup.ts
import 'fake-indexeddb/auto';
import './zoom-sdk-mock';

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = ResizeObserverMock as typeof ResizeObserver;
}

if (
  typeof Element !== 'undefined' &&
  typeof Element.prototype.animate !== 'function'
) {
  Element.prototype.animate = function animate() {
    return {
      cancel() {},
      commitStyles() {},
      finished: Promise.resolve(),
      oncancel: null,
      onfinish: null,
      pause() {},
      play() {},
      reverse() {},
    } as unknown as Animation;
  };
}
