"""Discovery, fan controls and extras for the LV600S."""

from __future__ import annotations

import pytest
from pytest_homeassistant_custom_component.typing import WebSocketGenerator

from custom_components.levoit_esphome.controls import (
    config_names,
    match_controls,
    page_supported,
)
from custom_components.levoit_esphome.versions import component_model
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from .conftest import MAC, add_esphome_device
from .test_controls import _add_entities, _controls
from .test_init import _setup


@pytest.mark.parametrize("device_aware", [False, True])
async def test_lv600s_prefers_available_formatted_timer(
    hass: HomeAssistant, device_aware: bool
) -> None:
    add_esphome_device(hass, "living-humidifier", MAC, "Humidifier", None, model="LV600S")
    ids = _add_entities(hass, MAC, {"sensor.timer_seconds": "Timer Remaining"})
    registry = er.async_get(hass)
    numeric = registry.async_get(ids["sensor.timer_seconds"])
    timer_id = (
        f"{MAC}/0/text_sensor/Timer Remaining"
        if device_aware
        else f"{MAC}-text_sensor-timer_remaining"
    )
    formatted = registry.async_get_or_create(
        "sensor",
        "esphome",
        timer_id,
        device_id=numeric.device_id,
        original_name="Timer Remaining",
        suggested_object_id="formatted_timer",
    )
    hass.states.async_set(numeric.entity_id, "60")
    hass.states.async_set(formatted.entity_id, "1 min")
    key = "text_sensor.timer_duration_remaining"
    assert match_controls(hass, numeric.device_id, "LV600S")[key] == formatted.entity_id
    configured = {key: "Timer Remaining"}
    assert match_controls(hass, numeric.device_id, "LV600S", configured)[key] == formatted.entity_id
    hass.states.async_set(formatted.entity_id, "unavailable")
    assert match_controls(hass, numeric.device_id, "LV600S")[key] == numeric.entity_id
    assert match_controls(hass, numeric.device_id, "LV600S", configured)[key] == numeric.entity_id
    renamed = {key: "Countdown"}
    assert match_controls(hass, numeric.device_id, "LV600S", renamed)[key] == numeric.entity_id
    hass.states.async_set(formatted.entity_id, "Unknown")
    assert match_controls(hass, numeric.device_id, "LV600S")[key] == formatted.entity_id


@pytest.mark.usefixtures("patch_sources")
async def test_lv600s_panel_uses_fan_outside_purifier_groups(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    hass.config.components.add("esphome")
    add_esphome_device(hass, "living-humidifier", MAC, "Humidifier", None, model="LV600S")
    names = {
        "fan.humidifier": "Humidifier",
        "switch.display": "Display",
        "number.humidity_target": "Target Humidity Preset",
        "sensor.mist_level": "Mist Level",
        "number.warm_level": "Warm Mist Level",
        "number.timer": "Timer (min)",
        "text_sensor.timer_duration_remaining": "Timer Remaining",
        "text_sensor.timer_duration_initial": "Timer Duration",
        "sensor.humidity": "Humidity",
        "sensor.temperature": "Temperature",
        "binary_sensor.water_tank_empty": "Water Tank Empty",
        "binary_sensor.tank_removed": "Tank Removed",
    }
    keys = {key: key.replace("text_sensor.", "sensor.", 1) for key in names}
    ids = _add_entities(
        hass, MAC, {**{keys[key]: name for key, name in names.items()}, "number.mist": "Mist Level"}
    )
    await _setup(hass)
    client = await hass_ws_client(hass)
    page = await _controls(client, "living-humidifier")
    assert page["supported"] and page["model"] == "LV600S"
    assert page["controls"] == {key: ids[keys[key]] for key in names}
    await client.send_json_auto_id({"type": "levoit_esphome/groups/subscribe"})
    assert (await client.receive_json())["success"]
    assert (await client.receive_json())["event"]["purifiers"] == []


@pytest.mark.parametrize("as_list", [False, True])
async def test_shared_core_lv600s_with_renamed_entities(hass: HomeAssistant, as_list: bool) -> None:
    add_esphome_device(hass, "living-humidifier", MAC, "Humidifier", None, model="LV600S")
    model = {"model": "LV600S"}
    config = {
        "levoit": [model] if as_list else model,
        "fan": [{"platform": "levoit", "name": "Bedroom humidifier"}],
        "sensor": [{"platform": "levoit", "type": "mist_level", "name": "Mist output"}],
        "number": [
            {"platform": "template", "id": "humidifier_target_preset", "name": "Desired moisture"}
        ],
        "text_sensor": [
            {"platform": "template", "id": "humidifier_timer_remaining", "name": "Countdown left"},
            {"platform": "template", "id": "humidifier_mode_status", "name": "Current mode"},
        ],
    }
    assert component_model(config) == "LV600S"
    names = config_names(config)
    ids = _add_entities(
        hass,
        MAC,
        {
            "fan.humidifier": "Bedroom humidifier",
            "sensor.mist": "Mist output",
            "number.target": "Desired moisture",
            "sensor.timer": "Countdown left",
            "sensor.mode": "Current mode",
        },
    )
    entry = er.async_get(hass).async_get(ids["fan.humidifier"])
    found = match_controls(hass, entry.device_id, "LV600S", names)
    assert found == {
        "fan.humidifier": ids["fan.humidifier"],
        "sensor.mist_level": ids["sensor.mist"],
        "number.humidity_target": ids["number.target"],
        "text_sensor.timer_duration_remaining": ids["sensor.timer"],
        "text_sensor.reported_mode": ids["sensor.mode"],
    }
    assert page_supported("LV600S", {"levoit"}, found)


@pytest.mark.usefixtures("patch_sources")
async def test_lv600s_timer_subscription_follows_both_sources(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    hass.config.components.add("esphome")
    add_esphome_device(hass, "living-humidifier", MAC, "Humidifier", None, model="LV600S")
    numeric = _add_entities(hass, MAC, {"sensor.timer_seconds": "Timer Remaining Seconds"})[
        "sensor.timer_seconds"
    ]
    registry = er.async_get(hass)
    formatted = registry.async_get_or_create(
        "sensor",
        "esphome",
        f"{MAC}-text_sensor-timer_remaining",
        device_id=registry.async_get(numeric).device_id,
        original_name="Timer Remaining",
        suggested_object_id="formatted_timer",
    ).entity_id
    hass.states.async_set(numeric, "120")
    hass.states.async_set(formatted, "2 min")
    await _setup(hass)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "levoit_esphome/subscribe"})
    assert (await client.receive_json())["success"]

    async def selected_timer() -> str:
        event = await client.receive_json(timeout=3)
        return event["event"]["devices"][0]["controls"]["text_sensor.timer_duration_remaining"]

    assert await selected_timer() == formatted
    # A countdown tick does not send a new device snapshot.
    hass.states.async_set(numeric, "119")
    await hass.async_block_till_done()
    hass.states.async_set(formatted, "unavailable")
    assert await selected_timer() == numeric
    hass.states.async_set(formatted, "1 min 59 s")
    assert await selected_timer() == formatted
