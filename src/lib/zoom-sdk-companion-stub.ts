// Companion builds alias @zoom/appssdk to this module. The wrapper's
// build-time backend branch must not call Zoom Apps APIs in a browser.
const zoomSdk = new Proxy({}, {
  get(_target, property) {
    throw new Error(`Zoom Apps SDK method ${String(property)} is unavailable in companion mode.`);
  },
});

export default zoomSdk;
