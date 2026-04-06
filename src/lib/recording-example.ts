// Example: How to enable recording in development or production
// In your .env file or environment:
// VITE_ENABLE_RECORDING=true

// Or set it programmatically (for development debugging):
if (import.meta.env.DEV) {
  // Recording is automatically enabled in development
  // Use the UI controls in Meeting.svelte to start/stop recording
}

// In production, recording is disabled by default
// To enable for specific debugging sessions:
if (new URLSearchParams(window.location.search).get('debug') === 'record') {
  // Set VITE_ENABLE_RECORDING=true in environment
  // Then use the UI controls to record
}

// The recording controls will appear in the Meeting component when enabled
// They automatically upload recordings to the Zoom download worker service
