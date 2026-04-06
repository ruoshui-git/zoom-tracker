#!/usr/bin/env node

const e = process.env;
const bad = ['install-api.attendflow.org', 'api.attendflow.org'];
const keys = ['VITE_INSTALL_API_URL', 'VITE_ZOOM_DOWNLOAD_WORKER_BASE_URL'];

keys.forEach((k) => {
  if (e[k] && bad.some((d) => e[k].includes(d))) {
    console.error(
      'DEV LANE WARNING: ' + k + ' points to a production domain: ' + e[k]
    );
    process.exit(1);
  }
});

console.log('dev:check passed — no production endpoints detected in env.');
