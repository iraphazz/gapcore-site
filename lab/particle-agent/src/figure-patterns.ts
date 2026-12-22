const PATTERNS = {
  listening: "uListen",
  thinking: "uThink",
  research: "uGrid",
  review: "uRows",
  analyse: "uBars",
  voice: "uVoice",
  reading: "uEyes",
  halo: "uHalo",
  speaking: "uSpeak",
  error: "uGlitch",
  asleep: "uSleep",
  streaming: "uShed",
} as const;

type PatternState = keyof typeof PATTERNS;

/**
 * How the head is held in a state: extra yaw, pitch and roll in radians
 * (positive pitch looks down, positive roll tips the crown to the viewer's
 * left), and how much of the pointer-following survives.
 */
const POSE: Partial<Record<FigureState, { yaw: number; pitch: number; roll: number; follow: number }>> = {
  // Looks down at what is being typed.
  listening: { yaw: 0, pitch: 0.16, roll: 0, follow: 0.5 },
  // Looks up and away, the way people do.
  thinking: { yaw: 0.34, pitch: -0.16, roll: 0, follow: 0.15 },
  // Faces you squarely so both ears show, head cocked a little: attentive.
  voice: { yaw: 0, pitch: 0.05, roll: 0.12, follow: 0.2 },
  // Head down a little, over the page.
  reading: { yaw: 0, pitch: 0.1, roll: 0, follow: 0.45 },
  // Chin up a touch, under the ring.
  halo: { yaw: 0, pitch: -0.06, roll: 0, follow: 0.6 },
  // Knocked a little off true.
  error: { yaw: 0, pitch: 0.04, roll: -0.1, follow: 0.3 },
  // Head dropped forward and to one side.
  asleep: { yaw: 0, pitch: 0.34, roll: 0.1, follow: 0 },
  // Turned part-way, so one stream comes toward you.
  streaming: { yaw: 0.25, pitch: -0.04, roll: 0, follow: 0.3 },
};
const REST = { yaw: 0, pitch: 0, roll: 0, follow: 1 };
