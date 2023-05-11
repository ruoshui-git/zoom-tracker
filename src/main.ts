import './app.css'
import App from './App.svelte'

import { get } from 'svelte/store';

import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, signInAnonymously } from "firebase/auth";

import { firestore, auth as authStore } from './stores/firebase.js';
import firebaseConfig from '../firebase.config.js';

const firebaseApp = initializeApp(firebaseConfig);

const fbAuth = getAuth(firebaseApp);

console.debug(`fbAuth: ${JSON.stringify(fbAuth, null, 4)}`);

signInAnonymously(fbAuth).then(() => {
  let currentStore = get(authStore);
  authStore.set({
    firebaseUID: fbAuth.currentUser.uid,
    state: currentStore.state,
    verifier: currentStore.verifier,
  });
}).catch((e) => console.error(e));

// TODO: Implement db

const app = new App({
  target: document.getElementById('app')
})

export default app
