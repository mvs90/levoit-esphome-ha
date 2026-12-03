import assert from "node:assert/strict";
import { test } from "node:test";

let Panel;
globalThis.HTMLElement = class {};
globalThis.customElements = { get: () => null, define: (_name, value) => { Panel = value; } };
await import("../custom_components/levoit_esphome/frontend/levoit-esphome-panel.js");

function timerPanel(model, fanState, timerState, remaining, unit = "min") {
  const panel = Object.create(Panel.prototype);
  panel._page = { model, controls: {
    "fan.humidifier": "fan.humidifier",
    "number.timer": "number.timer",
    "text_sensor.timer_duration_remaining": "sensor.remaining",
  } };
  panel._hass = { states: {
    "fan.humidifier": { state: fanState },
    "number.timer": { entity_id: "number.timer", state: timerState, attributes: { unit_of_measurement: unit } },
    "sensor.remaining": { state: remaining, attributes: {} },
  } };
  return panel._timerSection();
}

test("a standby LV600S timer shows the preset and cancels with zero", () => {
  const queued = timerPanel("LV600S", "off", "60", "20 min");
  assert.match(queued, /1 h starts when switched on/);
  assert.match(queued, /&quot;value&quot;:0[^>]*>Cancel/);
  assert.doesNotMatch(queued, /timer-run/);
  assert.match(timerPanel("LV600S", "off", "0", "Off"), /No timer running/);
  assert.match(timerPanel("LV600S", "on", "60", "20 min"), /20 min <span class="muted">left/);
});

test("other humidifiers keep their existing timer behavior", () => {
  const classic = timerPanel("CLASSIC300S", "off", "0", "Off");
  assert.match(classic, /Turn the humidifier on to set one/);
  assert.match(classic, /<button class="opt" disabled/);
  const superior = timerPanel("SUPERIOR6000S", "on", "2", "1 h", "h");
  assert.match(superior, /&quot;value&quot;:2[^>]*>2 h/);
  assert.doesNotMatch(superior, /starts when switched on/);
});
