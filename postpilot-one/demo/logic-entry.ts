// Bündelt die echte App-Logik (ohne Server-Teile) für die Browser-Demo.
export { buildVariant } from "../src/lib/ai/template";
export { runContentCheck, overallLevel, canPublish, countChars, normalizeForCompare, CATEGORY_LABELS } from "../src/lib/check/contentCheck";
export { PLATFORMS, STYLES, defaultFormat, formatDef, platform } from "../src/lib/platforms/catalog";
