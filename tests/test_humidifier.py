"""Humidifier entity: a humidifier's ESPHome fan, target and sensors as one entity."""

from __future__ import annotations

from typing import Any

import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_mock_service,
    mock_restore_cache,
)
from pytest_homeassistant_custom_component.typing import WebSocketGenerator

from custom_components.levoit_esphome import humidifier
from custom_components.levoit_esphome.const import DOMAIN
from homeassistant.components.humidifier import (
    ATTR_ACTION,
    ATTR_AVAILABLE_MODES,
    ATTR_CURRENT_HUMIDITY,
    ATTR_HUMIDITY,
    ATTR_MAX_HUMIDITY,
    ATTR_MIN_HUMIDITY,
    ATTR_MODE,
    HumidifierAction,
)
from homeassistant.core import HomeAssistant, ServiceCall, State
from homeassistant.helpers import device_registry as dr, entity_registry as er

from .conftest import add_esphome_device

HUMIDIFIER_MAC = "de:ad:be:ef:00:03"


def _add_entities(hass: HomeAssistant, mac: str, entities: dict[str, str]) -> dict[str, str]:
    """ESPHome entities on the device with that MAC: 'domain.object_id' -> name."""
    dev_reg = dr.async_get(hass)
    entry, device = next(
        (entry, device)
        for entry in hass.config_entries.async_entries("esphome")
        for device in dr.async_entries_for_config_entry(dev_reg, entry.entry_id)
        if (dr.CONNECTION_NETWORK_MAC, mac) in device.connections
    )
    ids = {}
    for key, name in entities.items():
        domain, object_id = key.split(".", 1)
        entity = er.async_get(hass).async_get_or_create(
            domain,
            "esphome",
            f"{mac}-{domain}-{object_id}",
            device_id=device.id,
            config_entry=entry,
            original_name=name,
            suggested_object_id=object_id,
        )
        ids[key] = entity.entity_id
    return ids


async def _setup(hass: HomeAssistant) -> None:
    entry = MockConfigEntry(domain=DOMAIN, title="Levoit ESPHome", data={})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)


def _humidifier_id(hass: HomeAssistant, mac: str = HUMIDIFIER_MAC) -> str | None:
    return er.async_get(hass).async_get_entity_id("humidifier", DOMAIN, f"{mac}-humidifier")


def _fan(hass: HomeAssistant, entity_id: str, state: str, preset: str, modes: list[str]) -> None:
    hass.states.async_set(entity_id, state, {"preset_mode": preset, "preset_modes": modes})


async def _oasismist(
    hass: HomeAssistant, *, fan_state: str = "on", humidifying: str = "on"
) -> dict[str, str]:
    """An OasisMist 450S without a Device Builder config, in Manual."""
    hass.config.components.add("esphome")
    add_esphome_device(
        hass,
        "bedroom-humidifier",
        HUMIDIFIER_MAC,
        "Bedroom",
        "1.9.0 esphome",
        model="OASISMIST450S",
    )
    ids = _add_entities(
        hass,
        HUMIDIFIER_MAC,
        {
            "fan.humidifier": "Humidifier",
            "number.target_humidity": "Target Humidity",
            "sensor.humidity": "Humidity",
            "binary_sensor.humidifying": "Humidifying",
            "binary_sensor.target_reached": "Target Reached",
        },
    )
    _fan(hass, ids["fan.humidifier"], fan_state, "Manual", ["Manual", "Auto"])
    hass.states.async_set(ids["number.target_humidity"], "45", {"min": 40, "max": 80})
    hass.states.async_set(ids["sensor.humidity"], "48")
    hass.states.async_set(ids["binary_sensor.humidifying"], humidifying)
    await _setup(hass)
    return ids


@pytest.mark.usefixtures("patch_sources")
async def test_oasismist_state(hass: HomeAssistant) -> None:
    """Power, target and its range, humidity, modes and activity from the ESPHome entities."""
    ids = await _oasismist(hass)
    entity_id = _humidifier_id(hass)
    assert entity_id is not None

    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == "on"
    assert state.attributes[ATTR_HUMIDITY] == 45
    assert state.attributes[ATTR_CURRENT_HUMIDITY] == 48
    assert state.attributes[ATTR_MIN_HUMIDITY] == 40
    assert state.attributes[ATTR_MAX_HUMIDITY] == 80
    assert state.attributes[ATTR_MODE] == "Manual"
    assert state.attributes[ATTR_AVAILABLE_MODES] == ["Manual", "Auto"]
    assert state.attributes[ATTR_ACTION] == HumidifierAction.HUMIDIFYING

    # follows the ESPHome entities
    hass.states.async_set(ids["binary_sensor.humidifying"], "off")
    hass.states.async_set(ids["sensor.humidity"], "50")
    await hass.async_block_till_done()
    state = hass.states.get(entity_id)
    assert state.attributes[ATTR_ACTION] == HumidifierAction.IDLE
    assert state.attributes[ATTR_CURRENT_HUMIDITY] == 50

    _fan(hass, ids["fan.humidifier"], "off", "Manual", ["Manual", "Auto"])
    await hass.async_block_till_done()
    state = hass.states.get(entity_id)
    assert state.state == "off"
    assert state.attributes[ATTR_ACTION] == HumidifierAction.OFF

    _fan(hass, ids["fan.humidifier"], "unavailable", "Manual", [])
    await hass.async_block_till_done()
    assert hass.states.get(entity_id).state == "unavailable"


@pytest.mark.usefixtures("patch_sources")
async def test_humidifier_on_the_cards(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> None:
    """levoit_esphome/cards lists the humidifier with its entities, not as a purifier."""
    ids = await _oasismist(hass)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json_auto_id({"type": "levoit_esphome/cards"})
    msg = await client.receive_json()
    assert msg["success"], msg
    assert msg["result"]["purifiers"] == []
    (card,) = msg["result"]["humidifiers"]
    assert card["entity_id"] == _humidifier_id(hass)
    assert card["model"] == "OASISMIST450S"
    assert card["title"] == "Bedroom"
    assert "photo_url" in card  # none in the test content
    assert card["fan"] == ids["fan.humidifier"]
    assert card["target"] == ids["number.target_humidity"]
    assert card["humidity"] == ids["sensor.humidity"]
    assert card["target_reached"] == ids["binary_sensor.target_reached"]
    # entities the device does not have
    assert card["tank_empty"] is None
    assert card["cleaning_due"] is None


@pytest.mark.usefixtures("patch_sources")
async def test_oasismist_not_a_group_fan(hass: HomeAssistant) -> None:
    """The humidifier's fan is not fan.fan, which purifier groups use."""
    from custom_components.levoit_esphome.controls import match_controls  # noqa: PLC0415

    ids = await _oasismist(hass)
    device = next(iter(hass.config_entries.async_entries(DOMAIN))).runtime_data.data.devices[
        "bedroom-humidifier"
    ]
    controls = match_controls(hass, device.esphome_device_id, device.model, device.control_names)
    assert "fan.fan" not in controls
    assert controls["fan.humidifier"] == ids["fan.humidifier"]


@pytest.mark.usefixtures("patch_sources")
async def test_set_humidity_switches_to_auto(hass: HomeAssistant) -> None:
    """A new target on a running 450S in Manual: Auto first, then the target."""
    ids = await _oasismist(hass)
    entity_id = _humidifier_id(hass)
    calls: list[tuple[str, dict[str, Any]]] = []

    async def set_preset(call: ServiceCall) -> None:
        calls.append(("preset", dict(call.data)))
        _fan(hass, ids["fan.humidifier"], "on", call.data["preset_mode"], ["Manual", "Auto"])

    async def set_value(call: ServiceCall) -> None:
        calls.append(("value", dict(call.data)))

    hass.services.async_register("fan", "set_preset_mode", set_preset)
    hass.services.async_register("number", "set_value", set_value)

    await hass.services.async_call(
        "humidifier", "set_humidity", {"entity_id": entity_id, "humidity": 60}, blocking=True
    )
    assert calls == [
        ("preset", {"entity_id": ids["fan.humidifier"], "preset_mode": "Auto"}),
        ("value", {"entity_id": ids["number.target_humidity"], "value": 60}),
    ]

    # already in Auto: only the target
    calls.clear()
    await hass.services.async_call(
        "humidifier", "set_humidity", {"entity_id": entity_id, "humidity": 55}, blocking=True
    )
    assert calls == [("value", {"entity_id": ids["number.target_humidity"], "value": 55})]


@pytest.mark.usefixtures("patch_sources")
async def test_set_humidity_mode_not_shown(
    hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The target is still sent when the fan does not show the new mode in time."""
    monkeypatch.setattr(humidifier, "MODE_TIMEOUT", 0.01)
    ids = await _oasismist(hass)
    presets = async_mock_service(hass, "fan", "set_preset_mode")
    values = async_mock_service(hass, "number", "set_value")

    await hass.services.async_call(
        "humidifier",
        "set_humidity",
        {"entity_id": _humidifier_id(hass), "humidity": 70},
        blocking=True,
    )
    assert len(presets) == 1
    assert [c.data["value"] for c in values] == [70]
    assert values[0].data["entity_id"] == ids["number.target_humidity"]


@pytest.mark.usefixtures("patch_sources")
async def test_set_humidity_while_off(hass: HomeAssistant) -> None:
    """A unit that is off only gets the target: no mode change that could start it."""
    await _oasismist(hass, fan_state="off")
    presets = async_mock_service(hass, "fan", "set_preset_mode")
    values = async_mock_service(hass, "number", "set_value")

    await hass.services.async_call(
        "humidifier",
        "set_humidity",
        {"entity_id": _humidifier_id(hass), "humidity": 50},
        blocking=True,
    )
    assert presets == []
    assert [c.data["value"] for c in values] == [50]


@pytest.mark.usefixtures("patch_sources")
async def test_power_and_mode(hass: HomeAssistant) -> None:
    """On, off and the mode go to the fan."""
    ids = await _oasismist(hass)
    entity_id = _humidifier_id(hass)
    on = async_mock_service(hass, "fan", "turn_on")
    off = async_mock_service(hass, "fan", "turn_off")
    presets = async_mock_service(hass, "fan", "set_preset_mode")

    await hass.services.async_call(
        "humidifier", "turn_off", {"entity_id": entity_id}, blocking=True
    )
    await hass.services.async_call("humidifier", "turn_on", {"entity_id": entity_id}, blocking=True)
    await hass.services.async_call(
        "humidifier", "set_mode", {"entity_id": entity_id, "mode": "Auto"}, blocking=True
    )
    assert [c.data["entity_id"] for c in off] == [ids["fan.humidifier"]]
    assert [c.data["entity_id"] for c in on] == [ids["fan.humidifier"]]
    assert [c.data["preset_mode"] for c in presets] == ["Auto"]


@pytest.mark.usefixtures("patch_sources")
async def test_superior(hass: HomeAssistant) -> None:
    """Superior 6000S: its fan is "Fan", the target "Humidity Target", and it dries."""
    hass.config.components.add("esphome")
    add_esphome_device(
        hass,
        "living-humidifier",
        HUMIDIFIER_MAC,
        "Living",
        "1.9.0 esphome",
        model="SUPERIOR6000S",
    )
    ids = _add_entities(
        hass,
        HUMIDIFIER_MAC,
        {
            "fan.fan": "Fan",
            "number.humidity_target": "Humidity Target",
            "sensor.humidity": "Humidity",
            "binary_sensor.humidifying": "Humidifying",
            "binary_sensor.dry_active": "Drying",
        },
    )
    modes = ["Manual", "Sleep", "Auto", "Humidity", "Dry"]
    _fan(hass, ids["fan.fan"], "on", "Dry", modes)
    hass.states.async_set(ids["number.humidity_target"], "55", {"min": 30, "max": 80})
    hass.states.async_set(ids["sensor.humidity"], "41")
    hass.states.async_set(ids["binary_sensor.humidifying"], "off")
    hass.states.async_set(ids["binary_sensor.dry_active"], "on")
    await _setup(hass)
    entity_id = _humidifier_id(hass)

    state = hass.states.get(entity_id)
    assert state.attributes[ATTR_ACTION] == HumidifierAction.DRYING
    assert state.attributes[ATTR_MIN_HUMIDITY] == 30
    assert state.attributes[ATTR_MODE] == "Dry"

    presets = async_mock_service(hass, "fan", "set_preset_mode")
    values = async_mock_service(hass, "number", "set_value")
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(humidifier, "MODE_TIMEOUT", 0.01)
        await hass.services.async_call(
            "humidifier", "set_humidity", {"entity_id": entity_id, "humidity": 60}, blocking=True
        )
    assert [c.data["preset_mode"] for c in presets] == ["Humidity"]
    assert values[0].data["entity_id"] == ids["number.humidity_target"]


@pytest.mark.usefixtures("patch_sources")
async def test_lv600s(hass: HomeAssistant) -> None:
    """LV600S: the target is its "Target Humidity Preset" number, the mode Humidity."""
    hass.config.components.add("esphome")
    add_esphome_device(
        hass, "office-humidifier", HUMIDIFIER_MAC, "Office", "1.9.0 esphome", model="LV600S"
    )
    ids = _add_entities(
        hass,
        HUMIDIFIER_MAC,
        {
            "fan.humidifier": "Humidifier",
            "number.target_humidity_preset": "Target Humidity Preset",
            "sensor.humidity": "Humidity",
            "binary_sensor.humidifying": "Humidifying",
        },
    )
    _fan(hass, ids["fan.humidifier"], "on", "Manual", ["Manual", "Sleep", "Humidity"])
    hass.states.async_set(ids["number.target_humidity_preset"], "55", {"min": 40, "max": 80})
    await _setup(hass)
    entity_id = _humidifier_id(hass)
    assert hass.states.get(entity_id).attributes[ATTR_HUMIDITY] == 55

    presets = async_mock_service(hass, "fan", "set_preset_mode")
    values = async_mock_service(hass, "number", "set_value")
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(humidifier, "MODE_TIMEOUT", 0.01)
        await hass.services.async_call(
            "humidifier", "set_humidity", {"entity_id": entity_id, "humidity": 65}, blocking=True
        )
    assert [c.data["preset_mode"] for c in presets] == ["Humidity"]
    assert values[0].data["entity_id"] == ids["number.target_humidity_preset"]


@pytest.mark.usefixtures("patch_sources")
async def test_purifier_has_none(hass: HomeAssistant) -> None:
    """A purifier gets no humidifier entity."""
    hass.config.components.add("esphome")
    add_esphome_device(
        hass, "office-purifier", HUMIDIFIER_MAC, "Office", "1.9.0 esphome", model="CORE300S"
    )
    await _setup(hass)
    assert _humidifier_id(hass) is None
    assert hass.states.async_entity_ids("humidifier") == []


@pytest.mark.usefixtures("patch_sources")
async def test_entities_registered_later(hass: HomeAssistant) -> None:
    """ESPHome entities that register after the humidifier are picked up."""
    hass.config.components.add("esphome")
    add_esphome_device(
        hass,
        "bedroom-humidifier",
        HUMIDIFIER_MAC,
        "Bedroom",
        "1.9.0 esphome",
        model="OASISMIST450S",
    )
    await _setup(hass)
    entity_id = _humidifier_id(hass)
    assert hass.states.get(entity_id).state == "unavailable"

    ids = _add_entities(hass, HUMIDIFIER_MAC, {"fan.humidifier": "Humidifier"})
    _fan(hass, ids["fan.humidifier"], "on", "Auto", ["Manual", "Auto"])
    await hass.async_block_till_done()
    state = hass.states.get(entity_id)
    assert state.state == "on"
    assert state.attributes[ATTR_MODE] == "Auto"


@pytest.mark.usefixtures("patch_sources")
@pytest.mark.parametrize(
    ("preset", "switched"), [("Manual", ["Auto"]), ("Auto", []), ("Sleep", [])]
)
async def test_classic300s_target(hass: HomeAssistant, preset: str, switched: list[str]) -> None:
    """Classic 300S: the target works in Auto and Sleep; only Manual is switched to Auto."""
    hass.config.components.add("esphome")
    add_esphome_device(
        hass, "bedroom-humidifier", HUMIDIFIER_MAC, "Bedroom", "1.9.0 esphome", model="CLASSIC300S"
    )
    ids = _add_entities(
        hass,
        HUMIDIFIER_MAC,
        {"fan.humidifier": "Humidifier", "number.target_humidity": "Target Humidity"},
    )
    _fan(hass, ids["fan.humidifier"], "on", preset, ["Manual", "Sleep", "Auto"])
    hass.states.async_set(ids["number.target_humidity"], "45", {"min": 30, "max": 80})
    await _setup(hass)
    entity_id = _humidifier_id(hass)
    assert hass.states.get(entity_id).attributes[ATTR_MODE] == preset

    presets = async_mock_service(hass, "fan", "set_preset_mode")
    values = async_mock_service(hass, "number", "set_value")
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(humidifier, "MODE_TIMEOUT", 0.01)
        await hass.services.async_call(
            "humidifier", "set_humidity", {"entity_id": entity_id, "humidity": 60}, blocking=True
        )
    assert [c.data["preset_mode"] for c in presets] == switched
    assert [c.data["value"] for c in values] == [60]


def _out_of_water(hass: HomeAssistant) -> bool | None:
    entity_id = _humidifier_id(hass)
    assert entity_id is not None
    state = hass.states.get(entity_id)
    assert state is not None
    return state.attributes.get("out_of_water")


async def _oasismist_tank(hass: HomeAssistant) -> dict[str, str]:
    """The OasisMist 450S misting, with its two tank sensors."""
    ids = await _oasismist(hass)
    ids |= _add_entities(
        hass,
        HUMIDIFIER_MAC,
        {
            "binary_sensor.water_tank_empty": "Water Tank Empty",
            "binary_sensor.tank_removed": "Tank Removed",
        },
    )
    hass.states.async_set(ids["binary_sensor.water_tank_empty"], "off")
    hass.states.async_set(ids["binary_sensor.tank_removed"], "off")
    await hass.async_block_till_done()
    return ids


@pytest.mark.usefixtures("patch_sources")
async def test_oasismist_remembers_empty_tank(hass: HomeAssistant) -> None:
    """Out of water stays after the unit has switched itself off, until it mists again.

    The order is the one a 450S on MCU 1.0.21 gave: the sensor goes off again
    about 9 s later, with the power.
    """
    ids = await _oasismist_tank(hass)
    empty, removed = ids["binary_sensor.water_tank_empty"], ids["binary_sensor.tank_removed"]
    humidifying, fan = ids["binary_sensor.humidifying"], ids["fan.humidifier"]
    assert _out_of_water(hass) is False

    async def set_state(entity_id: str, state: str) -> None:
        hass.states.async_set(entity_id, state, hass.states.get(entity_id).attributes)
        await hass.async_block_till_done()

    await set_state(empty, "on")
    await set_state(humidifying, "off")
    assert _out_of_water(hass) is True
    # it switches itself off: the sensor first, then the fan
    await set_state(empty, "off")
    await set_state(fan, "off")
    assert _out_of_water(hass) is True
    # offline and back changes nothing
    for entity_id in (fan, empty, removed, humidifying):
        await set_state(entity_id, "unavailable")
    for entity_id in (empty, removed, humidifying, fan):
        await set_state(entity_id, "off")
    assert _out_of_water(hass) is True
    # on again without water: no mist
    await set_state(fan, "on")
    assert _out_of_water(hass) is True
    # refilled from the top, the tank never out: it mists
    await set_state(humidifying, "on")
    assert _out_of_water(hass) is False


@pytest.mark.usefixtures("patch_sources")
async def test_oasismist_tank_out_clears_empty(hass: HomeAssistant) -> None:
    """Taking the tank out counts as the refill."""
    ids = await _oasismist_tank(hass)
    hass.states.async_set(ids["binary_sensor.humidifying"], "off")
    hass.states.async_set(ids["binary_sensor.water_tank_empty"], "on")
    await hass.async_block_till_done()
    hass.states.async_set(ids["binary_sensor.water_tank_empty"], "off")
    await hass.async_block_till_done()
    assert _out_of_water(hass) is True
    hass.states.async_set(ids["binary_sensor.tank_removed"], "on")
    await hass.async_block_till_done()
    assert _out_of_water(hass) is False
    hass.states.async_set(ids["binary_sensor.tank_removed"], "off")
    await hass.async_block_till_done()
    assert _out_of_water(hass) is False


@pytest.mark.usefixtures("patch_sources")
async def test_oasismist_empty_tank_survives_restart(hass: HomeAssistant) -> None:
    """After a restart of Home Assistant the unit that is off still has its reason."""
    hass.config.components.add("esphome")
    mock_restore_cache(hass, [State("humidifier.bedroom", "off", {"out_of_water": True})])
    ids = await _oasismist(hass, fan_state="off", humidifying="off")
    assert _humidifier_id(hass) == "humidifier.bedroom"
    assert _out_of_water(hass) is True
    hass.states.async_set(ids["binary_sensor.humidifying"], "on")
    await hass.async_block_till_done()
    assert _out_of_water(hass) is False
