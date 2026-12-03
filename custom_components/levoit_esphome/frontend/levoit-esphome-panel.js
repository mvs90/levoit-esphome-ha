import { interpolate, language, translate } from "./localize.js";

// Levoit ESPHome sidebar panel: every device with versions, channel, filter,
// compile and upload. Plain web component, no build step; data comes from the
// integration's WebSocket commands (levoit_esphome/*), admins only.


// The version this code was loaded as (panel.py adds ?v=<version>). A browser
// defines the page element once per session, so after an update the old code
// keeps running until the page is reloaded; the page then says so.
const LOADED_VERSION = (/[?&]v=([^&#]+)/.exec(import.meta.url) || [])[1] || null;

const KIND_LABELS = {
  original: "Original ESP",
  xiao_c3: "XIAO ESP32-C3",
  c3: "ESP32-C3",
  s3: "XIAO ESP32-S3",
  custom: "Custom config",
};
const BUILD_STEP_LABELS = {
  template: "Updating config…",
  waiting: "Waiting for another build…",
  compile: "Compiling…",
  upload: "Uploading…",
};
// the steps of a build as the integration reads them from its output (build_log.py)
const STEP_LABELS = {
  setup: "Setup",
  compile: "Compile",
  link: "Link and image",
  result: "Result",
  upload: "Upload",
};
// Add device: the wizard's steps (see _wzSteps for which ones a run has)
const WIZARD_STEPS = {
  model: "Model",
  esp: "ESP",
  device: "Device",
  name: "Name",
  protection: "Protection",
  create: "Create",
  build: "Compile",
  flash: "Flash",
  connect: "Connect",
  install: "Install",
};
const DEVICES_URL = "https://github.com/tuct/levoit/tree/main/devices/";
// Add device's notes per device (devices/onboarding.json of tuct/levoit)
const STATUS_LABELS = {
  tested: "Tested",
  partly_tested: "Partly tested",
  untested: "Untested",
  development: "In development",
  planned: "Planned",
  custom: "Custom hardware",
};
const STATUS_CHIPS = { tested: "success", partly_tested: "warning", untested: "warning", development: "warning" };
const OPEN_LABELS = { easy: "Easy to open", medium: "Medium to open", hard: "Hard to open" };
const ROUTE_LABELS = { flash: "Flash the original ESP", add_esp: "Add an ESP", custom: "Custom hardware" };
// "Flash the original ESP or add an ESP"
const routesText = (routes) =>
  (routes || [])
    .map((r, i) => {
      const label = ROUTE_LABELS[r] || r;
      return i ? label.charAt(0).toLowerCase() + label.slice(1) : label;
    })
    .join(" or ");
const CHANNEL_LABELS = {
  stable: "Stable",
  main: "Main",
  pinned: "Pinned",
  local: "Local",
};

const ICONS = {
  menu: "M3,6H21V8H3V6M3,11H21V13H3V11M3,16H21V18H3V16Z",
  refresh:
    "M17.65,6.35C16.2,4.9 14.21,4 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20C15.73,20 18.84,17.45 19.73,14H17.65C16.83,16.33 14.61,18 12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6C13.66,6 15.14,6.69 16.22,7.78L13,11H20V4L17.65,6.35Z",
  builder:
    "M14.6,16.6L19.2,12L14.6,7.4L16,6L22,12L16,18L14.6,16.6M9.4,16.6L4.8,12L9.4,7.4L8,6L2,12L8,18L9.4,16.6Z",
  plus: "M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z",
  purifier:
    "M16,2H8A2,2 0 0,0 6,4V20A2,2 0 0,0 8,22H16A2,2 0 0,0 18,20V4A2,2 0 0,0 16,2M12,4A2,2 0 0,1 14,6A2,2 0 0,1 12,8A2,2 0 0,1 10,6A2,2 0 0,1 12,4M16,20H8V18H16V20M16,16H8V14H16V16M16,12H8V10H16V12Z",
  back: "M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z",
  power:
    "M16.56,5.44L15.11,6.89C16.84,7.94 18,9.83 18,12A6,6 0 0,1 12,18A6,6 0 0,1 6,12C6,9.83 7.16,7.94 8.88,6.88L7.44,5.44C5.36,6.88 4,9.28 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12C20,9.28 18.64,6.88 16.56,5.44M13,3H11V13H13",
  open: "M14,3V5H17.59L7.76,14.83L9.17,16.24L19,6.41V10H21V3M19,19H5V5H12V3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V12H19V19Z",
  chevron: "M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z",
  download: "M5,20H19V18H5M19,9H15V3H9V9H5L12,16L19,9Z",
  home: "M10,20V14H14V20H19V12H22L12,3L2,12H5V20H10Z",
  group:
    "M20,16V4H8V16H20M22,16A2,2 0 0,1 20,18H8C6.89,18 6,17.1 6,16V4C6,2.89 6.89,2 8,2H20A2,2 0 0,1 22,4V16M16,20V22H4A2,2 0 0,1 2,20V7H4V20H16Z",
  close:
    "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z",
  check: "M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z",
  play: "M8,5.14V19.14L19,12.14L8,5.14Z",
  pencil:
    "M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z",
  delete: "M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z",
  fan: "M12,11A1,1 0 0,0 11,12A1,1 0 0,0 12,13A1,1 0 0,0 13,12A1,1 0 0,0 12,11M12.5,2C17,2 17.11,5.57 14.75,6.75C13.76,7.24 13.32,8.29 13.13,9.22C13.61,9.42 14.03,9.73 14.35,10.13C18.05,8.13 22.03,8.92 22.03,12.5C22.03,17 18.46,17.1 17.28,14.73C16.78,13.74 15.72,13.3 14.79,13.11C14.59,13.59 14.28,14 13.88,14.34C15.87,18.03 15.08,22 11.5,22C7,22 6.91,18.42 9.27,17.24C10.25,16.75 10.69,15.71 10.89,14.79C10.4,14.59 9.97,14.27 9.65,13.87C5.96,15.85 2,15.07 2,11.5C2,7 5.56,6.89 6.74,9.26C7.24,10.25 8.29,10.68 9.22,10.87C9.41,10.39 9.73,9.97 10.14,9.65C8.15,5.96 8.94,2 12.5,2Z",
  memory:
    "M15,9H9V15H15M13,13H11V11H13M21,11V9H19V7A2,2 0 0,0 17,5H15V3H13V5H11V3H9V5H7A2,2 0 0,0 5,7V9H3V11H5V13H3V15H5V17A2,2 0 0,0 7,19H9V21H11V19H13V21H15V19H17A2,2 0 0,0 19,17V15H21V13H19V11M17,17H7V7H17Z",
  filter: "M14,12V19.88C14.04,20.18 13.94,20.5 13.71,20.71C13.32,21.1 12.69,21.1 12.3,20.71L10.29,18.7C10.06,18.47 9.96,18.16 10,17.87V12H9.97L4.21,4.62C3.87,4.19 3.95,3.56 4.38,3.22C4.57,3.08 4.78,3 5,3H19C19.22,3 19.43,3.08 19.62,3.22C20.05,3.56 20.13,4.19 19.79,4.62L14.03,12H14Z",
  water: "M12 2C9 6 5 10 5 15a7 7 0 0 0 14 0c0-5-4-9-7-13Z",
  waterEmpty: "M12 2C9 6 5 10 5 15a7 7 0 0 0 14 0c0-5-4-9-7-13Zm0 3.5c2.7 3.5 5 6.3 5 9.5a5 5 0 0 1-10 0c0-3.2 2.3-6 5-9.5ZM9 14h6v2H9Z",
  tankOut: "M12 1l4 4-1.4 1.4L13 4.8V10h-2V4.8L9.4 6.4 8 5ZM5 11h2v9h10v-9h2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z",
};

// Small outline drawings per purifier family for the overview (48 x 48, drawn
// in the theme's colours; no product photos). Stroke-only shapes plus a wash.
const DEVICE_SHAPES = {
  // Core 200S-600S: a round column with a top grille
  core: `<rect x="14" y="7" width="20" height="35" rx="8"/><path d="M18 12.5h12M18 16h12M18 19.5h12"/><circle cx="24" cy="31" r="2.2"/>`,
  // Eleva 300X: a squat round body with rings on top
  eleva: `<path d="M11 19v17c0 3.3 5.8 6 13 6s13-2.7 13-6V19"/><ellipse cx="24" cy="19" rx="13" ry="5"/><ellipse cx="24" cy="19" rx="7" ry="2.6"/>`,
  // Vital, Everest Air: a rectangular tower
  tower: `<rect x="13" y="6" width="22" height="37" rx="4"/><path d="M17 11h14M17 14.5h14"/><rect x="18" y="22" width="12" height="14" rx="2"/>`,
  // Sprout: a bell with a base
  sprout: `<path d="M15 39c0-13 3.5-26 9-26s9 13 9 26z"/><path d="M12 42h24"/><circle cx="24" cy="10" r="2"/>`,
  // Humidifiers (Superior 6000S, LV600S, OasisMist 450S, Classic 300S): a block with a drop on top
  humidifier: `<rect x="12" y="15" width="24" height="28" rx="7"/><path d="M24 4.5c3.2 4 4.4 6.4 4.4 8.2a4.4 4.4 0 0 1-8.8 0c0-1.8 1.2-4.2 4.4-8.2z"/><path d="M17 33h14"/>`,
  // Philips: a rounded block with a fan
  philips: `<rect x="11" y="9" width="26" height="34" rx="10"/><circle cx="24" cy="19" r="5"/><path d="M18 34h12"/>`,
};
const deviceShape = (model) => {
  const m = model || "";
  if (m.startsWith("CORE")) return "core";
  if (m === "ELEVA300X") return "eleva";
  if (m.startsWith("VITAL") || m === "EVERESTAIR") return "tower";
  if (m === "SPROUT") return "sprout";
  if (m === "SUPERIOR6000S" || m === "LV600S" || m === "OASISMIST450S" || m === "CLASSIC300S") return "humidifier";
  if (m.startsWith("AC0")) return "philips";
  return "core";
};
const isHumidifier = (model) => deviceShape(model) === "humidifier";
// Purifiers and humidifiers apart, purifiers first: [heading, items] per kind
// that has any. `modelOf` gives an item's model.
const byKind = (items, modelOf) =>
  [
    ["Air purifiers", items.filter((x) => !isHumidifier(modelOf(x)))],
    ["Humidifiers", items.filter((x) => isHumidifier(modelOf(x)))],
  ].filter(([, list]) => list.length);
// Add device's ESP choice: the XIAO boards from the top, shipped with the
// panel (frontend/images), by the template's board
const BOARD_IMAGES = {
  seeed_xiao_esp32c3: "images/xiao-esp32c3.jpg",
  seeed_xiao_esp32s3: "images/xiao-esp32s3.jpg",
};
const boardImageUrl = (board) => (BOARD_IMAGES[board] ? new URL(BOARD_IMAGES[board], import.meta.url).href : null);
const deviceImage = (model) =>
  `<svg class="dev-img" viewBox="0 0 48 48" aria-hidden="true">${DEVICE_SHAPES[deviceShape(model)]}</svg>`;
// The product photo of tuct/levoit over the drawing: the drawing shows while
// the photo loads, when GitHub cannot be reached, and for a model without one.
// size: "" (the place's own), sm, md, lg or xl
const deviceTile = (model, photoUrl, size = "") =>
  `<span class="dev-tile${photoUrl ? " photo" : ""}${size ? ` ${size}` : ""}">${deviceImage(model)}${
    photoUrl ? `<img src="${esc(photoUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""
  }</span>`;

// "2h 30 min", "45 min", "1h 5 min 10 s" -> seconds; anything else -> 0
const parseDuration = (text) => {
  if (!text) return 0;
  const part = (re) => {
    const m = re.exec(text);
    return m ? Number(m[1]) : 0;
  };
  return part(/(\d+)\s*h/) * 3600 + part(/(\d+)\s*min/) * 60 + part(/(\d+)\s*s\b/);
};

// minutes left on a timer: its text sensor ("1 h 30 min"), or a sensor in h / min
const timerLeftMinutes = (st) => {
  if (!st) return 0;
  const unit = st.attributes?.unit_of_measurement;
  const value = parseFloat(st.state);
  if (unit === "h") return Number.isFinite(value) ? value * 60 : 0;
  if (unit === "min") return Number.isFinite(value) ? value : 0;
  if (unit === "s") return Number.isFinite(value) ? value / 60 : 0;
  return parseDuration(st.state) / 60;
};

const formatMinutes = (minutes) => {
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
};


const TIMER_PRESETS = [30, 60, 120, 240, 480, 720];

// Device and group page history: Home Assistant's statistics (the sensors
// have a state_class), 5-minute means up to a day, hourly means beyond.
// tick: the time axis, every so many hours (a time) or days at midnight
// (7 days: on Mondays, as a date)
const HOUR_MS = 3600e3;
const DAY_MS = 24 * HOUR_MS;
const HISTORY_RANGES = {
  half: { label: "12 h", ms: 12 * HOUR_MS, period: "5minute", step: 5 * 60e3, tick: 2 * HOUR_MS },
  day: { label: "24 h", ms: DAY_MS, period: "5minute", step: 5 * 60e3, tick: 6 * HOUR_MS },
  week: { label: "7 days", ms: 7 * DAY_MS, period: "hour", step: HOUR_MS, tick: DAY_MS },
  month: { label: "30 days", ms: 30 * DAY_MS, period: "hour", step: HOUR_MS, tick: 7 * DAY_MS },
};
const HISTORY_REFRESH_MS = 5 * 60e3;
// one small chart each, on a shared time axis: different units, never one axis.
// The 1-4 air quality level is drawn as a coloured band under them.
// One chart, as in the design: PM2.5 as an area on the left axis, CADR as a
// dashed line on the right axis, and the air quality level as a band below.
// The Eleva's 0-500 index is shown with the band (its level when the model has
// no 1-4 level sensor) and in the tooltip.
const HISTORY_SERIES = [
  { key: "sensor.pm25", title: "PM2.5", color: "pm", axis: "left", area: true },
  { key: "sensor.current_cadr", title: "CADR", color: "cadr", axis: "right" },
];
// a group's page: its combined PM values on one left axis, its total CADR on
// the right, and its level as the band (keys of the group's entities)
const HUMIDIFIER_HISTORY_SERIES = [
  { key: "sensor.humidity", title: "Humidity", color: "pm", axis: "left", area: true },
  { key: "sensor.temperature", title: "Temperature", color: "pm1", axis: "left", decimals: 1 },
  { key: "sensor.mist_level", title: "Mist level", color: "pm10", axis: "left" },
  { key: "number.warm_level", title: "Warm mist setting", color: "cadr", axis: "left" },
];

const GROUP_HISTORY_SERIES = [
  { key: "pm1", title: "PM1", color: "pm1", axis: "left" },
  { key: "pm25", title: "PM2.5", color: "pm", axis: "left", area: true },
  { key: "pm10", title: "PM10", color: "pm10", axis: "left" },
  { key: "cadr", title: "CADR", color: "cadr", axis: "right" },
];

// Recorder history uses Unix seconds and includes the state at the start of the range.
// Keep unavailable states to break the line, and extend the last known value to the end.
const stateHistory = (rows, start, end) => {
  const points = [];
  for (const row of rows) {
    const time = (row.lc ?? row.lu) * 1000;
    if (!Number.isFinite(time) || time > end) continue;
    const value = Number(row.s);
    const point = [Math.max(start, time), row.s && Number.isFinite(value) ? value : null];
    if (points.at(-1)?.[0] === point[0]) points[points.length - 1] = point;
    else points.push(point);
  }
  if (points.length && points.at(-1)[0] < end) points.push([end, points.at(-1)[1]]);
  return points;
};

// the purifiers' air quality level, 1 (very good) to 4 (poor)
const AQI_WORDS = { 1: "Very good", 2: "Good", 3: "Moderate", 4: "Poor" };
const aqiLevel = (value) => {
  const v = Math.round(Number(value));
  return v >= 1 && v <= 4 ? v : null;
};
// the Eleva's 0-500 index, in the same four steps (for the dot without a level)
const aqiIndexLevel = (value) => {
  const v = Number(value);
  if (!Number.isFinite(v)) return null;
  return v <= 50 ? 1 : v <= 100 ? 2 : v <= 150 ? 3 : 4;
};
// plot geometry in viewBox units; the plot stretches to the card's width
// (preserveAspectRatio none), so all text is HTML beside and under it
// Purifier groups: a new group's settings (as the backend's defaults)
const GROUP_DEFAULTS = {
  name: "",
  area_id: null,
  enabled: true,
  members: [],
  humidifiers: [],
  sensors: [],
  removed_sensors: [],
  combine: { pm1: "max", pm25: "max", pm10: "max", aqi: "max" },
  thresholds: { pm1: [12, 35, 55], pm25: [12, 35, 55], pm10: [55, 155, 255] },
  rise: { enabled: true, pm25: 20, window_min: 5 },
  hold_min: 2,
  turn_on: true,
  respect_manual: true,
  manual_pause_min: 30,
  mode: "auto",
  manual_level: 1,
  member_speeds: {},
};
const GROUP_LEVELS = [1, 2, 3, 4];
const HUMIDITY_LEVELS = [1, 2, 3];
const HUMIDITY_MIST_STEPS = [0, ...HUMIDITY_LEVELS];
const HUMIDITY_BANDS = ["Near the target", "Below the target", "Far below the target"];
const HUMIDITY_CONTROL_DEFAULTS = {
  enabled: false, mode: "auto", manual_level: 1, sensors: [], combine: "min", target: 55,
  start_below: 2, medium_below: 5, high_below: 10, member_mist: {},
  low_mist: 1, medium_mist: 2, high_mist: 3, stop_minutes: 0, turn_on: true,
};
const SENSOR_TYPES = ["pm1", "pm25", "pm10", "aqi"];
// the PM types have thresholds (where levels 2-4 start); the AQI level is the level
const THRESHOLD_TYPES = ["pm1", "pm25", "pm10"];
const SENSOR_TYPE_INFO = {
  pm1: { label: "PM1", unit: "µg/m³" },
  pm25: { label: "PM2.5", unit: "µg/m³" },
  pm10: { label: "PM10", unit: "µg/m³" },
  aqi: { label: "AQI index", unit: "Levoit 1–4" },
};
const COMBINE_OPTIONS = [
  ["max", "Highest"],
  ["avg", "Average"],
  ["median", "Median"],
  ["min", "Lowest"],
];
const COMBINE_WORDS = { max: "highest", avg: "average", median: "median", min: "lowest" };
// the threshold sliders: 0-500 µg/m³ on a square-root scale, so the low values
// that matter most get most of the width
const TH_MAX = 500;
const thFrac = (v) => Math.sqrt(Math.min(TH_MAX, Math.max(0, v)) / TH_MAX);
const thValue = (u) => Math.round(TH_MAX * u * u);
const sliderPosition = (fraction) => `calc(10px + (100% - 20px) * ${fraction})`;
// a member's steps, slowest first (as groups_logic.member_ladder)
const memberLadder = (p) => [
  "off",
  ...(p?.sleep ? ["sleep"] : []),
  ...Array.from({ length: Math.max(1, p?.speeds || 4) }, (_, i) => i + 1),
];
// a member's lowest and highest step as the group uses them: Sleep without the
// preset is speed 1, a speed above its fastest is its fastest
const memberRange = (p, rng) => {
  const ladder = memberLadder(p);
  const top = ladder[ladder.length - 1];
  const high = Math.min(rng?.highest || top, top);
  let low = rng?.lowest ?? 1;
  if (low === "sleep" && !p?.sleep) low = 1;
  if (typeof low === "number") low = Math.min(low, high);
  return { ladder, low, high };
};
// a step's speed, doubled: Off 0, Sleep 1 (speed 0.5), speed n 2n
const stepValue = (s) => (s === "off" ? 0 : s === "sleep" ? 1 : 2 * s);
// a member's step for a group level, lowest at 1 and highest at 4 (as
// groups_logic.member_step): up to 4 steps one per level, the rest at the
// highest; more spread evenly by speed and rounded up, bigger jumps on the left
const memberStep = (level, p, rng) => {
  if (level <= 0) return null;
  const { ladder, low, high } = memberRange(p, rng);
  const steps = ladder.slice(ladder.indexOf(low), ladder.indexOf(high) + 1);
  const i = Math.min(level, 4) - 1;
  if (steps.length <= 4) return steps[Math.min(i, steps.length - 1)];
  const v0 = stepValue(steps[0]);
  const target = v0 * 3 + i * (stepValue(steps[steps.length - 1]) - v0);
  return steps.find((s) => stepValue(s) * 3 >= target);
};
// a data-value attribute: true / false, a number, or text
const parseValue = (text) =>
  text === "true" ? true : text === "false" ? false : /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : text;

const CHART = { width: 1000, height: 150, top: 6, bottom: 2 };

// a round axis maximum at or above value: 1, 2, 2.5, 5 x 10^n
const niceMax = (value) => {
  if (!(value > 0)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * magnitude >= value) return m * magnitude;
  return 10 * magnitude;
};

// 22.5 -> "22:30" and back (quiet period hours after midnight)
const hoursToTime = (hours) => {
  const total = Math.round(hours * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};
const timeToHours = (time) => {
  const [h, m] = time.split(":").map(Number);
  return h + (m || 0) / 60;
};

// A build output line marked up as a terminal colours it. The integration
// strips the colour codes (the Device Builder sends them, sometimes as text),
// so the colour comes from what the line says: ESPHome's level word, the
// compiler's "error:" / "warning:", ninja's [n/m] counter, a success line.
const LOG_LEVEL = /^(INFO|WARNING|ERROR|CRITICAL|DEBUG)(\s)/;
const logClass = (line) => {
  if (/^(ERROR|CRITICAL)\b|\berror:|\[FAILED\]|^FAILED:|ninja: build stopped|^Traceback|^\s*\^~*\s*$/.test(line)) return "ln-err";
  if (/^WARNING\b|\bwarning:/.test(line)) return "ln-warn";
  if (/^(INFO )?Successfully\b|\[SUCCESS\]|OTA successful/i.test(line)) return "ln-ok";
  if (/^\[\d+\/\d+\]/.test(line)) return "ln-step";
  return "";
};
const logLine = (line) => {
  const text = String(line ?? "");
  const cls = logClass(text);
  let body = esc(text);
  const level = LOG_LEVEL.exec(text);
  if (level) body = `<b class="lv-${level[1].toLowerCase()}">${level[1]}</b>${level[2]}${esc(text.slice(level[0].length))}`;
  else if (cls === "ln-step") body = body.replace(/^(\[\d+\/\d+\])/, '<span class="ln-count">$1</span>');
  return cls ? `<span class="ln ${cls}">${body}</span>` : body;
};
const logLines = (lines) => lines.map(logLine).join("\n");

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"></path></svg>`;

class LevoitEsphomePanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._data = null;
    this._error = null;
    this._busy = new Set(); // device names with a request in flight
    this._checking = false;
    this._unsub = null;
    this._subscribing = false;
    this._deferred = false;
    this._log = null; // the build log dialog: {name, title, full, lines}; steps and tail from _data
    // device page (route /levoit-esphome/<name>): which entity is which setting
    this._route = null;
    this._view = "overview"; // overview, config or device
    this._pageName = null;
    this._page = null; // levoit_esphome/device_controls result
    this._pageError = null;
    this._pageLoading = false;
    this._seen = {}; // entity_id -> state object last rendered
    this._infoOpen = true; // the device page's Info section: open until closed
    // device page history: {name, range, start, end, at, data: {entity_id: [[t, v]]}}
    this._history = null;
    this._historyRange = "day";
    this._historyLoading = false;
    this._historyError = null;
    this._hoverT = null; // time under the crosshair
    this._histHidden = new Set(); // history series switched off in the legend
    this._updatingAll = false;
    // purifier groups (route /levoit-esphome/groups/...)
    this._groups = null; // levoit_esphome/groups/subscribe: {groups, purifiers, dismissed_areas}
    this._groupsError = null;
    this._groupsUnsub = null;
    this._groupsSubscribing = false;
    this._groupKey = null; // the editor's group id, "new" or "new/<area_id>"
    this._detailId = null; // the group page's group id
    this._edit = null; // the editor: {draft, addOpen, saving, preview, previewError, previewSeq}
    this._previewTimer = null;
    this._add = null; // Add device (route /levoit-esphome/add): the wizard's state, see _startAdd
    this._wzNameTimer = null;
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    // the group name: kept as it is typed, so Save sees it without a re-render
    this.shadowRoot.addEventListener("input", (ev) => {
      const field = ev.target?.closest?.('input[data-ed-field="name"]');
      if (field && this._edit?.draft) this._edit.draft.name = field.value;
      // the wizard's fields: checked as typed, the hints updated in place
      const wz = ev.target?.closest?.("input[data-wz]");
      if (wz && this._add) {
        const key = wz.dataset.wz;
        if (key === "name") this._wzNameInput(wz.value);
        else if (key === "ota_password") this._add.otaPassword = wz.value;
        else if (this._add.custom) {
          this._add.custom[key] = wz.value;
          this._wzCustomStatus();
        }
      }
      // a threshold slider: its number follows while dragging, saved on release
      const th = ev.target?.closest?.("input[data-th]");
      if (th && this._edit?.draft) {
        const [type, i] = th.dataset.th.split(".");
        const v = this._thAt(type, Number(i), Number(th.value) / 1000)[Number(i)];
        const label = th.parentElement?.querySelector(`[data-th-label="${i}"]`);
        if (label) {
          label.textContent = this._formatNumber(v);
          label.style.left = `calc(10px + (100% - 20px) * ${thFrac(v).toFixed(4)})`;
        }
      }
      const humidity = ev.target?.closest?.("input[data-humidity-point]");
      if (humidity && this._edit?.draft) {
        const value = Number(humidity.value);
        this._showHumidityPoints(humidity, this._humidityAt(Number(humidity.dataset.humidityPoint), value));
      }
    });
    // an overview card is a link: Enter or Space opens the device
    this.shadowRoot.addEventListener("keydown", (ev) => {
      const humidity = ev.target?.closest?.("input[data-humidity-point]");
      const adjustment = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 5, PageDown: -5 }[ev.key];
      if (humidity && (adjustment !== undefined || ev.key === "Home" || ev.key === "End")) {
        ev.preventDefault();
        const index = Number(humidity.dataset.humidityPoint);
        const current = this._humidityPoints(this._edit.draft.humidity_control)[index];
        const value = adjustment === undefined ? (ev.key === "Home" ? 0 : 100) : current + adjustment;
        const settings = this._humidityAt(index, value);
        this._showHumidityPoints(humidity, settings);
        this._setDraft("humidity_control", settings);
        return;
      }
      // Enter in a wizard field: the next step
      if (ev.key === "Enter" && this._add && ev.target?.closest?.("input[data-wz]")) {
        ev.preventDefault();
        this._wzNext();
        return;
      }
      const card = ev.target?.closest?.(".dcard");
      if (card && ev.target === card && (ev.key === "Enter" || ev.key === " ")) {
        ev.preventDefault();
        this._navigate(card.dataset.path);
      }
    });
    this.shadowRoot.addEventListener("change", (ev) => this._onChange(ev));
    this.shadowRoot.addEventListener("focusout", () => {
      if (this._deferred && !this._pressing) {
        this._deferred = false;
        this._render();
      }
    });
    // A click needs press and release on the same element. The page re-renders
    // whenever a shown state changes (a running timer: every second), and a
    // re-render replaces every button: between press and release that loses
    // the click. So hold re-renders from press until just after the click.
    this._pressing = false;
    this.shadowRoot.addEventListener("pointerdown", () => (this._pressing = true), true);
    const release = () =>
      // after the click event, which follows pointerup in the same task
      setTimeout(() => {
        this._pressing = false;
        if (this._deferred) {
          this._deferred = false;
          this._render();
        }
      }, 0);
    this.shadowRoot.addEventListener("pointerup", release, true);
    this.shadowRoot.addEventListener("pointercancel", release, true);
  }

  _t(message, params) {
    return translate(this._hass, message, params);
  }

  _text(message, params) {
    return esc(this._t(message, params));
  }

  // Only pass markup built here, with dynamic values escaped before insertion.
  _markup(message, markup) {
    return interpolate(this._text(message), markup);
  }

  _formatNumber(value) {
    return value.toLocaleString(language(this._hass), { maximumFractionDigits: 1, useGrouping: false });
  }

  set hass(hass) {
    const languageChanged = language(this._hass) !== language(hass);
    const first = !this._hass;
    const previousStates = this._hass?.states;
    this._hass = hass;
    if (this._view === "group" && this._edit?.draft?.humidifiers?.length &&
        this._humidityEntities(this._edit.draft).some((id) => previousStates?.[id] !== hass.states?.[id])) {
      this._schedulePreview();
    }
    if (!this._unsub && !this._subscribing) this._subscribe();
    if (!this._groupsUnsub && !this._groupsSubscribing) this._subscribeGroups();
    if (this._pageName && !this._page && !this._pageLoading && !this._pageError) this._loadPage();
    if (this._view === "add" && this._add && !this._add.options && !this._add.loading && !this._add.error)
      this._loadAddOptions();
    if (
      (this._page || this._view === "groupdetail") &&
      this._history &&
      !this._historyLoading &&
      Date.now() - this._history.at > HISTORY_REFRESH_MS
    )
      this._loadHistory();
    // the device page shows live states: render when one of its entities changed
    if (first || languageChanged || this._pageStatesChanged()) this._render();
  }

  // Routes under the panel: "" the device overview, "/config" updates and
  // configs, "/device/<name>" a device's page ("/<name>" from 0.6.x too),
  // "/groups" the groups, "/groups/<id>" a group's page, "/groups/<id>/edit"
  // and "/groups/new[/<area_id>]" the editor. "/automations" uses the same
  // routes for the separate automation groups; "/add[/<name>]" is Add device.
  set route(route) {
    this._route = route;
    const parts = (route?.path || "").split("/").filter(Boolean).map(decodeURIComponent);
    const automation = parts[0] === "automations";
    const switchedGroupTab = Boolean(this._automation) !== automation;
    this._automation = automation;
    let name = null;
    let groupKey = null;
    let detailId = null;
    let addFor;
    if (parts[0] === "config") this._view = "config";
    else if (parts[0] === "add") {
      this._view = "add";
      addFor = parts[1] || null;
    } else if (parts[0] === "groups" || automation) {
      const rest = parts.slice(1);
      if (!rest.length) this._view = "groups";
      else if (rest[0] === "new") groupKey = rest.join("/");
      else if (rest[1] === "edit") groupKey = rest[0];
      else detailId = rest[0];
      if (groupKey) this._view = "group";
      if (detailId) this._view = "groupdetail";
    } else if (parts[0] === "device" && parts[1]) name = parts[1];
    else if (parts[0]) name = parts[0];
    if (name) this._view = "device";
    else if (!["config", "groups", "automations", "add"].includes(parts[0])) this._view = "overview";
    if (addFor === undefined) this._add = null; // left the wizard: the next one starts afresh
    else if (!this._add || this._add.forName !== addFor) this._startAdd(addFor);
    if (groupKey !== this._groupKey || switchedGroupTab) {
      this._groupKey = groupKey;
      this._edit = null;
    }
    if (detailId !== this._detailId || switchedGroupTab) {
      this._detailId = detailId;
      this._history = null;
      this._historyRequest = null;
      this._historyLoading = false;
      this._historyError = null;
      this._hoverT = null;
    }
    if (name !== this._pageName) {
      this._pageName = name;
      this._page = null;
      this._pageError = null;
      this._seen = {};
      this._history = null;
      this._historyRequest = null;
      this._historyLoading = false;
      this._historyError = null;
      this._hoverT = null;
      if (name && this._hass) this._loadPage();
    }
    this._render();
  }

  get _base() {
    return this._route?.prefix || "/levoit-esphome";
  }

  async _loadPage() {
    const name = this._pageName;
    this._pageLoading = true;
    try {
      const page = await this._hass.callWS({ type: "levoit_esphome/device_controls", name });
      if (name === this._pageName) {
        this._page = page;
        if (!this._history && !this._historyLoading) this._loadHistory();
      }
    } catch (err) {
      if (name === this._pageName) this._pageError = err?.message || String(err);
    } finally {
      this._pageLoading = false;
      this._render();
    }
  }

  // the entities shown live: the open device's, or every device's on the overview
  _watched() {
    const live = (controls, d) => [...Object.values(controls || {}), d?.humidifier].filter(Boolean);
    if (this._view === "device") return live(this._page?.controls, this._device(this._pageName));
    if (this._view === "overview") return (this._data?.devices || []).flatMap((d) => live(d.controls, d));
    if (this._view === "groups") return (this._groups?.groups || []).flatMap((g) => g.members);
    if (this._view === "groupdetail") {
      const g = this._detailGroup();
      if (!g) return [];
      const cadr = (g.members || []).map((m) => this._purifier(m)?.cadr).filter(Boolean);
      return [
        ...g.members, ...g.sensors.map((s) => s.entity_id), ...Object.values(g.entities || {}),
        ...cadr, ...this._humidityEntities(g),
      ];
    }
    if (this._view === "group" && this._edit?.draft && this._groups)
      return [
        ...this._edit.draft.members,
        ...this._draftSensors().map((s) => s.entity_id),
        ...this._humidityEntities(this._edit.draft),
      ];
    return [];
  }

  _pageStatesChanged() {
    if (!this._hass) return false;
    return this._watched().some((entityId) => this._hass.states[entityId] !== this._seen[entityId]);
  }

  _devicePath(name) {
    return `${this._base}/device/${encodeURIComponent(name)}`;
  }

  set narrow(narrow) {
    this._narrow = narrow;
    this._render();
  }

  set panel(panel) {
    this._panel = panel;
  }

  connectedCallback() {
    if (this._hass && !this._unsub && !this._subscribing) this._subscribe();
    if (this._hass && !this._groupsUnsub && !this._groupsSubscribing) this._subscribeGroups();
    this._render();
  }

  disconnectedCallback() {
    if (this._unsub) {
      this._unsub.then((unsub) => unsub()).catch(() => {});
      this._unsub = null;
    }
    if (this._groupsUnsub) {
      this._groupsUnsub.then((unsub) => unsub()).catch(() => {});
      this._groupsUnsub = null;
    }
  }

  async _subscribe() {
    this._subscribing = true;
    try {
      // re-subscribes by itself after a reconnect
      this._unsub = this._hass.connection.subscribeMessage(
        (data) => {
          this._data = data;
          if (this._add?.created) this._wzTick();
          this._error = null;
          // devices changed (one came online, a config was read): find the
          // open device page's entities again
          if (this._pageName && this._page && !this._pageLoading) this._loadPage();
          // the log dialog in full view follows a running build
          if (this._log?.full && this._device(this._log.name)?.building) this._fetchLog();
          this._render();
        },
        { type: "levoit_esphome/subscribe" },
      );
      await this._unsub;
    } catch (err) {
      this._unsub = null;
      this._error = err?.message || String(err);
      this._render();
    } finally {
      this._subscribing = false;
    }
  }

  // --- actions ----------------------------------------------------------------

  _navigate(path) {
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  _toast(message) {
    this.dispatchEvent(
      new CustomEvent("hass-notification", { detail: { message }, bubbles: true, composed: true }),
    );
  }

  _device(name) {
    return (
      this._data?.devices?.find((d) => d.name === name) ||
      (this._data?.pending || []).find((p) => p.name === name)
    );
  }

  async _onClick(ev) {
    // a click outside the editor's Add sensor menu closes it
    if (this._edit?.addOpen && !ev.target.closest(".add-wrap")) {
      this._edit.addOpen = false;
      this._render();
    }
    const target = ev.target.closest("[data-action]");
    if (!target) return;
    const { action, name, path } = target.dataset;
    if (target.tagName === "A") ev.preventDefault();
    switch (action) {
      case "none":
        // a control inside an overview card (the mode dropdown): not the card's link
        break;
      case "toggle-series":
        if (this._histHidden.has(target.dataset.key)) this._histHidden.delete(target.dataset.key);
        else this._histHidden.add(target.dataset.key);
        this._render();
        break;
      case "update-all":
        await this._updateAll();
        break;
      case "menu":
        this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
        break;
      case "navigate":
        this._navigate(path);
        break;
      case "reload":
        location.reload();
        break;
      case "log":
        this._showLog(name);
        break;
      case "log-full":
        await this._toggleFullLog();
        break;
      case "close-log":
        // a click inside the dialog bubbles to the backdrop: close only on the
        // backdrop itself or on the Close button
        if (target.classList.contains("backdrop") && ev.target !== target) break;
        this._log = null;
        this._render();
        break;
      case "retry":
        this._error = null;
        this._render();
        this._subscribe();
        break;
      case "check":
        await this._check();
        break;
      case "compile":
        await this._build(name, false);
        break;
      case "upload":
        await this._build(name, true);
        break;
      case "svc":
        // a device page control: a Home Assistant service on one entity
        if (target.dataset.confirm && !confirm(target.dataset.confirm)) break;
        await this._callService(
          target.dataset.domain,
          target.dataset.service,
          target.dataset.entity,
          JSON.parse(target.dataset.args || "{}"),
        );
        break;
      case "history-range":
        if (target.dataset.range !== this._historyRange) {
          this._historyRange = target.dataset.range;
          this._hoverT = null;
          this._render(); // the old chart stays, dimmed, until the new data is in
          this._loadHistory();
        }
        break;
      case "toggle-info":
        ev.preventDefault(); // the open state is ours, not the <details> element's
        this._infoOpen = !this._infoOpen;
        this._render();
        break;
      case "groups-retry":
        this._groupsError = null;
        this._render();
        this._subscribeGroups();
        break;
      case "group-set":
        await this._setGroup(target.dataset.id, target.dataset.field, parseValue(target.dataset.value));
        break;
      case "group-level":
        await this._setGroup(target.dataset.id, {
          enabled: true,
          mode: "manual",
          manual_level: Number(target.dataset.value),
        });
        break;
      case "sug-dismiss":
        await this._dismissArea(target.dataset.area);
        break;
      case "ed-set":
        if (this._edit?.draft) this._setDraft(target.dataset.field, parseValue(target.dataset.value));
        break;
      case "ed-add-toggle": {
        const picker = target.dataset.type || true;
        this._edit.addOpen = this._edit.addOpen === picker ? false : picker;
        this._render();
        break;
      }
      case "ed-humidity-sensor": {
        const { entity, remove } = target.dataset;
        const sensors = this._draftHumiditySensors();
        this._edit.addOpen = false;
        this._setDraft("humidity_control.sensors", remove === undefined
          ? [...new Set([...sensors, entity])] : sensors.filter((id) => id !== entity));
        break;
      }
      case "ed-humidity-point":
        target.closest(".section")?.querySelector(`input[data-humidity-point="${target.dataset.point}"]`)?.focus();
        break;
      case "ed-add-sensor": {
        const d = this._edit.draft;
        const entity = target.dataset.entity;
        d.sensors = [...d.sensors, { entity_id: entity, type: target.dataset.type, source: "manual" }];
        this._edit.addOpen = false;
        this._setDraft("removed_sensors", d.removed_sensors.filter((e) => e !== entity));
        break;
      }
      case "ed-restore-sensor":
        this._edit.addOpen = false;
        this._setDraft(
          "removed_sensors",
          this._edit.draft.removed_sensors.filter((e) => e !== target.dataset.entity),
        );
        break;
      case "ed-remove-sensor": {
        const d = this._edit.draft;
        const entity = target.dataset.entity;
        const own = d.sensors.some((x) => x.entity_id === entity && x.source === "manual");
        if (own) this._setDraft("sensors", d.sensors.filter((x) => x.entity_id !== entity));
        else this._setDraft("removed_sensors", [...d.removed_sensors, entity]);
        break;
      }
      case "ed-save":
        await this._saveEdit();
        break;
      case "ed-apply":
        await this._applyEdit();
        break;
      case "ed-delete":
        await this._deleteEdit();
        break;
      case "page-retry":
        this._pageError = null;
        this._page = null;
        this._render();
        this._loadPage();
        break;
      // Add device: the wizard
      case "wz-model":
        if (this._add.model !== target.dataset.model) {
          this._add.model = target.dataset.model;
          this._add.variant = null;
          this._add.custom = null;
          if (this._add.existing && this._add.existing !== this._add.forName) this._add.existing = undefined;
        }
        this._render();
        break;
      case "wz-variant":
        await this._wzChooseVariant(target.dataset.file);
        break;
      case "wz-device": {
        const chosen = target.dataset.name || null;
        if (chosen !== this._add.existing) {
          this._add.existing = chosen;
          this._add.name = chosen || "";
          this._add.nameCheck = null;
          this._add.otaPassword = "";
        }
        this._render();
        break;
      }
      case "wz-set":
        this._add[target.dataset.field] = target.dataset.value;
        this._render();
        break;
      case "wz-next":
        await this._wzNext();
        break;
      case "wz-back":
        this._wzBack();
        break;
      case "wz-step":
        await this._wzEnter(target.dataset.step);
        break;
      case "wz-create":
        await this._wzCreate();
        break;
      case "wz-retry":
        this._startAdd(this._add?.forName);
        break;
      case "wz-reload":
        await this._loadAddOptions();
        break;
      case "wz-restart":
        this._startAdd(null);
        break;
      case "wz-compile":
        await this._wzBuild(false);
        break;
      case "wz-install":
        await this._wzBuild(true);
        break;
    }
  }

  async _callService(domain, service, entityId, args) {
    const device = this._view === "device" ? this._page
      : this._data?.devices?.find((d) => Object.values(d.controls || {}).includes(entityId));
    const issue = this._mcuIssue(device);
    if (issue) {
      this._toast(issue);
      return;
    }
    try {
      await this._hass.callService(domain, service, { entity_id: entityId, ...args });
    } catch (err) {
      this._toast(`${err.message || err}`);
    }
  }


  async _check() {
    this._checking = true;
    this._render();
    try {
      await this._hass.callWS({ type: "levoit_esphome/check" });
    } catch (err) {
      this._toast(this._t("Check failed: {reason}", { reason: err.message || err }));
    } finally {
      this._checking = false;
      this._render();
    }
  }

  // every device with an update, one after the other (the Device Builder builds
  // one at a time anyway); asks once
  async _updateAll() {
    const due = (this._data?.devices || []).filter(
      (d) => d.update_available && d.configuration && !d.building && !this._busy.has(d.name),
    );
    if (!due.length || this._updatingAll) return;
    if (
      !confirm(
        this._t(due.length === 1
          ? "Compile and upload {count} device over the air, one after the other?"
          : "Compile and upload {count} devices over the air, one after the other?",
        { count: due.length }) + "\n\n" +
          due.map((d) => `• ${d.title}`).join("\n") +
          "\n\n" + this._t("Template configs are refreshed from the newest builder file first."),
      )
    )
      return;
    this._updatingAll = true;
    this._render();
    try {
      for (const d of due) await this._build(d.name, true, { ask: false });
    } finally {
      this._updatingAll = false;
      this._render();
    }
  }

  async _build(name, upload, { ask = true } = {}) {
    const device = this._device(name);
    if (!device) return;
    if (
      upload &&
      ask &&
      !confirm(
        this._t("Compile {device} in the ESPHome Device Builder and upload it over the air?", { device: device.title }) +
          (device.config_kind && device.config_kind !== "custom"
            ? "\n\n" + this._t("Its template config is refreshed from the newest builder file first.")
            : ""),
      )
    )
      return;
    this._busy.add(name);
    this._render();
    try {
      await this._hass.callWS({ type: "levoit_esphome/build", name, upload });
      this._toast(upload ? this._t("{device}: compiled and uploaded", { device: device.title }) : this._t("{device}: compiled", { device: device.title }));
    } catch (err) {
      this._toast(`${device.title}: ${err.message || err}`);
    } finally {
      this._busy.delete(name);
      this._render();
    }
  }

  async _onChange(ev) {
    if (this._view === "group" && this._edit?.draft) {
      const t = ev.target;
      if (t.matches?.("input[data-member]")) {
        const d = this._edit.draft;
        const entity = t.dataset.member;
        const field = t.dataset.humidifier !== undefined ? "humidifiers" : "members";
        const members = d[field] || [];
        t.blur();
        this._setDraft(field, t.checked ? [...new Set([...members, entity])] : members.filter((m) => m !== entity));
        return;
      }
      if (t.matches?.("select[data-member-lo], select[data-member-hi]")) {
        const entity = t.dataset.memberLo || t.dataset.memberHi;
        const all = { ...(this._edit.draft.member_speeds || {}) };
        const rng = { lowest: 1, highest: null, ...(all[entity] || {}) };
        rng[t.dataset.memberLo ? "lowest" : "highest"] = parseValue(t.value);
        const ladder = memberLadder(this._purifier(entity));
        if (rng.highest != null && rng.highest >= ladder[ladder.length - 1]) rng.highest = null;
        if (rng.lowest === 1 && rng.highest == null) delete all[entity];
        else all[entity] = rng;
        t.blur();
        this._setDraft("member_speeds", all);
        return;
      }
      if (t.matches?.("input[data-th]")) {
        const [type, i] = t.dataset.th.split(".");
        this._setDraft(`thresholds.${type}`, this._thAt(type, Number(i), Number(t.value) / 1000));
        return;
      }
      if (t.matches?.("input[data-humidity-point]")) {
        const value = Number(t.value);
        const settings = this._humidityAt(Number(t.dataset.humidityPoint), value);
        this._showHumidityPoints(t, settings);
        this._setDraft("humidity_control", settings);
        return;
      }
      if (t.matches?.("select[data-humidifier-mist]")) {
        const member = t.dataset.humidifierMist;
        const levels = this._humidityMistRange(member, t.dataset.limit, Number(t.value));
        t.blur();
        this._setDraft("humidity_control.member_mist", { ...this._edit.draft.humidity_control.member_mist, [member]: levels });
        return;
      }
      if (t.matches?.("select[data-humidity-combine]")) {
        const settings = this._edit.draft.humidity_control;
        const sensors = this._draftHumiditySensors();
        t.blur();
        this._setDraft("humidity_control", { ...settings, sensors, combine: t.value });
        return;
      }
      if (t.matches?.("select[data-combine]")) {
        t.blur();
        this._setDraft(`combine.${t.dataset.combine}`, t.value);
        return;
      }
      if (t.matches?.("[data-ed-field]")) {
        const field = t.dataset.edField;
        let value = t.value;
        if (t.type === "number") {
          if (value === "") return;
          value = Number(value);
        } else if (field === "area_id") value = value || null;
        if (t.tagName === "SELECT") t.blur();
        this._setDraft(field, value);
        return;
      }
    }
    const preset = ev.target.closest("select[data-preset]");
    if (preset) {
      // overview card: the mode dropdown
      preset.blur();
      await this._callService("fan", "set_preset_mode", preset.dataset.preset, { preset_mode: preset.value });
      return;
    }
    const light = ev.target.closest("input[data-light]");
    if (light) {
      const value = light.value;
      light.blur(); // let the page render the new value
      const args =
        light.dataset.lightAttr === "rgb_color"
          ? { rgb_color: [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)) }
          : { brightness_pct: Number(value) };
      await this._callService("light", "turn_on", light.dataset.light, args);
      return;
    }
    const input = ev.target.closest("input[data-number]");
    if (input) {
      // device page slider or time: set the number entity
      const value = input.type === "time" ? timeToHours(input.value) : Number(input.value);
      input.blur(); // let the page render the new value
      // a humidifier's target: a running unit goes to the mode that follows it
      // first, as the humidifier entity does
      const fan = input.dataset.modeFan ? this._hass?.states?.[input.dataset.modeFan] : null;
      if (fan && fan.state === "on" && fan.attributes.preset_mode !== input.dataset.mode
        && (fan.attributes.preset_modes || []).includes(input.dataset.mode))
        await this._callService("fan", "set_preset_mode", fan.entity_id, { preset_mode: input.dataset.mode });
      await this._callService("number", "set_value", input.dataset.number, { value });
      if (input.dataset.also)
        await this._callService("number", "set_value", input.dataset.also, { value });
      return;
    }
    const select = ev.target.closest("select[data-channel]");
    if (!select) return;
    const device = this._device(select.dataset.channel);
    const channel = select.value;
    if (!device || channel === device.channel) return;
    if (
      device.configuration &&
      !confirm(
        this._t("Switch {device} to {channel}?", { device: device.title, channel: this._t(CHANNEL_LABELS[channel]) }) + "\n\n" +
          this._t("This sets ref: {channel} in {configuration}; the next update builds from it.", { channel, configuration: device.configuration }),
      )
    ) {
      select.value = device.channel;
      return;
    }
    this._busy.add(device.name);
    this._render();
    try {
      await this._hass.callWS({
        type: "levoit_esphome/set_channel",
        name: device.name,
        channel,
      });
    } catch (err) {
      this._toast(`${device.title}: ${err.message || err}`);
    } finally {
      this._busy.delete(device.name);
      this._render();
    }
  }

  // --- rendering --------------------------------------------------------------

  _time(iso) {
    if (!iso) return "";
    const date = new Date(iso);
    const lang = language(this._hass);
    const sameDay = date.toDateString() === new Date().toDateString();
    return sameDay
      ? date.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" })
      : date.toLocaleString(lang, {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
  }

  _status(d) {
    if (d.building) return this._buildChip(d);
    if (d.online === false) return `<span class="chip">${this._text("Offline")}</span>`;
    if (!d.configuration) return `<span class="chip">${this._text("No config")}</span>`;
    if (d.update_available) return `<span class="chip warning">${this._text("Update available")}</span>`;
    if (d.installed && d.latest) return `<span class="chip success">${this._text("Up to date")}</span>`;
    return `<span class="chip">${this._text("Unknown")}</span>`;
  }

  _lastBuild(d) {
    const logLink = d.has_build_log
      ? ` · <a href="#" data-action="log" data-name="${esc(d.name)}">${this._text("Log")}</a>`
      : "";
    const last = d.last_build;
    if (d.building) return logLink ? `<div class="sub">${logLink.slice(3)}</div>` : "";
    if (!last) return "";
    const when = esc(this._time(last.at));
    if (last.ok) {
      // the result step's summary: Flash and RAM of the finished build
      const result = (d.build?.steps || []).find((s) => s.key === "result");
      const sizes = result?.detail ? ` · ${esc(result.detail)}` : "";
      // what the integration did after the build, e.g. the OTA migration
      const note = last.note ? ` · ${esc(last.note)}` : "";
      return `<div class="sub ok">${last.upload ? this._t("Uploaded") : this._t("Compiled")} ${when}${sizes}${note}${logLink}</div>`;
    }
    const what = last.upload ? this._t("Compile and upload") : this._t("Compile");
    const note = last.note ? ` · ${esc(last.note)}` : "";
    return `<div class="sub bad" title="${esc(last.error)}">${this._text("{action} failed {time}", { action: what, time: this._time(last.at) })}${logLink}: ${esc(last.error)}${note}</div>`;
  }

  // --- build steps ---------------------------------------------------------------

  _runningStep(d) {
    return (d.build?.steps || []).find((s) => s.state === "running") || null;
  }

  // the compile counter or the upload bar as a fraction, else null
  _stepFraction(step) {
    if (step.total && step.done != null) return Math.min(1, step.done / step.total);
    if (step.percent != null) return Math.min(1, step.percent / 100);
    return null;
  }

  _stepCount(step) {
    if (step.total && step.done != null) return `${step.done} / ${step.total}`;
    if (step.percent != null) return `${step.percent} %`;
    return "";
  }

  _bar(fraction) {
    return fraction == null
      ? ""
      : `<span class="pbar" role="progressbar" aria-valuenow="${Math.round(fraction * 100)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.round(fraction * 100)}%"></span></span>`;
  }

  // the status chip of a running build: the step, its counter, bar and detail
  _buildChip(d) {
    const step = this._runningStep(d);
    if (!step)
      return `<span class="chip info"><span class="spinner"></span>${
        this._text(BUILD_STEP_LABELS[d.build_step] || "Building…")
      }</span>`;
    const count = this._stepCount(step);
    const bar = this._bar(this._stepFraction(step));
    const detail = step.detail ? `<div class="sub mono">${esc(step.detail)}</div>` : "";
    return `<span class="chip info"><span class="spinner"></span>${this._text(STEP_LABELS[step.key] || step.key)}${
      count ? ` ${count}` : ""
    }</span>${bar}${detail}`;
  }

  // the step list of the log dialog: queued, running (with its detail), done, failed
  _stepsList(build) {
    if (!build) return "";
    return `<ol class="steps">${build.steps
      .map((step) => {
        const mark =
          step.state === "done"
            ? icon("check")
            : step.state === "failed"
              ? icon("close")
              : step.state === "running"
                ? `<span class="spinner"></span>`
                : `<span class="dot-q"></span>`;
        const count = step.state === "running" ? this._stepCount(step) : "";
        const bar = step.state === "running" ? this._bar(this._stepFraction(step)) : "";
        const detail = [count, step.detail ? esc(step.detail) : ""].filter(Boolean).join(" · ");
        return `<li class="${step.state}"><span class="st">${mark}</span><span class="sn">${this._text(STEP_LABELS[step.key] || step.key)}</span><span class="sd">${bar}${detail ? `<span class="sd-text">${detail}</span>` : ""}</span></li>`;
      })
      .join("")}</ol>`;
  }

  _channel(d) {
    const busy = this._busy.has(d.name) || d.building;
    if (d.can_set_channel && (d.channel === "stable" || d.channel === "main" || !d.configuration)) {
      return `<select data-channel="${esc(d.name)}" ${busy ? "disabled" : ""} aria-label="${this._text("Channel of {device}", { device: d.title })}">
        ${["stable", "main"]
          .map(
            (c) =>
              `<option value="${c}" ${d.channel === c ? "selected" : ""}>${this._text(CHANNEL_LABELS[c])}</option>`,
          )
          .join("")}
      </select>`;
    }
    if (!d.channel) return `<span class="muted">—</span>`;
    const label = this._t(CHANNEL_LABELS[d.channel] || d.channel);
    const ref = d.channel === "pinned" && d.ref ? ` <span class="muted">${esc(d.ref)}</span>` : "";
    const why = d.config_kind === "custom" ? ` title="${this._text("Set by ref: in your own config")}"` : "";
    return `<span${why}>${esc(label)}</span>${ref}`;
  }

  _filter(d) {
    if (d.filter_life == null) return `<span class="muted">—</span>`;
    const value = Math.max(0, Math.min(100, d.filter_life));
    const level = value < 10 ? "bad" : value < 25 ? "low" : "good";
    return `<span class="filter ${level}"><span class="bar"><span style="width:${value}%"></span></span>${Math.round(
      d.filter_life,
    )} %</span>`;
  }

  _esphome(d) {
    if (!d.esphome_deployed && !d.esphome_current) return `<span class="muted">—</span>`;
    if (d.esphome_current && d.esphome_deployed && d.esphome_current !== d.esphome_deployed)
      return `${esc(d.esphome_deployed)}<div class="sub" title="${this._text("The Device Builder runs a newer ESPHome; the next compile and upload brings it")}">${this._text("builder {version}", { version: d.esphome_current })}</div>`;
    return esc(d.esphome_deployed || d.esphome_current);
  }

  _actions(d) {
    if (!d.configuration)
      return `<button class="btn" data-action="navigate" data-path="${esc(this._addPath(d.name))}" title="${this._text("Add device: a config for this device, updated over the air")}">${this._text("Add config")}</button>`;
    const busy = this._busy.has(d.name) || d.building;
    const dis = busy ? "disabled" : "";
    return `<button class="btn" data-action="compile" data-name="${esc(d.name)}" ${dis}>${this._text("Compile")}</button>
      <button class="btn ${d.update_available ? "primary" : ""}" data-action="upload" data-name="${esc(d.name)}" ${dis}>${
        d.update_available ? this._text("Update") : this._text("Compile & upload")
      }</button>`;
  }

  _row(d) {
    // the name opens the device page (settings); the HA device page is linked there
    const pagePath = this._devicePath(d.name);
    const deviceLink = d.device_id
      ? `<a href="${esc(pagePath)}" data-action="navigate" data-path="${esc(pagePath)}" title="${this._text("Settings of {device}", { device: d.title })}">${esc(d.title)}</a>`
      : esc(d.title);
    const latest = d.latest
      ? d.latest_url
        ? `<a class="mono" href="${esc(d.latest_url)}" target="_blank" rel="noreferrer">${esc(d.latest)}</a>`
        : `<span class="mono">${esc(d.latest)}</span>`
      : "";
    // installed, and the version it goes to when there is an update
    const firmware = `<div class="fw"><span class="mono muted">${d.installed ? esc(d.installed) : "—"}</span>${
      d.update_available && latest
        ? `<svg class="fw-arrow" viewBox="0 0 24 24" role="img" aria-label="${this._text("to")}"><path d="M4,11V13H16L10.5,18.5L11.92,19.92L19.84,12L11.92,4.08L10.5,5.5L16,11H4Z"></path></svg>${latest}`
        : ""
    }</div>`;
    return `<tr class="${d.update_available ? "has-update" : ""}">
      <td class="device" data-label="${this._text("Device")}">
        <div class="name">${deviceLink}</div>
        <div class="sub mono">${esc(d.configuration || d.name)}</div>
      </td>
      <td data-label="${this._text("Hardware")}">${d.model ? esc(d.model) : `<span class="muted">—</span>`}<div class="sub">${
        d.config_kind ? this._text(KIND_LABELS[d.config_kind] || d.config_kind) : d.configuration ? "…" : this._t("No config yet")
      }</div></td>
      <td data-label="${this._text("Channel")}">${this._channel(d)}</td>
      <td data-label="${this._text("Firmware")}">${firmware}<div class="fw-status">${this._status(d)}</div>${this._lastBuild(d)}</td>
      <td data-label="${this._text("Filter")}">${this._filter(d)}</td>
      <td data-label="${this._text("ESPHome")}" class="mono">${this._esphome(d)}</td>
      <td class="actions">${this._actions(d)}</td>
    </tr>`;
  }

  // the newest versions per channel, when they were checked, and Update all
  _releases() {
    const heads = this._data?.heads || {};
    const head = (channel) =>
      heads[channel]
        ? `<div class="rel"><span class="rel-label">${this._text(CHANNEL_LABELS[channel])}</span><a class="mono" href="${esc(
            heads[channel].url,
          )}" target="_blank" rel="noreferrer">${esc(heads[channel].version)}</a></div>`
        : "";
    const due = (this._data?.devices || []).filter((d) => d.update_available && d.configuration).length;
    const anyBusy = this._updatingAll || (this._data?.devices || []).some((d) => d.building);
    const checked = this._data?.checked_at ? this._text("Checked {time}", { time: this._time(this._data.checked_at) }) : "";
    const unreachable =
      this._data && !this._data.last_update_success ? `<span class="bad">${this._text("Device Builder not reachable")}</span>` : "";
    return `<div class="card releases">
      ${head("stable")}${head("main")}
      <div class="rel-when muted">${[checked, unreachable].filter(Boolean).join(" · ")}</div>
      <button class="btn text" data-action="check" ${this._checking ? "disabled" : ""}>${
        this._checking ? `<span class="spinner"></span> ${this._text("Checking…")}` : this._t("Check now")
      }</button>
      ${
        due
          ? `<button class="btn primary icon-text" data-action="update-all" ${anyBusy ? "disabled" : ""}>${icon(
              "download",
            )}<span>${this._updatingAll ? this._t("Updating…") : this._t("Update all ({count})", { count: due })}</span></button>`
          : ""
      }
    </div>`;
  }

  _body() {
    if (this._error)
      return `<div class="card empty"><p class="bad">${esc(this._error)}</p>
        <p class="muted">${this._text("Is Levoit ESPHome set up and loaded?")}</p>
        <button class="btn" data-action="retry">${this._text("Try again")}</button></div>`;
    if (!this._data) return `<div class="card empty"><span class="spinner"></span> ${this._text("Loading…")}</div>`;
    const devices = this._data.devices;
    const pending = this._data.pending || [];
    if (!devices.length && !pending.length)
      return `<div class="card empty">
        <div class="big-icon">${icon("purifier")}</div>
        <p>${this._text("No Levoit or Philips ESPHome device found yet.")}</p>
        <p class="muted">${this._text("A device shows up when its Device Builder config loads the levoit or philips component, or when it reports the esp_version or model text sensor.")}</p>
        <button class="btn primary" data-action="navigate" data-path="${esc(this._addPath())}">${this._text("Add device")}</button>
      </div>`;
    const updates = devices.filter((d) => d.update_available).length;
    const noConfig = devices.filter((d) => !d.configuration).length;
    return `<div class="card">
      <div class="card-head">
        <span><b>${this._text(devices.length === 1 ? "{count} device" : "{count} devices", { count: devices.length })}</b>${
          updates ? this._t(" · {count} to update", { count: updates }) : ""
        }${noConfig ? this._t(" · {count} without a config", { count: noConfig }) : ""}${
          pending.length ? this._t(" · {count} not flashed yet", { count: pending.length }) : ""
        }</span>
      </div>
      <table>
        <thead><tr>
          <th>${this._text("Device")}</th><th>${this._text("Hardware")}</th><th>${this._text("Channel")}</th><th>${this._text("Firmware")}</th>
          <th>${this._text("Filter")}</th><th>${this._text("ESPHome")}</th><th><span class="sr">${this._text("Actions")}</span></th>
        </tr></thead>
        <tbody>${this._configRows(devices, pending)}</tbody>
      </table>
    </div>`;
  }

  // the devices, then the configs not flashed yet; air purifiers and
  // humidifiers each under a row of their own when there are both
  _configRows(devices, pending) {
    const rows = [
      ...devices.map((d) => ({ model: d.model, html: () => this._row(d) })),
      ...pending.map((p) => ({ model: p.model, html: () => this._pendingRow(p) })),
    ];
    const kinds = byKind(rows, (r) => r.model);
    return kinds
      .map(
        ([heading, list]) =>
          `${kinds.length > 1 ? `<tr class="kind-row"><td colspan="7">${esc(heading)}</td></tr>` : ""}${list
            .map((r) => r.html())
            .join("")}`,
      )
      .join("");
  }

  // A config made by Add device whose ESP has not connected yet: flash it once
  // over USB from the Device Builder, then it becomes a normal device row.
  _pendingRow(p) {
    const busy = this._busy.has(p.name) || p.building;
    const builderUrl = this._data?.builder_url;
    const status = p.building ? this._buildChip(p) : `<span class="chip info">${this._text("Not flashed yet")}</span>`;
    const none = `<span class="muted">—</span>`;
    return `<tr class="pending">
      <td class="device" data-label="${this._text("Device")}">
        <div class="name">${esc(p.title)}</div>
        <div class="sub mono">${esc(p.configuration)}</div>
      </td>
      <td data-label="${this._text("Hardware")}">${p.model ? esc(p.model) : none}${
        p.config_kind ? `<div class="sub">${this._text(KIND_LABELS[p.config_kind] || p.config_kind)}</div>` : ""
      }</td>
      <td data-label="${this._text("Channel")}">${none}</td>
      <td data-label="${this._text("Firmware")}"><div class="fw"><span class="muted">${this._text("not flashed")}</span></div><div class="fw-status">${status}</div>${this._lastBuild(p)}
        <div class="sub hint">${this._text("Device Builder: open {configuration}, Install, Plug into this computer", { configuration: p.configuration })}</div>
      </td>
      <td data-label="${this._text("Filter")}">${none}</td>
      <td data-label="${this._text("ESPHome")}">${none}</td>
      <td class="actions">
        <button class="btn" data-action="compile" data-name="${esc(p.name)}" ${busy ? "disabled" : ""} title="${this._text("Check that the config builds, before flashing")}">${this._text("Compile")}</button>${
          builderUrl
            ? `<button class="btn primary" data-action="navigate" data-path="${esc(builderUrl)}" title="${this._text("Flash it there over USB: Install, Plug into this computer")}">${this._text("Open Device Builder")}</button>`
            : ""
        }
      </td>
    </tr>`;
  }

  _render() {
    if (!this.shadowRoot) return;
    // do not pull an open dropdown or a slider being dragged away from under the pointer
    // (or the history chart someone steps through with the arrow keys)
    // and never between pressing and releasing a button (see _pressing)
    const active = this.shadowRoot.activeElement?.tagName;
    if (
      this._pressing ||
      active === "SELECT" ||
      active === "INPUT" ||
      this.shadowRoot.activeElement?.classList?.contains("hist")
    ) {
      this._deferred = true;
      return;
    }
    const showMenu = this._narrow || this._hass?.dockedSidebar === "always_hidden";
    const builderUrl = this._data?.builder_url;
    const version = this._panel?.config?.version;
    const onPage = this._view === "device" && Boolean(this._pageName);
    const onConfig = this._view === "config";
    const onGroups = this._view === "groups";
    const onEditor = this._view === "group";
    const onDetail = this._view === "groupdetail";
    const onAdd = this._view === "add";
    const detail = onDetail ? this._detailGroup() : null;
    const pageTitle =
      this._page?.title || this._device(this._pageName)?.title || this._pageName || "";
    const updates = (this._data?.devices || []).filter((d) => d.update_available).length;
    const onDevices = !onConfig && !onGroups;
    const tabs =
      onPage || onEditor || onDetail || onAdd
        ? ""
        : `<div class="tabs" role="tablist">
          <button class="tab${onDevices ? " on" : ""}" role="tab" aria-selected="${onDevices}" data-action="navigate" data-path="${esc(this._base)}">${this._text("Devices")}</button>
          <button class="tab${onGroups && !this._automation ? " on" : ""}" role="tab" aria-selected="${onGroups && !this._automation}" data-action="navigate" data-path="${esc(this._groupsPath("", false))}">${this._text("Purifier groups")}</button>
          <button class="tab${onGroups && this._automation ? " on" : ""}" role="tab" aria-selected="${Boolean(onGroups && this._automation)}" data-action="navigate" data-path="${esc(this._groupsPath("", true))}">${this._text("Automations")}</button>
          <button class="tab${onConfig ? " on" : ""}" role="tab" aria-selected="${onConfig}" data-action="navigate" data-path="${esc(this._base)}/config">${this._text("Updates & config")}${
            updates ? `<span class="tab-badge" title="${this._text("{count} with an update", { count: updates })}">${updates}</span>` : ""
          }</button>
        </div>`;
    // the view first: the editor makes its draft, which the toolbar shows
    const view = onPage
      ? this._devicePage()
      : onAdd
        ? this._wizard()
        : onConfig
        ? `${this._data && !this._error ? this._releases() : ""}${this._body()}`
        : onGroups
          ? this._groupsView()
          : onEditor
            ? this._groupEditor()
            : onDetail
              ? this._groupDetail()
              : this._overview();
    const draft = onEditor ? this._edit?.draft : null;
    const invalid =
      !draft || !this._validGroupMembers(this._draftMembers().length, draft.humidifiers?.length || 0)
      || Boolean(this._thresholdError() || this._humidityControlError()) || this._edit.saving;
    // the theme's light or dark mode: a few colours of our own follow it
    this.toggleAttribute("dark", Boolean(this._hass?.themes?.darkMode));
    const haDevice = onPage && this._page?.device_id ? `/config/devices/device/${this._page.device_id}` : null;
    // the log dialog: where its lines were scrolled to, before they are replaced
    const oldPre = this.shadowRoot.querySelector(".log pre");
    const atEnd = !oldPre || oldPre.scrollHeight - oldPre.scrollTop - oldPre.clientHeight < 8;
    const oldScroll = oldPre ? oldPre.scrollTop : 0;
    this.shadowRoot.innerHTML = `<style>${STYLE}</style>
      <div class="toolbar">
        ${
          showMenu
            ? `<button class="icon-btn" data-action="menu" aria-label="${this._text("Menu")}">${icon("menu")}</button>`
            : ""
        }${
          onPage
            ? `<button class="icon-btn back" data-action="navigate" data-path="${esc(this._base)}" aria-label="${this._text("All devices")}" title="${this._text("All devices")}">${icon("back")}</button>`
            : onAdd
              ? `<button class="icon-btn back" data-action="navigate" data-path="${esc(this._base)}/config" aria-label="${this._text("Updates & config")}" title="${this._text("Updates & config")}">${icon("back")}</button>`
              : onEditor && draft?.id
              ? `<button class="icon-btn back" data-action="navigate" data-path="${esc(this._groupsPath(encodeURIComponent(draft.id)))}" aria-label="${this._text("Back to the group")}" title="${this._text("Back to the group")}">${icon("back")}</button>`
              : onEditor || onDetail
                ? `<button class="icon-btn back" data-action="navigate" data-path="${esc(this._groupsPath())}" aria-label="${this._text(this._automation ? "All automations" : "All purifier groups")}" title="${this._text(this._automation ? "All automations" : "All purifier groups")}">${icon("back")}</button>`
                : ""
        }
        <div class="title">${
          onPage
            ? esc(pageTitle)
            : onAdd
              ? `${this._text("Add device")}${
                  this._add?.model && this._wzModel() ? `<div class="subtitle">${esc(this._wzModel().title)}</div>` : ""
                }`
              : onEditor
              ? `${esc(draft?.name?.trim() || (draft?.id ? this._text("Purifier group") : this._text("New group")))}<div class="subtitle">${this._text("Purifier group")}</div>`
              : detail
                ? `${esc(detail.name)}<div class="subtitle">${this._text("Purifier group · {count} purifiers", { count: detail.members.length })}</div>`
                : "Levoit ESPHome"
        }</div>
        ${
          detail
            ? `<button class="tb-btn" data-action="navigate" data-path="${esc(
                this._groupsPath(`${encodeURIComponent(detail.id)}/edit`),
              )}" title="${this._text("Edit the group")}">${icon("pencil")}<span>${this._text("Edit group")}</span></button>`
            : ""
        }
        ${
          draft?.id
            ? `<button class="tb-btn" data-action="ed-delete" title="${this._text("Delete this group")}">${icon("delete")}<span>${this._text("Delete group")}</span></button>`
            : ""
        }${
          draft
            ? `<button class="tb-btn strong" data-action="ed-save" ${invalid ? "disabled" : ""} title="${this._text("Save the group")}">${icon(
                "check",
              )}<span>${this._text("Save")}</span></button>`
            : ""
        }
        ${
          haDevice
            ? `<button class="tb-btn" data-action="navigate" data-path="${esc(haDevice)}" title="${this._text("The Home Assistant device page: every entity")}">${icon(
                "open",
              )}<span>${this._text("Device page")}</span></button>`
            : ""
        }
        ${
          builderUrl && !onPage && !onEditor && !onDetail && !onAdd
            ? `<button class="tb-btn" data-action="navigate" data-path="${esc(builderUrl)}" title="${this._text("Open the ESPHome Device Builder")}">${icon(
                "builder",
              )}<span>${this._text("Device Builder")}</span></button>`
            : ""
        }
        ${
          onPage || onEditor || onDetail || onAdd
            ? ""
            : `<button class="tb-btn" data-action="navigate" data-path="${esc(this._addPath())}" title="${this._text("Add a device: a Device Builder config from a template")}">${icon(
                "plus",
              )}<span>${this._text("Add device")}</span></button>`
        }
      </div>
      <div class="content">
        ${
          version && LOADED_VERSION && version !== LOADED_VERSION
            ? `<div class="notice">${this._text("Levoit ESPHome was updated to {current}; this page still runs {loaded}.", { current: version, loaded: LOADED_VERSION })} <button class="btn primary" data-action="reload">${this._text("Reload this page")}</button></div>`
            : ""
        }
        ${tabs}
        ${view}
        <div class="footer muted">Levoit ESPHome${version ? ` ${esc(version)}` : ""}${
          onConfig ? this._t(" · builds run in the ESPHome Device Builder; the last build's output is under Log") : ""
        }</div>
      </div>
      ${this._logDialog()}`;
    // the wizard's last lines: always the newest in view
    const wzTail = this.shadowRoot.querySelector(".wz-tail");
    if (wzTail) wzTail.scrollTop = wzTail.scrollHeight;
    const pre = this.shadowRoot.querySelector(".log pre");
    if (pre) {
      // newest lines in view, unless someone scrolled up in the full log
      if (this._logScroll === "end" || atEnd) pre.scrollTop = pre.scrollHeight;
      else pre.scrollTop = oldScroll;
      this._logScroll = null;
    }
    if (this._hass) {
      this._seen = {};
      for (const entityId of this._watched()) this._seen[entityId] = this._hass.states[entityId];
    }
    this._bindHistory();
  }

  // --- Add device: the wizard (route /levoit-esphome/add[/<name>]) --------------------
  //
  // The same steps as the integration page's Add device, over the
  // levoit_esphome/onboarding/* commands: model, ESP, device (new, or one Home
  // Assistant knows without a config), name and channel, what gets written,
  // create. /add/<name> starts for that existing device.

  _addPath(rest = "") {
    return `${this._base}/add${rest ? `/${encodeURIComponent(rest)}` : ""}`;
  }

  _startAdd(forName) {
    this._add = {
      forName: forName || null, // an existing device, from the route
      options: null, // levoit_esphome/onboarding/options
      error: null,
      loading: false,
      step: null,
      model: null,
      variant: null, // a template file, or "custom"
      custom: null, // {board, rx_pin, tx_pin, boards}, from the custom base's defaults
      customLoading: false,
      existing: forName || undefined, // the existing device's name; null: a new device
      name: "",
      nameCheck: null, // levoit_esphome/onboarding/check_name for the name as typed
      channel: "stable",
      otaPassword: "",
      creating: false,
      created: null, // levoit_esphome/onboarding/create
      createError: null,
      // after Create: the compile (new) or the install over the air (existing)
      buildStarted: false,
      building: false,
      buildOk: false,
      buildError: null,
      finished: false, // installed (existing), or connected (new)
    };
    if (this._hass) this._loadAddOptions();
    else this._render();
  }

  // the choices; also "check again" after the secrets were added (keeps the state)
  async _loadAddOptions() {
    const a = this._add;
    if (!a || a.loading) return;
    a.loading = true;
    a.error = null;
    this._render();
    try {
      const options = await this._hass.callWS({ type: "levoit_esphome/onboarding/options" });
      if (this._add !== a) return;
      a.options = options;
      if (!a.step) {
        if (a.forName) {
          const device = options.existing.find((d) => d.name === a.forName);
          if (!device) a.error = this._t("{name} is not a device without a config", { name: a.forName });
          else {
            a.name = device.name;
            if (device.model && options.models.some((m) => m.model === device.model)) a.model = device.model;
          }
        }
        a.step = this._wzSteps()[0];
      }
    } catch (err) {
      if (this._add === a) a.error = err?.message || String(err);
    } finally {
      if (this._add === a) {
        a.loading = false;
        this._render();
      }
    }
  }

  _wzSteps() {
    const a = this._add;
    const steps = [];
    if (!(a.forName && a.model)) steps.push("model");
    steps.push("esp");
    if (!a.forName && a.options?.existing?.length) steps.push("device");
    steps.push("name", "protection", "create");
    if (a.existing) steps.push("install");
    else steps.push("build", "flash", "connect");
    return steps;
  }

  _wzModel() {
    return this._add.options?.models.find((m) => m.model === this._add.model) || null;
  }

  _wzVariant() {
    return this._wzModel()?.variants.find((v) => v.file === this._add.variant) || null;
  }

  // the template the config is made from: the chosen one, or the custom base
  _wzTemplateFile() {
    return this._add.variant === "custom" ? this._wzModel()?.custom_base : this._add.variant;
  }

  _wzExisting() {
    return this._add.options?.existing.find((d) => d.name === this._add.existing) || null;
  }

  _wzName() {
    return (this._add.existing || this._add.name).trim().toLowerCase();
  }

  _wzEspTitle() {
    if (this._add.variant === "custom")
      return this._t("Other ESP ({board})", { board: this._add.custom?.board || this._t("own board") });
    return this._t(this._wzVariant()?.title);
  }

  // board and pins of the user's own ESP, as onboarding.validate_custom checks them
  _wzCustomErrors() {
    const c = this._add.custom || {};
    const errors = {};
    const pin = (v) => /^(?:gpio)?0*\d{1,2}$/i.exec((v || "").trim());
    const number = (m) => Number(/\d+$/.exec(m[0])[0]);
    if (!/^[a-z0-9][a-z0-9_.-]*$/.test((c.board || "").trim().toLowerCase()))
      errors.board = this._t("Use an ESPHome board name: lowercase letters, digits, hyphens, underscores and dots.");
    const rx = pin(c.rx_pin);
    const tx = pin(c.tx_pin);
    if (!rx) errors.rx_pin = this._t("Enter a GPIO number, e.g. GPIO5.");
    if (!tx) errors.tx_pin = this._t("Enter a GPIO number, e.g. GPIO4.");
    else if (rx && number(rx) === number(tx)) errors.tx_pin = this._t("RX and TX must be different pins.");
    return errors;
  }

  _wzCanProceed(step) {
    const a = this._add;
    switch (step) {
      case "model":
        return Boolean(a.model);
      case "esp":
        return Boolean(a.variant) && (a.variant !== "custom" || (a.custom && !Object.keys(this._wzCustomErrors()).length));
      case "device":
        return a.existing !== undefined;
      case "name":
        return a.existing ? true : Boolean(a.nameCheck?.ok && a.nameCheck.name === this._wzName());
      case "protection":
        return !(a.options?.missing_secrets || []).length;
      case "build":
        return a.buildOk;
      case "flash":
        return true;
      default:
        return false;
    }
  }

  async _wzNext() {
    const a = this._add;
    const steps = this._wzSteps();
    const i = steps.indexOf(a.step);
    if (!this._wzCanProceed(a.step) || i < 0 || i + 1 >= steps.length) return;
    await this._wzEnter(steps[i + 1]);
  }

  _wzBack() {
    const steps = this._wzSteps();
    const i = steps.indexOf(this._add.step);
    if (i <= 0) this._navigate(`${this._base}/config`);
    else this._wzEnter(steps[i - 1]);
  }

  async _wzEnter(step) {
    const a = this._add;
    a.step = step;
    a.createError = null;
    this._render();
    if (step === "name" && !a.existing && !a.name) {
      // the template's name, or a free one like it
      const base = this._wzModel()?.variants.find((v) => v.file === this._wzTemplateFile());
      a.name = base?.name || "";
      await this._wzCheckName();
    }
  }

  async _wzChooseVariant(file) {
    const a = this._add;
    a.variant = file;
    if (file === "custom" && !a.custom) await this._wzLoadCustom();
    else this._render();
  }

  async _wzLoadCustom() {
    const a = this._add;
    const template = this._wzModel()?.custom_base;
    if (!template) return;
    a.customLoading = true;
    this._render();
    try {
      const d = await this._hass.callWS({ type: "levoit_esphome/onboarding/custom_defaults", template });
      if (this._add === a) a.custom = { board: d.board, rx_pin: d.rx_pin, tx_pin: d.tx_pin, boards: d.boards };
    } catch (err) {
      if (this._add === a) {
        a.custom = { board: "", rx_pin: "", tx_pin: "", boards: [] };
        this._toast(this._t("Template: {reason}", { reason: this._t(err.message || String(err)) }));
      }
    } finally {
      if (this._add === a) {
        a.customLoading = false;
        this._render();
      }
    }
  }

  // the name as typed: checked against the Device Builder after a pause
  _wzNameInput(value) {
    const a = this._add;
    a.name = value;
    a.nameCheck = null;
    clearTimeout(this._wzNameTimer);
    this._wzNameTimer = setTimeout(() => this._wzCheckName(), 350);
    this._wzNameStatus();
  }

  async _wzCheckName() {
    const a = this._add;
    if (!a) return;
    const name = this._wzName();
    if (!name) {
      a.nameCheck = null;
      this._wzNameStatus();
      return;
    }
    try {
      const result = await this._hass.callWS({ type: "levoit_esphome/onboarding/check_name", name });
      if (this._add === a && this._wzName() === name) a.nameCheck = result;
    } catch (err) {
      if (this._add === a) a.nameCheck = { name, ok: false, error: "cannot_connect", message: err.message || String(err) };
    }
    if (this._add === a) this._wzNameStatus();
  }

  // the message under the name field and the Next button, in place: a re-render
  // would take the focus from the field (it runs once the field is left)
  _wzNameStatus() {
    const root = this.shadowRoot;
    const msg = root.querySelector("[data-wz-name-msg]");
    if (msg) {
      const { text, cls } = this._wzNameMessage();
      msg.textContent = text;
      msg.className = `hint wz-msg ${cls}`;
    }
    const next = root.querySelector('[data-action="wz-next"]');
    if (next) next.disabled = !this._wzCanProceed("name");
    this._render();
  }

  _wzNameMessage() {
    const a = this._add;
    const c = a.nameCheck;
    const typed = this._wzName();
    if (!typed) return { text: this._t("Lowercase letters, digits and hyphens, at most 31 characters."), cls: "" };
    if (!c || c.name !== typed) return { text: this._t("Checking…"), cls: "" };
    if (c.ok) return { text: this._t("{name}.yaml in the Device Builder; on the network as {name}.local", { name: c.name }), cls: "ok" };
    const suggestion = c.suggestion && c.suggestion !== c.name ? this._t(" Free: {name}", { name: c.suggestion }) : "";
    return { text: this._t(c.message) + suggestion, cls: "bad" };
  }

  // the custom form's hints and the Next button, in place (as the name)
  _wzCustomStatus() {
    const errors = this._wzCustomErrors();
    for (const el of this.shadowRoot.querySelectorAll("[data-wz-msg]")) {
      const key = el.dataset.wzMsg;
      el.textContent = errors[key] || el.dataset.hint;
      el.className = `hint${errors[key] ? " bad" : ""}`;
      el.previousElementSibling?.classList.toggle("err", Boolean(errors[key]));
    }
    const next = this.shadowRoot.querySelector('[data-action="wz-next"]');
    if (next) next.disabled = !this._wzCanProceed("esp");
  }

  async _wzCreate() {
    const a = this._add;
    if (a.creating || !this._wzCanProceed("protection")) return;
    a.creating = true;
    a.createError = null;
    this._render();
    const msg = {
      type: "levoit_esphome/onboarding/create",
      template: this._wzTemplateFile(),
      name: this._wzName(),
      channel: a.channel,
      existing: Boolean(a.existing),
    };
    if (a.variant === "custom") msg.custom = { board: a.custom.board, rx_pin: a.custom.rx_pin, tx_pin: a.custom.tx_pin };
    if (a.existing && a.otaPassword) msg.ota_password = a.otaPassword;
    try {
      a.created = await this._hass.callWS(msg);
      a.step = a.created.existing ? "install" : "build";
      this._wzTick();
    } catch (err) {
      a.createError = err?.message || String(err);
    } finally {
      a.creating = false;
      this._render();
    }
  }

  // The created config as the snapshot lists it: a new one as pending until
  // its ESP connects, an existing device with its configuration. The entry is
  // set up again after Create, so it takes a moment to show up.
  _wzTarget() {
    const name = this._add?.created?.name;
    if (!name || !this._data) return null;
    const device = this._data.devices.find((d) => d.name === name);
    if (this._add.created.existing) return device?.configuration ? device : null;
    return device || (this._data.pending || []).find((p) => p.name === name) || null;
  }

  _wzConnected() {
    const name = this._add?.created?.name;
    return Boolean(name && this._data?.devices.some((d) => d.name === name));
  }

  // after every snapshot: compile a new config once it is listed; done once
  // the flashed device is there (no render here: the caller renders)
  _wzTick() {
    const a = this._add;
    if (!a?.created || a.finished) return;
    if (a.created.existing) return;
    if (a.step === "build" && !a.buildStarted && this._wzTarget()) this._wzBuild(false);
    if ((a.step === "flash" || a.step === "connect") && this._wzConnected()) {
      a.step = "connect";
      a.finished = true;
    }
  }

  // compile (new), or compile and upload over the air (existing), as the
  // Updates & config buttons do; answers when the build is done
  async _wzBuild(upload) {
    const a = this._add;
    const name = a.created.name;
    a.buildStarted = true;
    a.building = true;
    a.buildOk = false;
    a.buildError = null;
    this._busy.add(name);
    this._render();
    try {
      await this._hass.callWS({ type: "levoit_esphome/build", name, upload });
      if (this._add === a) {
        a.buildOk = true;
        if (upload) a.finished = true;
      }
    } catch (err) {
      if (this._add === a) a.buildError = err?.message || String(err);
    } finally {
      this._busy.delete(name);
      if (this._add === a) a.building = false;
      this._render();
    }
  }

  _wizard() {
    const a = this._add;
    if (!a) return "";
    if (a.error)
      return `<div class="card empty"><p class="bad">${this._text(a.error)}</p>
        <button class="btn" data-action="wz-retry">${this._text("Try again")}</button></div>`;
    if (!a.options || (a.loading && !a.step))
      return `<div class="card empty"><span class="spinner"></span> ${this._text("Loading…")}</div>`;
    if (a.finished) return this._wzDone();
    const steps = this._wzSteps();
    const i = steps.indexOf(a.step);
    const stepper = `<div class="wz-progress"><ol class="wz-steps" aria-label="Steps">${steps
      .map((s, n) => {
        const label = this._text(WIZARD_STEPS[s]);
        const state = n < i ? "done" : n === i ? "on" : "todo";
        const dot = `<span class="wz-dot">${state === "done" ? icon("check") : n + 1}</span><span class="wz-label">${label}</span>`;
        // before Create, a done step can be opened again; after it, the config exists
        return `<li class="${state}"${state === "on" ? ' aria-current="step"' : ""}>${
          state === "done" && !a.created
            ? `<button class="wz-step" data-action="wz-step" data-step="${s}" title="Back to ${label}">${dot}</button>`
            : `<span class="wz-step">${dot}</span>`
        }</li>`;
      })
      .join("")}</ol><div class="wz-now">Step ${i + 1} of ${steps.length} · ${WIZARD_STEPS[a.step]}</div></div>`;
    const screens = {
      model: () => this._wzModelScreen(),
      esp: () => this._wzEspScreen(),
      device: () => this._wzDeviceScreen(),
      name: () => this._wzNameScreen(),
      protection: () => this._wzProtectionScreen(),
      create: () => this._wzCreateScreen(),
      build: () => this._wzBuildScreen(),
      flash: () => this._wzFlashScreen(),
      connect: () => this._wzConnectScreen(),
      install: () => this._wzInstallScreen(),
    };
    if (a.created)
      return `<div class="wz">${stepper}<div class="card wz-card">${screens[a.step]()}</div>${this._wzAfterNav()}</div>`;
    const last = a.step === "create";
    const nav = `<div class="wz-nav">
      <button class="btn" data-action="wz-back" ${a.creating ? "disabled" : ""}>${i === 0 ? this._text("Cancel") : this._text("Back")}</button>
      ${
        last
          ? `<button class="btn primary" data-action="wz-create" ${
              a.creating || !this._wzCanProceed("protection") ? "disabled" : ""
            }>${a.creating ? `<span class="spinner light"></span> ${this._text("Creating…")}` : this._text("Create config")}</button>`
          : `<button class="btn primary" data-action="wz-next" ${this._wzCanProceed(a.step) ? "" : "disabled"}>${this._text("Next")}</button>`
      }
    </div>`;
    return `<div class="wz">${stepper}<div class="card wz-card">${screens[a.step]()}</div>${nav}</div>`;
  }

  _wzHead(title, text) {
    return `<div class="wz-head"><h2>${title}</h2><p class="hint">${text}</p></div>`;
  }

  _wzOption(action, data, on, tile, name, hint, disabled = false) {
    return `<button class="wz-opt${on ? " on" : ""}" data-action="${action}" ${data} aria-pressed="${on}" ${
      disabled ? "disabled" : ""
    }>
      ${tile}
      <span class="wz-opt-text"><span class="wz-opt-name">${name}</span><span class="hint">${hint}</span></span>
    </button>`;
  }

  _wzTile(inner, size = "") {
    return `<span class="dev-tile${size ? ` ${size}` : ""}">${inner}</span>`;
  }

  // a XIAO's photo over the chip icon (which shows while it loads); other boards: the icon
  _wzBoardTile(board) {
    const url = boardImageUrl(board);
    if (!url) return this._wzTile(icon("memory"), "md");
    return `<span class="dev-tile photo md board">${icon("memory")}<img src="${esc(url)}" alt="" loading="lazy"></span>`;
  }

  // the product photo from tuct/levoit over the line drawing: while it loads,
  // or when GitHub cannot be reached, the drawing shows
  _wzPhoto(model, content, size = "md") {
    return deviceTile(model, content?.photo_url, size);
  }

  // status, spec, how easy it is to open, the routes: as the tuct/levoit gallery has them
  _wzNotes(c, { routes = true } = {}) {
    if (!c) return "";
    const status = `<span class="chip ${STATUS_CHIPS[c.status] || ""}">${esc(c.status_note || STATUS_LABELS[c.status] || c.status)}</span>`;
    const facts = [c.spec, OPEN_LABELS[c.open]].filter(Boolean).map(esc).join(" · ");
    const how = routes ? routesText(c.routes) : "";
    return `<span class="wz-notes">${status}${facts ? `<span>${facts}</span>` : ""}</span>
      <span class="wz-summary">${esc(c.summary)}</span>${how ? `<span class="hint">${esc(how)}</span>` : ""}`;
  }

  _wzModelScreen() {
    const a = this._add;
    const card = (m) =>
      this._wzOption(
        "wz-model",
        `data-model="${esc(m.model)}"`,
        m.model === a.model,
        this._wzPhoto(m.model, m.content),
        esc(m.title),
        m.content
          ? `${this._wzNotes(m.content, { routes: false })}<span class="hint">ESP: ${esc(m.variants.map((v) => v.title).join(", "))}</span>`
          : `${esc(m.model)} · ${esc(m.variants.map((v) => v.title).join(", "))}`,
      );
    // air purifiers and humidifiers each in a grid of their own
    const kinds = byKind(a.options.models, (m) => m.model);
    const grids = kinds
      .map(
        ([heading, models]) =>
          `${kinds.length > 1 ? `<h3 class="wz-kind">${esc(heading)}</h3>` : ""}<div class="wz-grid models">${models
            .map(card)
            .join("")}</div>`,
      )
      .join("");
    const others = (a.options.others || [])
      .map(
        (c) => `<a class="wz-opt other" href="${esc(c.guide_url)}" target="_blank" rel="noreferrer">
          ${this._wzPhoto(null, c, "sm")}
          <span class="wz-opt-text"><span class="wz-opt-name">${esc(c.title)}</span>${this._wzNotes(c)}</span>
          <span class="wz-open">${icon("open")}</span>
        </a>`,
      )
      .join("");
    return `${this._wzHead(
      this._t("Which device?"),
      `The models with a template in tuct/levoit: Add device makes their config. Photos and notes from the <a href="https://github.com/tuct/levoit#readme" target="_blank" rel="noreferrer">tuct/levoit</a> gallery.`,
    )}${grids}${
      others
        ? `<div class="wz-others"><h3>Not in Add device (yet)</h3>
          <p class="hint">These have a guide and YAML in tuct/levoit, but no template a config can be made from here. The guide opens in a new tab.</p>
          <div class="wz-grid">${others}</div></div>`
        : ""
    }`;
  }

  _wzEspScreen() {
    const a = this._add;
    const m = this._wzModel();
    const folder = (m.custom_base || "").split("/")[1] || "";
    const cards =
      m.variants
        .map((v) =>
          this._wzOption(
            "wz-variant",
            `data-file="${esc(v.file)}"`,
            a.variant === v.file,
            this._wzBoardTile(v.board),
            this._text(v.title),
            this._text("Board {board} · a template config: follows tuct/levoit", { board: v.board }),
          ),
        )
        .join("") +
      this._wzOption(
        "wz-variant",
        `data-file="custom"`,
        a.variant === "custom",
        this._wzTile(icon("pencil"), "md"),
        "Other ESP",
        "Your own board and UART pins · a custom config: never rewritten",
      );
    let custom = "";
    if (a.variant === "custom") {
      const base = m.variants.find((v) => v.file === m.custom_base);
      if (a.customLoading || !a.custom)
        custom = `<div class="wz-custom"><div class="hint pad"><span class="spinner"></span> ${this._text("Reading the {template} template…", { template: this._t(base?.title) })}</div></div>`;
      else {
        const errors = this._wzCustomErrors();
        const c = a.custom;
        const field = (key, label, hint, extra = "") =>
          `<label class="field">${label}<input class="inp${errors[key] ? " err" : ""}" type="text" data-wz="${key}" value="${esc(
            c[key],
          )}" ${extra} autocomplete="off" spellcheck="false"><span class="hint${errors[key] ? " bad" : ""}" data-wz-msg="${key}" data-hint="${esc(
            hint,
          )}">${esc(errors[key] || hint)}</span></label>`;
        custom = `<div class="wz-custom">
          <div class="hint pad">${this._markup(
            "Made from the {template} config of tuct/levoit with your board and pins. Updates never rewrite it; they only build the newer component it pulls. They must match how the ESP is wired: {link}.",
            {
              template: this._text(base?.title),
              link: `<a href="${DEVICES_URL}${esc(folder)}" target="_blank" rel="noreferrer">${this._text("wiring notes")}</a>`,
            },
          )}</div>
          <div class="wz-fields">
            ${field("board", this._text("ESP board"), this._t("ESPHome board name, e.g. seeed_xiao_esp32s3 or esp32-c6-devkitc-1"), 'list="wz-boards"')}
            <datalist id="wz-boards">${(c.boards || []).map((b) => `<option value="${esc(b)}">`).join("")}</datalist>
            ${field("rx_pin", this._text("RX pin"), this._t("The ESP pin wired to the MCU's TX, e.g. GPIO5"))}
            ${field("tx_pin", this._text("TX pin"), this._t("The ESP pin wired to the MCU's RX, e.g. GPIO4"))}
          </div></div>`;
      }
    }
    const routes = m.content?.routes?.length
      ? ` For this one: ${esc(routesText(m.content.routes).replace(/^./, (c) => c.toLowerCase()))}; the <a href="${esc(
          m.content.guide_url,
        )}" target="_blank" rel="noreferrer">guide</a> shows how.`
      : "";
    return `<div class="wz-head-photo">${this._wzPhoto(m.model, m.content, "lg")}${this._wzHead(
      `${esc(m.title)}: which ESP?`,
      `A template config follows tuct/levoit: every update rewrites it from the newest template, keeping name, secrets and channel. Other ESP makes a config of your own for a board or pins without a template.${routes}`,
    )}</div><div class="wz-grid">${cards}</div>${this._wzGuideSteps(m)}${custom}`;
  }

  // The guide's steps for the chosen ESP: take it apart, flash the original or
  // add an ESP, put it together; with that ESP's wiring diagram if there is one
  _wzGuideSteps(m) {
    const a = this._add;
    const c = m.content;
    if (!a.variant || !c) return "";
    const variant = a.variant === "custom" ? null : m.variants.find((v) => v.file === a.variant);
    const route = variant?.variant === "original" ? "flash" : "add_esp";
    const sections = c.sections || {};
    const steps = [
      ["disassembly", "Take it apart"],
      [route, route === "flash" ? "Flash the original ESP32" : "Add your own ESP32"],
      ["assembly", "Put it back together"],
    ]
      .filter(([key]) => sections[key])
      .map(
        ([key, text], i) =>
          `<a class="wz-step-link" href="${esc(sections[key])}" target="_blank" rel="noreferrer"><span class="n">${i + 1}</span>${esc(
            text,
          )}${icon("open")}</a>`,
      )
      .join("");
    const image = variant ? (c.wiring || {})[variant.variant] : null;
    if (!steps && !image) return "";
    const flashLink = sections[route];
    const wiring = image
      ? `<a class="wz-wiring" href="${esc(flashLink || image)}" target="_blank" rel="noreferrer" title="Open the wiring in the guide"><img src="${esc(
          image,
        )}" alt="Wiring for ${esc(variant.title)}" loading="lazy" referrerpolicy="no-referrer"></a>`
      : "";
    return `<div class="wz-guide">
      <div class="hint">From the ${esc(c.title)} guide, for ${esc(variant ? variant.title : "your own ESP")}:</div>
      ${steps ? `<div class="wz-steps">${steps}</div>` : ""}
      ${wiring}
    </div>`;
  }

  _wzDeviceScreen() {
    const a = this._add;
    const m = this._wzModel();
    const cards =
      this._wzOption(
        "wz-device",
        'data-name=""',
        a.existing === null,
        this._wzTile(icon("plus")),
        "New device",
        "A new name and new keys. Flashed once over USB, then updated over the air.",
      ) +
      a.options.existing
        .map((d) => {
          const other = Boolean(d.model && d.model !== m.model);
          const hint = other
            ? this._text("reports {model}, not a {expected}", { model: d.model, expected: m.title })
            : d.model
              ? esc(d.model)
              : this._text("model not reported (firmware before 1.7.1)");
          return this._wzOption(
            "wz-device",
            `data-name="${esc(d.name)}"`,
            a.existing === d.name,
            other
              ? this._wzTile(deviceImage(d.model))
              : this._wzPhoto(m.model, m.content),
            esc(d.title),
            `${esc(d.name)} · ${hint}`,
            other,
          );
        })
        .join("");
    return `${this._wzHead(
      this._text("A new device, or one Home Assistant knows?"),
      this._text("A device that runs the firmware already but has no config in this Device Builder keeps its name and API key; the next update installs the new config over the air."),
    )}<div class="wz-grid">${cards}</div>`;
  }

  _wzChannel() {
    const a = this._add;
    return `<div class="wz-field"><span class="field">${this._text("Update channel")}</span>
      <div class="segs" role="group" aria-label="${this._text("Update channel")}">${[
        ["stable", "Stable"],
        ["main", "Main"],
      ]
        .map(
          ([v, t]) =>
            `<button class="seg${a.channel === v ? " on" : ""}" aria-pressed="${a.channel === v}" data-action="wz-set" data-field="channel" data-value="${v}">${this._text(t)}</button>`,
        )
        .join("")}</div>
      <span class="hint">${this._text("Stable gets releases, main every merge.")}</span></div>`;
  }

  _wzNameScreen() {
    const a = this._add;
    const d = this._wzExisting();
    if (d)
      return `${this._wzHead(
        esc(d.title),
        this._text("The device keeps its name, so Home Assistant keeps the device and its history."),
      )}
      <div class="wz-fields">
        <label class="field">${this._text("Name")}<input class="inp" type="text" value="${esc(d.name)}" readonly><span class="hint">${this._text("Fixed: the device's ESPHome name")}</span></label>
        <label class="field">${this._text("OTA password")}<input class="inp" type="password" data-wz="ota_password" value="${esc(
          a.otaPassword,
        )}" autocomplete="new-password"><span class="hint">${this._text("Home Assistant does not know it: the OTA password the device was built with, if it has one. Leave it empty if not.")}</span></label>
      </div>${this._wzChannel()}`;
    const { text, cls } = this._wzNameMessage();
    return `${this._wzHead(
      this._text("Name and channel"),
      this._text("The ESPHome name: the config file, the device's hostname and the names of its secrets come from it."),
    )}
      <div class="wz-fields">
        <label class="field">${this._text("Name")}<input class="inp${cls === "bad" ? " err" : ""}" type="text" data-wz="name" value="${esc(
          a.name,
        )}" autocomplete="off" spellcheck="false" maxlength="31"><span class="hint wz-msg ${cls}" data-wz-name-msg>${esc(
          text,
        )}</span></label>
      </div>${this._wzChannel()}`;
  }

  _wzProtectionScreen() {
    const a = this._add;
    const o = a.options;
    const d = this._wzExisting();
    const name = this._wzName();
    const secret = (what) => `<code>${esc(name.replace(/-/g, "_"))}_${what}</code>`;
    const rows = [];
    if (!d) rows.push(["API encryption", this._markup("A new key, stored in the Device Builder's secrets.yaml as {secret}.", { secret: secret("api_key") })]);
    else if (d.api_key)
      rows.push([
        "API encryption",
        this._markup("The key Home Assistant uses for the device, stored as {secret}, so Home Assistant keeps the device.", {
          secret: secret("api_key"),
        }),
      ]);
    else rows.push(["API encryption", this._text("None: Home Assistant has no key for this device.")]);
    if (!d)
      rows.push([
        "OTA updates",
        o.ota_encryption
          ? this._markup("Encrypted with the API key ({setting}).", { setting: "<code>ota: encryption:</code>" })
          : this._markup("With a password, stored as {secret}: the Device Builder runs ESPHome {version}, before 2026.9.0 brought OTA encryption.", {
              secret: secret("ota_password"),
              version: esc(o.esphome_version || "?"),
            }),
      ]);
    else if (a.otaPassword)
      rows.push([
        "OTA updates",
        this._markup("With your password, stored as {secret}. The first update installs with it; from the update after, they are encrypted with the API key.", {
          secret: secret("ota_password"),
        }),
      ]);
    else if (d.api_key)
      rows.push(["OTA updates", this._text("No password. From the update after the first one, they are encrypted with the API key.")]);
    else rows.push(["OTA updates", this._text("No password and no key: not protected.")]);
    const missing = o.missing_secrets || [];
    const reload = `<button class="btn text" data-action="wz-reload" ${a.loading ? "disabled" : ""}>${this._text("check again")}</button>`;
    rows.push([
      "Wi-Fi",
      missing.length
        ? `<span class="bad">${this._text("secrets.yaml has no {secrets}.", { secrets: missing.join(", ") })}</span> ${
            this._markup("Add {pronoun} in the Device Builder (Secrets), then {button}.", {
              pronoun: this._text(missing.length === 1 ? "it" : "them"),
              button: reload,
            })
          }`
        : this._markup("From the shared {ssid}, {password} and {fallback} secrets.", {
            ssid: "<code>wifi_ssid</code>",
            password: "<code>wifi_password</code>",
            fallback: "<code>wifi_ap_password</code>",
          }),
    ]);
    const file = `<code>${esc(name)}.yaml</code>`;
    const channel = this._text(CHANNEL_LABELS[a.channel] || a.channel);
    rows.push([
      "Config",
      a.variant === "custom"
        ? this._markup("{file}: a custom config for board {board}, RX {rx}, TX {tx}, channel {channel}. Never rewritten.", {
            file,
            channel,
            board: esc(a.custom.board),
            rx: esc(a.custom.rx_pin),
            tx: esc(a.custom.tx_pin),
          })
        : this._markup("{file} from {template}, channel {channel}. Every update rewrites it from the newest template, keeping name, secrets and channel.", {
            file,
            channel,
            template: `<code>${esc(this._wzTemplateFile())}</code>`,
          }),
    ]);
    return `${this._wzHead(
      this._text("What gets written"),
      this._text("Only secret names are read, never values; a secret that exists is never overwritten; the config is created, never replaced."),
    )}<dl class="wz-dl">${rows.map(([k, v]) => `<dt>${this._text(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
  }

  _wzCreateScreen() {
    const a = this._add;
    const name = this._wzName();
    const m = this._wzModel();
    return `${this._wzHead(
      this._text("Create the config"),
      `${esc(m.title)} · ${esc(this._wzEspTitle())} · ${esc(name)} · ${this._text(CHANNEL_LABELS[a.channel] || a.channel)}`,
    )}
      <p>${this._markup("Create {file} and its secrets in the ESPHome Device Builder now. {next}", {
        file: `<code>${esc(name)}.yaml</code>`,
        next: a.existing
          ? this._text("Then install it over the air, here or later with Update.")
          : this._text("Then it is compiled here, and you flash it once over USB from the Device Builder; after that, updates come over the air."),
      })}</p>${a.createError ? `<p class="bad">${this._text(a.createError)}</p>` : ""}`;
  }

  // the buttons under the steps after Create: no way back, the config exists
  _wzAfterNav() {
    const a = this._add;
    const leave = `<button class="btn" data-action="navigate" data-path="${esc(this._base)}/config" title="${this._text("The integration carries on: a new config is listed as Not flashed yet until its ESP connects")}">${this._text("Updates & config")}</button>`;
    let main = "";
    if (a.step === "build")
      main = a.buildError
        ? `<button class="btn primary" data-action="wz-compile" ${a.building ? "disabled" : ""}>${this._text("Compile again")}</button>`
        : `<button class="btn primary" data-action="wz-next" ${this._wzCanProceed("build") ? "" : "disabled"}>${this._text("Next")}</button>`;
    else if (a.step === "flash")
      main = `<button class="btn primary" data-action="wz-next">${this._text("It is flashed")}</button>`;
    else if (a.step === "install")
      main = `<button class="btn primary" data-action="wz-install" ${
        a.building || !this._wzTarget() ? "disabled" : ""
      }>${a.building ? `<span class="spinner light"></span> ${this._text("Installing…")}` : a.buildError ? this._text("Try again") : this._text("Install over the air")}</button>`;
    return `<div class="wz-nav">${leave}${main}</div>`;
  }

  // the running or last build of the created config: its steps, or what it waits for
  _wzBuildStatus(upload) {
    const a = this._add;
    const name = a.created.name;
    const d = this._wzTarget();
    if (!d)
      return `<p class="muted"><span class="spinner"></span> ${this._markup("Waiting for the Device Builder to list {file}…", {
        file: `<code>${esc(a.created.configuration)}</code>`,
      })}</p>`;
    if (!a.buildStarted) return "";
    const steps = d.build && (a.building || a.buildOk || a.buildError) ? this._stepsList(d.build) : "";
    const log = d.has_build_log
      ? `<button class="btn" data-action="log" data-name="${esc(name)}">${a.building ? this._text("Show the output") : this._text("Log")}</button>`
      : "";
    let line = "";
    if (a.building && !steps) line = `<p class="muted"><span class="spinner"></span> Starting the build…</p>`;
    else if (a.buildOk) line = `<p class="ok">${upload ? "Compiled and uploaded." : "Compiled."}</p>`;
    else if (a.buildError) line = `<p class="bad">${esc(a.buildError)}</p>`;
    // the newest lines, as the log shows them, right under the steps
    const tail = steps && d.build?.tail?.length ? `<pre class="wz-tail">${logLines(d.build.tail)}</pre>` : "";
    return `<div class="wz-build">${steps}${tail}${line}${log ? `<div class="wz-actions">${log}</div>` : ""}</div>`;
  }

  _wzBuildScreen() {
    const a = this._add;
    return `${this._wzHead(
      this._text("Compile {file}", { file: a.created.configuration }),
      this._text("The Device Builder builds the firmware once now, so a problem shows up before the flash. The first build of a new ESP takes a few minutes; the flash after it is quick, it reuses this build."),
    )}${this._wzBuildStatus(false)}`;
  }

  _wzFlashScreen() {
    const a = this._add;
    const c = a.created;
    const builderUrl = c.builder_url || this._data?.builder_url;
    const variant = this._wzVariant();
    const folder = (this._wzTemplateFile() || "").split("/")[1] || "";
    const wiring = folder
      ? `<a href="${DEVICES_URL}${esc(folder)}" target="_blank" rel="noreferrer">${this._text("wiring and flashing notes")}</a>`
      : this._text("wiring and flashing notes");
    const how =
      variant?.variant === "original"
        ? this._markup("The original ESP is flashed with a USB-serial adapter wired to the module; the {link} show where.", { link: wiring })
        : this._markup("Connect the ESP to this computer with a USB data cable; the {link} have the details.", { link: wiring });
    return `${this._wzHead(
      this._text("Flash it over USB"),
      this._text("A new ESP gets its first firmware over USB; every update after that comes over the air. The ESPHome Device Builder flashes it from the browser: Chrome or Edge, with Home Assistant opened over HTTPS or on this computer."),
    )}
      <ol class="wz-howto">
        <li>${how}</li>
        <li>${this._markup("Open the Device Builder, find {file}, choose {install}, then {plugIn}, and pick the serial port. The compile from the step before makes this quick.", {
          file: `<code>${esc(c.configuration)}</code>`,
          install: "<b>Install</b>",
          plugIn: "<b>Plug into this computer</b>",
        })}</li>
        <li>${this._text("When it is done, put the ESP back in the purifier and power it on. It joins your Wi-Fi.")}</li>
      </ol>
      <div class="wz-actions">${
        builderUrl
          ? `<a class="btn primary" href="${esc(builderUrl)}" target="_blank" rel="noreferrer">${this._text("Open Device Builder")}</a>`
          : ""
      }</div>
      <p class="muted"><span class="spinner"></span> ${this._markup("Looking for {host}: this page goes on by itself once the device is there.", { host: `<code>${esc(c.name)}.local</code>` })}</p>`;
  }

  _wzConnectScreen() {
    const c = this._add.created;
    return `${this._wzHead(
      this._text("Waiting for {name}", { name: c.name }),
      this._text("The integration looks for the device every 30 seconds and adds it to Home Assistant's ESPHome integration with its key: there is no discovered device to confirm."),
    )}
      <p class="muted"><span class="spinner"></span> ${this._markup("Looking for {host}…", { host: `<code>${esc(c.name)}.local</code>` })}</p>
      <ul class="wz-howto">
        <li>${this._text("Not there after a minute or two? It must be powered and on the same network as Home Assistant.")}</li>
        <li>${this._markup("When it cannot join the Wi-Fi of the {ssid} secret, it opens a hotspot of its own (password: the {password} secret) to set the Wi-Fi.", {
          ssid: "<code>wifi_ssid</code>",
          password: "<code>wifi_ap_password</code>",
        })}</li>
        <li>${this._markup("Its log in the Device Builder ({logs}, over USB) shows what it does.", { logs: "<b>Logs</b>" })}</li>
      </ul>
      <p class="hint">${this._markup("You can leave this page: until it connects it is listed as {status} on Updates & config, and it is added as soon as it is there.", {
        status: `<i>${this._text("Not flashed yet")}</i>`,
      })}</p>`;
  }

  _wzInstallScreen() {
    const a = this._add;
    const c = a.created;
    const d = this._wzExisting();
    const title = d?.title || c.name;
    let first = "";
    if (a.otaPassword) first = this._t("This upload uses the OTA password you entered. Right after it, the config switches to OTA encrypted with the API key, for the updates after.");
    else if (d?.api_key) first = this._t("This upload goes without an OTA password. Right after it, the config switches to OTA encrypted with the API key, for the updates after.");
    return `${this._wzHead(
      this._text("Install on {device}", { device: title }),
      `${this._markup("Compiles {file} in the Device Builder and uploads it over the air, as Update does.", {
        file: `<code>${esc(c.configuration)}</code>`,
      })}${c.custom ? "" : ` ${this._text("The template config is refreshed from the newest template first.")}`}`,
    )}${first ? `<p>${esc(first)}</p>` : ""}${
      !a.buildStarted && this._wzTarget()
        ? `<p class="hint wz-pad">${this._text("The device restarts at the end; it is back after a few seconds. You can also leave this and install it later with Update.")}</p>`
        : ""
    }${this._wzBuildStatus(true)}`;
  }

  _wzDone() {
    const c = this._add.created;
    const path = this._devicePath(c.name);
    const text = c.existing
      ? `<p>${esc(c.name)} runs <code>${esc(c.configuration)}</code> now. Updates come over the air from here on: in Home Assistant's Updates and on Updates &amp; config.</p>`
      : `<p>${esc(c.name)} is on the network and in Home Assistant, with <code>${esc(
          c.configuration,
        )}</code>. Updates come over the air from here on.</p>`;
    const m = this._wzModel();
    return `<div class="card empty wz-done"><div class="wz-done-photo">${this._wzPhoto(
      m?.model,
      m?.content,
      "xl",
    )}<span class="wz-done-check">${icon("check")}</span></div>
      <h2>${this._text(c.existing ? "{name} installed" : "{name} is online", { name: c.name })}</h2>${text}
      <div class="wz-nav center">
        <button class="btn primary" data-action="navigate" data-path="${esc(path)}">${this._text("Open the device")}</button>
        <button class="btn" data-action="navigate" data-path="${esc(this._base)}/config">${this._text("Updates & config")}</button>
        <button class="btn" data-action="wz-restart">${this._text("Add another device")}</button>
      </div></div>`;
  }

  // --- overview: every device as a card, for using them --------------------------

  _overview() {
    const devices = this._data?.devices || [];
    const pending = this._data?.pending || [];
    // loading, errors and no devices at all: as on the config tab
    if (this._error || !this._data || (!devices.length && !pending.length)) return this._body();
    // air purifiers and humidifiers each under a heading of their own
    const kinds = byKind(devices, (d) => d.model);
    const cards = kinds
      .map(
        ([heading, list]) =>
          `${kinds.length > 1 ? `<h3 class="ov-kind">${esc(heading)}</h3>` : ""}<div class="overview">${list
            .map((d) => this._deviceCard(d))
            .join("")}</div>`,
      )
      .join("");
    const waiting = pending.length
      ? `<div class="muted overview-note">${this._text(pending.length === 1 ? "{count} device not flashed yet: see" : "{count} devices not flashed yet: see", { count: pending.length })} <a href="${esc(
          this._base,
        )}/config" data-action="navigate" data-path="${esc(this._base)}/config">${this._text("Updates & config")}</a></div>`
      : "";
    return `${this._overviewSummary(devices)}${cards}${waiting}`;
  }

  // "2 running · 4 off · 1 offline", and the device with the worst air
  _overviewSummary(devices) {
    let running = 0;
    let off = 0;
    let offline = 0;
    let worst = null;
    const tanks = [];
    for (const d of devices) {
      const fan = this._dfan(d);
      if (!fan) continue;
      if (this._isOffline(d, fan)) {
        offline++;
        continue;
      }
      if (fan.state === "on") running++;
      else off++;
      const water = this._water(d);
      if (water)
        tanks.push(
          `<span><span class="low-water">${water}</span>: <a href="${esc(this._devicePath(d.name))}" data-action="navigate" data-path="${esc(
            this._devicePath(d.name),
          )}">${esc(d.title)}</a></span>`,
        );
      const pm = this._dstate(d, "sensor.pm25");
      const value = this._usable(pm) ? parseFloat(pm.state) : NaN;
      if (Number.isFinite(value) && (!worst || value > worst.value)) worst = { d, value, unit: pm.attributes.unit_of_measurement };
    }
    if (!running && !off && !offline) return "";
    const counts = [
      `<b>${this._text("{count} running", { count: running })}</b>`,
      this._t("{count} off", { count: off }),
      offline ? `<span class="bad">${this._text("{count} offline", { count: offline })}</span>` : "",
    ].filter(Boolean);
    // only worth a mention when the air is not good (above the WHO day limit)
    const air =
      worst && worst.value > 15
        ? `<span>${this._text("Worst air:")} <a href="${esc(this._devicePath(worst.d.name))}" data-action="navigate" data-path="${esc(
            this._devicePath(worst.d.name),
          )}">${esc(worst.d.title)}</a> · PM2.5 ${esc(this._formatNumber(Math.round(worst.value)))}${
            worst.unit ? ` ${esc(worst.unit)}` : ""
          }</span>`
        : "";
    return `<div class="ov-summary">${`<span>${counts.join(" · ")}</span>`}${tanks.join("")}${air}</div>`;
  }

  _isOffline(d, fan) {
    return d.online === false || (fan && !this._usable(fan) && fan.state !== "off");
  }






  // a device's state for a controls key, from the subscription's mapping
  _dstate(d, key) {
    const entityId = d.controls?.[key];
    return entityId ? this._hass?.states?.[entityId] || null : null;
  }

  // "Tank out", "Tank empty" or "": empty also after the unit has switched
  // itself off for it, which the humidifier entity remembers
  _water(d) {
    if (!d) return "";
    if (this._dstate(d, "binary_sensor.tank_removed")?.state === "on") return "Tank out";
    const remembered = d.humidifier && this._hass?.states?.[d.humidifier]?.attributes?.out_of_water === true;
    return remembered || this._dstate(d, "binary_sensor.water_tank_empty")?.state === "on" ? "Tank empty" : "";
  }

  // its fan: a purifier's, or a humidifier's (power, mode and mist level)
  _dfan(d) {
    return this._dstate(d, "fan.fan") || this._dstate(d, "fan.humidifier");
  }

  _mcuIssue(d) {
    if (!d) return "";
    if (d.controls?.["binary_sensor.mcu_connection"] &&
        this._dstate(d, "binary_sensor.mcu_connection")?.state !== "on")
      return this._t("MCU disconnected");
    if (this._dstate(d, "binary_sensor.mcu_fault")?.state === "on") return this._t("MCU fault");
    return "";
  }

  _deviceCard(d) {
    const fan = this._dfan(d);
    const on = fan?.state === "on";
    const a = fan?.attributes || {};
    const step = Number(a.percentage_step) || 25;
    const count = Math.max(1, Math.round(100 / step));
    const level = on ? Math.round((Number(a.percentage) || 0) / step) : 0;
    const offline = this._isOffline(d, fan);
    // speed buttons and the mode dropdown; picking either turns it on too
    const issue = this._mcuIssue(d);
    const dis = offline || issue ? "disabled" : "";
    const presets = a.preset_modes || [];
    const current = on && presets.includes(a.preset_mode) ? a.preset_mode : "";
    const modeSelect =
      fan && presets.length
        ? `<select class="mode-select" data-action="none" data-preset="${esc(fan.entity_id)}" aria-label="${this._text("Mode of {device}", { device: d.title })}" ${dis}>${
            current ? "" : `<option value="" selected disabled>${this._text(on ? "Mode" : "Off")}</option>`
          }${presets
            .map((m) => `<option value="${esc(m)}"${m === current ? " selected" : ""}>${this._text(m)}</option>`)
            .join("")}</select>`
        : "";
    const speedButtons = fan
      ? Array.from({ length: count }, (_, i) => i + 1)
          .map(
            (n) =>
              `<button class="seg sm${n === level ? " on" : ""}" aria-label="Speed ${n}" ${dis} ${this._svc(
                "fan",
                "set_percentage",
                fan.entity_id,
                { percentage: Math.min(100, Math.floor(n * step)) },
              )}>${d.model === "ELEVA300X" && n === count ? "Turbo" : n}</button>`,
          )
          .join("")
      : "";
    const controls =
      fan && (modeSelect || speedButtons)
        ? `<div class="dc-controls">${speedButtons ? `<div class="segs" role="group" aria-label="Speed">${speedButtons}</div>` : ""}${modeSelect}</div>`
        : "";
    const timerLeft =
      timerLeftMinutes(this._dstate(d, "text_sensor.timer_duration_remaining"));
    // the AQI dot: from the 1-4 level, else from the Eleva's index
    const levelSt = this._dstate(d, "sensor.aqi");
    const indexSt = this._dstate(d, "sensor.aqi_index");
    const dotLevel = this._usable(levelSt)
      ? aqiLevel(levelSt.state)
      : this._usable(indexSt)
        ? aqiIndexLevel(indexSt.state)
        : null;
    const stat = (key, label, dot) => {
      const st = this._dstate(d, key);
      if (!st) return "";
      const ok = this._usable(st) && !offline;
      const value = ok ? this._formatNumber(Math.round(parseFloat(st.state))) : "—";
      const unit = ok ? st.attributes.unit_of_measurement || "" : "";
      // the unit goes with the label, so the number always fits the tile
      return `<div class="dc-stat"><div class="dc-val">${esc(value)}${
        dot && ok ? `<span class="aqi-dot q${dot}" title="${esc(AQI_WORDS[dot])}"></span>` : ""
      }</div><div class="dc-label">${esc(label)}${unit ? ` ${esc(unit)}` : ""}</div></div>`;
    };
    const aqiKey = levelSt || d.controls?.["sensor.aqi"] ? "sensor.aqi" : "sensor.aqi_index";
    const stats = [
      stat("sensor.pm25", "PM2.5"),
      stat(aqiKey, "AQI", dotLevel),
      stat("sensor.current_cadr", "CADR"),
      stat("sensor.humidity", "Humidity"),
      stat("number.humidity_target", "Target"),
    ].join("");
    const power = fan
      ? `<button class="power small${on ? " on" : ""}" aria-label="${this._text(on ? "Turn {device} off" : "Turn {device} on", { device: d.title })}" title="${
          this._text(on ? "Turn off" : "Turn on")
        }" ${dis} ${this._svc("fan", on ? "turn_off" : "turn_on", fan.entity_id)}>${icon("power")}</button>`
      : "";
    // under the name: model and filter; a line below: timer, update, offline and group
    const filter =
      d.filter_life != null && !offline
        ? (() => {
            const value = Math.max(0, Math.min(100, d.filter_life));
            const lvl = value < 10 ? "bad" : value < 25 ? "low" : "good";
            return `<span class="dc-filter ${lvl}" title="Filter ${Math.round(value)} % left">${icon(
              "filter",
            )}<span class="bar"><span style="width:${value}%"></span></span>${Math.round(value)} %</span>`;
          })()
        : "";
    const water = offline ? "" : this._water(d);
    const flags = [
      issue ? `<span class="chip warning">${esc(issue)}</span>` : "",
      water ? `<span class="chip warning">${water}</span>` : "",
      timerLeft > 0 && on && !offline ? `<span class="chip info">Off in ${esc(formatMinutes(timerLeft))}</span>` : "",
      d.update_available && !offline
        ? `<button class="chip warning chip-btn" data-action="navigate" data-path="${esc(this._base)}/config" title="Open Updates &amp; config">Update</button>`
        : "",
      offline ? `<span class="chip bad-chip"><span class="dot-i"></span>Offline</span>` : "",
    ].join("");
    const groupChip = this._groupChip(d);
    const path = this._devicePath(d.name);
    return `<div class="dcard${on && !offline ? " on" : ""}${offline ? " offline" : ""}" role="link" tabindex="0" data-action="navigate" data-path="${esc(
      path,
    )}" aria-label="${esc(d.title)}: open its page">
      <div class="dc-top">
        ${deviceTile(d.model, d.photo_url)}
        <div class="dc-name">
          <div class="name">${esc(d.title)}</div>
          <div class="dc-sub"><span>${esc(d.model || "Levoit")}</span>${filter ? `<span aria-hidden="true">·</span>${filter}` : ""}</div>${
            flags || groupChip ? `<div class="dc-flags">${flags}${groupChip}</div>` : ""
          }
        </div>
        ${power}
      </div>
      ${stats ? `<div class="dc-stats">${stats}</div>` : ""}
      ${controls}
    </div>`;
  }

  // --- purifier groups ------------------------------------------------------------
  // Routes: /groups the list, /groups/<id> the editor, /groups/new (or
  // /groups/new/<area_id> from a room suggestion) a new group.

  async _subscribeGroups() {
    this._groupsSubscribing = true;
    try {
      this._groupsUnsub = this._hass.connection.subscribeMessage(
        (data) => {
          this._groups = data;
          this._groupsError = null;
          if (this._view === "group") this._schedulePreview(1000);
          // the Devices cards and device pages show a group's status: render
          // them when that changed, not on every reading
          const sig = JSON.stringify(
            this._listedGroups().map((g) => [
              g.id,
              g.name,
              g.enabled,
              g.mode,
              g.state?.status,
              g.state?.level,
              g.state?.reason,
              g.humidifiers,
              g.humidity_control?.sensors,
              g.humidity_control?.target,
              g.humidity_control?.combine,
              this._view === "groupdetail" && g.id === this._detailId && g.humidity_control?.sensors?.length > 1
                ? g.state?.humidity?.[0]?.value : null,
              (g.state?.members || []).map((m) => [m.entity_id, m.in_control, m.paused_until]),
            ]),
          );
          const changed = sig !== this._groupsSig;
          this._groupsSig = sig;
          if (this._view === "groups" || this._view === "group" || changed) this._render();
        },
        { type: "levoit_esphome/groups/subscribe" },
      );
      await this._groupsUnsub;
    } catch (err) {
      this._groupsUnsub = null;
      this._groupsError = err?.message || String(err);
      this._render();
    } finally {
      this._groupsSubscribing = false;
    }
  }

  _groupsPath(rest = "", automation = this._automation) {
    return `${this._base}/${automation ? "automations" : "groups"}${rest ? `/${rest}` : ""}`;
  }

  _listedGroups() {
    return (this._automation ? this._groups?.automations : this._groups?.groups) || [];
  }

  _groupPurifiers() {
    const purifiers = this._groups?.purifiers || [];
    if (!this._automation) return purifiers;
    const humidifiers = new Set((this._groups?.humidifiers || []).map((device) => device.entity_id));
    return purifiers.filter((p) => !humidifiers.has(p.entity_id))
      .map((p) => ({ ...p, group_id: p.automation_group_id }));
  }

  _validGroupMembers(purifiers, humidifiers) {
    return this._automation ? purifiers + humidifiers > 0 : purifiers >= 2;
  }

  _purifier(entityId) {
    return this._groupPurifiers().find((p) => p.entity_id === entityId) || null;
  }

  _groupHumidifiers(group) {
    const known = this._groups?.humidifiers || [];
    return (group.humidifiers || []).map((id) =>
      known.find((device) => device.entity_id === id) || { entity_id: id, title: id },
    );
  }

  _humidityEntities(group) {
    return [...(group.humidity_control?.sensors || []), ...this._groupHumidifiers(group)
      .flatMap(({ entity_id, humidity, required_on = [], required_off = [] }) =>
        [entity_id, humidity, ...required_on, ...required_off])].filter(Boolean);
  }

  _humidityValue(entityId) {
    const state = this._hass?.states?.[entityId]?.state;
    const value = state?.trim() ? Number(state) : NaN;
    return Number.isFinite(value) && value >= 0 && value <= 100 ? `${this._formatNumber(value)} %` : "—";
  }

  _groupHumidityTarget(group) {
    return `${this._formatNumber(group.humidity_control?.target ?? HUMIDITY_CONTROL_DEFAULTS.target)} %`;
  }

  _areaName(areaId) {
    return (areaId && this._hass?.areas?.[areaId]?.name) || "";
  }

  _offline(entityId) {
    const st = this._hass?.states?.[entityId];
    return !st || st.state === "unavailable" || st.state === "unknown";
  }

  // speed n of a purifier as its panel names it: the top speed of the Eleva
  // (its level 4) and of the Everest Air (its Turbo preset, 3 speeds + Turbo) is Turbo
  _speedLabel(p, n) {
    const turbo = p?.model === "ELEVA300X" || p?.model === "EVERESTAIR";
    return turbo && n === 4 && (p.speeds || 4) === 4 ? this._t("Turbo") : String(n);
  }

  // a member's step as the group editor names it: Off, Sleep or its speed
  _stepLabel(p, step) {
    if (step === "off") return this._t("Off");
    if (step === "sleep") return this._t("Sleep");
    return step == null ? "—" : this._speedLabel(p, step);
  }

  // what a member does right now: Off, Manual · 3, Auto, Offline
  _memberState(entityId, member) {
    if (this._offline(entityId)) return this._t("Offline");
    if (member?.paused_until) return this._t("Changed by hand · until {time}", { time: this._time(member.paused_until) });
    const st = this._hass.states[entityId];
    if (st.state !== "on") return this._t("Off");
    const preset = st.attributes.preset_mode;
    if ((st.attributes.preset_modes || []).length && preset && preset !== "Manual") return preset;
    const step = Number(st.attributes.percentage_step) || 25;
    const n = Math.round((Number(st.attributes.percentage) || 0) / step);
    return this._t("Manual · {speed}", { speed: this._speedLabel(this._purifier(entityId), n) });
  }

  _levelBars(level, max) {
    const bars = Array.from({ length: max }, (_, i) => `<i${i < level ? ' class="f"' : ""}></i>`).join("");
    return `<span class="lvl" role="img" aria-label="${
      level ? this._t("Level {level} of {max}", { level, max }) : this._t("Not controlling")
    }">${bars}</span>`;
  }

  // what the backend takes: the config without its state; sensors picked from
  // the members are picked again there, so only the user's own are sent
  _groupPayload(g) {
    const { state, entities, ...rest } = g;
    return { ...rest, sensors: (rest.sensors || []).filter((s) => s.source === "manual") };
  }

  // change a group's settings: one field, or several as an object
  async _setGroup(id, field, value) {
    const g = this._listedGroups().find((x) => x.id === id);
    if (!g) return;
    const changes = typeof field === "object" ? field : { [field]: value };
    try {
      await this._hass.callWS({
        type: "levoit_esphome/groups/save",
        group: { ...this._groupPayload(g), ...changes },
      });
    } catch (err) {
      this._toast(`${g.name}: ${err.message || err}`);
    }
  }

  async _dismissArea(areaId) {
    try {
      await this._hass.callWS({ type: "levoit_esphome/groups/dismiss", area_id: areaId });
    } catch (err) {
      this._toast(`${err.message || err}`);
    }
  }

  _groupsView() {
    if (this._groupsError)
      return `<div class="card empty"><p class="bad">${esc(this._groupsError)}</p>
        <button class="btn" data-action="groups-retry">${this._text("Try again")}</button></div>`;
    if (!this._groups) return `<div class="card empty"><span class="spinner"></span> ${this._text("Loading…")}</div>`;
    const groups = this._listedGroups();
    const purifiers = this._groupPurifiers();
    const canCreate = this._validGroupMembers(purifiers.length, this._groups.humidifiers?.length || 0);
    const intro = this._automation
      ? "Group devices to view their air quality and humidity together."
      : "A group watches shared air sensors and sets the speed of all its purifiers together. Each purifier can be in one group.";
    const head = `<div class="page-head">
        <span class="muted grp-intro">${this._text(intro)}</span>
        <span class="spacer"></span>
        <button class="btn primary" data-action="navigate" data-path="${esc(this._groupsPath("new"))}" ${
          canCreate ? "" : "disabled"
        }>${icon("plus")}${this._text("New group")}</button>
      </div>`;
    const body = groups.length
      ? `<div class="groups">${groups.map((g) => this._groupCard(g)).join("")}</div>`
      : `<div class="card empty">
          <div class="big-icon">${icon("purifier")}</div>
          <p>${this._text(this._automation ? "No automations yet." : "No purifier groups yet.")}</p>
          <p class="muted">${
            this._automation
              ? this._t(canCreate ? "Add a purifier or humidifier to get started." : "No supported devices found.")
              : this._t(canCreate
                  ? "Put purifiers that share a room in a group: the worst air sensor sets the speed of all of them."
                  : "A group needs at least 2 purifiers with this integration.")
          }</p>
        </div>`;
    return `${head}${body}${this._automation ? "" : this._suggestions()}`;
  }

  // the group the purifier with this fan entity is in
  _groupOf(fanEntity) {
    const p = fanEntity ? this._purifier(fanEntity) : null;
    return p?.group_id ? (this._groups?.groups || []).find((g) => g.id === p.group_id) || null : null;
  }

  _groupPill(g) {
    const st = g.state || {};
    const level = st.level || 0;
    const [kind, text] = !g.enabled
      ? ["paused", this._t("Paused")]
      : g.mode === "manual"
        ? ["act", this._t("Manual · level {level} of 4", { level })]
        : level > 0
          ? ["act", this._t("Auto · level {level} of 4", { level })]
          : st.status === "no_sensors"
            ? ["warn", this._t("No sensor values")]
            : ["watch", this._t("Auto · watching")];
    return `<span class="pill ${kind}"><i></i>${esc(text)}</span>`;
  }

  _groupReason(g) {
    const st = g.state || {};
    if (!g.enabled) return "Group is off · its purifiers are off";
    if (g.mode === "manual") return "All purifiers follow the speed you set";
    if ((st.level || 0) > 0) return st.reason || "";
    if (st.status === "no_sensors")
      return g.sensors.length ? this._t("None of its sensors has a value right now") : this._t("No air sensors: add one in the editor");
    return this._t("Waiting for sensor values · purifiers run on their own");
  }

  // Devices card: the group the purifier is in, tinted while the group runs it
  _groupChip(d) {
    const g = this._groupOf(d.controls?.["fan.fan"]);
    if (!g) return "";
    const active = g.enabled && (g.state?.level || 0) > 0;
    const path = this._groupsPath(encodeURIComponent(g.id));
    return `<button class="chip group-chip${active ? " act" : ""}" data-action="navigate" data-path="${esc(
      path,
    )}" title="${esc(this._t("Purifier group {name}{status}", { name: g.name, status: active ? this._t(": in control") : "" }))}">${icon("group")}${esc(g.name)}</button>`;
  }

  // device page: which group runs this purifier, and what a change here does
  _groupBanner() {
    const fan = this._page?.controls?.["fan.fan"];
    const g = this._groupOf(fan);
    if (!g) return "";
    const member = (g.state?.members || []).find((m) => m.entity_id === fan);
    const note = !g.enabled
      ? ""
      : member?.paused_until
        ? this._t("Changed by hand: the group leaves this purifier alone until {time}.", { time: this._time(member.paused_until) })
        : g.respect_manual
          ? this._t("Changing mode or speed here pauses the group for this purifier for {minutes} minutes.", { minutes: g.manual_pause_min })
          : this._t("The group sets mode and speed again after a change here.");
    const path = this._groupsPath(encodeURIComponent(g.id));
    return `<div class="card group-banner">
      <span class="gb-icon">${icon("group")}</span>
      <div class="gb-text">
        <div class="gb-title"><span>${this._text("In the group")} <b>${esc(g.name)}</b></span>${this._groupPill(g)}</div>
        <div class="gb-reason">${esc(this._groupReason(g))}</div>
        ${note ? `<div class="hint">${esc(note)}</div>` : ""}
      </div>
      <button class="btn" data-action="navigate" data-path="${esc(path)}">${this._text("Open group")}</button>
    </div>`;
  }

  _groupCard(g) {
    const st = g.state || {};
    const humidityOnly = this._automation && !g.members.length;
    const on = g.enabled;
    const manual = g.mode === "manual";
    const level = st.level || 0;
    const active = on && level > 0;
    const max = GROUP_LEVELS.length;
    const id = esc(g.id);
    const dis = on ? "" : "disabled";
    const seg = (field, value, label, current) =>
      `<button class="seg sm${current ? " on" : ""}" aria-pressed="${current}" ${dis} data-action="group-set" data-id="${id}" data-field="${field}" data-value="${value}">${esc(
        label,
      )}</button>`;
    const modes = [
      ["auto", this._t("Auto")],
      ["manual", this._t("Manual")],
    ]
      .map(([k, l]) => seg("mode", k, l, g.mode === k))
      .join("");
    const speeds = manual
      ? `<div class="segs" role="group" aria-label="${this._text("Speed for {name}", { name: g.name })}">${Array.from({ length: max }, (_, i) =>
          seg("manual_level", i + 1, String(i + 1), g.manual_level === i + 1),
        ).join("")}</div>`
      : `<span class="hint">${this._text("Speed follows the sensors")}</span>`;
    const members = (st.members || g.members.map((m) => ({ entity_id: m })))
      .map((m) => {
        const p = this._purifier(m.entity_id);
        return `<div class="gc-member"><span class="gc-mname">${esc(p?.title || m.entity_id)}</span><span class="${
          m.in_control && on ? "accent" : "muted"
        }">${esc(this._memberState(m.entity_id, m))}</span></div>`;
      })
      .join("");
    const counts = {};
    for (const s of g.sensors) counts[s.type] = (counts[s.type] || 0) + 1;
    const chips = SENSOR_TYPES.filter((t) => counts[t])
      .map((t) => `<span class="chip">${this._text(SENSOR_TYPE_INFO[t].label)} ×${counts[t]}</span>`)
      .join("");
    const targets = this._groupHumidifiers(g)
      .map((device) => `<span class="chip">${this._text("{device} · target humidity {value}", {
        device: device.title, value: this._groupHumidityTarget(g),
      })}</span>`).join("");
    const path = this._groupsPath(encodeURIComponent(g.id));
    const area = this._areaName(g.area_id);
    const count = humidityOnly ? g.humidifiers.length : g.members.length;
    const memberLabel = humidityOnly
      ? this._t(count === 1 ? "{count} humidifier" : "{count} humidifiers", { count })
      : this._t(count === 1 ? "{count} purifier" : "{count} purifiers", { count });
    return `<div class="card gcard">
      <div class="gc-head">
        <div class="gc-title">
          <a class="gc-name" href="${esc(path)}" data-action="navigate" data-path="${esc(path)}">${esc(g.name)}</a>
          <div class="hint">${esc(memberLabel)}${area ? ` · ${esc(area)}` : ""}</div>
        </div>
        ${humidityOnly ? "" : `<button class="switch${on ? " on" : ""}" role="switch" aria-checked="${on}" aria-label="${this._text("Group control for {name}", { name: g.name })}" data-action="group-set" data-id="${id}" data-field="enabled" data-value="${!on}"><span></span></button>`}
      </div>
      ${humidityOnly ? "" : `<div class="gc-status">
        <div>${this._groupPill(g)}<div class="gc-reason">${esc(this._groupReason(g))}</div></div>
        ${this._levelBars(active ? level : 0, max)}
      </div>
      <div class="gc-mode"><div class="segs" role="group" aria-label="${this._text("Mode for {name}", { name: g.name })}">${modes}</div>${speeds}</div>
      <div class="gc-members">${members}</div>`}
      <div class="gc-foot">${humidityOnly ? "" : chips}${targets}<button class="btn text" data-action="navigate" data-path="${esc(
        this._groupsPath(`${encodeURIComponent(g.id)}/edit`),
      )}">${this._text("Edit")}</button></div>
    </div>`;
  }

  // rooms with 2 or more purifiers in no group
  _suggestions() {
    const dismissed = new Set(this._groups.dismissed_areas || []);
    const byArea = {};
    for (const p of this._groups.purifiers)
      if (p.area_id && !p.group_id && !dismissed.has(p.area_id)) (byArea[p.area_id] ||= []).push(p);
    const cards = Object.entries(byArea)
      .filter(([, list]) => list.length >= 2)
      .map(
        ([area, list]) => `<div class="sug">
          ${icon("home")}
          <div class="sug-text">
            <div class="sug-name">${esc(this._areaName(area) || area)}</div>
            <div class="hint">${esc(
              list.map((p) => p.title + (this._offline(p.entity_id) ? this._t(" (offline)") : "")).join(", "),
            )}</div>
          </div>
          <button class="btn text" data-action="sug-dismiss" data-area="${esc(area)}">${this._text("Dismiss")}</button>
          <button class="btn" data-action="navigate" data-path="${esc(
            this._groupsPath(`new/${encodeURIComponent(area)}`),
          )}">${this._text("Create group")}</button>
        </div>`,
      )
      .join("");
    if (!cards) return "";
    return `<div class="sug-wrap">
      <h2>${this._text("Suggested from your rooms")}</h2>
      <div class="hint">${this._text("Rooms in Home Assistant with 2 or more purifiers that aren't in a group yet.")}</div>
      ${cards}
    </div>`;
  }

  // --- group page ------------------------------------------------------------------

  _detailGroup() {
    return this._listedGroups().find((g) => g.id === this._detailId) || null;
  }

  // a sensor's name: the purifier it belongs to, else its own
  _sensorOwner(entityId) {
    const owner = (this._groups?.purifiers || []).find((p) => p.sensors.some((s) => s.entity_id === entityId));
    return owner ? owner.title : this._hass?.states?.[entityId]?.attributes?.friendly_name || entityId;
  }

  _groupDetail() {
    if (this._groupsError)
      return `<div class="card empty"><p class="bad">${esc(this._groupsError)}</p>
        <button class="btn" data-action="groups-retry">${this._text("Try again")}</button></div>`;
    if (!this._groups) return `<div class="card empty"><span class="spinner"></span> ${this._text("Loading…")}</div>`;
    const g = this._detailGroup();
    if (!g)
      return `<div class="card empty"><p>${this._text("This group no longer exists.")}</p>
        <button class="btn" data-action="navigate" data-path="${esc(this._groupsPath())}">${this._text("All groups")}</button></div>`;
    if (!this._history && !this._historyLoading && !this._historyError && this._historySeries().length)
      Promise.resolve().then(() => this._loadHistory());
    const st = g.state || {};
    const on = g.enabled;
    const manual = g.mode === "manual";
    const level = st.level || 0;
    const id = esc(g.id);
    const dis = on ? "" : "disabled";

    // power, mode and level
    const modes = [
      ["auto", this._t("Auto")],
      ["manual", this._t("Manual")],
    ]
      .map(
        ([k, l]) =>
          `<button class="seg${on && g.mode === k ? " on" : ""}" aria-pressed="${on && g.mode === k}" ${dis} data-action="group-set" data-id="${id}" data-field="mode" data-value="${k}">${l}</button>`,
      )
      .join("");
    const levels = GROUP_LEVELS.map((n) => {
      const current = on && (manual ? g.manual_level === n : level === n);
      return `<button class="seg${current ? " on" : ""}" aria-pressed="${current}" ${dis} aria-label="${this._text("Level {level}", { level: n })}" title="${this._text("Run every purifier at level {level} (Manual)", { level: n })}" data-action="group-level" data-id="${id}" data-value="${n}">${n}</button>`;
    }).join("");
    const title = !on
      ? this._t("Off")
      : manual
        ? this._t("Manual · Level {level}", { level: g.manual_level })
        : level
          ? this._t("Auto · Level {level}", { level })
          : this._t("Auto · not controlling");
    const sub = !on
      ? "Group is off · its purifiers are off"
      : manual
        ? this._t("All purifiers follow this level")
        : level
          ? `${this._t(AQI_WORDS[level])} · ${st.reason || ""}`
          : this._groupReason(g);

    // tiles: the combined value of each sensor type, and the total CADR
    const humidityOnly = this._automation && !g.members.length;
    const values = humidityOnly ? {} : st.values || {};
    const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);
    const tiles = SENSOR_TYPES.filter((t) => values[t]).map((t) => {
      const v = values[t];
      const n = v.sensors.length;
      return {
        label: SENSOR_TYPE_INFO[t].label,
        value: t === "aqi" ? this._formatNumber(Math.round(v.value * 10) / 10) : this._formatNumber(Math.round(v.value)),
        unit: t === "aqi" ? this._t(AQI_WORDS[v.level]) : "µg/m³",
        note: n > 1 ? this._t("{method} of {count}", { method: cap(this._t(COMBINE_WORDS[v.how] || "highest")), count: n }) : this._sensorOwner(v.sensors[0]),
        dot: `q${v.level}`,
      };
    });
    if (!humidityOnly && st.cadr?.sensors?.length)
      tiles.push({
        label: this._t("CADR now"),
        value: st.cadr.value == null ? "—" : this._formatNumber(Math.round(st.cadr.value)),
        unit: "m³/h",
        note: this._t("Total of {count}", { count: st.cadr.sensors.length }),
        dot: "cadr",
      });
    const humidifiers = this._groupHumidifiers(g);
    const sources = g.humidity_control?.sensors || [];
    if (humidifiers.length && sources.length) {
      const sensor = sources[0];
      const aggregate = st.humidity?.[0]?.value;
      tiles.push({
        label: this._t("Reference humidity"),
        value: sources.length === 1 ? this._humidityValue(sensor)
          : aggregate == null ? "—" : `${this._formatNumber(aggregate)} %`,
        note: sources.length === 1 ? this._hass?.states?.[sensor]?.attributes?.friendly_name || sensor
          : this._t("{method} of {count}", { method: this._t(COMBINE_WORDS[g.humidity_control.combine]), count: sources.length }),
      });
    }
    for (const device of humidifiers) {
      tiles.push({
        label: this._t("Target humidity"),
        value: this._groupHumidityTarget(g),
        note: `${device.title} · ${this._t("Current humidity: {value}", { value: this._humidityValue(device.humidity) })}`,
      });
    }
    const tileHtml = tiles.length
      ? `<div class="gd-tiles">${tiles
          .map(
            (t) => `<div class="gd-tile"><div class="gd-tl">${esc(t.label)}</div>
              <div class="gd-tv"><b>${esc(t.value)}</b><span>${esc(t.unit || "")}</span></div>
              <div class="gd-tn" title="${esc(t.note)}">${t.dot ? `<i class="gd-dot ${t.dot}"></i>` : ""}${esc(t.note)}</div></div>`,
          )
          .join("")}</div>`
      : `<div class="hint">${this._text("No sensor values yet")}</div>`;
    const controls = `<div class="card gd-controls">
      ${humidityOnly ? "" : `<div class="gd-main">
        <button class="gd-power${on ? " on" : ""}" role="switch" aria-checked="${on}" aria-label="${this._text("Group control")}" data-action="group-set" data-id="${id}" data-field="enabled" data-value="${!on}">${icon(
          "power",
        )}</button>
        <div class="gd-state">
          <div class="gd-title"><span>${esc(title)}</span></div>
          <div class="hint">${esc(sub)}</div>
          <div class="gd-segs"><div class="segs" role="group" aria-label="${this._text("Group mode")}">${modes}</div>
            <div class="segs" role="group" aria-label="${this._text("Group level")}">${levels}</div></div>
        </div>
      </div>`}
      ${tileHtml}
    </div>`;

    // history of the group's own sensors
    const history = this._historyCard();
    const historyNote = history
      ? `<div class="hint gd-note">${this._text("Values are the group's combined readings, as set per sensor type in the editor; CADR is the total of its purifiers (right axis); the strip shows the group's level.")}</div>`
      : "";

    const levelOf = st.air_quality_levels || {};
    let online = 0;
    let running = 0;
    const deviceRow = (entityId, device, { member, humidifier = false, chips = "", filter = "" } = {}) => {
      const offline = this._offline(entityId);
      const isOn = this._hass?.states?.[entityId]?.state === "on";
      if (!offline) online += 1;
      if (isOn) running += 1;
      const pill = offline ? "warn" : on && member?.in_control ? "act" : isOn ? "watch" : "paused";
      const status = humidifier
        ? this._t(offline ? "Offline" : isOn ? "On" : "Off")
        : this._memberState(entityId, member);
      const name = device?.title || entityId;
      const path = device?.name ? this._devicePath(device.name) : null;
      const link = path
        ? `<a class="gd-name" href="${esc(path)}" data-action="navigate" data-path="${esc(path)}">${esc(name)}</a>`
        : `<span class="gd-name">${esc(name)}</span>`;
      return `<div class="gd-row">
        <span class="dev-tile">${deviceImage(device?.model)}</span>
        <div class="gd-who">${link}<div class="gd-meta"><span class="pill ${pill}"><i></i>${this._text(status)}</span>
          <span class="hint">${esc(device?.model || "")}</span></div></div>
        <div class="gd-chips">${chips}</div>
        <div class="gd-filter">${filter}</div>
      </div>`;
    };
    const purifierRows = g.members.map((entityId) => {
      const purifier = this._purifier(entityId);
      const device = purifier ? this._device(purifier.name) : null;
      const member = (st.members || []).find((item) => item.entity_id === entityId);
      const chips = (purifier?.sensors || []).map((s) => {
        const level = levelOf[s.entity_id];
        return `<span class="chip gd-chip"><i class="gd-dot${level ? ` q${level}` : ""}"></i>${esc(
          SENSOR_TYPE_INFO[s.type]?.label || s.type,
        )} <b>${esc(this._sensorValue(s.entity_id, s.type))}</b></span>`;
      }).join("");
      return deviceRow(entityId, purifier, { member, chips, filter: device ? this._filter(device) : "" });
    });
    const humidifierRows = humidifiers
      .map((device) => deviceRow(device.entity_id, device, { humidifier: true }));
    const devices = `<div class="card gd-card gd-wide">
      <div class="gd-head"><h2>${this._text(this._automation ? "Devices" : "Purifiers")}</h2><span class="hint">${this._text("{online} online · {running} running", { online, running })}</span></div>
      ${purifierRows.join("")}${humidifierRows.join("")}
    </div>`;

    // sensors added in the editor, not part of a purifier
    const extra = humidityOnly ? [] : g.sensors.filter((s) => s.source === "manual");
    const extras = extra.length
      ? `<div class="card gd-card gd-side">
          <div class="gd-head"><div><h2>${this._text("Additional sensors")}</h2><div class="hint">${this._text("Not part of a purifier, added in the editor")}</div></div></div>
          ${extra
            .map((s) => {
              const lvl = levelOf[s.entity_id];
              return `<div class="gd-xrow"><div class="gd-who"><div>${esc(
                this._hass?.states?.[s.entity_id]?.attributes?.friendly_name || s.entity_id,
              )}</div><div class="mono-id">${esc(s.entity_id)}</div></div>
              <span class="chip gd-chip"><i class="gd-dot${lvl ? ` q${lvl}` : ""}"></i>${esc(
                SENSOR_TYPE_INFO[s.type]?.label || s.type,
              )} <b>${esc(this._sensorValue(s.entity_id, s.type))}</b></span></div>`;
            })
            .join("")}
        </div>`
      : "";
    return `<div class="gd">${controls}${history}${historyNote}<div class="gd-cols">${devices}${extras}</div></div>`;
  }

  // --- group editor ----------------------------------------------------------------

  // the draft for the route's group, once the groups are in
  _ensureEdit() {
    if (this._edit || !this._groups) return;
    const key = this._groupKey || "new";
    let draft;
    if (key === "new" || key.startsWith("new/")) {
      const area = key.slice(4) || null;
      draft = JSON.parse(JSON.stringify(GROUP_DEFAULTS));
      if (this._automation) {
        draft.kind = "automation";
        draft.enabled = false;
      }
      if (area) {
        draft.area_id = area;
        draft.name = this._areaName(area);
        draft.members = this._groupPurifiers()
          .filter((p) => p.area_id === area && !p.group_id)
          .map((p) => p.entity_id);
      }
    } else {
      const g = this._listedGroups().find((x) => x.id === key);
      if (!g) {
        this._edit = { missing: true };
        return;
      }
      const { state, entities, ...rest } = g;
      draft = JSON.parse(JSON.stringify(rest));
    }
    if (this._automation) {
      const { sensor, ...humidity } = draft.humidity_control || {};
      draft.humidity_control = { ...HUMIDITY_CONTROL_DEFAULTS, sensors: sensor ? [sensor] : [], ...humidity,
        target: humidity.target ?? HUMIDITY_CONTROL_DEFAULTS.target };
    }
    this._edit = { draft, addOpen: false, saving: false, preview: null, previewError: null, previewSeq: 0 };
    this._schedulePreview(0);
  }

  _setPath(obj, path, value) {
    const keys = path.split(".");
    let at = obj;
    for (const k of keys.slice(0, -1)) at = at[k];
    at[keys[keys.length - 1]] = value;
  }

  _setDraft(field, value) {
    const d = this._edit.draft;
    this._setPath(d, field, value);
    if (this._automation && field === "members" && !this._draftMembers().length) {
      this._edit.addOpen = false;
    }
    if (field === "humidifiers" && !value.length && d.humidity_control) {
      d.humidity_control.enabled = false;
      if (this._edit.addOpen === "humidity") this._edit.addOpen = false;
    }
    if (field === "area_id" && !d.name.trim()) d.name = this._areaName(value);
    this._edit.previewSeq += 1;
    this._schedulePreview();
    this._render();
  }

  // members that can be saved: not in another group
  _draftMembers() {
    const d = this._edit.draft;
    return d.members.filter((m) => {
      const p = this._purifier(m);
      return p && (!p.group_id || p.group_id === d.id);
    });
  }

  // the sensors as the backend will pick them: the members' (minus removed
  // ones), then the user's own
  _draftSensors() {
    const d = this._edit.draft;
    const removed = new Set(d.removed_sensors);
    const out = [];
    const seen = new Set();
    for (const m of this._draftMembers()) {
      const p = this._purifier(m);
      for (const s of p.sensors) {
        if (removed.has(s.entity_id) || seen.has(s.entity_id)) continue;
        seen.add(s.entity_id);
        out.push({ ...s, source: "auto", label: p.title });
      }
    }
    for (const s of d.sensors) {
      if (s.source !== "manual" || seen.has(s.entity_id)) continue;
      seen.add(s.entity_id);
      const st = this._hass?.states?.[s.entity_id];
      out.push({ ...s, label: st?.attributes?.friendly_name || s.entity_id });
    }
    return out;
  }

  _sensorValue(entityId, type) {
    const st = this._hass?.states?.[entityId];
    if (!this._usable(st)) return "offline";
    const v = parseFloat(st.state);
    if (!Number.isFinite(v)) return st.state;
    if (type === "aqi") return this._t(AQI_WORDS[aqiLevel(v)]) || this._formatNumber(Math.round(v));
    const unit = st.attributes.unit_of_measurement;
    return `${this._formatNumber(Math.round(v))}${unit ? ` ${unit}` : ""}`;
  }

  _thresholdError() {
    const t = this._edit.draft.thresholds;
    const bad = THRESHOLD_TYPES.find((k) => t[k].some((v, i) => !Number.isFinite(v) || (i && v < t[k][i - 1])));
    return bad ? this._t("{sensor}: each level must start at or above the one before", { sensor: SENSOR_TYPE_INFO[bad].label }) : "";
  }

  // the thresholds of a type with handle i moved to slider position u (0-1),
  // kept between its neighbours
  _thAt(type, i, u) {
    const values = [...this._edit.draft.thresholds[type]];
    const low = i ? values[i - 1] + 1 : 1;
    const high = i < values.length - 1 ? values[i + 1] - 1 : TH_MAX;
    values[i] = Math.max(low, Math.min(high, thValue(u)));
    return values;
  }

  _draftPayload() {
    const d = this._edit.draft;
    return {
      ...d,
      id: d.id || undefined,
      members: this._draftMembers(),
      humidifiers: d.humidifiers || [],
      sensors: d.sensors.filter((s) => s.source === "manual"),
    };
  }

  _schedulePreview(delay = 250) {
    clearTimeout(this._previewTimer);
    this._previewTimer = setTimeout(() => this._loadPreview(), delay);
  }

  async _loadPreview() {
    const e = this._edit;
    if (!e || e.missing || !this._hass || this._view !== "group") return;
    const seq = ++e.previewSeq;
    try {
      const result = await this._hass.callWS({
        type: "levoit_esphome/groups/preview",
        group: this._draftPayload(),
      });
      if (this._edit !== e || e.previewSeq !== seq) return;
      e.preview = result;
      e.previewError = null;
    } catch (err) {
      if (this._edit !== e || e.previewSeq !== seq) return;
      e.previewError = err?.message || String(err);
    }
    this._render();
  }

  async _saveEdit() {
    const e = this._edit;
    if (!e?.draft || e.saving) return;
    const d = e.draft;
    if (!d.name.trim()) {
      this._toast(this._t("Give the group a name"));
      return;
    }
    e.saving = true;
    this._render();
    try {
      await this._hass.callWS({ type: "levoit_esphome/groups/save", group: this._draftPayload() });
      this._toast(this._t("{name} saved", { name: d.name.trim() }));
      this._edit = null;
      this._navigate(this._groupsPath());
    } catch (err) {
      this._toast(`${err.message || err}`);
    } finally {
      e.saving = false;
      this._render();
    }
  }

  // the apply button: the saved group runs its settings now
  async _applyEdit() {
    const d = this._edit?.draft;
    if (!d?.id) return;
    try {
      await this._hass.callWS({ type: "levoit_esphome/groups/apply", group_id: d.id });
      this._toast(this._t(this._automation ? "{name}: saved settings applied" : "{name}: applied to the purifiers", { name: d.name.trim() || this._t("Group") }));
    } catch (err) {
      this._toast(`${err.message || err}`);
    }
  }

  async _deleteEdit() {
    const d = this._edit?.draft;
    if (!d?.id) return;
    if (!confirm(this._t("Delete the group {name}?\n\nIts purifiers keep running as they are.", { name: d.name }))) return;
    try {
      await this._hass.callWS({ type: "levoit_esphome/groups/delete", group_id: d.id });
      this._edit = null;
      this._navigate(this._groupsPath());
    } catch (err) {
      this._toast(`${err.message || err}`);
    }
  }

  _edSwitch(field, label) {
    const on = Boolean(field.split(".").reduce((o, k) => o?.[k], this._edit.draft));
    return `<button class="switch${on ? " on" : ""}" role="switch" aria-checked="${on}" aria-label="${esc(
      label,
    )}" data-action="ed-set" data-field="${field}" data-value="${!on}"><span></span></button>`;
  }

  _edNumber(field, label, { min = 0, max, step = "1" } = {}) {
    const value = field.split(".").reduce((o, k) => o?.[k], this._edit.draft);
    return `<input class="num" type="number" min="${min}"${max == null ? "" : ` max="${max}"`} step="${step}" value="${esc(value)}" data-ed-field="${field}" aria-label="${esc(
      label,
    )}">`;
  }

  _edSegs(field, options, current, label) {
    return `<div class="segs" role="group" aria-label="${esc(label)}">${options
      .map(
        ([value, text]) =>
          `<button class="seg${value === current ? " on" : ""}" aria-pressed="${value === current}" data-action="ed-set" data-field="${field}" data-value="${value}">${esc(
            text,
          )}</button>`,
      )
      .join("")}</div>`;
  }

  _humidityControlError() {
    const settings = this._edit.draft.humidity_control;
    if (!this._edit.draft.humidifiers?.length || !settings) return "";
    const { start_below: start, medium_below: medium, high_below: high, stop_minutes: stop } = settings;
    if (![start, medium, high, stop].every(Number.isInteger) || start < 1 || start > 30
        || medium < 1 || medium > 40 || high < 1 || high > 50 || stop < 0 || stop > 30) {
      return this._t("Enter a whole number within the range for each humidity rule.");
    }
    return start > medium || medium > high || high > settings.target
      ? this._t("Humidity thresholds must rise from start to high mist.")
      : "";
  }

  _humidifierMist(member) {
    const s = this._edit.draft.humidity_control;
    return s.member_mist[member] || [s.low_mist, s.medium_mist, s.high_mist];
  }

  _humidityMistRange(member, limit, value) {
    let [low, , high] = this._humidifierMist(member);
    if (limit === "low") {
      low = value;
      high = Math.max(high, low);
    } else {
      high = value;
      low = Math.min(low, high);
    }
    return [low, Math.ceil((low + high) / 2), high];
  }

  _draftHumiditySensors() {
    const draft = this._edit.draft;
    const explicit = draft.humidity_control.sensors;
    return explicit.length ? explicit
      : [...new Set(this._groupHumidifiers(draft).map((device) => device.humidity).filter(Boolean))];
  }

  _humidityPoints(s) {
    return [s.target - s.high_below, s.target - s.medium_below, s.target - s.start_below, s.target];
  }

  _humidityAt(index, value) {
    const s = this._edit.draft.humidity_control;
    const points = this._humidityPoints(s);
    const [high, medium, low, target] = points;
    if (index === 3) {
      const nextTarget = Math.max(40, Math.min(80, value));
      // Keep the thresholds where they are while valid. Move them together
      // if the new target would cross a threshold or exceed a band limit.
      const limit = Math.max(low + 1, Math.min(low + 30, medium + 40, high + 50, nextTarget));
      const shift = nextTarget - limit;
      for (let i = 0; i < 3; i++) points[i] = Math.max(0, points[i] + shift);
      points[3] = nextTarget;
    } else {
      const [min, max] = [
        [Math.max(0, target - 50), medium],
        [Math.max(high, target - 40), low],
        [Math.max(medium, target - 30), target - 1],
      ][index];
      points[index] = Math.max(min, Math.min(max, value));
    }
    const [newHigh, newMedium, newLow, newTarget] = points;
    return { ...s, target: newTarget, start_below: newTarget - newLow,
      medium_below: newTarget - newMedium, high_below: newTarget - newHigh };
  }

  _humidityTrack(points) {
    const colors = ["--lv-q4", "--lv-q3", "--lv-q2", "--lv-q1", "--lv-track"];
    const positions = [0, ...points, 100];
    return `linear-gradient(90deg, ${colors.map((color, i) => `var(${color}) ${positions[i]}% ${positions[i + 1]}%`).join(", ")})`;
  }

  _humidityLabelPositions(points) {
    // Keep the labels legible even when two handles share the same position.
    const gap = 0.08;
    const positions = points.map((v, i) => Math.min(1 - (points.length - 1 - i) * gap, v / 100));
    for (let i = 1; i < positions.length; i++) positions[i] = Math.max(positions[i], positions[i - 1] + gap);
    return positions.map(sliderPosition);
  }

  _showHumidityPoints(input, settings) {
    const scale = input.closest(".humidity-scale");
    const points = this._humidityPoints(settings);
    const labels = this._humidityLabelPositions(points);
    scale.querySelector(".trk").style.background = this._humidityTrack(points);
    points.forEach((value, index) => {
      const label = scale.querySelector(`[data-humidity-label="${index}"]`);
      const thumb = scale.querySelector(`[data-humidity-point="${index}"]`);
      label.style.left = labels[index];
      label.textContent = this._formatNumber(value);
      thumb.value = value;
      thumb.setAttribute("aria-valuetext", `${this._formatNumber(value)} %`);
    });
  }

  _humiditySlider(settings) {
    const labels = ["High mist starts at", "Medium mist starts at", "Humidification starts at", "Target humidity"];
    const points = this._humidityPoints(settings);
    const positions = this._humidityLabelPositions(points);
    const thumbs = points.map((value, index) =>
      `<span class="mv" data-humidity-label="${index}" style="left:${positions[index]}">${esc(this._formatNumber(value))}</span>
      <input type="range" min="0" max="100" step="1" value="${value}" data-humidity-point="${index}"
        aria-label="${this._text(labels[index])}" aria-valuetext="${esc(this._formatNumber(value))} %">`
    ).join("");
    const ticks = [0, 20, 40, 60, 80, 100].map((value) =>
      `<span class="mt" style="left:${sliderPosition(value / 100)}">${value}</span>`).join("");
    const key = (index, color, label) => `<button class="lg humidity-key" data-action="ed-humidity-point" data-point="${index}"><i class="${color}"></i>${label}</button>`;
    const legend = HUMIDITY_BANDS.map((band, i) => key(2 - i, `q${i + 2}`,
      `${i + 1} · ${this._text(band)}`)).join("") + key(3, "q1", this._text("Target humidity"));
    return `<div class="lgs">${legend}</div><div class="th-row">
      <div class="stype-label">${this._text("Humidity")}<div class="hint">%</div></div>
      <div class="ms humidity-scale"><div class="trk" style="background:${this._humidityTrack(points)}"></div>
      ${thumbs}${ticks}</div></div>`;
  }

  _humidityControlEditor() {
    const draft = this._edit.draft;
    const settings = draft.humidity_control;
    const members = this._groupHumidifiers(draft);
    const states = this._hass?.states || {};
    const known = (this._groups.humidifiers || []).map((device) => device.humidity).filter(Boolean);
    const candidates = new Set([...known, ...Object.keys(states).filter((id) =>
      id.startsWith("sensor.") && states[id].attributes?.device_class === "humidity"
    )]);
    const builtIn = new Map(members.filter((device) => device.humidity).map(({ humidity, title }) => [humidity, title]));
    const name = (id) => builtIn.get(id) || states[id]?.attributes?.friendly_name || id;
    const open = this._edit.addOpen === "humidity";
    const shown = this._draftHumiditySensors();
    const chips = shown.map((id) => `<span class="schip"><span>${esc(name(id))}</span><b>${esc(this._humidityValue(id))}</b>${
      settings.sensors.length || shown.length > 1
        ? `<button data-action="ed-humidity-sensor" data-entity="${esc(id)}" data-remove aria-label="${this._text("Remove sensor {sensor}", { sensor: name(id) })}">${icon("close")}</button>`
        : ""
    }</span>`).join("");
    const remaining = [...candidates].filter((id) => !shown.includes(id)).sort((a, b) => name(a).localeCompare(name(b)));
    const menuItem = (id) => `<button role="menuitem" data-action="ed-humidity-sensor" data-entity="${esc(id)}">
      <span>${esc(name(id))}</span><span class="hint">${esc(this._humidityValue(id))}</span></button>`;
    const restored = remaining.filter((id) => builtIn.has(id));
    const extras = remaining.filter((id) => !builtIn.has(id));
    const menu = open ? `<div class="menu" role="menu">${restored.length
      ? `<div class="mh">${this._text("From this group’s humidifiers")}</div>${restored.map(menuItem).join("")}` : ""}
      <div class="mh">${this._text("Other Home Assistant sensors")}</div>${extras.length
        ? extras.map(menuItem).join("")
        : `<div class="hint menu-empty">${this._text("No other humidity sensors")}</div>`}</div>` : "";
    const explicit = settings.sensors.length;
    const combine = shown.length > 1 ? `<label class="combine"><span class="hint">${this._text("Combine")}</span>
      <select class="inp sm" data-humidity-combine aria-label="${this._text("Combine the humidity sensors")}">${explicit
        ? "" : `<option selected disabled>${this._text("Per device")}</option>`}${COMBINE_OPTIONS.map(([value, label]) =>
          `<option value="${value}"${explicit && value === settings.combine ? " selected" : ""}>${this._text(value === "min" ? "Worst sensor" : label)}</option>`).join("")}</select></label>` : "";
    const sensors = this._sensorEditorRow({
      label: this._t("Humidity"), unit: "%", chips, combine,
      picker: this._sensorPicker("humidity", this._t("Add humidity sensor"), menu), typed: true,
    });
    const mistGrid = this._humidityMistGrid(members, settings);
    const turnOn = this._t("Turn humidifiers on when needed");
    const stop = this._t("Minutes at or above the target");
    const problem = this._humidityControlError();
    return `${this._section(this._t("Humidity sensors"), [sensors],
      this._t("Sensors come from the selected humidifiers. Choose how to combine several readings. The lowest humidity is the worst reading."))}
    ${this._section(this._t("Mist levels"), [mistGrid,
      `<div class="hint pad">${this._text("Choose the lowest and highest mist level for each device. The middle level is spread across that range.")}</div>`
    ], this._t("The group has three levels. Each humidifier maps them to its own mist levels."))}
    ${this._section(this._t("When to step in"), [
      this._humiditySlider(settings),
      problem ? `<div class="err-line">${esc(problem)}</div>` : "",
    ], this._t("The thresholds decide when each mist level starts. After starting, the humidifier runs until the target is reached."))}
    ${this._section(this._t("When the target humidity is reached"), [
      this._setting(stop, this._t("Set 0 to turn off immediately. During a delay each device uses its stage 1 setting."),
        `<span class="num-unit">${this._edNumber("humidity_control.stop_minutes", stop, { min: 0, max: 30 })}<span class="hint">min</span></span>`),
      this._setting(turnOn, this._t("Leave humidifiers that are off alone if disabled."), this._edSwitch("humidity_control.turn_on", turnOn)),
    ])}`;
  }

  _humidityMistGrid(members, settings) {
    const predictions = this._edit.preview?.humidity || [];
    const rows = members.map((device) => {
      const [low, mid, high] = this._humidifierMist(device.entity_id);
      const individual = low > high || mid !== Math.ceil((low + high) / 2);
      const prediction = predictions.find((reading) => reading.entity_id === device.entity_id);
      const deficit = prediction?.target - prediction?.value;
      const active = settings.enabled && settings.mode === "auto" && (prediction?.mist > 0 || prediction?.status === "off_band")
        ? deficit >= settings.high_below ? 3 : deficit >= settings.medium_below ? 2 : 1 : 0;
      const step = (level) => level === 0 ? this._text("Off") : level;
      const select = (limit, current, options, label) => `<div><select class="inp sm" data-humidifier-mist="${esc(device.entity_id)}" data-limit="${limit}"
        aria-label="${this._text(label, { device: device.title })}">${options.map((level) =>
          `<option value="${level}"${current === level ? " selected" : ""}>${step(level)}</option>`).join("")}</select></div>`;
      return `<div class="gl"><span class="mem-name">${esc(device.title)}</span><span class="hint">${this._text(individual ? "Saved individual mapping" : "3 mist levels")}</span></div>
        ${select("low", low, HUMIDITY_MIST_STEPS.filter((level) => level <= Math.max(low, high)), "Lowest mist level of {device}")}
        ${select("high", high, HUMIDITY_MIST_STEPS.filter((level) => level >= Math.min(low, high)), "Highest mist level of {device}")}
        ${[low, mid, high].map((level, i) => `<div${i + 1 === active ? ' class="cur"' : ""}>${step(level)}</div>`).join("")}`;
    }).join("");
    return `<div class="tbl-scroll"><div class="grid-tbl speeds mist-speeds" style="--cols:5">
      <div class="gh gl">${this._text("Humidifier")}</div>
      <div class="gh">${this._text("Lowest")}</div><div class="gh">${this._text("Highest")}</div>
      ${HUMIDITY_BANDS.map((label, i) => `<div class="gh lvh">${this._text("Level {level}", { level: i + 1 })}<span>${this._text(label)}</span></div>`).join("")}
      ${rows}</div></div>`;
  }

  _sensorPicker(type, label, menu) {
    const open = this._edit.addOpen === (type || true);
    return `<div class="add-wrap"><button class="btn" data-action="ed-add-toggle"${type ? ` data-type="${type}"` : ""}
      aria-label="${esc(label)}" aria-haspopup="menu" aria-expanded="${open}">${icon("plus")}${this._text("Add sensor")}</button>${open ? menu : ""}</div>`;
  }

  _sensorEditorRow({ label, unit, chips, combine, picker = "", typed = false }) {
    return `<div class="stype${typed ? " stype-with-picker" : ""}"><div class="stype-label">${esc(label)}<div class="hint">${esc(unit)}</div></div>
      <div class="stype-chips">${chips || `<span class="hint">${this._text("None: this type is not used")}</span>`}</div>${combine}${picker}</div>`;
  }

  _groupSensorEditor(autoOnly) {
    const { draft: d, addOpen } = this._edit;
    const shown = this._draftSensors();
    const sensorMenu = (type) => {
      const shownIds = new Set(shown.map((s) => s.entity_id));
      const removed = [];
      const removedIds = new Set(d.removed_sensors);
      const knownTypes = {};
      for (const p of this._groups.purifiers) for (const s of p.sensors) knownTypes[s.entity_id] = s.type;
      for (const m of this._draftMembers()) {
        const p = this._purifier(m);
        for (const s of p.sensors) if (removedIds.has(s.entity_id)) removed.push({ ...s, label: p.title });
      }
      const restored = type ? removed.filter((s) => s.type === type) : removed;
      const extras = Object.values(this._hass?.states || {})
        .filter((st) => {
          const dc = st.attributes.device_class;
          return (
            st.entity_id.startsWith("sensor.") &&
            (dc === "pm1" || dc === "pm25" || dc === "pm10" || knownTypes[st.entity_id]) &&
            !shownIds.has(st.entity_id) &&
            !removedIds.has(st.entity_id)
          );
        })
        .map((st) => ({
          entity_id: st.entity_id,
          type: knownTypes[st.entity_id] || st.attributes.device_class,
          label: st.attributes.friendly_name || st.entity_id,
        }))
        .filter((s) => !type || s.type === type)
        .sort((a, b) => a.label.localeCompare(b.label))
        .slice(0, 40);
      return `<div class="menu" role="menu">${
          restored.length
            ? `<div class="mh">${this._text("From this group's purifiers")}</div>${restored
                .map(
                  (s) =>
                    `<button role="menuitem" data-action="ed-restore-sensor" data-entity="${esc(s.entity_id)}"><span>${esc(
                      s.label,
                    )} · ${this._text(SENSOR_TYPE_INFO[s.type].label)}</span><span class="hint">${esc(
                      this._sensorValue(s.entity_id, s.type),
                    )}</span></button>`,
                )
                .join("")}`
            : ""
        }<div class="mh">${this._text("Other Home Assistant sensors")}</div>${
          extras.length
            ? extras
                .map(
                  (x) =>
                    `<button role="menuitem" data-action="ed-add-sensor" data-entity="${esc(x.entity_id)}" data-type="${x.type}"><span>${esc(
                      x.label,
                    )} · ${this._text(SENSOR_TYPE_INFO[x.type].label)}</span><span class="mono-id">${esc(x.entity_id)}</span></button>`,
                )
                .join("")
            : `<div class="hint menu-empty">${type
                ? this._text("No other {sensor} sensors", { sensor: this._t(SENSOR_TYPE_INFO[type].label) })
                : this._text("No other PM1, PM2.5 or PM10 sensors")}</div>`
        }</div>`;
    };
    const picker = (type) => this._sensorPicker(type, type
      ? this._t("Add {sensor} sensor", { sensor: this._t(SENSOR_TYPE_INFO[type].label) })
      : this._t("Add sensor"), addOpen === (type || true) ? sensorMenu(type) : "");
    const typeRows = SENSOR_TYPES.map((t) => {
      const matching = shown.filter((s) => s.type === t);
      const chips = matching
        .map(
          (s) => `<span class="schip"><span>${esc(s.label)}</span><b>${esc(this._sensorValue(s.entity_id, t))}</b>
            <button data-action="ed-remove-sensor" data-entity="${esc(s.entity_id)}" aria-label="${this._text("Remove {sensor} {type}", { sensor: s.label, type: SENSOR_TYPE_INFO[t].label })}">${icon("close")}</button></span>`,
        )
        .join("");
      const how = d.combine?.[t] || "max";
      const combine = matching.length > 1
        ? `<label class="combine"><span class="hint">${this._text("Combine")}</span><select class="inp sm" data-combine="${t}" aria-label="${this._text("Combine the {sensor} sensors", { sensor: this._t(SENSOR_TYPE_INFO[t].label) })}">${COMBINE_OPTIONS.map(
            ([value, label]) =>
              `<option value="${value}"${value === how ? " selected" : ""}>${this._text(
                this._automation && value === "max" ? "Worst sensor" : label,
              )}</option>`,
          ).join("")}</select></label>`
        : "";
      return this._sensorEditorRow({
        label: this._t(SENSOR_TYPE_INFO[t].label), unit: SENSOR_TYPE_INFO[t].unit, chips, combine,
        picker: this._automation ? picker(t) : "", typed: this._automation,
      });
    }).join("");
    return `<div class="card section">
      <div class="sec-head"><div><h2>${this._text("Air quality sensors")}${autoOnly}</h2><div class="hint">${this._text("Picked from the purifiers above. With several sensors of one type, pick how they are combined; the worst type decides the group's level.")}</div></div></div>
      ${typeRows}
      ${this._automation ? "" : picker()}
    </div>`;
  }

  _groupEditor() {
    if (this._groupsError)
      return `<div class="card empty"><p class="bad">${esc(this._groupsError)}</p>
        <button class="btn" data-action="groups-retry">${this._text("Try again")}</button></div>`;
    if (!this._groups) return `<div class="card empty"><span class="spinner"></span> ${this._text("Loading…")}</div>`;
    this._ensureEdit();
    const e = this._edit;
    if (e.missing)
      return `<div class="card empty"><p>${this._text("This group no longer exists.")}</p>
        <button class="btn" data-action="navigate" data-path="${esc(this._groupsPath())}">${this._text("All groups")}</button></div>`;
    const d = e.draft;
    const chosen = new Set(this._draftMembers());
    const selectedHumidifiers = new Set(d.humidifiers || []);
    const purifierControls = !this._automation || chosen.size > 0;
    const humidityControls = this._automation && selectedHumidifiers.size > 0;
    const mixed = purifierControls && humidityControls;
    const manual = d.mode === "manual";
    const autoOnly = manual ? `<span class="tag">${this._text("Used in Auto only")}</span>` : "";
    const levels = GROUP_LEVELS;

    // General
    const areas = Object.values(this._hass?.areas || {}).sort((a, b) => a.name.localeCompare(b.name));
    const areaOptions = `<option value="">${this._text("No room")}</option>${areas
      .map(
        (a) =>
          `<option value="${esc(a.area_id)}"${a.area_id === d.area_id ? " selected" : ""}>${esc(a.name)}</option>`,
      )
      .join("")}`;
    const mode = (field, settings, groupLevels, label, hint, levelLabel) => this._setting(
      this._t(label), this._t(hint),
      `<div class="ged-modes">${this._edSegs(`${field}mode`, [
        ["auto", this._t("Auto")], ["manual", this._t("Manual")],
      ], settings.mode, this._t(label === "Mode" ? "Group mode" : label))}${settings.mode === "manual"
        ? this._edSegs(`${field}manual_level`, groupLevels.map((n) => [n, String(n)]), settings.manual_level, this._t(levelLabel))
        : ""}</div>`,
    );
    const control = (field, label, hint) => this._setting(this._t(label), this._t(hint), this._edSwitch(field, this._t(label)));
    const general = `<div class="card section">
      <div class="sec-head"><h2>${this._text("General")}</h2></div>
      <div class="ged-fields">
        <label class="field">${this._text("Name")}<input class="inp" type="text" data-ed-field="name" value="${esc(d.name)}" placeholder="${this._text("Living room")}"></label>
        <label class="field">${this._text("Room (Home Assistant area)")}<select class="inp" data-ed-field="area_id">${areaOptions}</select></label>
      </div>
      ${purifierControls ? mode("", d, levels, mixed ? "Purifier mode" : "Mode",
        manual ? "You pick one speed; every purifier follows it" : "The sensors pick the speed", "Group speed") : ""}
      ${purifierControls ? control("enabled", mixed ? "Purifier group control" : "Group control", "When off, the purifiers are left alone") : ""}
      ${humidityControls ? mode("humidity_control.", d.humidity_control, HUMIDITY_LEVELS, mixed ? "Humidifier mode" : "Mode",
        d.humidity_control.mode === "manual"
          ? "You pick one mist level for all humidifiers"
          : "The humidity readings and targets pick the mist level", "Group mist level") : ""}
      ${humidityControls ? control("humidity_control.enabled", mixed ? "Humidifier group control" : "Group control", "When off, the humidifiers are left alone") : ""}
    </div>`;

    const knownHumidifiers = this._automation ? this._groups.humidifiers || [] : [];
    const knownIds = new Set(knownHumidifiers.map((device) => device.entity_id));
    const humidifiers = this._automation ? [
      ...knownHumidifiers,
      ...this._groupHumidifiers(d).filter((device) => !knownIds.has(device.entity_id)),
    ] : [];
    const rows = [
      ...this._groupPurifiers().map((device) => ({ device, humidifier: false })),
      ...humidifiers.map((device) => ({ device, humidifier: true })),
    ].map(({ device, humidifier }) => {
      const other = device.group_id && device.group_id !== d.id;
      const tags = [];
      if (other) {
        const group = this._listedGroups().find((g) => g.id === device.group_id);
        tags.push(["", group ? this._t("In {group}", { group: group.name }) : this._t("In a group")]);
      } else if (d.area_id && device.area_id === d.area_id) tags.push(["sug", this._t("In this room")]);
      else if (device.area_id) tags.push(["", this._areaName(device.area_id)]);
      if (this._offline(device.entity_id)) tags.push(["err", this._t("Offline")]);
      const selected = (humidifier ? selectedHumidifiers : chosen).has(device.entity_id);
      const description = humidifier
        ? `${this._t("Target humidity")} ${this._groupHumidityTarget(d)}`
        : this._t("{model} · {count} speeds{suffix}", {
          model: device.model || "Levoit",
          count: device.speeds,
          suffix: device.sensors.length ? "" : this._t(" · no air sensor"),
        });
      return `<label class="mem${other ? " dis" : ""}">
        <input type="checkbox" data-member="${esc(device.entity_id)}" ${humidifier ? "data-humidifier" : ""} ${
          selected ? "checked" : ""
        } ${other ? "disabled" : ""} aria-label="${esc(device.title)}">
        <span class="dev-tile">${deviceImage(device.model)}</span>
        <span class="mem-text"><span class="mem-name">${esc(device.title)}</span><span class="hint">${esc(description)}</span></span>
        <span class="tags">${tags
          .filter(([, label]) => label)
          .map(([kind, label]) => `<span class="tag ${kind}">${esc(label)}</span>`)
          .join("")}</span>
      </label>`;
    }).join("");
    const validMembers = this._validGroupMembers(chosen.size, selectedHumidifiers.size);
    const devices = `<div class="card section">
      <div class="sec-head"><div><h2>${this._text(this._automation ? "Devices" : "Purifiers")}</h2>${
        this._automation ? "" : `<div class="hint">${this._text("Purifiers in {room} are suggested; you can add any purifier.", {
          room: this._areaName(d.area_id) || this._t("the group's room"),
        })}</div>`
      }</div>
        <span class="tag ${validMembers ? "sug" : "err"}">${this._text("{count} selected{hint}", {
          count: chosen.size + selectedHumidifiers.size,
          hint: validMembers ? "" : this._t(this._automation ? " · pick at least 1" : " · pick at least 2"),
        })}</span></div>
      ${rows}
      <div class="mem dis"><input type="checkbox" disabled aria-label="${this._text("Other fans")}"><span class="dev-tile">${icon(
        "fan",
      )}</span><span class="mem-text"><span class="mem-name">${this._text("Other fans")}</span><span class="hint">${this._text("Any Home Assistant fan entity")}</span></span><span class="tags"><span class="tag">${this._text("Coming later")}</span></span></div>
    </div>`;

    // Speeds: each purifier's lowest and highest step, and its step per level
    const members = [...chosen].map((m) => this._purifier(m)).filter(Boolean);
    const ranges = d.member_speeds || {};
    const now = d.enabled && e.preview ? e.preview.level || 0 : 0;
    const mapRows = members
      .map((p) => {
        const rng = ranges[p.entity_id] || {};
        const { ladder, low, high } = memberRange(p, rng);
        const li = ladder.indexOf(low);
        const hi = ladder.indexOf(high);
        const option = (step, current) =>
          `<option value="${step}"${step === current ? " selected" : ""}>${esc(this._stepLabel(p, step))}</option>`;
        const lows = ladder.filter((_, i) => i < hi || i === li).map((s) => option(s, low));
        const highs = ladder
          .filter((s, i) => typeof s === "number" && (i > li || i === hi))
          .map((s) => option(s, high));
        return `<div class="gl"><span class="mem-name">${esc(p.title)}</span><span class="hint">${this._text("{count} speeds{suffix}", { count: p.speeds, suffix: p.sleep ? this._t(" + Sleep") : "" })}</span></div>
          <div><select class="inp sm" data-member-lo="${esc(p.entity_id)}" aria-label="${this._text("Lowest step of {device}", { device: p.title })}">${lows.join("")}</select></div>
          <div><select class="inp sm" data-member-hi="${esc(p.entity_id)}" aria-label="${this._text("Highest speed of {device}", { device: p.title })}">${highs.join("")}</select></div>
          ${levels
            .map((l) => `<div class="${l === now ? "cur" : ""}">${esc(this._stepLabel(p, memberStep(l, p, rng)))}</div>`)
            .join("")}`;
      })
      .join("");
    const speed = `<div class="card section">
      <div class="sec-head"><div><h2>${this._text("Speeds")}</h2><div class="hint">${this._text("The group works in 4 levels; each purifier spreads them over its own speeds")}</div></div>
        ${now ? `<span class="tag sug">${this._text("Now: level {level} · {quality}", { level: now, quality: this._t(AQI_WORDS[now]) })}</span>` : ""}</div>
      ${
        members.length
          ? `<div class="tbl-scroll"><div class="grid-tbl speeds" style="--cols:6"><div class="gh gl">${this._text("Purifier")}</div><div class="gh">${this._text("Lowest")}</div><div class="gh">${this._text("Highest")}</div>${levels
              .map(
                (l) =>
                  `<div class="gh lvh${l === now ? " cur" : ""}">${this._text("Level {level}", { level: l })}<span>${this._text(AQI_WORDS[l])}</span></div>`,
              )
              .join("")}${mapRows}</div></div>`
          : ""
      }
      <div class="hint pad">${this._text("Pick what each purifier runs at in very good air (Off, Sleep or a speed) and its highest speed; the levels in between are spread across that range.")}</div>
    </div>`;

    // When to step in
    const thError = this._thresholdError();
    const pos = (v) => `calc(10px + (100% - 20px) * ${thFrac(v).toFixed(4)})`;
    const pct = (v) => `${(thFrac(v) * 100).toFixed(2)}%`;
    const ticks = [0, 10, 25, 50, 100, 250, 500]
      .map((v) => `<span class="mt" style="left: ${pos(v)}">${v}</span>`)
      .join("");
    const thRows = THRESHOLD_TYPES.map((t) => {
      const th = d.thresholds[t];
      const label = SENSOR_TYPE_INFO[t].label;
      const track = `linear-gradient(90deg, var(--lv-q1) 0 ${pct(th[0])}, var(--lv-q2) ${pct(th[0])} ${pct(
        th[1],
      )}, var(--lv-q3) ${pct(th[1])} ${pct(th[2])}, var(--lv-q4) ${pct(th[2])} 100%)`;
      const handles = th
        .map(
          (v, i) =>
            `<span class="mv" data-th-label="${i}" style="left: ${pos(v)}">${esc(this._formatNumber(v))}</span>
            <input type="range" min="0" max="1000" step="1" value="${Math.round(thFrac(v) * 1000)}" data-th="${t}.${i}" aria-label="${this._text("{sensor}: level {level} starts at", { sensor: label, level: i + 2 })}" aria-valuetext="${esc(this._formatNumber(v))} µg/m³">`,
        )
        .join("");
      return `<div class="th-row"><div class="stype-label">${esc(label)}<div class="hint">µg/m³</div></div>
        <div class="ms"><div class="trk" style="background: ${track}"></div>${handles}${ticks}</div></div>`;
    }).join("");
    const legend = GROUP_LEVELS.map(
      (l) => `<span class="lg"><i class="q${l}"></i>${l} · ${this._text(AQI_WORDS[l])}</span>`,
    ).join("");
    const aqiMap = GROUP_LEVELS.map((l) => `<span class="lmap q${l}">${this._text("{value} → level {level}", { value: l, level: l })}</span>`).join("");
    const stepIn = `<div class="card section">
      <div class="sec-head"><div><h2>${this._text("When to step in")}${autoOnly}</h2><div class="hint">${this._text("Level 1 is the baseline (very good air). A reading at or above a value starts that level; the worst sensor type wins.")}</div></div></div>
      <div class="lgs">${legend}</div>
      ${thRows}
      <div class="th-row"><div class="stype-label">${esc(SENSOR_TYPE_INFO.aqi.label)}<div class="hint">${esc(
        SENSOR_TYPE_INFO.aqi.unit,
      )}</div></div><div class="lmaps">${aqiMap}</div></div>
      ${thError ? `<div class="err-line">${esc(thError)}</div>` : ""}
      <div class="rise">
        ${this._edSwitch("rise.enabled", this._t("Rising fast rule"))}
        <span>${this._text("Rising fast: go straight to level 4 if PM2.5 climbs")}</span>
        ${this._edNumber("rise.pm25", this._t("PM2.5 rise in µg/m³"), { min: 1, step: "any" })}
        <span class="hint">${this._text("µg/m³ within")}</span>
        ${this._edNumber("rise.window_min", this._t("Rise window in minutes"), { min: 1 })}
        <span class="hint">min</span>
      </div>
    </div>`;

    // When the air is clean again
    const clean = `<div class="card section">
      <div class="sec-head"><h2>${this._text("When the air is clean again")}${autoOnly}</h2></div>
      ${this._setting(
        this._t("Stay at a level for at least"),
        this._t("Then step down one level at a time"),
        `<span class="num-unit">${this._edNumber("hold_min", this._t("Minimum minutes per level"))}<span class="hint">min</span></span>`,
      )}
      ${this._setting(
        this._t("Turn purifiers on when needed"),
        this._t("Otherwise purifiers that are off stay off"),
        this._edSwitch("turn_on", this._t("Turn purifiers on when needed")),
      )}
      ${this._setting(
        this._t("Respect manual changes"),
        this._t("If someone changes a purifier by hand, leave it alone for"),
        `<span class="num-unit">${this._edNumber("manual_pause_min", this._t("Pause minutes after a manual change"), {
          min: 1,
        })}<span class="hint">min</span>${this._edSwitch("respect_manual", this._t("Respect manual changes"))}</span>`,
      )}
    </div>`;

    return `<div class="ged">
      <div class="ged-main">${general}${devices}${purifierControls ? this._groupSensorEditor(autoOnly) + speed + stepIn + clean : ""}${humidityControls ? this._humidityControlEditor() : ""}</div>
      ${purifierControls || humidityControls ? `<aside class="ged-aside" aria-label="${this._text("Live preview")}">${this._rightNow(purifierControls, humidityControls)}
        <div class="hint now-note">${this._text(humidityControls
          ? "The preview uses live readings and updates as you change settings. ▶ applies the saved settings to devices with group control enabled."
          : "The preview uses the current readings and updates as you change settings. Nothing is sent to the purifiers until you save. ▶ runs the saved settings now: the sensors' level without waiting for the hold time, also for purifiers changed by hand.")}</div>
      </aside>` : ""}
    </div>`;
  }

  // the editor's live preview: what the group would do with these settings now
  _rightNow(purifierControls, humidityControls) {
    const e = this._edit;
    const d = e.draft;
    const p = e.preview;
    const manual = d.mode === "manual";
    if (e.previewError)
      return `<div class="card now"><div class="now-k">${this._text("Right now")}</div><div class="now-reason bad">${esc(
        e.previewError,
      )}</div></div>`;
    if (!p)
      return `<div class="card now"><div class="now-k">${this._text("Right now")}</div><div class="now-reason"><span class="spinner"></span> ${this._text("Working it out…")}</div></div>`;
    const level = p.level || 0;
    const usable = p.sensors.some((s) => s.value != null);
    const title = !d.enabled
      ? this._t("Paused")
      : manual
        ? this._t("Manual · level {level} of 4", { level })
        : level
          ? this._t("Level {level} · {quality}", { level, quality: this._t(AQI_WORDS[level]) })
          : this._t("Not controlling");
    const reason = !d.enabled
      ? this._t("Group control is off.")
      : manual
        ? this._t("Every purifier runs at the group speed, whatever the sensors say.")
        : level
          ? p.reason || ""
          : !p.sensors.length
            ? this._t("No air sensors: the group never steps in.")
            : usable
              ? ""
              : this._t("No sensor has a value right now: the purifiers run on their own.");
    const members = p.members
      .map((m) => {
        const pur = this._purifier(m.entity_id);
        const target = this._offline(m.entity_id)
          ? this._t("Offline · skipped")
          : !d.enabled
            ? "Off"
            : level === 0 || m.speed == null
              ? this._t("Left as it is")
              : typeof m.speed === "number"
                ? this._t("Manual · {speed}", { speed: this._speedLabel(pur, m.speed) })
                : this._stepLabel(pur, m.speed);
        return `<div class="now-row"><span>${esc(pur?.title || m.entity_id)}</span><b>${esc(target)}</b></div>`;
      })
      .join("");
    const sensors = p.sensors
      .map((s) => {
        const owner = (this._groups.purifiers || []).find((x) => x.sensors.some((y) => y.entity_id === s.entity_id));
        const name = owner ? owner.title : this._hass?.states?.[s.entity_id]?.attributes?.friendly_name || s.entity_id;
        const lvl = s.value == null ? "skipped" : `level ${s.level}`;
        return `<div class="now-row"><span>${esc(name)} ${this._text(SENSOR_TYPE_INFO[s.type].label)}</span><span><b>${esc(
          s.value == null ? "—" : this._sensorValue(s.entity_id, s.type),
        )}</b> <span class="hint">→ ${esc(lvl)}</span></span></div>`;
      })
      .join("");
    // a type with several sensors: the one value they make
    const combined = (p.types || [])
      .filter((t) => t.sensors.length > 1)
      .map((t) => {
        const how = this._t(COMBINE_WORDS[d.combine?.[t.type] || "max"]);
        const value =
          t.type === "aqi" ? this._t(AQI_WORDS[Math.round(t.value)]) || this._formatNumber(t.value) : `${this._formatNumber(Math.round(t.value))} µg/m³`;
        return `<div class="now-row"><span>${esc(SENSOR_TYPE_INFO[t.type].label)} · ${this._text("{method} of {count}", { method: how, count: t.sensors.length })}</span><span><b>${esc(value)}</b> <span class="hint">${this._text("→ level {level}", { level: t.level })}</span></span></div>`;
      })
      .join("");
    const saved = this._listedGroups().find((g) => g.id === d.id);
    const canApply = Boolean(saved?.enabled || saved?.humidity_control?.enabled);
    const applyLabel = this._t(this._automation ? "Apply the saved settings now" : "Apply the saved settings to the purifiers now");
    return `<div class="card now">
      <div class="now-head"><div class="now-k">${this._text("Right now")}</div>
        <button class="play" data-action="ed-apply" ${canApply ? "" : "disabled"} aria-label="${esc(applyLabel)}" title="${esc(
          saved ? (canApply ? applyLabel : this._t("Group control is off")) : this._t("Save the group first"),
        )}">${icon("play")}</button></div>
      ${purifierControls ? `<div class="now-title"><span>${esc(title)}</span>${this._levelBars(d.enabled ? level : 0, 4)}</div>
      <div class="now-reason">${esc(reason)}</div>
      ${members ? `<div class="now-h">${this._text("Purifiers")}</div>${members}` : ""}
      ${sensors ? `<div class="now-h">${this._text("Sensors")}</div>${sensors}${combined}` : ""}` : ""}
      ${humidityControls ? this._humidityNow(p.humidity || [], purifierControls) : ""}
    </div>`;
  }

  _humidityNow(readings, mixed) {
    const draft = this._edit.draft;
    const settings = draft.humidity_control;
    const manual = settings.mode === "manual";
    const title = !settings.enabled ? this._t("Paused") : manual
      ? this._t("Manual · Level {level}", { level: settings.manual_level }) : this._t("Auto");
    const reason = !settings.enabled ? "Group control is off." : manual
      ? "You pick one mist level for all humidifiers" : "The humidity readings and targets pick the mist level";
    const statusLabels = {
      offline: "Offline · skipped", manual_pause: "Paused after a manual change",
      paused: "Left alone", no_sensors: "Humidity reading unavailable", watching: "Waiting for the start threshold",
      leave_off: "Left off", off_band: "Off in this humidity range", blocked: "Start blocked by the device", at_target: "Target reached", holding: "Waiting to stop",
    };
    const percent = (value) => Number.isFinite(value) ? `${this._formatNumber(value)} %` : "—";
    const shared = settings.sensors.length > 1 ? readings[0]?.sensors || [] : [];
    const sharedReadings = shared.map(({ entity_id, value }) =>
      `<div class="now-row"><span>${esc(this._hass?.states?.[entity_id]?.attributes?.friendly_name || entity_id)}</span><b>${esc(percent(value))}</b></div>`).join("");
    const rows = this._groupHumidifiers(draft).map((device) => {
      const reading = readings.find(({ entity_id }) => entity_id === device.entity_id);
      const sensor = reading?.sensor;
      const name = sensor ? this._hass?.states?.[sensor]?.attributes?.friendly_name || sensor
        : shared.length ? this._t("{method} of {count}", { method: this._t(COMBINE_WORDS[settings.combine]), count: shared.filter((source) => source.value != null).length }) : "";
      const values = this._t("Current {value} · Target {target}", { value: percent(reading?.value), target: percent(reading?.target) });
      const result = reading?.mist === 0 ? this._t("Off") : reading?.mist > 0
        ? this._t("Mist level {level}", { level: reading.mist }) : "";
      const status = statusLabels[reading?.status] || (reading ? "" : "Offline · skipped");
      return `<div class="now-row now-humidity"><span><span>${esc(device.title)}</span>
        ${name ? `<span class="hint" title="${esc(name)}">${esc(name)}</span>` : ""}<span class="hint">${esc(values)}</span></span>
        <span>${result ? `<b>${esc(result)}</b>` : ""}${status ? `<span class="hint">${this._text(status)}</span>` : ""}</span></div>`;
    }).join("");
    return `<div class="${mixed ? "now-humidity-block" : ""}">
      ${mixed ? `<div class="now-h">${this._text("Humidifiers")}</div>` : ""}
      <div class="now-title"><span>${esc(title)}</span>${manual ? this._levelBars(settings.enabled ? settings.manual_level : 0, 3) : ""}</div>
      <div class="now-reason">${this._text(reason)}</div>
      ${rows}${sharedReadings ? `<div class="now-h">${this._text("Humidity sensors")}</div>${sharedReadings}` : ""}</div>`;
  }

  // --- device page: control helpers -------------------------------------------
  // Each takes a controls key ("select.auto_mode", ...) and renders nothing when
  // the device has no such entity, so a section shows what the model has.

  _state(key) {
    const entityId = this._page?.controls?.[key];
    return entityId ? this._hass?.states?.[entityId] || null : null;
  }

  _pageFan() {
    return this._state("fan.fan") || this._state("fan.humidifier");
  }

  _humidifier() {
    return isHumidifier(this._page?.model);
  }

  _usable(st) {
    return Boolean(st) && st.state !== "unavailable" && st.state !== "unknown";
  }

  _number(key) {
    const st = this._state(key);
    const value = st ? parseFloat(st.state) : NaN;
    return Number.isNaN(value) ? null : value;
  }

  // attributes for a button that calls a service on one entity
  _svc(domain, service, entityId, args, confirmText) {
    return `data-action="svc" data-domain="${domain}" data-service="${service}" data-entity="${esc(
      entityId,
    )}" data-args="${esc(JSON.stringify(args || {}))}"${
      confirmText ? ` data-confirm="${esc(confirmText)}"` : ""
    }`;
  }

  _setting(label, hint, control, dim) {
    return `<div class="setting${dim ? " dim" : ""}">
      <div class="s-label">${esc(label)}${hint ? `<div class="hint">${esc(hint)}</div>` : ""}</div>
      <div class="s-control">${control}</div>
    </div>`;
  }

  _toggle(key, label, hint, { dim = false } = {}) {
    const st = this._state(key);
    if (!st) return "";
    const on = st.state === "on";
    const off = !this._usable(st) || dim || Boolean(this._mcuIssue(this._page));
    return this._setting(
      label,
      hint,
      `<button class="switch${on ? " on" : ""}" role="switch" aria-checked="${on}" aria-label="${esc(
        label,
      )}" ${off ? "disabled" : ""} ${this._svc("switch", on ? "turn_off" : "turn_on", st.entity_id)}><span></span></button>`,
      dim,
    );
  }

  _choices(key, label, hint, { dim = false, labels = {} } = {}) {
    const st = this._state(key);
    if (!st) return "";
    const off = !this._usable(st) || dim || Boolean(this._mcuIssue(this._page));
    const buttons = (st.attributes.options || [])
      .map(
        (option) =>
          `<button class="seg${option === st.state ? " on" : ""}" ${off ? "disabled" : ""} ${this._svc(
            "select",
            "select_option",
            st.entity_id,
            { option },
          )}>${this._text(labels[option] || option)}</button>`,
      )
      .join("");
    return this._setting(label, hint, `<div class="segs">${buttons}</div>`, dim);
  }

  // `also`: a second number entity set to the same value (see the room size);
  // `preset`: {fan, mode}, a running fan goes to that mode first (a humidifier's target)
  _slider(key, label, hint, { dim = false, unit, also, preset } = {}) {
    const st = this._state(key);
    if (!st) return "";
    const alsoEntity = also ? this._page?.controls?.[also] : null;
    const a = st.attributes;
    const value = parseFloat(st.state);
    const known = !Number.isNaN(value);
    const off = !this._usable(st) || dim || Boolean(this._mcuIssue(this._page));
    const shown = known ? `${this._formatNumber(value)}${(unit ?? a.unit_of_measurement) ? ` ${unit ?? a.unit_of_measurement}` : ""}` : "—";
    return this._setting(
      label,
      hint,
      `<div class="slider"><input type="range" min="${esc(a.min)}" max="${esc(a.max)}" step="${esc(
        a.step || 1,
      )}" value="${esc(known ? value : a.min)}" data-number="${esc(st.entity_id)}"${
        alsoEntity ? ` data-also="${esc(alsoEntity)}"` : ""
      }${preset ? ` data-mode-fan="${esc(preset.fan)}" data-mode="${esc(preset.mode)}"` : ""} aria-label="${esc(
        label,
      )}" ${off ? "disabled" : ""}><span class="val">${esc(shown)}</span></div>`,
      dim,
    );
  }

  _stepper(key, label, hint, { dim = false, format } = {}) {
    const st = this._state(key);
    if (!st) return "";
    const a = st.attributes;
    const value = parseFloat(st.state);
    const known = !Number.isNaN(value);
    const off = !this._usable(st) || dim || Boolean(this._mcuIssue(this._page)) || !known;
    const step = Number(a.step) || 1;
    const show = format || ((v) => `${this._formatNumber(v)}${a.unit_of_measurement ? ` ${a.unit_of_measurement}` : ""}`);
    const button = (delta, text) => {
      const next = Math.min(Number(a.max), Math.max(Number(a.min), value + delta));
      return `<button class="step" aria-label="${delta < 0 ? this._t("Less") : this._t("More")}" ${
        off || next === value ? "disabled" : ""
      } ${this._svc("number", "set_value", st.entity_id, { value: next })}>${text}</button>`;
    };
    return this._setting(
      label,
      hint,
      `<div class="stepper">${button(-step, "−")}<span class="val">${
        known ? esc(show(value)) : "—"
      }</span>${button(step, "+")}</div>`,
      dim,
    );
  }

  _readout(key, label, { unit, format } = {}) {
    const st = this._state(key);
    if (!st) return "";
    const value = this._usable(st)
      ? format
        ? format(st.state)
        : `${this._t(st.state)}${(unit ?? st.attributes.unit_of_measurement) ? ` ${unit ?? st.attributes.unit_of_measurement}` : ""}`
      : "—";
    return this._setting(label, "", `<span class="readout">${esc(value)}</span>`);
  }

  // a reading: whole numbers (a sensor's "783.0" is 783); `level`: the 1-4
  // air quality level, shown as a word beside it
  _tile(key, label, { level } = {}) {
    const st = this._state(key);
    if (!st) return "";
    const ok = this._usable(st);
    const number = parseFloat(st.state);
    const value = !ok ? "—" : Number.isFinite(number) ? this._formatNumber(Math.round(number)) : st.state;
    const unit = ok ? st.attributes.unit_of_measurement || "" : "";
    const badge = ok && level ? `<span class="aqi-badge q${level}">${this._text(AQI_WORDS[level])}</span>` : "";
    return `<div class="tile"><div class="t-label">${esc(label)}</div><div class="t-val">${esc(value)}${
      unit ? `<span class="unit">${esc(unit)}</span>` : ""
    }${badge}</div></div>`;
  }

  // `action`: a button on the right of the heading (the timer's Cancel)
  _section(title, rows, hint, action = "") {
    const body = rows.filter(Boolean).join("");
    if (!body) return "";
    return `<div class="card section">
      <div class="sec-head"><div><h2>${esc(title)}</h2>${hint ? `<div class="hint">${esc(hint)}</div>` : ""}</div>${action}</div>
      ${body}
    </div>`;
  }

  _subhead(text) {
    return `<div class="subhead">${esc(text)}</div>`;
  }

  // --- device page: sections ---------------------------------------------------

  _devicePage() {
    if (this._pageError)
      return `<div class="card empty"><p class="bad">${esc(this._pageError)}</p>
        <button class="btn" data-action="page-retry">Try again</button></div>`;
    const page = this._page;
    if (!page) return `<div class="card empty"><span class="spinner"></span> Loading…</div>`;
    const haDevice = `/config/devices/device/${page.device_id}`;
    const haLink = `<button class="btn" data-action="navigate" data-path="${esc(haDevice)}">${icon(
      "open",
    )}<span>Home Assistant device page</span></button>`;
    if (!page.supported)
      return `<div class="card empty">
        <div class="big-icon">${icon("purifier")}</div>
        <p>${page.model ? `The ${esc(page.model)}` : "This device"} has no settings page here yet.</p>
        <p class="muted">Its settings are on the Home Assistant device page.</p>
        ${haLink}
      </div>`;
    const settings = Object.keys(page.controls).filter((key) => !key.startsWith("text_sensor."));
    if (!settings.length)
      return `<div class="card empty">
        <p>No settings of this device found.</p>
        <p class="muted">They are found by entity name, as the tuct/levoit configs name them${
          page.from_config ? " or as its config does" : ""
        }. Renamed entities are on the Home Assistant device page.</p>
        ${haLink}
      </div>`;
    return `${this._alerts()}
      ${this._hero()}
      ${this._groupBanner()}
      ${this._historyCard()}
      <div class="sections">
        ${
          this._humidifier()
            ? `${this._targetSection()}
        ${this._mistSection()}
        ${this._drySection()}
        ${this._timerSection()}
        ${this._nightLightSection()}
        ${this._displaySection()}
        ${this._waterSection()}
        ${this._filterSection()}`
            : `${this._autoSection()}
        ${this._sleepSection()}
        ${this._quietSection()}
        ${this._timerSection()}
        ${this._displaySection()}
        ${this._filterSection()}`
        }
        ${this._infoSection()}
      </div>`;
  }

  _alerts() {
    const alerts = [];
    const issue = this._mcuIssue(this._page);
    if (issue) alerts.push(issue);
    const noun = this._humidifier() ? "humidifier" : "purifier";
    if (this._state("binary_sensor.cover_open")?.state === "on")
      alerts.push(`The cover is open: the ${noun} stays off until it is closed.`);
    const water = this._water(this._device(this._pageName));
    if (water === "Tank out") alerts.push("The water tank is out.");
    else if (water)
      alerts.push(
        this._pageFan()?.state === "off"
          ? "The water tank is empty and the humidifier is off: refill it, then turn it on again."
          : "The water tank is empty: refill it.",
      );
    if (this._state("binary_sensor.cleaning_due")?.state === "on")
      alerts.push("Time to clean the tank. Press Cleaning done below afterwards.");
    const error = this._state("text_sensor.error_message");
    if (this._usable(error) && !/^ok$/i.test(error.state)) alerts.push(`Error: ${error.state}`);
    if (this._state("binary_sensor.filter_low")?.state === "on")
      alerts.push("The filter is nearly used up: time for a new one.");
    return alerts.map((text) => `<div class="notice warn">${esc(text)}</div>`).join("");
  }

  _hero() {
    const fan = this._pageFan();
    const humid = this._humidifier();
    const levelSt = this._state("sensor.aqi");
    const level = this._usable(levelSt) ? aqiLevel(levelSt.state) : null;
    const tiles = [
      this._tile("sensor.pm25", "PM2.5"),
      this._tile("sensor.pm1_0", "PM1.0"),
      this._tile("sensor.pm10", "PM10"),
      // the 1-4 level on every model, with its word; the Eleva also has its 0-500 index
      this._tile("sensor.aqi", "AQI", { level }),
      this._tile("sensor.aqi_index", "AQI index"),
      this._tile("sensor.current_cadr", "CADR now"),
      this._tile("sensor.humidity", "Humidity"),
      this._tile("sensor.temperature", "Temperature"),
      this._tile("sensor.mist_level", "Mist now"),
    ].join("");
    let controls = "";
    if (fan) {
      const issue = this._mcuIssue(this._page);
      const usable = this._usable(fan) && !issue;
      const on = fan.state === "on";
      const a = fan.attributes;
      const step = Number(a.percentage_step) || 25;
      const count = Math.max(1, Math.round(100 / step));
      const level = on ? Math.round((Number(a.percentage) || 0) / step) : 0;
      const turbo = this._page.model === "ELEVA300X";
      const speedName = (n) => (turbo && n === count ? "Turbo" : humid ? `Mist ${n}` : `Speed ${n}`);
      // what it is doing, in words: "Running · Auto · Room Size · off in 1 h"
      const offline = !this._usable(fan) && fan.state !== "off";
      const autoMode = this._state("select.auto_mode");
      const timerLeft = timerLeftMinutes(this._state("text_sensor.timer_duration_remaining"));
      const doing = [];
      if (on) {
        if (a.preset_mode) doing.push(a.preset_mode);
        if (a.preset_mode === "Auto" && this._usable(autoMode)) doing.push(autoMode.state);
        else if ((!a.preset_mode || a.preset_mode === "Manual") && level) doing.push(speedName(level));
        // a humidifier's target mode: the humidity it runs to
        const target = this._number("number.humidity_target");
        if (humid && (a.preset_mode === "Auto" || a.preset_mode === "Humidity") && target !== null)
          doing.push(`to ${this._formatNumber(target)} %`);
        if (this._state("binary_sensor.target_reached")?.state === "on") doing.push("target reached");
        if (timerLeft > 0) doing.push(`off in ${formatMinutes(timerLeft)}`);
      }
      const status = offline ? "Offline" : on ? "Running" : "Off";
      const water = offline ? "" : this._water(this._device(this._pageName));
      const statusSub = offline ? "Not connected to Home Assistant" : doing.join(" · ");
      const speeds = Array.from({ length: count }, (_, i) => i + 1)
        .map(
          (n) =>
            `<button class="seg${n === level ? " on" : ""}" aria-label="${esc(speedName(n))}" ${usable ? "" : "disabled"} ${this._svc(
              "fan",
              "set_percentage",
              fan.entity_id,
              // floor: 2 of 3 speeds is 66 %, which Home Assistant maps to speed 2 (67 % would be 3)
              { percentage: Math.min(100, Math.floor(n * step)) },
            )}>${turbo && n === count ? "Turbo" : n}</button>`,
        )
        .join("");
      const presets = (a.preset_modes || [])
        .map(
          (mode) =>
            `<button class="seg${on && mode === a.preset_mode ? " on" : ""}" ${usable ? "" : "disabled"} ${this._svc(
              "fan",
              "set_preset_mode",
              fan.entity_id,
              { preset_mode: mode },
            )}>${this._text(mode)}</button>`,
        )
        .join("");
      // the speed buttons look pressed in Manual only; in Auto or Sleep they show
      // the speed it picked, dimmed (a click switches to Manual)
      const manual = on && (!a.preset_mode || a.preset_mode === "Manual");
      const photo = this._device(this._pageName)?.photo_url;
      controls = `<div class="hero-controls">${photo ? deviceTile(this._page.model, photo, "hero-photo") : ""}
        <button class="power${on ? " on" : ""}" aria-label="${this._text(on ? "Turn off" : "Turn on")}" title="${
          this._text(on ? "Turn off" : "Turn on")
        }" ${!issue && (usable || fan.state === "off") ? "" : "disabled"} ${this._svc(
          "fan",
          on ? "turn_off" : "turn_on",
          fan.entity_id,
        )}>${icon("power")}</button>
        <div class="hero-rows">
          <div class="hero-status"><span class="hs-title">${this._text(status)}</span>${
            water ? `<span class="chip warning">${water}</span>` : ""
          }${
            statusSub ? `<span class="hs-sub">${esc(statusSub)}</span>` : ""
          }</div>
          <div class="hero-segs">
            ${presets ? `<div class="segs" role="group" aria-label="Mode">${presets}</div>` : ""}
            <div class="segs${manual ? "" : " dim"}" role="group" aria-label="${humid ? "Mist level" : "Speed"}">${speeds}</div>
          </div>
        </div>
      </div>`;
    }
    const vent = this._slider("number.vent_angle", "Vent angle", "45° points up, 90° straight ahead");
    return `<div class="card hero">
      <div class="hero-main">
        ${controls}
        ${tiles ? `<div class="tiles">${tiles}</div>` : ""}
      </div>
      ${vent}
    </div>`;
  }


  _autoSection() {
    const mode = this._state("select.auto_mode");
    const roomSize = mode && /room|effic/i.test(mode.state);
    const highFan = this._state("text_sensor.auto_mode_room_size_high_fan");
    const highFanLeft = this._usable(highFan) && parseDuration(highFan.state) > 0;
    return this._section(
      this._t("Automatic"),
      [
        this._choices("select.auto_mode", this._t("Auto mode"), this._t("How Auto picks the speed. Choosing one switches the fan to Auto")),
        // The preset number is only remembered on the ESP (sent when Room
        // Size is picked); the room size number sends it to the purifier now.
        // Set both, so a change applies at once and survives a mode change.
        roomSize
          ? this._state("number.auto_profile_room_size_input")
            ? this._slider("number.auto_profile_room_size_input", this._t("Room size"), this._t("Auto runs for a room this size"), {
                also: "number.efficiency_room_size",
              })
            : this._slider("number.efficiency_room_size", this._t("Room size"), this._t("Auto runs for a room this size"))
          : "",
        highFanLeft ? this._readout("text_sensor.auto_mode_room_size_high_fan", this._t("High speed for another")) : "",
        this._toggle("switch.dynamic_manual", this._t("Dynamic manual"), this._t("In Manual, the speed goes up when the air gets bad")),
        this._toggle("switch.adaptive_start", this._t("Adaptive start"), this._t("Stored on the purifier; VeSync runs it in its cloud")),
      ],
    );
  }

  // Vital 200S: a custom sleep profile runs quick clean, then sleep, then the
  // daytime mode. On the Default profile the purifier ignores these settings.
  _sleepSection() {
    const profile = this._state("select.sleep_preference");
    if (!profile) return "";
    const dim = profile.state === "Default";
    const sleepLevel = (v) => (v >= 5 ? this._t("Auto") : this._t("Level {level}", { level: this._formatNumber(v) }));
    return this._section(
      this._t("Sleep"),
      [
        this._choices("select.sleep_preference", this._t("Sleep profile"), this._t("Custom1 / Custom2 use the steps below; Default uses the purifier's own")),
        dim ? `<div class="hint pad">${this._text("Pick Custom1 or Custom2 to change the steps below.")}</div>` : "",
        this._subhead(this._t("1 · Quick clean first")),
        this._toggle("switch.quick_clean", this._t("Quick clean"), this._t("Run fast for a while before sleep"), { dim }),
        this._stepper("number.quick_clean_minutes", this._t("For"), "", { dim, format: (v) => formatMinutes(v) }),
        this._stepper("number.quick_clean_fan_level", this._t("At level"), "", { dim, format: (v) => this._t("Level {level}", { level: this._formatNumber(v) }) }),
        this._subhead(this._t("2 · Sleep")),
        this._stepper("number.sleep_minutes", this._t("Sleep for"), "", { dim, format: (v) => formatMinutes(v) }),
        this._stepper("number.sleep_fan_level", this._t("At level"), "", { dim, format: sleepLevel }),
        this._subhead(this._t("3 · Then")),
        this._toggle("switch.daytime_enabled", this._t("Daytime mode"), this._t("Switch to a daytime mode when sleep ends"), { dim }),
        this._choices("select.daytime_fan_mode", this._t("Mode"), "", { dim }),
        this._stepper("number.daytime_fan_level", this._t("Level"), "", { dim, format: (v) => this._t("Level {level}", { level: this._formatNumber(v) }) }),
      ],
    );
  }

  // Eleva 300X: the purifier lowers the fan one level during its quiet period
  _quietSection() {
    if (!this._state("switch.quiet_period") && !this._state("switch.dynamic_sleep")) return "";
    const trigger = this._state("select.quiet_trigger");
    const byTime = trigger?.state === "Timer";
    const active = this._state("binary_sensor.quiet_active")?.state === "on";
    const start = this._state("number.quiet_start");
    const end = this._state("number.quiet_end");
    const time = (st) =>
      st
        ? `<input type="time" step="1800" value="${esc(
            this._usable(st) ? hoursToTime(parseFloat(st.state)) : "",
          )}" data-number="${esc(st.entity_id)}" ${this._usable(st) ? "" : "disabled"}>`
        : "";
    return this._section(
      this._t("Quiet period"),
      [
        this._toggle(
          "switch.quiet_period",
          this._t("Quiet period"),
          active ? this._t("Active now: the fan runs one level lower") : this._t("Runs the fan one level lower"),
        ),
        this._choices("select.quiet_trigger", this._t("Starts"), "", { labels: { Light: this._t("When dark"), Timer: this._t("At set times") } }),
        byTime && (start || end)
          ? this._setting(this._t("From – to"), "", `<div class="times">${time(start)}<span>–</span>${time(end)}</div>`)
          : "",
        this._toggle("switch.dynamic_sleep", this._t("Dynamic sleep"), this._t("In Sleep, the speed goes up when the air gets bad")),
      ],
    );
  }

  _timerSection() {
    const timer = this._state("number.timer");
    if (!timer) return "";
    const left = timerLeftMinutes(this._state("text_sensor.timer_duration_remaining"));
    const total = parseDuration(this._state("text_sensor.timer_duration_initial")?.state) / 60;

    // the timer number counts minutes, or hours on the Superior 6000S
    const hours = timer.attributes.unit_of_measurement === "h";
    const max = (Number(timer.attributes.max) || (hours ? 12 : 1440)) * (hours ? 60 : 1);
    // "unknown" is a timer never set since the ESP started: the OasisMist 450S
    // and Classic 300S report it only then
    const fan = this._pageFan();
    const lv600s = this._page.model === "LV600S";
    const pending = lv600s && fan?.state === "off" && this._usable(timer) ? Number(timer.state) : 0;
    const queued = Number.isFinite(pending) && pending > 0;
    const running = left > 0 && !queued;
    const ready = this._usable(timer) || (timer.state === "unknown" && this._usable(fan));
    // these two count down on the ESP, which clears a timer while the unit is off
    const needsOn = ["OASISMIST450S", "CLASSIC300S"].includes(this._page.model) && fan?.state === "off";
    const usable = ready && !needsOn && !this._mcuIssue(this._page);
    // whole minutes (hours) the timer number takes, up to its max
    const presets = (hours ? [60, 120, 240, 480, 720] : [...(lv600s ? [1] : []), 30, 60, 120, 240, 480, 720]).filter((m) => m <= max);
    const set = (minutes, text, cls) =>
      `<button class="${cls}" ${usable ? "" : "disabled"} ${this._svc("number", "set_value", timer.entity_id, {
        value: hours ? minutes / 60 : minutes,
      })}>${esc(text)}</button>`;
    const status = running
      ? `<div class="timer-run">
          <div class="big">${esc(formatMinutes(left))} <span class="muted">left${
            total ? ` of ${esc(formatMinutes(total))}` : ""
          }</span></div>
          ${total ? `<div class="bar"><span style="width:${Math.min(100, Math.round((left / total) * 100))}%"></span></div>` : ""}
        </div>`
      : queued ? `<div class="muted pad">${this._text("{time} starts when switched on", { time: formatMinutes(pending) })}</div>`
      : `<div class="muted pad">${this._text(needsOn
          ? "No timer running. Turn the humidifier on to set one."
          : this._humidifier()
            ? "No timer running. Pick a time to turn the humidifier off."
            : "No timer running. Pick a time to turn the purifier off.")}</div>`;
    return this._section(
      this._t("Timer"),
      [
        status,
        `<div class="opts" role="group" aria-label="${running || queued ? "New timer" : "Turn off in"}">${presets
          .map((m) => set(m, formatMinutes(m), "opt"))
          .join("")}</div>`,
      ],
      "",
      running || queued ? set(0, this._t("Cancel"), "btn text") : "",
    );
  }

  _displaySection() {
    const dark = this._state("binary_sensor.dark_detected");
    const lightHint = dark && this._usable(dark)
      ? this._t("Dims the display in the dark (now: {light})", { light: this._t(dark.state === "on" ? "dark" : "light") })
      : this._t("Dims the display in the dark");
    return this._section(this._t("Display & panel"), [
      this._toggle("switch.display", this._t("Display"), this._t("The panel's lights")),
      this._toggle("switch.light_detect", this._t("Light detect"), lightHint),
      this._choices("select.nightlight", this._t("Night light"), ""),
      this._toggle("switch.aqi_ring_dim", this._t("Dim the AQI ring"), ""),
      this._toggle("switch.mute", this._t("Mute"), this._t("No beeps from the panel")),
      this._toggle("switch.child_lock", this._t("Child lock"), this._t("The buttons on the purifier do nothing")),
    ]);
  }

  // --- device page: humidifier sections ----------------------------------------
  // Power, mode and the mist level are the fan in the hero; the target, and
  // what the humidifier entity does not cover, below.

  // The mode that runs to the target (as for the humidifier entity): Auto on
  // the OasisMist 450S, Humidity on the LV600S and Superior 6000S, Auto or Sleep
  // on the Classic 300S. Named after it.
  _targetSection() {
    const fan = this._pageFan();
    const mode = fan?.attributes?.preset_mode;
    const classic = this._page.model === "CLASSIC300S";
    let targetMode = this._page.model === "OASISMIST450S" || classic ? "Auto" : "Humidity";
    if (classic && mode === "Sleep") targetMode = "Sleep";
    const autoOff = mode === "Auto" || (classic && mode === "Sleep");
    const autoOffOnly = classic ? "Only in Auto and Sleep" : "Only in Auto";
    return this._section(targetMode, [
      this._slider(
        "number.humidity_target",
        "Target humidity",
        mode === targetMode ? `${targetMode} mists to this` : `Setting it switches a running unit to ${targetMode}`,
        { preset: fan ? { fan: fan.entity_id, mode: targetMode } : undefined },
      ),
      // the levoit component sends auto-off in Auto only (Classic 300S: and Sleep)
      this._toggle(
        "switch.auto_off",
        "Auto off",
        autoOff ? "Stop misting at the target, the humidifier stays on" : autoOffOnly,
        { dim: !autoOff },
      ),
      this._choices("select.humidity_subtype", "Humidity mode", ""),
      this._choices("select.auto_profile", "Auto profile", ""),
    ]);
  }

  _mistSection() {
    return this._section("Mist", [
      this._stepper("number.warm_level", "Warm mist", "Heats the water for a warm mist", {
        format: (v) => (v ? `Level ${this._formatNumber(v)}` : "Off"),
      }),
    ]);
  }

  // Superior 6000S
  _drySection() {
    const word = (state) => (state === "on" ? "Drying" : "No");
    return this._section("Drying", [
      this._readout("binary_sensor.dry_active", "Now", { format: word }),
      this._choices("select.dry_level", "Dry level", ""),
      this._toggle("switch.auto_dry_power_off", "When switched off", "Dry automatically after power off"),
      this._toggle("switch.auto_dry_water_empty", "When the tank runs empty", "Dry automatically when the water runs out"),
    ]);
  }

  // an RGB light: on / off, brightness and colour, as far as the light supports them
  _nightLightSection() {
    const st = this._state("light.nightlight");
    if (!st) return "";
    const a = st.attributes;
    const on = st.state === "on";
    const off = !this._usable(st);
    const modes = a.supported_color_modes || [];
    const colour = modes.some((m) => ["rgb", "rgbw", "rgbww", "hs", "xy"].includes(m));
    const dimmable = colour || modes.some((m) => m !== "onoff");
    const rgb = Array.isArray(a.rgb_color) ? a.rgb_color : null;
    const hex = rgb ? `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}` : "#ffffff";
    const pct = on && a.brightness != null ? Math.max(1, Math.round(a.brightness / 2.55)) : null;
    const rows = [
      this._setting(
        "Night light",
        "",
        `<button class="switch${on ? " on" : ""}" role="switch" aria-checked="${on}" aria-label="Night light" ${
          off ? "disabled" : ""
        } ${this._svc("light", on ? "turn_off" : "turn_on", st.entity_id)}><span></span></button>`,
      ),
    ];
    if (dimmable)
      rows.push(
        this._setting(
          "Brightness",
          "",
          `<div class="slider"><input type="range" min="1" max="100" step="1" value="${esc(pct ?? 100)}" data-light="${esc(
            st.entity_id,
          )}" data-light-attr="brightness_pct" aria-label="Brightness" ${off ? "disabled" : ""}><span class="val">${
            pct === null ? "—" : `${pct} %`
          }</span></div>`,
          !on,
        ),
      );
    if (colour) {
      // the colours the panel's light button cycles through (OasisMist 450S)
      const swatches = [
        [206, 112, 204],
        [50, 255, 3],
        [67, 135, 237],
      ]
        .map(
          (c) =>
            `<button class="swatch" style="background:rgb(${c.join(",")})" aria-label="Colour ${c.join(" ")}" ${
              off ? "disabled" : ""
            } ${this._svc("light", "turn_on", st.entity_id, { rgb_color: c })}></button>`,
        )
        .join("");
      rows.push(
        this._setting(
          "Colour",
          "",
          `<div class="colours">${swatches}<input type="color" value="${esc(hex)}" data-light="${esc(
            st.entity_id,
          )}" data-light-attr="rgb_color" aria-label="Pick a colour" ${off ? "disabled" : ""}></div>`,
        ),
      );
    }
    return this._section("Night light", rows);
  }

  _waterSection() {
    const word = (onText, offText) => (state) => (state === "on" ? onText : offText);
    const done = this._state("button.cleaning_done");
    const reminder = this._state("switch.cleaning_reminder");
    const off = Boolean(reminder) && reminder.state !== "on";
    return this._section("Water & cleaning", [
      this._readout("binary_sensor.mcu_connection", this._t("MCU connection"), { format: word(this._t("Connected"), this._t("Disconnected")) }),
      this._readout("binary_sensor.mcu_fault", this._t("MCU fault"), { format: word(this._t("Fault"), "OK") }),
      this._readout("binary_sensor.tank_removed", "Tank", { format: word("Removed", "In place") }),
      this._readout("binary_sensor.water_tank_empty", "Water", {
        // out of water stays until the refill, see _water
        format: (state) => word("Empty", "OK")(this._water(this._device(this._pageName)) === "Tank empty" ? "on" : state),
      }),
      this._toggle(
        "switch.cleaning_reminder",
        "Cleaning reminder",
        "Due after the interval, if the tank had water when it last ran",
      ),
      this._stepper("number.cleaning_interval", "Every", "", {
        dim: off,
        format: (v) => `${this._formatNumber(v)} day${v === 1 ? "" : "s"}`,
      }),
      this._readout("binary_sensor.cleaning_due", "Cleaning", { format: word("Due", "Not due") }),
      done
        ? this._setting(
            "Tank cleaned?",
            "Starts the interval again",
            `<button class="btn" ${this._usable(done) || done.state === "unknown" ? "" : "disabled"} ${this._svc(
              "button",
              "press",
              done.entity_id,
              {},
            )}>Cleaning done</button>`,
          )
        : "",
    ]);
  }

  _filterSection() {
    const life = this._number("sensor.filter_life_left");
    const reset = this._state("button.reset_filter_stats");
    const bar =
      life === null
        ? ""
        : `<div class="filter-big${life < 5 ? " bad" : life < 20 ? " low" : ""}">
            <div class="big">${esc(this._formatNumber(Math.round(life)))}<span class="muted"> ${this._text("% left")}</span></div>
            <div class="bar"><span style="width:${Math.max(0, Math.min(100, life))}%"></span></div>
          </div>`;
    return this._section(
      this._t("Filter"),
      [
        bar,
        this._stepper("number.filter_lifetime_months", this._t("Filter lasts"), this._t("Used to work out the %"), {
          format: (v) => this._t(v === 1 ? "{count} month" : "{count} months", { count: this._formatNumber(v) }),
        }),
        reset
          ? this._setting(
              this._t("New filter fitted?"),
              this._t("Starts the filter life at 100 % again"),
              `<button class="btn" ${this._usable(reset) || reset.state === "unknown" ? "" : "disabled"} ${this._svc(
                "button",
                "press",
                reset.entity_id,
                {},
                this._t("Reset the filter life to 100 %? Do this after fitting a new filter."),
              )}>${this._text("Reset")}</button>`,
            )
          : "",
      ],
      this._t("Worked out on the ESP from the air moved, not measured"),
    );
  }

  // --- device page: history chart ----------------------------------------------

  // whose history is shown: the device page's or the group page's
  _historyKey() {
    if (this._view === "groupdetail") return this._detailId ? `group:${this._detailId}` : null;
    return this._pageName ? `device:${this._pageName}` : null;
  }

  // The recorder can supply either purifier statistics or recorded humidifier states.
  _historySeries() {
    if (this._view === "groupdetail") {
      const group = this._detailGroup();
      if (this._automation && !group?.members.length) return [];
      const entities = group?.entities || {};
      const series = GROUP_HISTORY_SERIES.filter((s) => entities[s.key]).map((s) => ({
        ...s,
        entity: entities[s.key],
      }));
      if (entities.level) series.push({ key: "band", title: "Level", band: true, entity: entities.level });
      return series;
    }
    const controls = this._page?.controls || {};
    if (this._humidifier())
      return HUMIDIFIER_HISTORY_SERIES.filter((s) => controls[s.key]).map((s) => ({ ...s, title: this._t(s.title), entity: controls[s.key] }));
    const series = HISTORY_SERIES.filter((s) => controls[s.key]).map((s) => ({ ...s, entity: controls[s.key] }));
    const level = controls["sensor.aqi"];
    const index = controls["sensor.aqi_index"];
    if (level || index)
      series.push({ key: "band", title: "AQI", band: true, entity: level || index, fromIndex: !level, index: index || null });
    return series;
  }

  // the band's level of a reading: the 1-4 sensor, or the level of the 0-500 index
  _bandLevel(s, value) {
    return s.fromIndex ? aqiIndexLevel(value) : aqiLevel(value);
  }

  // the ones switched on in the legend
  _shownSeries() {
    return this._historySeries().filter((s) => !this._histHidden.has(s.key));
  }

  // a legend chip: switches its chart on and off, and shows the reading now
  _legendChip(s) {
    const st = this._hass?.states?.[s.entity];
    const ok = this._usable(st);
    let now = "—";
    if (ok && s.band) {
      // the level and its word, "4 Poor" (the index without a level sensor: "232 Poor")
      const shownValue = this._formatNumber(Math.round(parseFloat(st.state)));
      now = `${shownValue} ${AQI_WORDS[this._bandLevel(s, st.state)] || ""}`.trim();
    } else if (ok) {
      const unit = st.attributes.unit_of_measurement || "";
      const scale = 10 ** (s.decimals ?? 0);
      now = `${this._formatNumber(Math.round(parseFloat(st.state) * scale) / scale)}${unit ? ` ${unit}` : ""}`;
    }
    const shown = !this._histHidden.has(s.key);
    const swatch = s.band
      ? `<span class="sw band"></span>`
      : `<span class="sw c-${s.color}${s.axis === "right" ? " line" : ""}"></span>`;
    return `<button class="lg${shown ? "" : " off"}" data-action="toggle-series" data-key="${esc(s.key)}" aria-pressed="${shown}" title="${
      shown ? "Hide" : "Show"
    } ${esc(s.title)}">${swatch}<span>${esc(s.title)}</span><b>${esc(now)}</b></button>`;
  }

  async _loadHistory() {
    const series = this._historySeries();
    if (!series.length || !this._hass) return;
    const name = this._historyKey();
    const rangeKey = this._historyRange;
    const range = HISTORY_RANGES[rangeKey];
    const end = Date.now();
    const start = end - range.ms;
    this._historyLoading = true;
    try {
      const raw = this._view === "device" && this._humidifier();
      const ids = [...new Set(series.flatMap((s) => [s.entity, s.index].filter(Boolean)))];
      const result = await this._hass.callWS({
        start_time: new Date(start).toISOString(),
        end_time: new Date(end).toISOString(),
        ...(raw ? {
          type: "history/history_during_period", entity_ids: ids,
          include_start_time_state: true, no_attributes: true, minimal_response: true,
        } : {
          type: "recorder/statistics_during_period", statistic_ids: ids,
          period: range.period, types: ["mean"],
        }),
      });
      if (name !== this._historyKey() || rangeKey !== this._historyRange) return;
      const data = {};
      for (const id of ids) {
        const points = result?.[id] || [];
        if (raw) {
          const samples = points.map((point) => [
            typeof point.lu === "number" ? point.lu * 1000 : Date.parse(point.last_updated),
            Number.parseFloat(point.s ?? point.state),
          ]).filter(([time]) => Number.isFinite(time));
          // Hold the latest recorded value at each chart interval. Missing
          // and unavailable readings remain gaps.
          const readings = [];
          let next = 0;
          let value;
          for (let time = start; time <= end; time += range.step) {
            while (next < samples.length && samples[next][0] <= time) value = samples[next++][1];
            if (Number.isFinite(value)) readings.push([time, value]);
          }
          data[id] = readings;
        } else {
          data[id] = points
            .map((point) => [typeof point.start === "number" ? point.start : Date.parse(point.start), point.mean])
            .filter(([time, value]) => Number.isFinite(time) && value != null);
        }
      }
      this._history = { name, range: rangeKey, start, end, at: Date.now(), data };
      this._historyError = null;
    } catch (err) {
      if (name === this._historyKey()) this._historyError = err?.message || String(err);
    } finally {
      this._historyLoading = false;
      this._render();
    }
  }

  _historyCard() {
    const series = this._historySeries();
    if (!series.length) return "";
    const h = this._history;
    const ranges = Object.entries(HISTORY_RANGES)
      .map(
        ([key, r]) =>
          `<button class="seg${key === this._historyRange ? " on" : ""}" data-action="history-range" data-range="${key}">${esc(
            this._t(r.label),
          )}</button>`,
      )
      .join("");
    const shown = this._shownSeries();
    let body;
    if (this._historyError && !h)
      body = `<div class="muted pad">History not available: ${esc(this._historyError)}</div>`;
    else if (!h) body = `<div class="muted pad"><span class="spinner"></span> Loading…</div>`;
    else if (!shown.length) body = `<div class="muted pad">Pick a reading above to see its history.</div>`;
    else {
      const stale = this._historyLoading || h.range !== this._historyRange;
      const band = shown.find((s) => s.band);
      const humid = this._view === "device" && this._humidifier();
      const plots = humid
        ? shown.map((series) => `<div class="hint pad">${esc(series.title)}</div>${this._plot([series], h)}`).join("")
        : this._plot(shown.filter((s) => !s.band), h);
      body = `<div class="hist${stale ? " stale" : ""}" tabindex="0" aria-label="${humid ? "Humidifier" : "Air quality"} history, ${esc(
        HISTORY_RANGES[h.range].label,
      )}; arrow keys move through the readings">
        ${plots}
        ${band ? `<div class="hist-row band-row"><div></div>${this._bandStrip(band, h)}<div></div></div>` : ""}
        ${this._timeAxis(h)}
        <div class="hist-tip" hidden></div>
      </div>`;
    }
    return `<div class="card history">
      <div class="hist-head">
        <h2>${this._text("History")}</h2>
        <div class="legend">${series.map((s) => this._legendChip(s)).join("")}</div>
        <div class="segs" role="group" aria-label="Range">${ranges}</div>
      </div>
      ${body}
    </div>`;
  }

  // the 1-4 level over time: a strip coloured by level (words in the tooltip)
  _bandStrip(s, h) {
    const points = h.data[s.entity] || [];
    // one block per run of the same level (adjoining pieces would show seams);
    // a gap of more than two periods (offline) ends a run
    const step = HISTORY_RANGES[h.range].step;
    const runs = [];
    for (const [t, v] of points) {
      const lvl = this._bandLevel(s, v);
      if (!lvl) continue;
      const run = runs[runs.length - 1];
      if (run && run.lvl === lvl && t - run.end <= step * 2.5) run.end = t + step;
      else runs.push({ lvl, start: t, end: t + step });
    }
    const rects = runs
      .map(({ lvl, start, end }) => {
        const x = this._x(start, h);
        const w = Math.max(0.5, this._x(Math.min(end, h.end), h) - x);
        return `<rect class="q${lvl}" x="${x.toFixed(1)}" y="0" width="${w.toFixed(2)}" height="10"></rect>`;
      })
      .join("");
    return `<svg class="hist-band" viewBox="0 0 ${CHART.width} 10" preserveAspectRatio="none" role="img" aria-label="${esc(
      this._t("Air quality level, {range}", { range: this._t(HISTORY_RANGES[h.range].label) }),
    )}">${rects}<line class="xhair" y1="0" y2="10" x1="0" x2="0" visibility="hidden"></line></svg>`;
  }

  _x(t, h) {
    return ((t - h.start) / (h.end - h.start)) * CHART.width;
  }

  // Up to two axes per row. Break plotted lines at gaps in the readings.
  _plot(series, h) {
    const { width, height, top, bottom } = CHART;
    const y = (max) => (v) => top + (1 - v / max) * (height - top - bottom);
    // a gap of more than two periods (device offline) breaks a line
    const gap = HISTORY_RANGES[h.range].step * 2.5;
    const runsOf = (points) => {
      const runs = [];
      for (const pt of points) {
        const run = runs[runs.length - 1];
        if (run && pt[0] - run[run.length - 1][0] <= gap) run.push(pt);
        else runs.push([pt]);
      }
      return runs;
    };
    const axes = { left: "", right: "" };
    const paths = [];
    let any = false;
    // series on one axis share its scale (a group's PM1, PM2.5 and PM10)
    const peak = { left: 0, right: 0 };
    for (const s of series)
      for (const [, v] of h.data[s.entity] || []) peak[s.axis] = Math.max(peak[s.axis], v);
    for (const s of series) {
      const points = h.data[s.entity] || [];
      if (!points.length) continue;
      any = true;
      const max = niceMax(peak[s.axis]);
      const yOf = y(max);
      const base = yOf(0);
      const line = (run) =>
        run.map(([t, v], i) => `${i ? "L" : "M"}${this._x(t, h).toFixed(1)},${yOf(v).toFixed(1)}`).join("");
      const runs = runsOf(points);
      if (s.area)
        paths.push(
          ...runs.map(
            (run) =>
              `<path class="area c-${s.color}" d="${line(run)}L${this._x(run[run.length - 1][0], h).toFixed(1)},${base}L${this._x(run[0][0], h).toFixed(1)},${base}Z"></path>`,
          ),
        );
      // a lone reading (between gaps) is a dot: a zero-length line with round caps
      paths.push(
        ...runs.map((run) =>
          run.length > 1
            ? `<path class="line c-${s.color}${s.axis === "right" ? " dashed" : ""}" d="${line(run)}"></path>`
            : `<path class="line dot c-${s.color}" d="${line(run)}h0.01"></path>`,
        ),
      );
      axes[s.axis] = [max, max / 2, 0]
        .map(
          (v) =>
            `<span class="ytick c-${s.color}" style="top:${((yOf(v) / height) * 100).toFixed(1)}%">${esc(this._formatNumber(v))}</span>`,
        )
        .join("");
    }
    if (!any) return `<div class="hist-empty muted">No history yet</div>`;
    const grid = [top, (top + height - bottom) / 2, height - bottom]
      .map((v) => `<line class="grid" x1="0" x2="${width}" y1="${v}" y2="${v}"></line>`)
      .join("");
    const label = series.map((s) => `${s.title}${s.axis === "right" ? " (right axis)" : ""}`).join(" and ");
    // PM2.5 underneath: its area must not cover the CADR line
    const order = (path) => (path.includes("c-pm") ? 0 : 1);
    paths.sort((a, b) => order(a) - order(b));
    return `<div class="hist-row"><div class="hist-y left" aria-hidden="true">${axes.left}</div>
      <svg class="hist-plot" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="${esc(
        `${label}, ${HISTORY_RANGES[h.range].label}`,
      )}">
        ${grid}
        ${paths.join("")}
        <line class="xhair" y1="0" y2="${height}" x1="0" x2="0" visibility="hidden"></line>
      </svg><div class="hist-y right" aria-hidden="true">${axes.right}</div></div>`;
  }

  // shared time axis under the charts: every few hours, every day at midnight,
  // or every Monday for 30 days
  _timeAxis(h) {
    const lang = language(this._hass);
    const { tick } = HISTORY_RANGES[h.range];
    const ticks = [];
    const at = new Date(h.start);
    if (tick < DAY_MS) {
      const hours = tick / HOUR_MS;
      at.setMinutes(0, 0, 0);
      at.setHours(Math.ceil((at.getHours() + 1) / hours) * hours);
      for (let t = at.getTime(); t <= h.end; t += tick)
        ticks.push([t, new Date(t).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" })]);
    } else {
      const days = tick / DAY_MS;
      at.setHours(24, 0, 0, 0);
      if (days === 7) at.setDate(at.getDate() + ((8 - at.getDay()) % 7));
      // by the calendar, so a tick stays at midnight across a clock change
      for (; at.getTime() <= h.end; at.setDate(at.getDate() + days))
        ticks.push([
          at.getTime(),
          days === 1
            ? at.toLocaleDateString(lang, { weekday: "short" })
            : at.toLocaleDateString(lang, { day: "numeric", month: "short" }),
        ]);
    }
    return `<div class="hist-row"><div></div><div class="hist-axis" aria-hidden="true">${ticks
      .map(
        ([t, text]) =>
          `<span class="xtick" style="left:${((this._x(t, h) / CHART.width) * 100).toFixed(2)}%">${esc(text)}</span>`,
      )
      .join("")}</div><div></div></div>`;
  }

  // the crosshair and tooltip are drawn into the rendered chart, not re-rendered
  _bindHistory() {
    const hist = this.shadowRoot?.querySelector?.(".hist");
    if (!hist || !this._history) return;
    const timeAt = (clientX) => {
      const rect = hist.querySelector(".hist-plot")?.getBoundingClientRect();
      if (!rect || !rect.width) return null;
      const h = this._history;
      return h.start + ((clientX - rect.left) / rect.width) * (h.end - h.start);
    };
    hist.addEventListener("pointermove", (ev) => this._showHover(timeAt(ev.clientX)));
    hist.addEventListener("pointerleave", () => this._showHover(null));
    hist.addEventListener("blur", () => this._showHover(null));
    hist.addEventListener("keydown", (ev) => {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      ev.preventDefault();
      const h = this._history;
      const step = HISTORY_RANGES[h.range].step * (ev.key === "ArrowLeft" ? -1 : 1);
      this._showHover(Math.min(h.end, Math.max(h.start, (this._hoverT ?? h.end) + step)));
    });
    if (this._hoverT !== null) this._showHover(this._hoverT);
  }

  _showHover(t) {
    const hist = this.shadowRoot?.querySelector?.(".hist");
    const h = this._history;
    if (!hist || !h) return;
    const tip = hist.querySelector(".hist-tip");
    const hairs = hist.querySelectorAll(".xhair");
    if (t === null || t < h.start || t > h.end) {
      this._hoverT = null;
      tip.hidden = true;
      hairs.forEach((line) => line.setAttribute("visibility", "hidden"));
      return;
    }
    // snap to the nearest reading of any series
    let snapped = null;
    for (const points of Object.values(h.data))
      for (const [pt] of points) if (snapped === null || Math.abs(pt - t) < Math.abs(snapped - t)) snapped = pt;
    if (snapped === null) return;
    this._hoverT = snapped;
    const x = this._x(snapped, h);
    hairs.forEach((line) => {
      line.setAttribute("x1", x);
      line.setAttribute("x2", x);
      line.setAttribute("visibility", "visible");
    });
    // values lead, names follow; text via textContent
    const lang = this._hass?.locale?.language;
    const when = new Date(snapped);
    tip.textContent = "";
    const time = document.createElement("div");
    time.className = "tip-time";
    const span = HISTORY_RANGES[h.range].ms;
    time.textContent =
      span <= DAY_MS
        ? when.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" })
        : span <= 7 * DAY_MS
          ? when.toLocaleString(lang, { weekday: "short", hour: "2-digit", minute: "2-digit" })
          : when.toLocaleString(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    tip.appendChild(time);
    const tolerance = HISTORY_RANGES[h.range].step / 2;
    for (const s of this._shownSeries()) {
      const hit = (h.data[s.entity] || []).find(([pt]) => Math.abs(pt - snapped) <= tolerance);
      const unit = this._hass?.states?.[s.entity]?.attributes?.unit_of_measurement || "";
      const row = document.createElement("div");
      row.className = "tip-row";
      const value = document.createElement("strong");
      if (s.band) {
        const index = s.index ? (h.data[s.index] || []).find(([pt]) => Math.abs(pt - snapped) <= tolerance) : null;
        const word = hit ? AQI_WORDS[this._bandLevel(s, hit[1])] || "—" : "—";
        value.textContent = index ? `${this._formatNumber(Math.round(index[1]))} · ${word}` : word;
      } else value.textContent = hit ? `${this._formatNumber(Math.round(hit[1] * 10) / 10)}${unit ? ` ${unit}` : ""}` : "—";
      const label = document.createElement("span");
      label.textContent = s.title;
      row.append(value, label);
      tip.appendChild(row);
    }
    tip.hidden = false;
    // keep the tooltip inside the chart: left of the crosshair past the middle.
    // Positioned in the plot column (an axis of 40px and a gap of 8px each side).
    const share = x / CHART.width;
    tip.style.left = share > 0.5 ? "" : `calc(48px + (100% - 96px) * ${share.toFixed(4)} + 12px)`;
    tip.style.right = share > 0.5 ? `calc(48px + (100% - 96px) * ${(1 - share).toFixed(4)} + 12px)` : "";
  }

  _infoSection() {
    const rows = [
      this._readout("text_sensor.model", this._t("Model")),
      this._readout("text_sensor.esp_version", this._t("Component")),
      this._readout("text_sensor.mcu_version", this._t("MCU firmware")),
      this._readout("text_sensor.error_message", this._t("Status")),
      this._readout("sensor.ambient_light", this._t("Ambient light")),
    ].filter(Boolean);
    if (!rows.length) return "";
    // open state kept here: the page re-renders on every state change
    return `<details class="card section info" ${this._infoOpen ? "open" : ""}>
      <summary class="sec-head" data-action="toggle-info" aria-expanded="${Boolean(this._infoOpen)}">
        <h2>${this._text("Info")}</h2>${icon("chevron")}
      </summary>
      ${rows.join("")}
      <div class="hint pad">${this._text("Settings found by entity name{source}.", { source: this._t(this._page.from_config ? ", as named in the device's config" : ", as the tuct/levoit configs name them") })}</div>
    </details>`;
  }

  // --- build log ----------------------------------------------------------------

  // The dialog shows the build's steps and its newest lines from the device
  // snapshot, so it follows a running build by itself; the full kept output
  // is fetched on request.
  _showLog(name) {
    const device = this._device(name);
    this._log = { name, title: device ? device.title : name, full: false, lines: null };
    this._logScroll = "end";
    this._render();
  }

  async _fetchLog() {
    if (!this._log || this._logFetching) return;
    this._logFetching = true;
    try {
      const result = await this._hass.callWS({ type: "levoit_esphome/build_log", name: this._log.name });
      if (this._log) this._log.lines = result.lines;
    } catch (err) {
      this._toast(this._t("Log: {reason}", { reason: err.message || err }));
    } finally {
      this._logFetching = false;
    }
    this._render();
  }

  async _toggleFullLog() {
    if (!this._log) return;
    this._log.full = !this._log.full;
    this._logScroll = "end";
    if (this._log.full) await this._fetchLog();
    else this._render();
  }

  _logDialog() {
    if (!this._log) return "";
    const { title, full } = this._log;
    const d = this._device(this._log.name);
    const building = Boolean(d?.building);
    const lines = full ? this._log.lines || [] : d?.build?.tail || [];
    const what = building ? this._text("running build") : d?.last_build ? this._text("last build, {time}", { time: this._time(d.last_build.at) }) : this._text("last build");
    return `<div class="backdrop" data-action="close-log">
      <div class="log" role="dialog" aria-label="${this._text("Build log of {device}", { device: title })}">
        <div class="log-head">
          <span>${esc(title)}: ${what}</span>
          <button class="btn" data-action="log-full" ${this._logFetching ? "disabled" : ""}>${full ? this._text("Last lines") : this._text("Full log")}</button>
          <button class="btn" data-action="close-log">${this._text("Close")}</button>
        </div>
        ${this._stepsList(d?.build)}
        <pre class="${full ? "full" : "tail"}">${lines.length ? logLines(lines) : "No output yet."}</pre>
      </div>
    </div>`;
  }
}

const STYLE = `
:host {
  display: block;
  min-height: 100vh;
  background: var(--primary-background-color);
  color: var(--primary-text-color);
  font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, Roboto, sans-serif));
  -webkit-font-smoothing: antialiased;
  /* accent text that reads on cards: the theme colour pulled towards the text colour */
  --lv-accent-text: color-mix(in srgb, var(--primary-color) 72%, var(--primary-text-color));
  --lv-track: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
  --lv-tile: rgba(127, 127, 127, 0.08);
  --lv-pm: var(--primary-color);
  --lv-pm1: #4fb3e8;
  --lv-pm10: #1a4f8b;
  --lv-cadr: #e65100;
  --lv-log-ok: #2e7d32; --lv-log-warn: #b26a00;
  /* air quality level 1-4: lighter to darker as well as green to red */
  --lv-q1: #43a047; --lv-q2: #c0ca33; --lv-q3: #ffa000; --lv-q4: #c62828;
  --lv-q1-bg: #e8f5e9; --lv-q1-fg: #1b5e20; --lv-q2-bg: #f1f8e9; --lv-q2-fg: #33691e;
  --lv-q3-bg: #fff3e0; --lv-q3-fg: #8a4b00; --lv-q4-bg: #ffebee; --lv-q4-fg: #b71c1c;
}
:host([dark]) {
  --lv-cadr: #ffa726;
  --lv-log-ok: #81c784; --lv-log-warn: #ffb74d;
  --lv-pm1: #8fd3f7;
  --lv-pm10: #5b8fd6;
  --lv-q4: #e53935;
  --lv-q1-bg: #1b3a1e; --lv-q1-fg: #a5d6a7; --lv-q2-bg: #2b3a1a; --lv-q2-fg: #c5e1a5;
  --lv-q3-bg: #3d2a10; --lv-q3-fg: #ffcc80; --lv-q4-bg: #421a1a; --lv-q4-fg: #ef9a9a;
}
h2 { margin: 0; font-size: 16px; font-weight: 500; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
a { color: var(--primary-color); text-decoration: none; }
a:hover { text-decoration: underline; }
svg { width: 24px; height: 24px; fill: currentColor; flex: none; }
.muted { color: var(--secondary-text-color); }
.bad { color: var(--error-color, #db4437); }
.warn-text { color: var(--warning-color, #ffa600); }
.mono { font-variant-numeric: tabular-nums; }

.toolbar {
  display: flex; align-items: center; gap: 4px;
  height: var(--header-height, 56px); padding: 0 8px 0 16px;
  background: var(--app-header-background-color, var(--primary-color));
  color: var(--app-header-text-color, var(--text-primary-color, #fff));
  border-bottom: var(--app-header-border-bottom, none);
  box-sizing: border-box; position: sticky; top: 0; z-index: 2;
}
.toolbar .title { flex: 1; font-size: 20px; font-weight: 400; margin-left: 8px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.icon-btn, .tb-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  background: none; border: none; color: inherit; cursor: pointer; font: inherit;
  border-radius: 20px; height: 40px;
}
.icon-btn { width: 40px; margin-left: -8px; }
.toolbar .icon-btn[data-action="check"] { margin-left: 0; }
.tb-btn { padding: 0 12px; font-size: 14px; font-weight: 500; }
.icon-btn:hover, .tb-btn:hover { background: rgba(127, 127, 127, 0.15); }
.icon-btn:disabled { opacity: 0.6; cursor: default; }

.content { max-width: 1400px; margin: 0 auto; padding: 16px; box-sizing: border-box; }
.summary { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 0; margin: 0 4px 12px; font-size: 14px; }
.summary .dot { margin: 0 10px; color: var(--secondary-text-color); }

.card {
  background: var(--ha-card-background, var(--card-background-color, #fff));
  border-radius: var(--ha-card-border-radius, 12px);
  border: 1px solid var(--ha-card-border-color, var(--divider-color, #e0e0e0));
  box-shadow: var(--ha-card-box-shadow, none);
  overflow: hidden;
}
.card-head { padding: 12px 16px; font-size: 14px; color: var(--secondary-text-color);
  border-bottom: 1px solid var(--divider-color); }
.empty { padding: 32px 24px; text-align: center; }
.empty p { margin: 8px auto; max-width: 560px; }
.big-icon svg { width: 48px; height: 48px; color: var(--secondary-text-color); }

table { width: 100%; border-collapse: collapse; font-size: 14px; }
th { text-align: left; font-weight: 500; color: var(--secondary-text-color); font-size: 12px;
  padding: 10px 8px; white-space: nowrap; border-bottom: 1px solid var(--divider-color); }
td { padding: 10px 8px; vertical-align: middle; border-bottom: 1px solid var(--divider-color); }
tbody tr:last-child td { border-bottom: none; }
th:first-child, td:first-child { padding-left: 16px; }
th:last-child, td:last-child { padding-right: 16px; }
tr.has-update td:first-child { box-shadow: inset 3px 0 0 var(--warning-color, #ffa600); }
/* the Air purifiers / Humidifiers heading rows */
tr.kind-row td { padding-top: 16px; font-size: 12px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.04em;
  color: var(--secondary-text-color); background: var(--secondary-background-color, rgba(127, 127, 127, 0.06)); }
.device .name { font-weight: 500; }
.sub { font-size: 12px; color: var(--secondary-text-color); margin-top: 2px; max-width: 280px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sub.ok { color: var(--success-color, #43a047); }
.sub.bad { color: var(--error-color, #db4437); }
td.actions { text-align: right; white-space: nowrap; }

select {
  font: inherit; font-size: 14px; color: var(--primary-text-color);
  background: var(--input-fill-color, var(--secondary-background-color, transparent));
  border: 1px solid var(--divider-color); border-radius: 8px; padding: 4px 8px;
}
select:disabled { opacity: 0.6; }

.btn {
  font: inherit; font-size: 14px; font-weight: 500; cursor: pointer;
  border-radius: 18px; padding: 6px 14px; margin-left: 4px;
  background: none; color: var(--primary-color);
  border: 1px solid var(--divider-color);
}
.btn:hover { background: rgba(127, 127, 127, 0.1); }
.btn.primary { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); }
.btn.primary:hover { filter: brightness(1.08); }
.btn:disabled { opacity: 0.5; cursor: default; filter: none; }
.btn.text { border-color: transparent; color: var(--lv-accent-text); }
.btn.icon-text { display: inline-flex; align-items: center; gap: 6px; }
.btn.icon-text svg { width: 18px; height: 18px; }

.releases { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 28px;
  padding: 14px 16px 14px 20px; margin-bottom: 16px; }
.rel { display: flex; flex-direction: column; gap: 2px; }
.rel-label { font-size: 12px; color: var(--secondary-text-color); }
.rel a { font-size: 14px; color: var(--lv-accent-text); }
.rel-when { font-size: 13px; margin-right: auto; }
.releases .btn { margin: 0; }
.card-head b { font-weight: 500; color: var(--primary-text-color); }
.fw { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.fw .mono, .fw a { font-size: 13px; }
.fw a { color: var(--lv-accent-text); }
.fw-arrow { width: 14px; height: 14px; color: var(--secondary-text-color); }
.fw-status { margin-top: 4px; }

.chip { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 500;
  padding: 3px 10px; border-radius: 12px; white-space: nowrap;
  background: rgba(127, 127, 127, 0.15); color: var(--secondary-text-color); }
.chip.success { background: rgba(67, 160, 71, 0.15); color: var(--success-color, #43a047); }
.chip.warning { background: rgba(255, 166, 0, 0.18); color: var(--warning-color, #ffa600); }
.chip.info { background: rgba(3, 155, 229, 0.15); color: var(--info-color, #039be5); }

.filter { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; }
.filter .bar { width: 48px; height: 6px; border-radius: 3px; background: rgba(127, 127, 127, 0.2); overflow: hidden; }
.filter .bar span { display: block; height: 100%; background: var(--success-color, #43a047); }
.filter.low .bar span { background: var(--warning-color, #ffa600); }
.filter.bad .bar span { background: var(--error-color, #db4437); }

.spinner { width: 12px; height: 12px; border-radius: 50%; display: inline-block;
  border: 2px solid currentColor; border-right-color: transparent;
  animation: spin 0.8s linear infinite; vertical-align: middle; }
.spinner.light { width: 18px; height: 18px; }
@keyframes spin { to { transform: rotate(360deg); } }

.footer { font-size: 12px; text-align: center; margin: 16px 0 8px; }
.notice { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px;
  margin: 0 0 12px; padding: 10px 16px; border-radius: 12px; font-size: 14px;
  background: rgba(3, 155, 229, 0.12); color: var(--primary-text-color); }
.notice .btn { margin-left: auto; }

.backdrop { position: fixed; inset: 0; z-index: 10; background: rgba(0, 0, 0, 0.45);
  display: flex; align-items: center; justify-content: center; padding: 16px; }
.log { background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-text-color); border-radius: 12px; width: min(1000px, 100%);
  max-height: 85vh; display: flex; flex-direction: column; overflow: hidden; }
.log-head { display: flex; align-items: center; gap: 8px; padding: 12px 16px;
  border-bottom: 1px solid var(--divider-color); font-weight: 500; }
.log-head span { flex: 1; }
.log pre { margin: 0; padding: 12px 16px; overflow: auto; font-size: 12px; line-height: 1.45;
  font-family: var(--code-font-family, ui-monospace, Menlo, Consolas, monospace);
  white-space: pre-wrap; word-break: break-word; box-sizing: border-box; }
.ln.ln-err { color: var(--error-color, #db4437); }
.ln.ln-warn { color: var(--lv-log-warn); }
.ln.ln-ok { color: var(--lv-log-ok); }
.ln.ln-step { color: var(--secondary-text-color); }
.ln-count { color: var(--lv-accent-text); }
b.lv-info { font-weight: 600; color: var(--lv-log-ok); }
b.lv-warning { font-weight: 600; color: var(--lv-log-warn); }
b.lv-error, b.lv-critical { font-weight: 600; color: var(--error-color, #db4437); }
b.lv-debug { font-weight: 600; color: var(--secondary-text-color); }
.wz-tail { margin: 0 0 8px; padding: 10px 12px; height: 11.5em; overflow: auto; box-sizing: border-box;
  font-size: 12px; line-height: 1.45; font-family: var(--code-font-family, ui-monospace, Menlo, Consolas, monospace);
  white-space: pre-wrap; word-break: break-word; border-radius: 10px; border: 1px solid var(--divider-color);
  background: var(--lv-tile); }
/* a fixed height, so the dialog does not jump as the lines come and go */
.log pre.tail { height: min(300px, 45vh); }
.log pre.full { height: min(640px, 65vh); }
/* the build's steps: mark, name, what it does or how it ended */
.steps { list-style: none; margin: 0; padding: 10px 16px; border-bottom: 1px solid var(--divider-color);
  display: grid; grid-template-columns: 20px auto minmax(0, 1fr); gap: 6px 12px; align-items: center;
  font-size: 13px; }
.steps li { display: contents; }
.steps .st { display: flex; justify-content: center; align-items: center; color: var(--secondary-text-color); }
.steps .st svg { width: 16px; height: 16px; fill: currentColor; }
.steps .sn { font-weight: 500; white-space: nowrap; }
.steps .sd { display: flex; align-items: center; gap: 8px; min-width: 0; color: var(--secondary-text-color); }
.steps .sd-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
.steps .queued .sn, .steps .queued .st { color: var(--disabled-text-color, var(--secondary-text-color)); }
.steps .done .st { color: var(--success-color, #43a047); }
.steps .failed .st, .steps .failed .sd { color: var(--error-color, #db4437); }
.steps .running .st { color: var(--info-color, #039be5); }
.dot-q { width: 6px; height: 6px; border-radius: 50%; background: currentColor; opacity: 0.6; }
.pbar { display: inline-block; flex: none; width: 140px; height: 6px; border-radius: 3px;
  background: rgba(127, 127, 127, 0.2); overflow: hidden; vertical-align: middle; }
.pbar span { display: block; height: 100%; background: var(--primary-color); transition: width 0.4s; }
.fw-status .pbar { width: 72px; margin-left: 8px; }

/* --- tabs and overview --- */
.tabs { display: flex; flex-wrap: wrap; gap: 4px; margin: 0 4px 16px; border-bottom: 1px solid var(--divider-color); }
.tab { font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; background: none; border: none;
  padding: 10px 14px; color: var(--secondary-text-color); border-bottom: 2px solid transparent; margin-bottom: -1px;
  display: inline-flex; align-items: center; gap: 6px; }
.tab:hover { color: var(--primary-text-color); }
.tab.on { color: var(--lv-accent-text); border-bottom-color: var(--primary-color); }
.tab-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px;
  padding: 0 6px; box-sizing: border-box; border-radius: 10px; font-size: 12px; font-weight: 500;
  background: var(--lv-q3-bg); color: var(--lv-q3-fg); }
.ov-summary { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 20px; margin: 0 4px 16px;
  font-size: 14px; color: var(--secondary-text-color); }
.ov-summary b { font-weight: 500; color: var(--primary-text-color); }
.ov-summary a { color: var(--lv-accent-text); }
.overview { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 16px; }
.overview-note { margin: 16px 4px 0; font-size: 14px; }
.ov-kind { margin: 24px 4px 10px; font-size: 14px; font-weight: 500; color: var(--secondary-text-color); }
.ov-kind:first-of-type { margin-top: 0; }
.dcard { padding: 16px; cursor: pointer; outline: none; transition: border-color 0.15s, box-shadow 0.15s;
  display: flex; flex-direction: column; gap: 14px;
  background: var(--ha-card-background, var(--card-background-color, #fff));
  border-radius: var(--ha-card-border-radius, 12px);
  border: 1px solid var(--ha-card-border-color, var(--divider-color, #e0e0e0)); }
.dcard:hover { border-color: var(--primary-color); box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08); }
.dcard.humidifier { cursor: default; }
.dcard.humidifier [data-action="navigate"] { cursor: pointer; }
.dcard:focus-visible { box-shadow: 0 0 0 2px var(--primary-color); }
.dc-top { display: flex; align-items: center; gap: 12px; }
.dev-tile { width: 44px; height: 44px; border-radius: 12px; flex: none; display: inline-flex; align-items: center;
  justify-content: center; background: var(--lv-track); }
.dcard.on .dev-tile { background: color-mix(in srgb, var(--primary-color) 16%, transparent); }
.dcard.offline .dev-tile { opacity: 0.5; }
.dev-img { width: 34px; height: 34px; flex: none; fill: none; stroke: var(--secondary-text-color);
  stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.dcard.on .dev-img { stroke: var(--lv-accent-text); }
.dc-name { flex: 1; min-width: 0; }
.dc-name .name { font-size: 16px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dc-sub { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-top: 3px;
  font-size: 12px; color: var(--secondary-text-color); }
.dc-flags { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 6px; }
.dc-filter { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; font-variant-numeric: tabular-nums;
  color: var(--primary-text-color); }
.dc-filter svg { width: 12px; height: 12px; color: var(--secondary-text-color); }
.dc-filter .bar { width: 28px; height: 4px; border-radius: 2px; background: var(--divider-color); overflow: hidden; }
.dc-filter .bar span { display: block; height: 100%; border-radius: 2px; background: var(--success-color, #43a047); }
.dc-filter.low .bar span { background: var(--warning-color, #ffa600); }
.dc-filter.bad .bar span { background: var(--error-color, #db4437); }
.dc-filter.low, .dc-filter.bad { color: var(--lv-q3-fg); }
.dc-tank { display: inline-flex; align-items: center; gap: 4px; min-width: 0; color: var(--secondary-text-color); }
.hero-status .dc-tank { font-size: 14px; }
.dc-tank svg { width: 14px; height: 14px; flex: none; }
.dc-tank.warning { color: var(--lv-q3-fg); }
.dc-tank.water svg { color: var(--lv-accent-text); }
.chip.bad-chip { background: var(--lv-q4-bg); color: var(--lv-q4-fg); padding: 1px 8px 1px 6px; }
.dot-i { width: 7px; height: 7px; border-radius: 50%; background: var(--error-color, #db4437); }
.dc-flags .chip { font-size: 11px; padding: 1px 8px; }
.low-water { color: var(--warning-color, #ffa600); font-weight: 500; }
.chip-btn { font: inherit; font-size: 12px; font-weight: 500; border: none; cursor: pointer; }
.chip-btn:hover { filter: brightness(0.95); }
.power.small { width: 44px; height: 44px; }
.power.small svg { width: 22px; height: 22px; }
.dc-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: auto; }
.dc-controls .segs { flex-wrap: nowrap; }
.humidifier-controls { container: lv-card-controls / inline-size; flex-wrap: wrap; }
.humidifier-controls > .lv-levels { flex: none; align-items: center; gap: 8px; }
.humidifier-controls .lv-warm-picker { gap: 4px; }
.humidifier-controls .lv-warm-picker .seg.sm { min-width: 28px; padding: 0 6px; }
.humidifier-controls .lv-warm-picker .seg.sm:first-child { min-width: 36px; }
@container lv-card-controls (width < 374px) {
  .lv-levels:has(.lv-warm-picker.expanded) + .mode-select { display: none; }
}
.seg.sm { font-size: 13px; height: 32px; padding: 0 10px; min-width: 32px; }
.lv-quick { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; min-width: 0; width: 100%; }
.lv-levels { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px 14px; }
.lv-level { display: flex; align-items: center; gap: 6px; min-width: 0; }
.lv-level-icon { display: inline-flex; flex: none; --mdc-icon-size: 18px;
  width: var(--mdc-icon-size); height: var(--mdc-icon-size); color: var(--secondary-text-color); }
.lv-level-icon.humidifying { color: var(--lv-accent-text); }
.lv-level-icon.heating { color: var(--lv-q3-fg); }
.lv-level-options > .seg.sm { padding: 0 8px; }
.mode-select { margin-left: auto; height: 36px; min-width: 100px; padding: 0 10px 0 14px; border-radius: 18px;
  font-weight: 500; font-size: 13px; background: var(--card-background-color, #fff); cursor: pointer; }
.mode-select:hover:not(:disabled) { border-color: var(--primary-color); }
.dc-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.dc-stat { padding: 10px 12px; border-radius: 10px; background: var(--lv-tile); min-width: 0; }
.dc-val { display: flex; align-items: center; gap: 6px; font-size: 20px; font-weight: 500;
  font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; }
.dcard.offline .dc-val { color: var(--secondary-text-color); }
.dc-label { font-size: 11px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.aqi-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
.aqi-dot.q1 { background: var(--lv-q1); } .aqi-dot.q2 { background: var(--lv-q2); }
.aqi-dot.q3 { background: var(--lv-q3); } .aqi-dot.q4 { background: var(--lv-q4); }
.aqi-badge { display: inline-flex; align-items: center; height: 22px; padding: 0 8px; margin-left: 8px;
  border-radius: 11px; font-size: 12px; font-weight: 500; vertical-align: middle; }
.aqi-badge.q1 { background: var(--lv-q1-bg); color: var(--lv-q1-fg); }
.aqi-badge.q2 { background: var(--lv-q2-bg); color: var(--lv-q2-fg); }
.aqi-badge.q3 { background: var(--lv-q3-bg); color: var(--lv-q3-fg); }
.aqi-badge.q4 { background: var(--lv-q4-bg); color: var(--lv-q4-fg); }

/* --- device page --- */
.toolbar .back { margin-left: -8px; }
.page-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 4px 12px; }
.page-head .spacer { flex: 1; }
.page-head .btn, .empty .btn { display: inline-flex; align-items: center; gap: 6px; }
.page-head .btn svg, .empty .btn svg { width: 18px; height: 18px; }
.notice.warn { background: rgba(255, 166, 0, 0.16); }
.hint { font-size: 12px; font-weight: 400; color: var(--secondary-text-color); margin-top: 2px; }
.hint.pad, .muted.pad { padding: 4px 16px 12px; }

.hero { padding: 20px; margin-bottom: 16px; }
.hero-main { display: flex; flex-wrap: wrap; align-items: center; gap: 24px 32px; }
.hero-controls { display: flex; align-items: center; gap: 18px; flex: 1 1 420px; min-width: 0; }
.lv-hero-controls { flex-basis: max-content; }
.hero-rows { flex: 1; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.hero-status { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 10px; }
.hs-title { font-size: 22px; font-weight: 500; }
.hs-sub { font-size: 14px; color: var(--secondary-text-color); }
.hero-segs { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; }
.power { width: 72px; height: 72px; border-radius: 50%; cursor: pointer; flex: none;
  border: 1.5px solid var(--divider-color); background: none; color: var(--secondary-text-color);
  display: inline-flex; align-items: center; justify-content: center; transition: background 0.15s, box-shadow 0.15s; }
.power svg { width: 32px; height: 32px; }
.power.on { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color);
  box-shadow: 0 4px 14px color-mix(in srgb, var(--primary-color) 40%, transparent); }
.power.small.on { box-shadow: none; }
.power:disabled { opacity: 0.45; cursor: default; }
.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; flex: 1 1 420px; }
.tile { padding: 12px 14px; border-radius: 10px; background: var(--lv-tile); min-width: 0; }
.t-val { font-size: 26px; font-weight: 500; font-variant-numeric: tabular-nums; margin-top: 2px; white-space: nowrap; }
.t-val .unit { font-size: 13px; font-weight: 400; color: var(--secondary-text-color); margin-left: 4px; }
.t-label { font-size: 12px; color: var(--secondary-text-color); }
.hero .setting { padding: 16px 0 0; margin-top: 16px; border-top: 1px solid var(--divider-color); }

/* segmented buttons: a track with the picked one raised */
.segs { display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 3px; border-radius: 20px; background: var(--lv-track); }
.seg { font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; height: 34px; padding: 0 14px;
  border-radius: 17px; border: 0; background: none; color: var(--secondary-text-color); min-width: 40px; white-space: nowrap; }
.seg:hover:not(:disabled) { color: var(--primary-text-color); }
.seg.on { background: var(--card-background-color, #fff); color: var(--lv-accent-text);
  box-shadow: inset 0 0 0 1.5px var(--primary-color), 0 1px 2px rgba(0, 0, 0, 0.12); }
.seg:disabled { opacity: 0.45; cursor: default; }
.segs.dim .seg.on { box-shadow: inset 0 0 0 1.5px var(--divider-color); color: var(--secondary-text-color); }
.opts { display: flex; flex-wrap: wrap; gap: 8px; padding: 4px 20px 16px; }
.opt { font: inherit; font-size: 14px; cursor: pointer; height: 36px; min-width: 44px; padding: 0 14px;
  border-radius: 18px; border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); }
.opt:hover:not(:disabled) { border-color: var(--primary-color); color: var(--lv-accent-text); }
.opt:disabled { opacity: 0.45; cursor: default; }

.sections { columns: 2 420px; column-gap: 16px; }
.section { break-inside: avoid; margin-bottom: 16px; }
.sec-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px 8px; }
.sec-head .btn { margin: -8px -8px -8px 0; }
details.section > summary { cursor: pointer; list-style: none; display: flex; align-items: center; justify-content: space-between; }
details.section > summary svg { color: var(--secondary-text-color); transition: transform 0.15s; }
details.section[open] > summary svg { transform: rotate(180deg); }
details.section > summary:hover { background: rgba(127, 127, 127, 0.06); }
details.section > summary::-webkit-details-marker { display: none; }
details.section > summary { padding-bottom: 12px; }
details.section[open] > summary { padding-bottom: 8px; }
.subhead { padding: 14px 20px 2px; font-size: 12px; font-weight: 500; text-transform: uppercase;
  letter-spacing: 0.04em; color: var(--secondary-text-color); border-top: 1px solid var(--divider-color); }
.setting { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 20px;
  border-top: 1px solid var(--divider-color); }
.subhead + .setting { border-top: none; }
.setting.dim .s-label { opacity: 0.55; }
.s-label { font-size: 15px; min-width: 0; }
.s-label .hint { font-size: 13px; }
.s-control { flex: none; max-width: 65%; display: flex; justify-content: flex-end; }
.readout { font-variant-numeric: tabular-nums; color: var(--secondary-text-color); text-align: right; }

.switch { position: relative; width: 46px; height: 26px; border-radius: 13px; cursor: pointer; padding: 0;
  border: none; background: rgba(127, 127, 127, 0.55); transition: background 0.15s; flex: none; }
.switch span { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%;
  background: #fff; transition: transform 0.15s; }
.switch.on { background: var(--primary-color); }
.switch.on span { transform: translateX(20px); }
.switch:disabled { opacity: 0.45; cursor: default; }

.slider { display: flex; align-items: center; gap: 10px; }
.slider input { width: 160px; accent-color: var(--primary-color); }
.val { font-variant-numeric: tabular-nums; min-width: 64px; text-align: right; font-size: 14px; }
.stepper { display: inline-flex; align-items: center; gap: 6px; }
.colours { display: inline-flex; align-items: center; gap: 8px; }
.colours .swatch { width: 26px; height: 26px; border-radius: 50%; border: 2px solid var(--divider-color, rgba(127, 127, 127, 0.3)); padding: 0; cursor: pointer; }
.colours .swatch:disabled { opacity: 0.4; cursor: default; }
.colours input[type="color"] { width: 34px; height: 28px; padding: 0; border: none; background: none; cursor: pointer; }
.stepper .val { min-width: 80px; text-align: center; }
.step { width: 40px; height: 40px; border-radius: 50%; cursor: pointer; font: inherit; font-size: 18px; line-height: 1;
  border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); }
.step:hover:not(:disabled) { background: rgba(127, 127, 127, 0.1); }
.step:disabled { opacity: 0.4; cursor: default; }
.times { display: inline-flex; align-items: center; gap: 6px; }
.times input { font: inherit; font-size: 14px; color: var(--primary-text-color); padding: 4px 6px;
  background: var(--input-fill-color, var(--secondary-background-color, transparent));
  border: 1px solid var(--divider-color); border-radius: 8px; }

.timer-run, .filter-big { padding: 8px 20px 16px; }
.timer-run .big, .filter-big .big { font-size: 34px; line-height: 1.1; font-weight: 500; font-variant-numeric: tabular-nums; }
.timer-run .big .muted, .filter-big .big .muted { font-size: 16px; font-weight: 400; }
.timer-run .big { font-size: 26px; }
.timer-run .bar, .filter-big .bar { height: 8px !important; border-radius: 4px !important; margin-top: 12px !important; }
.section .muted.pad { padding: 4px 20px 12px; font-size: 13px; }
.section .hint.pad { padding: 10px 20px 14px; border-top: 1px solid var(--divider-color); }
.timer-run .bar, .filter-big .bar { height: 6px; border-radius: 3px; margin-top: 8px; overflow: hidden;
  background: rgba(127, 127, 127, 0.2); }
.timer-run .bar span, .filter-big .bar span { display: block; height: 100%; background: var(--primary-color); }
.filter-big .bar span { background: var(--success-color, #43a047); }
.filter-big.low .bar span { background: var(--warning-color, #ffa600); }
.filter-big.bad .bar span { background: var(--error-color, #db4437); }

.history { margin-bottom: 16px; }
.hist-head { display: flex; align-items: center; gap: 10px 16px; flex-wrap: wrap; padding: 16px 20px 6px; }
.hist-head h2 { margin-right: auto; }
.legend { display: flex; flex-wrap: wrap; gap: 6px; }
.lg { font: inherit; font-size: 13px; display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 12px;
  border-radius: 17px; border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); cursor: pointer; }
.lg b { font-weight: 500; font-variant-numeric: tabular-nums; }
.lg:hover { border-color: var(--primary-color); }
.lg.off { opacity: 0.45; }
.lg.off .sw { background: none !important; box-shadow: inset 0 0 0 1.5px var(--secondary-text-color); }
.sw { width: 12px; height: 12px; border-radius: 3px; flex: none; }
.sw.c-pm { background: var(--lv-pm); } .sw.c-cadr { background: var(--lv-cadr); }
.sw.c-mist { background: var(--lv-q1); }
.sw.c-warm { height: 0; width: 14px; border-top: 2px dashed var(--lv-q4); border-radius: 0; }
.sw.band { width: 16px; height: 8px; border-radius: 2px;
  background: linear-gradient(90deg, var(--lv-q1) 25%, var(--lv-q2) 25% 50%, var(--lv-q3) 50% 75%, var(--lv-q4) 75%); }
.hist-band { display: block; width: 100%; height: 8px; border-radius: 4px; overflow: hidden; background: var(--lv-track); }
.hist-band .q1 { fill: var(--lv-q1); } .hist-band .q2 { fill: var(--lv-q2); }
.hist-band .q3 { fill: var(--lv-q3); } .hist-band .q4 { fill: var(--lv-q4); }
.hist-band .xhair { stroke: var(--primary-text-color); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.hist { position: relative; margin: 0 20px 14px; outline: none; transition: opacity 0.2s; }
.hist:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 4px; border-radius: 4px; }
.hist.stale { opacity: 0.5; }
.hist-row { display: grid; grid-template-columns: 40px 1fr 40px; column-gap: 8px; }
.band-row { margin-top: 6px; }
.hist-y { position: relative; }
.ytick { position: absolute; right: 8px; transform: translateY(-50%); font-size: 11px;
  color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
.hist-plot { display: block; width: 100%; height: 150px; overflow: visible; }
.hist-plot .area.c-pm { fill: var(--lv-pm); fill-opacity: 0.14; }
.hist-plot .line.c-pm { stroke: var(--lv-pm); }
.hist-plot .line.c-cadr { stroke: var(--lv-cadr); }
.hist-plot .line.c-mist { stroke: var(--lv-q1); }
.hist-plot .line.c-warm { stroke: var(--lv-q4); }
.hist-levels { margin-top: 14px; }
.hist-levels .hist-plot { height: 76px; }
.hist-plot .line.dashed { stroke-dasharray: 5 3; }
.hist-y.left .ytick { right: 0; }
.hist-y.right .ytick { left: 0; right: auto; }
.ytick.c-pm { color: var(--lv-accent-text); }
.ytick.c-cadr { color: var(--lv-cadr); }
.sw.c-cadr.line { height: 0; border-radius: 0; background: none; border-top: 2px dashed var(--lv-cadr); width: 14px; }
.hist-plot .grid { stroke: var(--divider-color); stroke-width: 1; vector-effect: non-scaling-stroke; }
.hist-plot .area { fill: var(--primary-color); fill-opacity: 0.1; stroke: none; }
.hist-plot .line { fill: none; stroke: var(--primary-color); stroke-width: 2; stroke-linejoin: round;
  stroke-linecap: round; vector-effect: non-scaling-stroke; }
.hist-plot .line.dot { stroke-width: 4; }
.hist-plot .xhair { stroke: var(--secondary-text-color); stroke-width: 1; vector-effect: non-scaling-stroke; }
.hist-empty { margin-left: 48px; padding: 8px 0; font-size: 13px; }
.hist-axis { position: relative; height: 20px; }
.xtick { position: absolute; top: 4px; transform: translateX(-50%); font-size: 11px; white-space: nowrap;
  color: var(--secondary-text-color); }
.hist-tip { position: absolute; top: 28px; z-index: 1; pointer-events: none; min-width: 120px;
  padding: 6px 10px; border-radius: 8px; font-size: 12px;
  background: var(--ha-card-background, var(--card-background-color, #fff));
  border: 1px solid var(--divider-color); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.18); }
.tip-time { color: var(--secondary-text-color); margin-bottom: 4px; }
.tip-row { display: flex; justify-content: space-between; gap: 12px; line-height: 1.6; }
.tip-row strong { font-weight: 600; font-variant-numeric: tabular-nums; }
.tip-row span { color: var(--secondary-text-color); }

/* purifier groups */
.grp-intro { max-width: 640px; font-size: 14px; }
.page-head .btn.primary svg { width: 18px; height: 18px; }
.groups { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 400px), 1fr)); gap: 16px; }
.gcard { padding: 16px 20px 12px; display: flex; flex-direction: column; gap: 12px; }
.gc-head { display: flex; align-items: flex-start; gap: 12px; }
.gc-title { flex: 1; min-width: 0; }
.gc-name { font-size: 18px; font-weight: 500; color: var(--primary-text-color); }
.gc-status { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px;
  padding: 12px 14px; border-radius: 10px; background: var(--lv-track); }
.gc-reason { font-size: 13px; color: var(--secondary-text-color); margin-top: 6px; }
.pill { display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 10px; border-radius: 12px;
  font-size: 12px; font-weight: 500; white-space: nowrap; background: var(--card-background-color, #fff);
  color: var(--secondary-text-color); }
.pill i { width: 7px; height: 7px; border-radius: 50%; background: var(--secondary-text-color); }
.pill.act { background: color-mix(in srgb, var(--primary-color) 14%, var(--card-background-color, #fff)); color: var(--lv-accent-text); }
.pill.act i { background: var(--primary-color); }
.pill.watch i { background: var(--success-color, #43a047); }
.pill.warn { background: var(--lv-q3-bg); color: var(--lv-q3-fg); }
.pill.warn i { background: var(--lv-q3); }
.lvl { display: inline-flex; gap: 3px; }
.lvl i { width: 22px; height: 8px; border-radius: 2px; background: var(--divider-color); }
.lvl i.f { background: var(--primary-color); }
.gc-mode { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.gc-mode .hint { margin: 0; }
.gc-member { display: flex; justify-content: space-between; gap: 12px; padding: 9px 0;
  border-top: 1px solid var(--divider-color); font-size: 14px; }
.gc-mname { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gc-member > span:last-child { white-space: nowrap; }
.accent { color: var(--lv-accent-text); font-weight: 500; }
.gc-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.gc-foot .btn { margin-left: auto; }
.sug-wrap { margin-top: 24px; }
.sug-wrap h2 { margin: 0 4px; }
.sug-wrap > .hint { margin: 2px 4px 12px; font-size: 13px; }
.sug { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; padding: 14px 20px; margin-bottom: 12px;
  border: 1px dashed var(--divider-color); border-radius: 12px; background: var(--card-background-color, #fff); }
.sug > svg { color: var(--secondary-text-color); }
.sug-text { flex: 1; min-width: 200px; }
.sug-name { font-size: 15px; font-weight: 500; }
.toolbar .subtitle { font-size: 12px; opacity: 0.8; line-height: 1.2; }
.toolbar .title:has(.subtitle) { line-height: 1.25; }
.tb-btn.strong { border: 1px solid currentColor; }

.group-chip { font: inherit; font-size: 12px; font-weight: 500; border: 0; cursor: pointer; }
.group-chip svg { width: 14px; height: 14px; }
.group-chip.act { background: color-mix(in srgb, var(--primary-color) 14%, transparent); color: var(--lv-accent-text); }
.group-chip:hover { filter: brightness(0.95); }
.group-banner { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; padding: 14px 20px; margin-bottom: 16px; }
.gb-icon { color: var(--lv-accent-text); display: inline-flex; }
.gb-text { flex: 1; min-width: 220px; }
.gb-title { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; font-size: 15px; }
.gb-title b { font-weight: 500; }
.gb-reason { font-size: 13px; color: var(--secondary-text-color); margin-top: 4px; }
.group-banner .btn { margin: 0; }
/* group editor */
.ged { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; }
.ged-main { flex: 999 1 560px; min-width: 0; display: flex; flex-direction: column; gap: 16px; }
.ged-main .section { margin: 0; overflow: visible; }
.ged-aside { flex: 1 1 300px; min-width: 0; position: sticky; top: calc(var(--header-height, 56px) + 16px); }
.now-note { padding: 8px 4px 0; }
.ged-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; padding: 8px 20px 16px; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--secondary-text-color); }
.inp { font: inherit; font-size: 15px; height: 40px; padding: 0 12px; border-radius: 8px; box-sizing: border-box;
  border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
.num { font: inherit; font-size: 14px; width: 68px; height: 34px; padding: 0 8px; border-radius: 8px; box-sizing: border-box;
  border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color);
  text-align: right; font-variant-numeric: tabular-nums; }
.inp:focus, .num:focus { outline: 2px solid var(--primary-color); outline-offset: -1px; border-color: transparent; }
.num-unit { display: inline-flex; align-items: center; gap: 8px; }
.inp.sm { height: 32px; font-size: 13px; padding: 0 6px; }
.num-unit .hint { margin: 0; }
.ged-modes { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
.sec-head .tag { margin-left: 8px; vertical-align: middle; }
.tag { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: 10px; font-size: 11px;
  font-weight: 500; background: var(--lv-track); color: var(--secondary-text-color); white-space: nowrap; }
.tag.sug { background: color-mix(in srgb, var(--primary-color) 14%, transparent); color: var(--lv-accent-text); }
.tag.err { background: var(--lv-q4-bg); color: var(--lv-q4-fg); }
.mem { display: flex; align-items: center; gap: 14px; padding: 10px 20px; border-top: 1px solid var(--divider-color); cursor: pointer; }
.mem.dis { cursor: default; opacity: 0.55; }
.mem input { width: 20px; height: 20px; margin: 0; accent-color: var(--primary-color); flex: none; }
.mem .dev-tile { width: 36px; height: 36px; border-radius: 10px; }
.mem .dev-tile svg { width: 28px; height: 28px; }
.mem-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.mem-name { font-size: 15px; }
.tags { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; }
.stype { display: flex; align-items: flex-start; gap: 16px; padding: 12px 20px; border-top: 1px solid var(--divider-color); }
.stype-label { width: 104px; flex: none; padding-top: 8px; font-size: 14px; font-weight: 500; }
.stype-chips { display: flex; flex-wrap: wrap; gap: 8px; flex: 1; min-width: 0; }
.stype-chips > .hint { padding-top: 9px; margin: 0; }
.schip { display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 4px 0 12px; border-radius: 18px;
  border: 1px solid var(--divider-color); font-size: 13px; white-space: nowrap; }
.schip b { font-weight: 500; }
.schip button { width: 28px; height: 28px; padding: 0; border-radius: 50%; border: 0; background: none; cursor: pointer;
  color: var(--secondary-text-color); display: inline-flex; align-items: center; justify-content: center; }
.schip button svg { width: 16px; height: 16px; }
.schip button:hover { background: var(--lv-track); color: var(--primary-text-color); }
.add-wrap { position: relative; padding: 12px 20px 16px; border-top: 1px solid var(--divider-color); }
.add-wrap > .btn { margin: 0; display: inline-flex; align-items: center; gap: 6px; }
.add-wrap > .btn svg { width: 18px; height: 18px; }
.stype-with-picker { flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.stype-with-picker .stype-label { padding-top: 0; }
.stype-with-picker .stype-chips { flex: 1 1 120px; }
.stype-with-picker .schip { max-width: 100%; box-sizing: border-box; }
.stype-with-picker .schip > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.stype-with-picker .schip > :not(span) { flex: none; }
.stype-with-picker .add-wrap { display: contents; }
.stype-with-picker .add-wrap > .btn { margin-left: auto; }
.stype-with-picker .menu { position: static; flex-basis: 100%; width: auto; box-shadow: none; }
.menu { position: absolute; top: 56px; left: 20px; z-index: 3; width: min(380px, calc(100% - 40px)); max-height: 320px;
  overflow: auto; padding: 6px; box-sizing: border-box; border-radius: 12px; background: var(--card-background-color, #fff);
  border: 1px solid var(--divider-color); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16); }
.menu .mh { padding: 8px 12px 4px; font-size: 11px; font-weight: 500; color: var(--secondary-text-color);
  text-transform: uppercase; letter-spacing: 0.04em; }
.menu button { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 40px;
  padding: 0 12px; border: 0; border-radius: 8px; background: none; color: var(--primary-text-color); font: inherit;
  font-size: 14px; text-align: left; cursor: pointer; }
.menu button:hover { background: var(--lv-track); }
.menu .hint { margin: 0; }
.mono-id { font-family: ui-monospace, monospace; font-size: 11px; color: var(--secondary-text-color);
  overflow: hidden; text-overflow: ellipsis; }
.menu-empty { padding: 6px 12px 10px; }
.tbl-scroll { overflow-x: auto; padding-right: 14px; }
.grid-tbl { display: grid; grid-template-columns: minmax(170px, 1fr) repeat(var(--cols), minmax(64px, auto));
  align-items: stretch; font-size: 14px; min-width: max-content; }
.grid-tbl > div { padding: 8px 6px; border-top: 1px solid var(--divider-color); white-space: nowrap;
  display: flex; align-items: center; justify-content: center; gap: 4px; font-variant-numeric: tabular-nums; }
.grid-tbl > .gh { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); border-top: 0; }
.grid-tbl > .gl { justify-content: flex-start; flex-wrap: wrap; padding-left: 20px; }
.grid-tbl .hint { margin: 0; }
.grid-tbl.mist-speeds .gh { white-space: normal; text-align: center; }
.rise { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; padding: 14px 20px;
  border-top: 1px solid var(--divider-color); font-size: 15px; }
.rise .hint { margin: 0; }
.stype .combine { flex: none; display: flex; align-items: center; gap: 8px; padding-top: 2px; }
.stype .combine .hint { margin: 0; }
.grid-tbl > .cur { background: color-mix(in srgb, var(--primary-color) 8%, transparent); }
.grid-tbl > .gh.lvh { flex-direction: column; gap: 0; }
.grid-tbl > .gh.lvh span { font-weight: 400; }
.grid-tbl.speeds .gl { flex-direction: column; align-items: flex-start; gap: 2px; }
.grid-tbl.speeds .gl .hint { font-size: 11px; }
.lgs { display: flex; flex-wrap: wrap; gap: 6px 16px; padding: 8px 20px 4px; }
.lg { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--secondary-text-color); }
.lg i { width: 12px; height: 12px; border-radius: 3px; }
.lg i.q1 { background: var(--lv-q1); } .lg i.q2 { background: var(--lv-q2); }
.lg i.q3 { background: var(--lv-q3); } .lg i.q4 { background: var(--lv-q4); }
.th-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; padding: 10px 20px 6px;
  border-top: 1px solid var(--divider-color); }
.th-row .stype-label { padding-top: 0; }
.ms { position: relative; height: 62px; flex: 1 1 360px; min-width: 0; }
.ms .trk { position: absolute; left: 10px; right: 10px; top: 28px; height: 8px; border-radius: 4px; }
.ms input { position: absolute; left: 0; top: 21px; width: 100%; height: 22px; margin: 0; padding: 0;
  -webkit-appearance: none; appearance: none; background: transparent; pointer-events: none; }
.ms input::-webkit-slider-runnable-track { background: transparent; height: 22px; }
.ms input::-moz-range-track { background: transparent; }
.ms input::-webkit-slider-thumb { -webkit-appearance: none; pointer-events: auto; width: 20px; height: 20px; margin-top: 1px;
  border-radius: 50%; background: var(--card-background-color); border: 2px solid var(--primary-text-color);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3); cursor: grab; }
.ms input::-moz-range-thumb { pointer-events: auto; width: 16px; height: 16px; border-radius: 50%;
  background: var(--card-background-color); border: 2px solid var(--primary-text-color); cursor: grab; }
.ms input:focus-visible::-webkit-slider-thumb { outline: 2px solid var(--primary-color); outline-offset: 2px; }
.humidity-scale input:focus { z-index: 1; }
.humidity-key { font-family: inherit; background: transparent; border: 1px solid var(--divider-color);
  color: var(--secondary-text-color); cursor: pointer; }
.humidity-key:focus-visible, .humidity-key:hover { color: var(--primary-text-color); border-color: var(--primary-color); }
.ms .mv { position: absolute; top: 2px; transform: translateX(-50%); font-size: 12px; font-weight: 600;
  white-space: nowrap; font-variant-numeric: tabular-nums; }
.ms .mt { position: absolute; top: 46px; transform: translateX(-50%); font-size: 10.5px;
  color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
.lmaps { display: flex; flex-wrap: wrap; gap: 6px; padding: 4px 0 8px; }
.lmap { display: inline-flex; align-items: center; height: 24px; padding: 0 8px; border-radius: 12px;
  font-size: 12px; font-weight: 500; white-space: nowrap; }
.lmap.q1 { background: var(--lv-q1-bg); color: var(--lv-q1-fg); }
.lmap.q2 { background: var(--lv-q2-bg); color: var(--lv-q2-fg); }
.lmap.q3 { background: var(--lv-q3-bg); color: var(--lv-q3-fg); }
.lmap.q4 { background: var(--lv-q4-bg); color: var(--lv-q4-fg); }
.gd { display: flex; flex-direction: column; gap: 16px; }
.gd-controls { margin: 0; padding: 20px; display: flex; flex-wrap: wrap; align-items: center; gap: 24px 32px; }
.gd-main { display: flex; align-items: center; gap: 18px; flex: 1 1 380px; min-width: 0; }
.gd-power { width: 72px; height: 72px; flex: none; border-radius: 50%; border: 1.5px solid var(--divider-color);
  background: transparent; color: var(--secondary-text-color); display: inline-flex; align-items: center;
  justify-content: center; cursor: pointer; padding: 0; }
.gd-power svg { width: 30px; height: 30px; }
.gd-power.on { background: var(--primary-color); border-color: var(--primary-color); color: #fff; }
.gd-state { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.gd-state .hint { margin: 0; }
.gd-title { font-size: 22px; font-weight: 500; }
.gd-segs { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
.gd-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 10px; flex: 1 1 520px; }
.gd-tile { background: var(--lv-track); border-radius: 10px; padding: 12px 14px; min-width: 0; }
.gd-tl { font-size: 12px; color: var(--secondary-text-color); }
.gd-tv { display: flex; align-items: baseline; gap: 6px; margin-top: 2px; }
.gd-tv b { font-size: 24px; font-weight: 500; }
.gd-tv span { font-size: 12px; color: var(--secondary-text-color); }
.gd-tn { display: flex; align-items: center; gap: 6px; margin-top: 4px; font-size: 11px; color: var(--secondary-text-color);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gd-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--divider-color); display: inline-block; }
.gd-dot.q1 { background: var(--lv-q1); } .gd-dot.q2 { background: var(--lv-q2); }
.gd-dot.q3 { background: var(--lv-q3); } .gd-dot.q4 { background: var(--lv-q4); }
.gd-dot.cadr { background: var(--lv-cadr); }
.gd-note { margin: -8px 4px 0; }
.gd .history { margin: 0; }
.gd-cols { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; }
.gd-card { margin: 0; overflow: hidden; min-width: 0; }
.gd-wide { flex: 999 1 600px; }
.gd-side { flex: 1 1 300px; }
.gd-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 16px 20px 10px; }
.gd-head h2 { margin: 0; font-size: 16px; font-weight: 500; }
.gd-head .hint { margin: 2px 0 0; }
.gd-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; padding: 12px 20px;
  border-top: 1px solid var(--divider-color); }
.gd-who { flex: 1 1 200px; min-width: 0; }
.gd-name { display: block; font-size: 15px; font-weight: 500; color: var(--primary-text-color); text-decoration: none;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gd-name:hover { color: var(--lv-accent-text); }
.gd-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 4px; }
.gd-meta .hint { margin: 0; }
.gd-chips { display: flex; flex-wrap: wrap; gap: 6px; flex: 1 1 220px; }
.gd-chip { gap: 6px; font-variant-numeric: tabular-nums; }
.gd-chip b { font-weight: 500; }
.gd-filter { flex: none; width: 112px; }
.gd-xrow { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 20px;
  border-top: 1px solid var(--divider-color); }
.sw.c-pm1 { background: var(--lv-pm1); } .sw.c-pm10 { background: var(--lv-pm10); }
.sw.c-pm1, .sw.c-pm10 { height: 0; border-radius: 0; width: 14px; border-top: 2px solid; background: none; }
.sw.c-pm1 { border-color: var(--lv-pm1); } .sw.c-pm10 { border-color: var(--lv-pm10); }
.hist-plot .line.c-pm1 { stroke: var(--lv-pm1); } .hist-plot .line.c-pm10 { stroke: var(--lv-pm10); }
.ytick.c-pm1, .ytick.c-pm10 { color: var(--lv-accent-text); }
.now-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: -6px -8px 0 0; }
.play { width: 40px; height: 40px; padding: 0; border-radius: 50%; border: 0; background: var(--primary-color);
  color: #fff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex: none; }
.play svg { width: 20px; height: 20px; }
.play:hover:not(:disabled) { filter: brightness(1.08); }
.play:disabled { opacity: 0.4; cursor: not-allowed; }
.err-line { padding: 8px 20px 12px; font-size: 13px; color: var(--error-color, #db4437); }
.now { padding: 18px 20px; }
.now-k { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: 0.04em; }
.now-title { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
  margin-top: 8px; font-size: 24px; font-weight: 500; }
.now-reason { font-size: 14px; color: var(--secondary-text-color); margin-top: 6px; }
.now-h { margin-top: 16px; font-size: 12px; font-weight: 500; color: var(--secondary-text-color); }
.now-row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--divider-color); font-size: 14px; }
.now-row > span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.now-row b { font-weight: 500; white-space: nowrap; }
.now-row > span:last-child { flex: none; white-space: nowrap; }
.now-row .hint { display: inline; margin: 0; }
.now-humidity-block { margin-top: 16px; padding-top: 4px; border-top: 1px solid var(--divider-color); }
.now-humidity > span { display: flex; flex-direction: column; gap: 3px; }
.now-humidity > span:first-child > span { overflow: hidden; text-overflow: ellipsis; }
.now-humidity > span:last-child { max-width: 44%; text-align: right; white-space: normal; }
.ged .sec-head { flex-wrap: wrap; }
.ged .segs { flex-wrap: nowrap; }
@media (max-width: 900px) {
  .ged-aside { position: static; }
}
@media (max-width: 600px) {
  .stype { flex-wrap: wrap; }
  .stype-label { width: auto; padding-top: 0; }
  .mem { padding: 10px 16px; }
  .tags { display: none; }
  .grid-tbl { grid-template-columns: minmax(84px, 1fr) repeat(var(--cols), minmax(48px, auto)); min-width: 0; }
  .grid-tbl > div { padding: 6px 3px; }
  .grid-tbl > .gl { padding-left: 16px; white-space: normal; }
  .grid-tbl .num { width: 50px; padding: 0 4px; }
}

@media (max-width: 600px) {
  .hero-controls { align-items: flex-start; flex-basis: 100%; }
  .power:not(.small) { width: 60px; height: 60px; }
  .tiles { flex-basis: 100%; }
  .hist-head h2 { flex-basis: 100%; }
  .setting { flex-wrap: wrap; }
  .s-control { max-width: 100%; }
  .slider input { width: 120px; }
}

@media (max-width: 1100px) {
  .tb-btn span { display: none; }
  .tb-btn { width: 40px; padding: 0; }
  table, tbody { display: block; }
  thead { display: none; }
  tr { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px;
    padding: 12px 16px; border-bottom: 1px solid var(--divider-color); }
  tbody tr:last-child { border-bottom: none; }
  tr.has-update { box-shadow: inset 3px 0 0 var(--warning-color, #ffa600); }
  tr.has-update td:first-child { box-shadow: none; }
  td { display: block; padding: 0 !important; border: none; }
  td[data-label]::before { content: attr(data-label); display: block; font-size: 11px;
    color: var(--secondary-text-color); margin-bottom: 1px; }
  td.device { grid-column: 1 / -1; }
  td.device::before { display: none !important; }
  tr.kind-row { display: block; padding: 8px 16px; }
  tr.kind-row td { padding: 0 !important; background: none; }
  td.device .name { font-size: 16px; }
  td.actions { grid-column: 1 / -1; text-align: left; display: flex; gap: 8px; margin-top: 4px; }
  td.actions .btn { margin: 0; flex: 1; }
}
@media (max-width: 420px) {
  .content { padding: 8px; }
  tr { grid-template-columns: 1fr; }
}

/* Add device: the wizard */
.wz { max-width: 880px; margin: 0 auto; }
.wz-progress { margin: 4px 0 18px; }
.wz-steps { display: flex; list-style: none; margin: 0; padding: 0; }
.wz-steps li { flex: 1 1 0; min-width: 0; position: relative; display: flex; justify-content: center; }
/* the line from the step before, between the two circles */
.wz-steps li::before { content: ""; position: absolute; top: 13px; left: calc(-50% + 18px); right: calc(50% + 18px);
  height: 2px; border-radius: 1px; background: var(--divider-color); }
.wz-steps li:first-child::before { content: none; }
.wz-steps li.done::before, .wz-steps li.on::before { background: var(--primary-color); }
.wz-step { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 0; max-width: 100%;
  font: inherit; color: inherit; background: none; border: 0; padding: 0; }
button.wz-step { cursor: pointer; }
.wz-dot { width: 28px; height: 28px; border-radius: 50%; box-sizing: border-box; flex: none;
  display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 500;
  font-variant-numeric: tabular-nums; border: 2px solid var(--divider-color);
  background: var(--card-background-color, #fff); color: var(--secondary-text-color);
  transition: box-shadow 0.15s, filter 0.15s; }
.wz-steps li.done .wz-dot { background: var(--primary-color); border-color: var(--primary-color);
  color: var(--text-primary-color, #fff); }
.wz-steps li.done .wz-dot svg { width: 16px; height: 16px; fill: currentColor; }
.wz-steps li.on .wz-dot { border-color: var(--primary-color); color: var(--lv-accent-text);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--primary-color) 18%, transparent); }
button.wz-step:hover .wz-dot { filter: brightness(1.1); box-shadow: 0 0 0 4px color-mix(in srgb, var(--primary-color) 14%, transparent); }
button.wz-step:focus-visible { outline: none; }
button.wz-step:focus-visible .wz-dot { box-shadow: 0 0 0 3px var(--primary-color); }
.wz-label { font-size: 12px; color: var(--secondary-text-color); max-width: 100%; padding: 0 2px; box-sizing: border-box;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wz-steps li.done .wz-label { color: var(--primary-text-color); }
.wz-steps li.on .wz-label { color: var(--lv-accent-text); font-weight: 500; }
.wz-now { display: none; }
@media (max-width: 600px) {
  .wz-label { display: none; }
  .wz-dot { width: 24px; height: 24px; font-size: 12px; }
  .wz-steps li::before { top: 11px; left: calc(-50% + 14px); right: calc(50% + 14px); }
  .wz-now { display: block; text-align: center; font-size: 13px; font-weight: 500; color: var(--lv-accent-text); margin-top: 10px; }
}
.wz-card { padding: 4px 0 8px; }
.wz-head { padding: 16px 20px 8px; }
.wz-head h2 { font-size: 18px; }
.wz-head .hint { font-size: 13px; margin: 6px 0 0; max-width: 680px; }
.wz-head a, .wz-custom a { color: var(--lv-accent-text); }
.wz-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr)); gap: 10px; padding: 8px 20px 16px; }
.wz-opt { display: flex; align-items: center; gap: 12px; padding: 12px; font: inherit; text-align: left; cursor: pointer;
  border-radius: 12px; border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); }
.wz-opt:hover:not(:disabled) { border-color: var(--primary-color); }
.wz-opt.on { border-color: var(--primary-color); box-shadow: inset 0 0 0 1px var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 6%, transparent); }
.wz-opt.on .dev-tile { background: color-mix(in srgb, var(--primary-color) 16%, transparent); }
.wz-opt:disabled { opacity: 0.5; cursor: default; }
.wz-opt .dev-tile svg:not(.dev-img) { width: 26px; height: 26px; fill: var(--secondary-text-color); }
.wz-opt.on .dev-tile svg:not(.dev-img) { fill: var(--lv-accent-text); }
.wz-opt.on .dev-img { stroke: var(--lv-accent-text); }
.wz-opt-text { display: flex; flex-direction: column; min-width: 0; }
.wz-opt-name { font-size: 15px; font-weight: 500; }
.wz-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; padding: 8px 20px 12px; }
.wz-fields .hint { line-height: 1.35; }
.wz-field { padding: 8px 20px 12px; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
.wz-custom { border-top: 1px solid var(--divider-color); margin-top: 4px; }
.wz-guide { border-top: 1px solid var(--divider-color); padding: 12px 20px 16px; display: flex; flex-direction: column; gap: 10px; }
.wz-guide .hint { font-size: 13px; }
.wz-steps { display: flex; flex-wrap: wrap; gap: 8px; }
.wz-step-link { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px 6px 6px; border-radius: 18px;
  border: 1px solid var(--divider-color); color: var(--primary-text-color); text-decoration: none; font-size: 14px; }
.wz-step-link:hover { border-color: var(--primary-color); }
.wz-step-link .n { width: 22px; height: 22px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  background: var(--primary-color); color: var(--text-primary-color, #fff); font-size: 12px; font-weight: 600; }
.wz-step-link svg { width: 14px; height: 14px; fill: var(--secondary-text-color); }
.wz-wiring { display: block; max-width: 900px; border-radius: 10px; overflow: hidden; border: 1px solid var(--divider-color); background: #fff; }
.wz-wiring img { display: block; width: 100%; height: auto; }
.wz-custom .hint.pad { padding: 12px 20px 0; font-size: 13px; }
.inp.err { border-color: var(--error-color, #db4437); }
.inp[readonly] { opacity: 0.7; }
.wz-msg.ok { color: var(--success-color, #43a047); }
.wz-msg.bad, .hint.bad { color: var(--error-color, #db4437); }
.wz-dl { display: grid; grid-template-columns: max-content 1fr; gap: 10px 20px; margin: 0; padding: 8px 20px 16px; font-size: 14px; }
.wz-dl dt { font-weight: 500; }
.wz-dl dd { margin: 0; color: var(--secondary-text-color); line-height: 1.4; }
.wz-dl .btn.text { height: auto; padding: 0; margin: 0; font-size: inherit; text-decoration: underline; }
.wz code { font-family: ui-monospace, monospace; font-size: 13px; background: var(--lv-tile); padding: 1px 5px; border-radius: 4px; }
.wz-card > p { margin: 8px 20px 12px; font-size: 14px; line-height: 1.45; }
.wz-nav { display: flex; justify-content: space-between; gap: 8px; margin: 12px 4px; }
.wz-nav.center { justify-content: center; flex-wrap: wrap; margin-top: 16px; }
.wz-nav .btn { margin: 0; }
.wz-build { padding: 4px 20px 8px; }
.wz-build .steps { margin: 0 0 8px; border: 1px solid var(--divider-color); border-radius: 10px; }
.wz-build p, .wz-card > p.muted { margin: 8px 0; font-size: 14px; }
.wz-card > p.muted, .wz-card > p.hint { margin: 8px 20px 12px; }
.wz-card p.ok { color: var(--success-color, #43a047); }
.wz-card p.bad { overflow-wrap: anywhere; }
.wz-actions { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 0 8px; }
.wz-card > .wz-actions { padding: 4px 20px 8px; }
.wz-actions .btn { margin: 0; text-decoration: none; display: inline-flex; align-items: center; }
.wz-howto { margin: 4px 20px 12px; padding-left: 20px; font-size: 14px; line-height: 1.5; }
.wz-howto li { margin: 4px 0; }
.wz-howto a { color: var(--lv-accent-text); }
.wz-pad { padding: 0; }
.wz-done h2 { margin: 12px 0 4px; }
.dev-tile.photo { position: relative; overflow: hidden; }
.dev-tile.photo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.dev-tile.photo .dev-img, .dev-tile.md .dev-img, .dev-tile.lg .dev-img, .dev-tile.xl .dev-img { width: 60%; height: 60%; }
.dev-tile.sm { width: 56px; height: 56px; }
.dev-tile.md { width: 72px; height: 72px; }
.dev-tile.lg { width: 88px; height: 88px; }
.dev-tile.xl { width: 120px; height: 120px; border-radius: 16px; }
/* on: a ring in the theme colour, the photo covers the tile's own tint */
.dcard.on .dev-tile.photo { box-shadow: 0 0 0 2px var(--primary-color); }
.dev-tile.hero-photo { width: 72px; height: 72px; border-radius: 14px; }
.wz-grid.models .wz-opt { align-items: flex-start; }
.wz-notes { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-top: 4px;
  font-size: 12px; color: var(--secondary-text-color); }
.wz-notes .chip { padding: 1px 8px; white-space: normal; }
.wz-summary { display: block; font-size: 13px; margin-top: 4px; line-height: 1.35; color: var(--primary-text-color); }
.wz-opt-text > .hint { display: flex; flex-direction: column; }
.wz-opt-text .hint .hint { margin-top: 4px; }
.wz-others { border-top: 1px solid var(--divider-color); margin-top: 8px; padding-top: 4px; }
.wz-others h3 { margin: 12px 20px 0; font-size: 14px; font-weight: 500; }
.wz-kind { margin: 8px 20px 0; font-size: 14px; font-weight: 500; color: var(--secondary-text-color); }
.wz-others > .hint { margin: 4px 20px 0; }
.wz-opt.other { text-decoration: none; align-items: flex-start; }
.wz-opt.other .wz-opt-text { flex: 1; }
.wz-open svg { width: 18px; height: 18px; fill: var(--secondary-text-color); }
.wz-head-photo { display: flex; align-items: flex-start; gap: 4px; padding-left: 20px; }
.wz-head-photo .dev-tile { margin-top: 16px; }
.wz-head-photo .wz-head { flex: 1; min-width: 0; }
.wz-done-photo { position: relative; display: inline-block; }
.wz-done-check { position: absolute; right: -8px; bottom: -8px; width: 36px; height: 36px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center; background: var(--success-color, #43a047);
  box-shadow: 0 0 0 3px var(--card-background-color, #fff); }
.wz-done-check svg { width: 22px; height: 22px; fill: #fff; }
.wz-done p { text-align: left; line-height: 1.45; }
.big-icon.ok svg { color: var(--success-color, #43a047); }
@media (max-width: 600px) {
  .wz-dl { grid-template-columns: 1fr; gap: 2px 0; }
  .wz-dl dd { margin-bottom: 10px; }
}
`;

customElements.get("levoit-esphome-panel") ||
  customElements.define("levoit-esphome-panel", LevoitEsphomePanel);
