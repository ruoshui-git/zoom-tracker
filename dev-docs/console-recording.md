# Console Recording Workflow

This recording flow is developer-only.

- There is no recording button in the Meeting UI anymore.
- Recording is controlled from the browser devtools console.
- Recording downloads use the existing export/download pipeline.

## Where To Run It

Open devtools in the Zoom app webview you want to record.

Recommended:

- Use the `Meeting` webview for live Zoom SDK meeting-event recording.
- Do not use the `Main Client` unless you specifically want startup/context logs there.

## Available Console API

The app exposes:

```js
window.zoomTrackerRecording;
```

It provides three commands:

```js
window.zoomTrackerRecording.status();
await window.zoomTrackerRecording.start();
await window.zoomTrackerRecording.stop();
```

It also provides saved-recording helpers:

```js
await window.zoomTrackerRecording.listSaved();
await window.zoomTrackerRecording.downloadSaved('saved-recording-id');
await window.zoomTrackerRecording.removeSaved('saved-recording-id');
await window.zoomTrackerRecording.clearSaved();
```

You can also give the recording a label:

```js
await window.zoomTrackerRecording.start('admit-flow');
```

That label becomes part of the recording filename/session id.

## Typical Workflow

For one clean scenario:

1. Open the Meeting app panel.
2. Open devtools console.
3. Check current status:

```js
window.zoomTrackerRecording.status();
```

4. Start recording:

```js
await window.zoomTrackerRecording.start('guest-leaves');
```

5. Perform one focused scenario in Zoom.
6. Wait a few seconds for callbacks / roster refreshes to settle.
7. Stop recording:

```js
await window.zoomTrackerRecording.stop();
```

8. The JSON recording should be queued through the normal export/download flow.

## Recommended Scenario Pattern

Prefer one scenario per recording:

- admit from waiting room
- direct join -> leave
- duplicate names present at the same time
- rename while present
- ignored guest enters then leaves

You usually do **not** need to end the Zoom meeting itself.

Best practice:

- start recording
- perform one scenario
- let the app settle
- stop recording

Only end the meeting if the behavior you want to capture is specifically meeting-end behavior.

## Useful Commands

Check whether recording is active:

```js
window.zoomTrackerRecording.status();
```

Example result shape:

```js
{
  isRecording: true,
  eventsCount: 12,
  context: 'inMeeting',
  isMainClient: false
}
```

Start with a readable label:

```js
await window.zoomTrackerRecording.start('rename-while-present');
```

Stop and trigger download:

```js
await window.zoomTrackerRecording.stop();
```

Stop and save locally instead of downloading:

```js
await window.zoomTrackerRecording.stop({ persist: true });
```

This is the recommended flow for meeting teardown cases where Zoom is already shutting down and `openUrl` may no longer work.

## Meeting-End Recording Workflow

For `meeting-end-with-active-participants`, use this pattern:

1. Start recording:

```js
await window.zoomTrackerRecording.start('meeting-end-with-active-participants');
```

2. End the Zoom meeting while at least one participant is still present.
3. During teardown, stop and save locally:

```js
await window.zoomTrackerRecording.stop({ persist: true });
```

4. Next time you open the app, inspect saved recordings:

```js
await window.zoomTrackerRecording.listSaved();
```

5. Copy the `id` you want, then download it:

```js
await window.zoomTrackerRecording.downloadSaved('saved-recording-id');
```

6. After downloading it successfully, you can optionally remove it:

```js
await window.zoomTrackerRecording.removeSaved('saved-recording-id');
```

Or clear all saved recordings:

```js
await window.zoomTrackerRecording.clearSaved();
```

## Notes

- If `start()` throws, check the console for wrapper/runtime errors.
- If `stop()` returns `null`, there was no active recording.
- If you use `stop({ persist: true })`, the recording is saved to localStorage instead of being downloaded immediately.
- If the export tray does not appear, check the console for download/upload errors.
- If you hot-reloaded recently and the console API looks missing or stale, do a full reload of the webview.

## After Recording

You can analyze a saved recording JSON with:

```powershell
node scripts/analyze-recording.mjs path/to/recording.json
```

That will print:

- event bursts
- action -> SDK call/event mapping
- simple warnings for suspicious ordering or missing timeline coverage
