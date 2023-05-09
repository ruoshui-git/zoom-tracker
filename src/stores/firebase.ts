import type { Firestore } from 'firebase-admin/firestore';
import { readable, readonly, writable, type Writable } from 'svelte/store';

export const auth = writable({
    firebaseUID: "",
    state: "",
    verifier: "",
});

export const firestore: Writable<Firestore> = writable();