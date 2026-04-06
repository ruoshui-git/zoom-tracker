import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';

import { get } from 'svelte/store';

import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';

import { auth as authStore } from './stores/firebase.js';
import { createAppDebugLogger } from './lib/debug-log';
import firebaseConfig from '../firebase.config.js';

const log = createAppDebugLogger('main');

const firebaseApp = initializeApp(firebaseConfig);

const fbAuth = getAuth(firebaseApp);

log.debug(`fbAuth: ${JSON.stringify(fbAuth, null, 4)}`);

signInAnonymously(fbAuth)
  .then((credential) => {
    let currentStore = get(authStore);
    authStore.set({
      firebaseUID: credential.user.uid,
      state: currentStore.state,
      verifier: currentStore.verifier,
    });
  })
  .catch((e) => console.error(e));

// TODO: Implement db

const target = document.getElementById('app');

if (!target) {
  throw new Error('App target element not found');
}

const app = mount(App, {
  target,
});

export default app;
