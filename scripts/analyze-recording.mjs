import fs from 'node:fs/promises';

function getEventBurstTimestamp(event) {
  return typeof event?.data?.timestamp === 'number'
    ? event.data.timestamp
    : event.timestamp;
}

function getOrderedTimeline(recording) {
  return [...(recording.timeline ?? [])].sort((left, right) => {
    if (left.sequence !== right.sequence) {
      return left.sequence - right.sequence;
    }

    return left.timestamp - right.timestamp;
  });
}

function summarizeRecording(recording) {
  const burstMap = new Map();
  const rawEventCounts = new Map();
  const sdkEventCounts = new Map();

  for (const event of recording.events ?? []) {
    rawEventCounts.set(event.type, (rawEventCounts.get(event.type) ?? 0) + 1);
    const timestamp = getEventBurstTimestamp(event);
    const existing = burstMap.get(timestamp) ?? [];
    existing.push(event.type);
    burstMap.set(timestamp, existing);
  }

  for (const entry of getOrderedTimeline(recording)) {
    if (entry.category === 'sdk_event') {
      sdkEventCounts.set(entry.type, (sdkEventCounts.get(entry.type) ?? 0) + 1);
    }
  }

  const warnings = [];
  for (const [timestamp, eventTypes] of burstMap.entries()) {
    const distinctTypes = [...new Set(eventTypes)];
    if (distinctTypes.length > 1) {
      warnings.push(
        `Multiple event types share timestamp ${timestamp}: ${distinctTypes.join(', ')}`
      );
    }
  }

  for (const [eventType, rawCount] of rawEventCounts.entries()) {
    const timelineCount = sdkEventCounts.get(eventType) ?? 0;
    if (timelineCount < rawCount) {
      warnings.push(
        `Raw event ${eventType} appears ${rawCount} times but only ${timelineCount} sdk_event timeline entries were recorded`
      );
    }
  }

  return {
    bursts: [...burstMap.entries()]
      .map(([timestamp, eventTypes]) => ({
        timestamp,
        count: eventTypes.length,
        eventTypes,
      }))
      .sort((left, right) => left.timestamp - right.timestamp),
    warnings,
  };
}

function mapActionsToSdkEvents(recording) {
  const orderedTimeline = getOrderedTimeline(recording);
  const mappings = [];

  for (let index = 0; index < orderedTimeline.length; index += 1) {
    const entry = orderedTimeline[index];
    if (entry.category !== 'user_action') {
      continue;
    }

    const sdkCalls = [];
    const sdkEvents = [];
    for (let cursor = index + 1; cursor < orderedTimeline.length; cursor += 1) {
      const candidate = orderedTimeline[cursor];
      if (candidate.category === 'user_action') {
        break;
      }

      if (candidate.category === 'sdk_call') {
        sdkCalls.push(candidate.type);
      }

      if (candidate.category === 'sdk_event') {
        sdkEvents.push(candidate.type);
      }
    }

    mappings.push({
      actionType: entry.type,
      sdkCalls,
      sdkEvents,
    });
  }

  return mappings;
}

function buildReport(recording) {
  const summary = summarizeRecording(recording);
  const mappings = mapActionsToSdkEvents(recording);

  const lines = [
    `Recording: ${recording.sessionId}`,
    `Started: ${recording.startedAt ?? 'unknown'}`,
    `Events: ${recording.events?.length ?? 0}`,
    `Timeline entries: ${recording.timeline?.length ?? 0}`,
    '',
    'Bursts:',
    ...summary.bursts.map(
      (burst) =>
        `- ${burst.timestamp}: ${burst.count} event(s) [${burst.eventTypes.join(', ')}]`
    ),
    '',
    'Action mappings:',
    ...(mappings.length > 0
      ? mappings.map(
          (mapping) =>
            `- ${mapping.actionType}: calls=[${mapping.sdkCalls.join(', ')}] events=[${mapping.sdkEvents.join(', ')}]`
        )
      : ['- none']),
    '',
    'Warnings:',
    ...(summary.warnings.length > 0
      ? summary.warnings.map((warning) => `- ${warning}`)
      : ['- none']),
  ];

  return lines.join('\n');
}

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error('Usage: node scripts/analyze-recording.mjs <recording.json>');
    process.exitCode = 1;
    return;
  }

  const raw = await fs.readFile(filePath, 'utf8');
  const recording = JSON.parse(raw);
  console.log(buildReport(recording));
}

await main();
