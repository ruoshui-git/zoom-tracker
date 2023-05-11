
import { writable, type Writable } from "svelte/store";
import { type OnParticipantChangeEvent, type OnParticipantChangeParticipantType } from "@zoom/appssdk";

export const entranceHistory: Writable<OnParticipantChangeEvent[]> = writable([]);

