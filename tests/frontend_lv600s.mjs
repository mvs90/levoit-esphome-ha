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
  const services = [];
  function add(key, state, attributes = {}) {
    const entity_id = key.replace(/^text_sensor\./, "sensor.");
    controls[key] = entity_id;
    states[entity_id] = { entity_id, state, attributes };
    return states[entity_id];
  }
  const fan = add("fan.humidifier", "off", {
    percentage: 0, percentage_step: 100 / 3, preset_modes: ["Manual", "Sleep", "Humidity"],
  });
  add("switch.display", "off");
  add("number.humidity_target", "65", { min: 40, max: 80, step: 1 });
  add("number.warm_level", "0", { min: 0, max: 3 });
  add("number.timer", "0", { min: 0, max: 720 });
  add("text_sensor.timer_duration_initial", "Off");
  add("text_sensor.timer_duration_remaining", "Off");
  const fault = add("binary_sensor.mcu_fault", "off");
  add("sensor.humidity", "41", { unit_of_measurement: "%" });
  add("sensor.temperature", "21.2", { unit_of_measurement: "°C" });
  add("sensor.mist_level", "0");
  add("binary_sensor.heating_enabled", "off");
  add("binary_sensor.humidifying", "off");
  const water = add("binary_sensor.water_tank_empty", "off");
  const tank = add("binary_sensor.tank_removed", "off");
  const link = add("binary_sensor.mcu_connection", "on");
  panel._hass = { states, locale: { language: "en" }, callService: async (...args) => services.push(args) };
  panel._page = { title: "LV <600S>", model: "LV600S", target_humidity_preset: true, controls, supported: true };
  panel._view = "device";
  panel._pageName = "humidifier";
  panel._histHidden = new Set();
  panel._historyRange = "day";
  panel._groupChip = () => "";
  panel._render = () => {};
  const card = { name: "humidifier", title: "Humidifier", model: "LV600S", controls, online: true };
  panel._data = { devices: [card] };
  return { panel, card, fan, water, tank, link, fault, states, services };
}

test("shared page uses the fan percentage and preset commands", async () => {
  const { panel, card, services } = fixture();
  const detail = panel._devicePage();
  assert.match(detail, /aria-label="Mist 2"[^>]+set_percentage[^>]+&quot;percentage&quot;:66/);
  assert.match(detail, /aria-label="Turn on"[^>]+data-service="turn_on"/);
  assert.match(panel._deviceCard(card), /data-preset="fan.humidifier"/);
  await panel._callService("fan", "set_preset_mode", "fan.humidifier", { preset_mode: "Humidity" });
  assert.deepEqual(services, [["fan", "set_preset_mode", {
    entity_id: "fan.humidifier", preset_mode: "Humidity",
  }]]);
});

test("standby timer shows the preset and cancels with zero", () => {
  const { panel, fan, states } = fixture();
  states["number.timer"].state = "60";
  states["sensor.timer_duration_remaining"].state = "20 min";
  const queued = panel._timerSection();
  assert.match(queued, /1 h starts when switched on/);
  assert.match(queued, /&quot;value&quot;:0[^>]*>Cancel/);
  assert.doesNotMatch(queued, /timer-run/);
  fan.state = "on";
  assert.match(panel._timerSection(), /20 min <span class="muted">left/);
});

test("MCU status blocks controls until the connection returns and the fault clears", async () => {
  const { panel, card, link, fault, states, services } = fixture();
  panel._toast = () => {};
  states["number.timer"].state = "60";
  link.state = "unavailable";
  assert.match(panel._devicePage(), /MCU disconnected/);
  assert.match(panel._deviceCard(card), /<select[^>]+disabled/);
  assert.match(panel._timerSection(), /disabled[^>]+&quot;value&quot;:0[^>]*>Cancel/);
  await panel._callService("fan", "turn_on", "fan.humidifier");
  link.state = "on";
  fault.state = "on";
  assert.match(panel._devicePage(), /MCU fault/);
  await panel._callService("fan", "turn_on", "fan.humidifier");
  assert.deepEqual(services, []);
  fault.state = "off";
  await panel._callService("fan", "turn_on", "fan.humidifier");
  assert.equal(services.length, 1);
});

test("the removed tank takes priority over water empty", () => {
  const { panel, card, water, tank } = fixture();
  water.state = "on";
  assert.equal(panel._water(card), "Tank empty");
  tank.state = "on";
  assert.equal(panel._water(card), "Tank out");
  assert.match(panel._devicePage(), /The water tank is out/);
});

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
