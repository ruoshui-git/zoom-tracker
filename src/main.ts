import './app.css'
import App from './App.svelte'

import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, signInAnonymously } from "firebase/auth";

import { firestore, auth as store } from './stores/firebase.js';
import firebaseConfig from '../firebase.config.js';

const firebaseApp = initializeApp(firebaseConfig);

const fbAuth = getAuth(firebaseApp);

console.debug(`fbAuth: ${JSON.stringify(fbAuth, null, 4)}`);

signInAnonymously(fbAuth).then(() => {
  store.set({
    firebaseUID: fbAuth.currentUser.uid,
    state: '',
    verifier: ''
  });
}).catch((e) => console.error(e));

// TODO: Implement db

const app = new App({
  target: document.getElementById('app')
})

export default app
