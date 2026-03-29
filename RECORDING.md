# Zoom SDK Event Recording

This feature allows you to record Zoom App SDK events during meetings for testing and debugging purposes.

## How It Works

1. **Recording**: Captures all Zoom SDK events (participant changes, raise hands, etc.) to a JSON file
2. **Upload**: Automatically uploads recordings to the Zoom download worker service
3. **Download**: Provides a download link that works within Zoom's security context

## Usage

### Manual Recording (Default)

Recording controls appear in the meeting interface:
- **Record Button** (⏺️): Start recording Zoom SDK events
- **Stop Button** (⏹️): Stop recording and trigger download

### Auto-Start Recording (For Testing)

To automatically start recording when a meeting session begins (useful for collecting mock data):

1. Create a `.env` file in the project root (or copy `.env.example`)
2. Set `VITE_AUTO_START_RECORDING=true`
3. Start/restart your dev server
4. Recording will automatically start when you join a meeting

```bash
# .env file
VITE_AUTO_START_RECORDING=true
```

### Production Debugging

Set `VITE_ENABLE_RECORDING=true` in your environment to enable recording controls in production.

### UI Controls

When recording is active:
- **Live Indicator**: Shows recording status, duration, and event count
- **Stop Button**: Stop recording and trigger download

## Recorded Data

Each recording contains:
- `sessionId`: Unique identifier for the recording
- `events[]`: Array of Zoom SDK events with timestamps
- `metadata`: Meeting information (ID, topic, etc.)

## Example Recording Structure

```json
{
  "sessionId": "recording-1700000000000",
  "events": [
    {
      "type": "onParticipantChange",
      "timestamp": 1700000000000,
      "data": {
        "timestamp": 1700000000,
        "participants": [
          {
            "participantUUID": "user-1",
            "screenName": "Alice Johnson",
            "role": "attendee",
            "status": "join"
          }
        ]
      }
    }
  ],
  "metadata": {
    "meetingId": "123-456-789",
    "meetingTopic": "Test Meeting",
    "meetingUUID": "test-uuid-123"
  }
}
```

## Integration with Testing

Use recorded sessions in your Vitest tests:

```typescript
await mock.loadRecording('./fixtures/my-recorded-session.json');
await mock.setupMock();
// Test your attendance logic
```

## Security Notes

- Recording is disabled by default in production
- Files are uploaded to a temporary storage service
- No sensitive data is recorded beyond Zoom SDK events