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
