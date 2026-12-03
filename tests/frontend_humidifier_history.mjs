import assert from "node:assert/strict";
import { test } from "node:test";

let Panel;
globalThis.HTMLElement = class {};
globalThis.customElements = { get: () => null, define: (_name, value) => { Panel = value; } };
await import("../custom_components/levoit_esphome/frontend/levoit-esphome-panel.js");

function fixture() {
  const panel = Object.create(Panel.prototype);
  const controls = {};
  const states = {};
  function add(key, state, attributes = {}) {
    const entity_id = key.replace(/^text_sensor\./, "sensor.");
    controls[key] = entity_id;
    states[entity_id] = { entity_id, state, attributes };
    return states[entity_id];
  }
  add("number.warm_level", "0", { min: 0, max: 3 });
  add("sensor.humidity", "41", { unit_of_measurement: "%" });
  add("sensor.temperature", "21.2", { unit_of_measurement: "°C" });
  add("sensor.mist_level", "0");
  panel._hass = { states };
  panel._page = { model: "LV600S", controls };
  panel._view = "device";
  panel._pageName = "humidifier";
  panel._histHidden = new Set();
  panel._historyRange = "day";
  panel._groupChip = () => "";
  panel._render = () => {};
  return { panel };
}

test("humidifier history requests four recorded entities and keeps all four ranges", async () => {
  const { panel } = fixture();
  panel._hass.callWS = async (msg) => {
    assert.equal(msg.type, "history/history_during_period");
    assert.deepEqual(new Set(msg.entity_ids), new Set([
      "sensor.humidity", "sensor.temperature", "sensor.mist_level", "number.warm_level",
    ]));
    return { "sensor.temperature": [{ s: "21.2", lu: Date.parse(msg.start_time) / 1000 }] };
  };
  await panel._loadHistory();
  assert.equal(panel._history.data["sensor.temperature"][0][1], 21.2);
  const html = panel._historyCard();
  for (const label of ["12 h", "24 h", "7 days", "30 days", "21.2 °C"]) assert(html.includes(label), label);
  assert.doesNotMatch(html, /NaN/);
});

test("purifier history still requests aggregate statistics", async () => {
  const { panel } = fixture();
  panel._page = { model: "CORE600S", controls: { "sensor.pm25": "sensor.pm25" } };
  panel._hass.callWS = async (msg) => {
    assert.equal(msg.type, "recorder/statistics_during_period");
    assert.deepEqual(msg.statistic_ids, ["sensor.pm25"]);
    return {};
  };
  await panel._loadHistory();
  assert.equal(panel._historyError, null);
});

const MINUTE = 60_000;

async function mistHistory(changes) {
  const { panel } = fixture();
  panel._historyRange = "month";
  panel._hass.callWS = async ({ start_time }) => {
    const start = Date.parse(start_time);
    return {
      "sensor.mist_level": changes.map(([minute, value]) => ({
        last_updated: new Date(start + minute * MINUTE).toISOString(),
        state: String(value),
      })),
    };
  };
  await panel._loadHistory();
  const history = panel._history;
  const series = panel._historySeries().find((entry) => entry.key === "sensor.mist_level");
  return { panel, history, series, points: history.data[series.entity] };
}

test("a full mist cycle between hourly ticks retains both transitions", async () => {
  const { panel, history, series, points } = await mistHistory([[0, 0], [10, 3], [30, 0]]);
  assert.deepEqual(points, [[history.start, 0], [history.start + 10 * MINUTE, 3], [history.start + 30 * MINUTE, 0]]);
  const line = panel._plot([series], history).match(/class="line c-pm10" d="([^"]+)"/)[1];
  assert.match(line, /^M[\d.,]+H[\d.]+V[\d.]+H[\d.]+V[\d.]+/);
  assert.equal(panel._recordedPoint(points, history.start + 20 * MINUTE)[1], 3);
  assert.equal(panel._recordedPoint(points, history.start + 30 * MINUTE)[1], 0);
});

test("an unavailable interval splits the plot and has no tooltip value", async () => {
  const { panel, history, series, points } = await mistHistory([[0, 3], [90, "unavailable"], [150, 2]]);
  assert.deepEqual(points.map((point) => point[1]), [3, null, 2]);
  const plot = panel._plot([series], history);
  assert.equal([...plot.matchAll(/class="line c-pm10"/g)].length, 2);
  assert.equal(panel._recordedPoint(points, history.start + 89 * MINUTE)[1], 3);
  assert.equal(panel._recordedPoint(points, history.start + 90 * MINUTE)[1], null);
  assert.equal(panel._recordedPoint(points, history.start + 120 * MINUTE)[1], null);
  assert.equal(panel._recordedPoint(points, history.start + 150 * MINUTE)[1], 2);
  assert.match(panel._plot([series], { ...history, data: { [series.entity]: [[history.start, null]] } }), /No history yet/);
});
