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
  add("fan.humidifier", "off", {
    percentage: 0, percentage_step: 100 / 3, preset_modes: ["Manual", "Sleep", "Humidity"],
  });
  add("number.timer", "0", { min: 0, max: 720 });
  const fault = add("binary_sensor.mcu_fault", "off");
  const link = add("binary_sensor.mcu_connection", "on");
  panel._hass = { states, locale: { language: "en" }, callService: async (...args) => services.push(args) };
  panel._page = { title: "LV <600S>", model: "LV600S", controls, supported: true };
  panel._view = "device";
  panel._pageName = "humidifier";
  panel._histHidden = new Set();
  panel._historyRange = "day";
  panel._groupChip = () => "";
  panel._render = () => {};
  const card = { name: "humidifier", title: "Humidifier", model: "LV600S", controls, online: true };
  panel._data = { devices: [card] };
  return { panel, card, link, fault, services };
}

test("MCU status blocks controls until the connection returns and the fault clears", async () => {
  const { panel, card, link, fault, services } = fixture();
  panel._toast = () => {};
  link.state = "unavailable";
  assert.match(panel._devicePage(), /MCU disconnected/);
  assert.match(panel._deviceCard(card), /<select[^>]+disabled/);
  assert.match(panel._timerSection(), /<button class="opt" disabled/);
  assert.match(panel._hero(), /aria-label="Turn on"[^>]+disabled/);
  await panel._callService("fan", "turn_on", "fan.humidifier");
  link.state = "on";
  fault.state = "on";
  assert.match(panel._devicePage(), /MCU fault/);
  await panel._callService("fan", "turn_on", "fan.humidifier");
  panel._view = "devices";
  await panel._callService("fan", "turn_on", "fan.humidifier");
  assert.deepEqual(services, []);
  fault.state = "off";
  await panel._callService("fan", "turn_on", "fan.humidifier");
  assert.equal(services.length, 1);
});
