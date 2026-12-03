/**
 * Width of the pinned column of group headers on the left of the timeline.
 */
export const headerWidthPx = 240

/**
 * Height of each group's row.
 */
export const rowHeightPx = 76

/**
 * Height of the time ruler along the top.
 */
export const rulerHeightPx = 36

/**
 * The zoom range, in pixels per second of audio.
 */
export const minPxPerSecond = 10
export const maxPxPerSecond = 800
export const defaultPxPerSecond = 100

/**
 * How much each press of the zoom buttons zooms by.
 */
export const zoomStep = 1.5

/**
 * The grid clip starts snap to while dragging, and the size of an arrow-key nudge.
 */
export const snapMs = 50

/**
 * The size of an arrow-key nudge with Shift held.
 */
export const largeNudgeMs = 500

/**
 * Width drawn for a group whose length isn't known (yet).
 */
export const placeholderDurationMs = 1000

/**
 * Empty timeline kept past the end of the sequence, so there's room to drag clips later.
 */
export const trailingRoomMs = 3000
