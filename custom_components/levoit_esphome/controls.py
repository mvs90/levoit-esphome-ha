"""Which of a device's ESPHome entities is which levoit setting, for the device page.

The device page groups a purifier's settings (Auto, Sleep, Timer, ...) instead
of listing every entity. For that it needs to know, per device, which entity is
the Auto Mode select, which the timer number, and so on.

Entities are matched by name against the device registry, so this works for
every device running the levoit component, with or without a Device Builder
config:

* the names in the device's config, when the integration has read one (they
  can be renamed there)
* otherwise the names the tuct/levoit device configs use, with a few older
  spellings and per-model exceptions

Keys are `<esphome platform>.<type>`, as in the levoit component (`fan.fan`
for the fan, which has no type).
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import Any

from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

TIMER_REMAINING = "text_sensor.timer_duration_remaining"
_LV_TARGET_PRESET = "number.lv600s_target_preset"

ESPHOME_DOMAIN = "esphome"

# Models with a device page; the others get a link to Home Assistant's device page.
SUPPORTED_MODELS = frozenset(
    {
        "CORE200S",
        "CORE300S",
        "CORE400S",
        "CORE600S",
        "VITAL100S",
        "VITAL200S",
        "EVERESTAIR",
        "ELEVA300X",
        # humidifiers: what their humidifier entity does not cover
        "CLASSIC300S",
        "OASISMIST450S",
        "LV600S",
        "SUPERIOR6000S",
    }
)

# ESPHome platform -> Home Assistant domain (ESPHome text sensors are sensors)
PLATFORM_DOMAINS = {
    "fan": "fan",
    "light": "light",
    "select": "select",
    "number": "number",
    "switch": "switch",
    "button": "button",
    "binary_sensor": "binary_sensor",
    "sensor": "sensor",
    "text_sensor": "sensor",
}

# key -> names in the tuct/levoit device configs, current first
DEFAULT_NAMES: dict[str, tuple[str, ...]] = {
    "fan.fan": ("Fan",),
    # Auto
    "select.auto_mode": ("Auto Mode",),
    "number.auto_profile_room_size_input": ("Auto Mode Room Size Preset",),
    "number.efficiency_room_size": ("Auto Mode Room Size",),
    "sensor.efficiency_counter": ("Efficiency Counter",),
    "text_sensor.auto_mode_room_size_high_fan": ("Auto: High remaining run time",),
    "switch.adaptive_start": ("Adaptive Start",),
    "switch.dynamic_manual": ("Dynamic Manual",),
    "select.fan_operating_mode": ("Fan Operating Mode",),
    # Sleep / quiet (Vital 200S, Eleva 300X)
    "select.sleep_preference": ("Sleep Mode Type", "Sleep Preference"),
    "number.sleep_minutes": ("Sleep Mode Minutes",),
    "number.sleep_fan_level": ("Sleep Fan Level (5=auto)", "Sleep Fan Level"),
    "switch.quick_clean": ("Quick Clean Preset", "Quick Clean"),
    "number.quick_clean_minutes": ("Quick Clean Minutes",),
    "number.quick_clean_fan_level": ("Quick Clean Fan Level",),
    "switch.daytime_enabled": ("Daytime Preset", "Daytime Enabled"),
    "select.daytime_fan_mode": ("Daytime Fan Mode",),
    "number.daytime_fan_level": ("Daytime Fan Level",),
    "switch.quiet_period": ("Quiet Period",),
    "select.quiet_trigger": ("Quiet Trigger",),
    "number.quiet_start": ("Quiet Start",),
    "number.quiet_end": ("Quiet End",),
    "binary_sensor.quiet_active": ("Quiet Active",),
    "switch.dynamic_sleep": ("Dynamic Sleep",),
    # Timer
    "number.timer": ("Timer (min)", "Timer"),
    "text_sensor.timer_duration_initial": ("Timer Duration", "Timer Set"),
    TIMER_REMAINING: ("Timer Remaining",),
    # Display and panel
    "switch.display": ("Display",),
    "switch.child_lock": ("Child Lock",),
    "switch.light_detect": ("Light Detect",),
    "binary_sensor.dark_detected": ("Dark Detected",),
    "select.nightlight": ("Night Light", "Nightlight"),
    "switch.mute": ("Mute",),
    "switch.aqi_ring_dim": ("AQI Ring Dim",),
    "number.vent_angle": ("Vent Angle",),
    # Air quality
    "sensor.pm25": ("PM 2.5", "AQ - PM 2.5", "PM2.5"),
    "sensor.pm1_0": ("PM 1.0", "PM1.0"),
    "sensor.pm10": ("PM 10", "PM10"),
    "sensor.aqi": ("AQI",),
    "sensor.aqi_index": (),  # Eleva only, see MODEL_NAMES
    "sensor.ambient_light": ("Ambient Light",),
    # Filter
    "sensor.filter_life_left": ("Filter %", "Filter Life Left", "Filter Life %"),
    "binary_sensor.filter_low": ("Filter Low",),
    "number.filter_lifetime_months": ("Filter Months", "Filter Lifetime", "Filter Lifetime Months"),
    "button.reset_filter_stats": ("Filter Reset", "Reset Filter Stats"),
    "sensor.current_cadr": ("Current CADR",),
    # Info
    "binary_sensor.cover_open": ("Cover Open",),
    "text_sensor.error_message": ("Error",),
    "text_sensor.mcu_version": ("MCU Version",),
    "text_sensor.esp_version": ("ESP Version",),
    "text_sensor.model": ("Model",),
    # Humidifiers (the humidifier entity). The Superior 6000S's fan is "Fan"
    # (fan.fan); the others call it "Humidifier", see MODEL_NAMES
    "fan.humidifier": (),
    "number.humidity_target": ("Target Humidity", "Humidity Target"),
    "sensor.humidity": ("Humidity",),
    "binary_sensor.humidifying": ("Humidifying",),
    "binary_sensor.dry_active": ("Drying",),
    # Humidifiers: the device page
    "number.warm_level": ("Warm Mist Level", "Warm Level"),
    "switch.auto_off": ("Auto Off",),
    "binary_sensor.target_reached": ("Target Reached",),
    "sensor.temperature": ("Temperature",),
    "sensor.mist_level": ("Mist Level",),
    "binary_sensor.water_tank_empty": ("Water Tank Empty",),
    "binary_sensor.tank_removed": ("Tank Removed",),
    "light.nightlight": ("Night Light",),
    "select.auto_profile": ("Auto Profile",),
    "select.humidity_subtype": ("Humidity Mode",),
    "select.dry_level": ("Dry Level",),
    "switch.auto_dry_power_off": ("Auto Dry (Power Off)",),
    "switch.auto_dry_water_empty": ("Auto Dry (Water Empty)",),
    # the OasisMist 450S's cleaning reminder (template entities in its config)
    "switch.cleaning_reminder": ("Cleaning Reminder",),
    "number.cleaning_interval": ("Cleaning Interval",),
    "binary_sensor.cleaning_due": ("Cleaning Due",),
    "button.cleaning_done": ("Cleaning Done",),
}

# Where a model names an entity differently; tried before DEFAULT_NAMES.
MODEL_NAMES: dict[str, dict[str, tuple[str, ...]]] = {
    # The Eleva's "AQI" is the 0-500 index; its 1-4 level is "Air Quality Level".
    "ELEVA300X": {
        "sensor.aqi_index": ("AQI",),
        "sensor.aqi": ("Air Quality Level",),
    },
    # Their fan is not "Fan", so not fan.fan: purifier groups take fan.fan.
    # The LV600S target is a template number in lv600s-controls.yaml.
    "LV600S": {
        "fan.fan": (),
        "fan.humidifier": ("Humidifier",),
        "number.humidity_target": ("Target Humidity Preset", "Target Humidity"),
        TIMER_REMAINING: ("Timer Remaining", "Timer Remaining Seconds"),
        "text_sensor.reported_mode": ("Operating Mode Status",),
        "number.warm_level": ("Warm Level", "Warm Mist Level", "Warm Mist"),
    },
    "OASISMIST450S": {
        "fan.humidifier": ("Humidifier",),
    },
    "CLASSIC300S": {
        "fan.humidifier": ("Humidifier",),
    },
    # The Superior 6000S's own names. Its "Timer Remaining" is a sensor in
    # hours, matched as text_sensor.timer_duration_remaining (the page reads
    # the unit).
    "SUPERIOR6000S": {
        "binary_sensor.water_tank_empty": ("Water Level",),
        "binary_sensor.cover_open": ("Cover State",),
        "binary_sensor.filter_low": ("Filter State",),
    },
}


def page_supported(
    model: str | None, components: Iterable[str], controls: Mapping[str, str]
) -> bool:
    """Whether the device page has sections for this device.

    A known model decides; a device that does not report its model counts when
    it runs the levoit component and has its fan entity.
    """
    if model is not None:
        return model in SUPPORTED_MODELS
    return "philips" not in components and "fan.fan" in controls


def config_names(config: Mapping[str, Any]) -> dict[str, str]:
    """Entity names per key, from a resolved device config (levoit platform only).

    Only the names are kept: the config itself has secrets.
    """
    names: dict[str, str] = {}
    for platform in PLATFORM_DOMAINS:
        entries = config.get(platform)
        if not isinstance(entries, list):
            continue
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("platform") != "levoit":
                continue
            kind = "fan" if platform == "fan" else entry.get("type")
            name = entry.get("name")
            if isinstance(kind, str) and isinstance(name, str) and name:
                names[f"{platform}.{kind}"] = name
    shared = config.get("levoit")
    blocks = shared if isinstance(shared, list) else [shared]
    if any(isinstance(block, Mapping) and block.get("model") == "LV600S" for block in blocks):
        if "fan.fan" in names:
            names["fan.humidifier"] = names.pop("fan.fan")
        names.update(_lv600s_template_names(config))
    return names


def _lv600s_template_names(config: Mapping[str, Any]) -> dict[str, str]:
    """Resolve the stable template IDs in the shared LV600S template."""
    names: dict[str, str] = {}
    ids = {
        "humidifier_display": "switch.display",
        "humidifier_mode_status": "text_sensor.reported_mode",
        "humidifier_target": "number.humidity_target",
        "humidifier_target_preset": _LV_TARGET_PRESET,
        "humidifier_warm": "number.warm_level",
        "humidifier_timer": "number.timer",
        "humidifier_timer_duration": "text_sensor.timer_duration_initial",
        "humidifier_timer_remaining": TIMER_REMAINING,
    }
    for platform in ("switch", "number", "text_sensor"):
        entries = config.get(platform)
        if not isinstance(entries, list):
            continue
        for entry in entries:
            if isinstance(entry, Mapping) and entry.get("platform") == "template":
                entry_id, name = entry.get("id"), entry.get("name")
                if isinstance(entry_id, str) and entry_id in ids and isinstance(name, str):
                    names[ids[entry_id]] = name
    return names


def _norm(name: str) -> str:
    return " ".join(name.casefold().split())


def _candidates(key: str, model: str | None, configured: Mapping[str, str]) -> Iterable[str]:
    if model == "LV600S" and key == "number.humidity_target" and _LV_TARGET_PRESET in configured:
        yield configured[_LV_TARGET_PRESET]
    if key in configured:
        yield configured[key]
    yield from MODEL_NAMES.get(model or "", {}).get(key, ())
    if key not in MODEL_NAMES.get(model or "", {}):
        yield from DEFAULT_NAMES.get(key, ())


def lv600s_timer_entities(
    hass: HomeAssistant, device_id: str, configured: Mapping[str, str]
) -> set[str]:
    """The named countdown entities, including the currently unselected source."""
    names = tuple(_norm(name) for name in _candidates(TIMER_REMAINING, "LV600S", configured))
    suffixes = tuple(f" {name}" for name in names)
    return {
        entry.entity_id
        for entry in er.async_entries_for_device(er.async_get(hass), device_id)
        if entry.platform == ESPHOME_DOMAIN
        and entry.domain == "sensor"
        and entry.disabled_by is None
        and entry.original_name
        and f" {_norm(entry.original_name)}".endswith(suffixes)
    }


def _esphome_entity_type(unique_id: str) -> str | None:
    # ESPHome has used both mac-platform-object_id and mac/device/platform/name.
    if "/" in unique_id:
        parts = unique_id.split("/", 3)
        return parts[2] if len(parts) == 4 else None
    parts = unique_id.split("-", 2)
    return parts[1] if len(parts) == 3 else None


def match_controls(
    hass: HomeAssistant,
    device_id: str,
    model: str | None,
    configured: Mapping[str, str] | None = None,
) -> dict[str, str]:
    """Key -> entity_id for the device's ESPHome entities that are known settings.

    An entity is used once. Names from the config win over the defaults, and a
    model's own names over the shared ones, so the Eleva's "AQI" is its index,
    not the level.
    """
    configured = configured or {}
    entities: list[tuple[str, str, str, str]] = []
    for entry in er.async_entries_for_device(er.async_get(hass), device_id):
        if entry.platform != ESPHOME_DOMAIN or entry.disabled_by is not None:
            continue
        if entry.original_name:
            entities.append(
                (entry.domain, _norm(entry.original_name), entry.entity_id, entry.unique_id)
            )

    # keys with a specific source first: config names, then model exceptions
    model_names = MODEL_NAMES.get(model or "", {})
    available_keys = dict.fromkeys((*DEFAULT_NAMES, *model_names))
    keys = sorted(
        available_keys,
        key=lambda k: (k not in configured, k not in model_names),
    )
    found: dict[str, str] = {}
    used: set[str] = set()

    def match(
        key: str,
        *,
        suffix: bool,
        source: str | None = None,
        available_only: bool = False,
    ) -> None:
        domain = PLATFORM_DOMAINS[key.split(".", 1)[0]]
        for name in _candidates(key, model, configured):
            wanted = _norm(name)
            for entity_domain, entity_name, entity_id, unique_id in entities:
                if entity_domain != domain or entity_id in used:
                    continue
                if source and _esphome_entity_type(unique_id) != source:
                    continue
                if available_only:
                    state = hass.states.get(entity_id)
                    if state is None or state.state == STATE_UNAVAILABLE:
                        continue
                # suffix: older configs without friendly_name put the device
                # name in front ("bedroom Auto Mode")
                if entity_name == wanted or (suffix and entity_name.endswith(f" {wanted}")):
                    found[key] = entity_id
                    used.add(entity_id)
                    return

    for key in keys:
        if model == "LV600S" and key == TIMER_REMAINING:
            # Prefer a reporting text timer; the registry can retain old sensors.
            for source, available_only in (
                ("text_sensor", True),
                ("sensor", True),
                ("text_sensor", False),
            ):
                match(key, suffix=False, source=source, available_only=available_only)
                if key not in found:
                    match(key, suffix=True, source=source, available_only=available_only)
                if key in found:
                    break
        if key not in found:
            match(key, suffix=False)
    for key in keys:
        if key not in found:
            match(key, suffix=True)
    return found
