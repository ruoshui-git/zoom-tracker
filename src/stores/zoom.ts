import { writable, type Writable } from 'svelte/store';

export const userRole: Writable<string> = writable('');
