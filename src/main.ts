import './app.css'
import App from './App.svelte'

import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, signInAnonymously } from "firebase/auth";

import { firestore, auth as store } from './stores/firebase.js';
import firebaseConfig from '../firebase.config.js';

const firebaseApp = initializeApp(firebaseConfig);

const fbAuth = getAuth(firebaseApp);

signInAnonymously(fbAuth).then(() => {
  store.set({
    firebaseUID: fbAuth.currentUser.uid,
    state: '',
    verifier: ''
  });
}).catch((e) => console.error(e));

firestore.set(
  getFirestore(firebaseApp)
);

import zoomSdk from '@zoom/appssdk';

import { getApp } from 'firebase/app';
import {
  getFunctions,
  httpsCallable,
  connectFunctionsEmulator,
  type HttpsCallable,
} from 'firebase/functions';

const functions = getFunctions(getApp());
const install: HttpsCallable<void, string> = httpsCallable(functions, 'install');

if (process.env.NODE_ENV !== 'production')
  connectFunctionsEmulator(functions, 'localhost', 5001);

const onClick = async () => {
  try {
    const { data } = await install();
    const installURL = new URL(data);

    window.location.assign(installURL.href);
  } catch (e) {
    console.error(e);
  }
};

let context: string;
let isZoom = false;

try {
  const configResponse = await zoomSdk.config({
    size: { width: 480, height: 360 },
    capabilities: ['getMeetingUUID'],
  });

  isZoom = true;

  context = configResponse.runningContext;
  console.debug('Zoom JS SDK Configuration', configResponse);
} catch (e) {
  console.error(e);
}

const app = new App({
  target: document.getElementById('app'),
  props: {
    isZoom,
    zoomContext: context,
  }
})

export default app
