"""Humidifiers: one Home Assistant humidifier per Levoit humidifier.

ESPHome has no humidifier entity, so a humidifier's ESPHome device shows its
fan (power, mist level, modes), a target humidity number and a humidity
sensor. This entity puts them together, for Home Assistant's humidifier card,
voice assistants and HomeKit: on / off, the target, the current humidity, the
fan's modes, and whether it is humidifying, drying or idle. It only calls the
ESPHome entities' own services; the device itself is unchanged.

A new target switches a running unit to the mode that follows it first, as the
app does: Auto on the OasisMist 450S, Humidity on the Superior 6000S and the
LV600S. The Classic 300S follows the target in Auto and in Sleep: it stays in
either, and goes to Auto from Manual.

The OasisMist 450S reports an empty tank for about 9 seconds, switches itself
off and then no longer reports it. The entity remembers it in its
`out_of_water` attribute, so the page and the cards can say why it is off.
"""

from __future__ import annotations

import asyncio
import logging
from typing import TYPE_CHECKING, Any

from homeassistant.components.fan import (
    ATTR_PRESET_MODE,
    ATTR_PRESET_MODES,
    DOMAIN as FAN_DOMAIN,
    SERVICE_SET_PRESET_MODE,
)
from homeassistant.components.humidifier import (
    DEFAULT_MAX_HUMIDITY,
    DEFAULT_MIN_HUMIDITY,
    HumidifierAction,
    HumidifierDeviceClass,
    HumidifierEntity,
    HumidifierEntityFeature,
)
from homeassistant.components.number import (
    ATTR_MAX,
    ATTR_MIN,
    ATTR_VALUE,
    DOMAIN as NUMBER_DOMAIN,
    SERVICE_SET_VALUE,
)
from homeassistant.const import (
    ATTR_ENTITY_ID,
    SERVICE_TURN_OFF,
    SERVICE_TURN_ON,
    STATE_OFF,
    STATE_ON,
    STATE_UNAVAILABLE,
    STATE_UNKNOWN,
)
from homeassistant.core import Event, EventStateChangedData, State, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.helpers.restore_state import RestoreEntity

from .const import DOMAIN, HUMIDIFIER_MODELS
from .controls import match_controls
from .entity import LevoitEsphomeEntity, async_add_per_device

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

    from . import LevoitEsphomeConfigEntry
    from .coordinator import LevoitEsphomeCoordinator

_LOGGER = logging.getLogger(__name__)

PARALLEL_UPDATES = 0

# Model -> the fan presets that run to the target humidity; a unit in another
# one is switched to the first
TARGET_MODES: dict[str, tuple[str, ...]] = {
    "CLASSIC300S": ("Auto", "Sleep"),
    "OASISMIST450S": ("Auto",),
    "SUPERIOR6000S": ("Humidity",),
    "LV600S": ("Humidity",),
}

# Models that stop reporting the empty tank once they have switched themselves off
REMEMBER_EMPTY_MODELS = frozenset({"OASISMIST450S"})
ATTR_OUT_OF_WATER = "out_of_water"

# controls.py keys
FAN_KEYS = ("fan.fan", "fan.humidifier")
TARGET_KEY = "number.humidity_target"
HUMIDITY_KEY = "sensor.humidity"
HUMIDIFYING_KEY = "binary_sensor.humidifying"
DRYING_KEY = "binary_sensor.dry_active"
TANK_EMPTY_KEY = "binary_sensor.water_tank_empty"
TANK_REMOVED_KEY = "binary_sensor.tank_removed"

# How long a new target waits for the mode switch to show before it is sent
MODE_TIMEOUT = 5.0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: LevoitEsphomeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up a humidifier per device whose model is a humidifier."""
    entry.async_on_unload(
        async_add_per_device(
            entry.runtime_data,
            async_add_entities,
            lambda coordinator, name: [LevoitHumidifier(coordinator, name)],
            include=lambda device: device.model in HUMIDIFIER_MODELS,
        )
    )


def _float(state: State | None) -> float | None:
    if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
        return None
    try:
        return float(state.state)
    except ValueError:
        return None


class LevoitHumidifier(LevoitEsphomeEntity, HumidifierEntity, RestoreEntity):
    """A humidifier's fan, target, humidity and activity as one entity."""

    _attr_name = None  # the device's name: the humidifier is the device
    _attr_device_class = HumidifierDeviceClass.HUMIDIFIER
    _attr_supported_features = HumidifierEntityFeature.MODES

    def __init__(self, coordinator: LevoitEsphomeCoordinator, name: str) -> None:
        """Initialize."""
        super().__init__(coordinator, name, "humidifier")
        self._controls: dict[str, str] = {}
        self._unsub_states: Any = None
        self._out_of_water = False

    async def async_added_to_hass(self) -> None:
        """Find the ESPHome entities and follow their states."""
        await super().async_added_to_hass()
        self.async_on_remove(
            self.hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, self._registry_updated)
        )
        self.async_on_remove(self._unsubscribe)
        if (last := await self.async_get_last_state()) is not None:
            self._out_of_water = last.attributes.get(ATTR_OUT_OF_WATER) is True
        self._update_controls()
        self._update_water()

    @callback
    def _unsubscribe(self) -> None:
        if self._unsub_states is not None:
            self._unsub_states()
            self._unsub_states = None

    @callback
    def _update_controls(self) -> bool:
        """Match the device's entities again; follow the new ones if they changed."""
        device = self.device
        controls: dict[str, str] = {}
        if device is not None:
            controls = match_controls(
                self.hass, device.esphome_device_id, device.model, device.control_names
            )
        if controls == self._controls and self._unsub_states is not None:
            return False
        self._controls = controls
        self._unsubscribe()
        keys = (
            *FAN_KEYS,
            TARGET_KEY,
            HUMIDITY_KEY,
            HUMIDIFYING_KEY,
            DRYING_KEY,
            TANK_EMPTY_KEY,
            TANK_REMOVED_KEY,
        )
        if ids := [controls[key] for key in keys if key in controls]:
            self._unsub_states = async_track_state_change_event(self.hass, ids, self._state_changed)
        return True

    @callback
    def _registry_updated(self, event: Event[er.EventEntityRegistryUpdatedData]) -> None:
        # ESPHome entities can register after this one, or be renamed
        device = self.device
        if device is None:
            return
        entity_id = event.data["entity_id"]
        if event.data["action"] == "remove":
            ours = entity_id in self._controls.values()
        else:
            entry = er.async_get(self.hass).async_get(entity_id)
            ours = entry is not None and entry.device_id == device.esphome_device_id
        if ours and self._update_controls():
            self._update_water()
            self.async_write_ha_state()

    @callback
    def _state_changed(self, event: Event[EventStateChangedData]) -> None:
        self._update_water()
        self.async_write_ha_state()

    @callback
    def _update_water(self) -> None:
        """Remember an empty tank until the tank is taken out or the unit mists again.

        The sensor going off says nothing: it also does when the unit has
        switched itself off.
        """
        if self._is_on(TANK_REMOVED_KEY) or self._is_on(HUMIDIFYING_KEY):
            self._out_of_water = False
        elif self._is_on(TANK_EMPTY_KEY):
            self._out_of_water = True

    @callback
    def _handle_coordinator_update(self) -> None:
        if self._update_controls():
            self._update_water()
        super()._handle_coordinator_update()

    # ---- the ESPHome entities ----

    @property
    def _fan_id(self) -> str | None:
        return next((self._controls[key] for key in FAN_KEYS if key in self._controls), None)

    def _state(self, key: str) -> State | None:
        entity_id = self._fan_id if key == "fan" else self._controls.get(key)
        return self.hass.states.get(entity_id) if entity_id else None

    def _is_on(self, key: str) -> bool:
        state = self._state(key)
        return state is not None and state.state == STATE_ON

    # ---- state ----

    @property
    def available(self) -> bool:
        """Available while the device is found and its fan is."""
        fan = self._state("fan")
        return super().available and fan is not None and fan.state != STATE_UNAVAILABLE

    @property
    def is_on(self) -> bool | None:
        """The fan's power."""
        fan = self._state("fan")
        if fan is None or fan.state not in (STATE_ON, STATE_OFF):
            return None
        return fan.state == STATE_ON

    @property
    def current_humidity(self) -> float | None:
        """The humidity sensor."""
        return _float(self._state(HUMIDITY_KEY))

    @property
    def target_humidity(self) -> float | None:
        """The target humidity number."""
        return _float(self._state(TARGET_KEY))

    @property
    def min_humidity(self) -> float:
        """The target number's minimum."""
        target = self._state(TARGET_KEY)
        value = target.attributes.get(ATTR_MIN) if target else None
        return float(value) if isinstance(value, (int, float)) else DEFAULT_MIN_HUMIDITY

    @property
    def max_humidity(self) -> float:
        """The target number's maximum."""
        target = self._state(TARGET_KEY)
        value = target.attributes.get(ATTR_MAX) if target else None
        return float(value) if isinstance(value, (int, float)) else DEFAULT_MAX_HUMIDITY

    @property
    def mode(self) -> str | None:
        """The fan's preset."""
        fan = self._state("fan")
        return fan.attributes.get(ATTR_PRESET_MODE) if fan else None

    @property
    def available_modes(self) -> list[str] | None:
        """The fan's presets."""
        fan = self._state("fan")
        modes = fan.attributes.get(ATTR_PRESET_MODES) if fan else None
        return list(modes) if modes else None

    @property
    def action(self) -> HumidifierAction | None:
        """Off, drying (Superior 6000S), humidifying or idle."""
        if self.is_on is None:
            return None
        if not self.is_on:
            return HumidifierAction.OFF
        drying = self._state(DRYING_KEY)
        if drying is not None and drying.state == STATE_ON:
            return HumidifierAction.DRYING
        humidifying = self._state(HUMIDIFYING_KEY)
        if humidifying is None or humidifying.state not in (STATE_ON, STATE_OFF):
            return None
        if humidifying.state == STATE_ON:
            return HumidifierAction.HUMIDIFYING
        return HumidifierAction.IDLE

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        """Whether the tank ran empty, on the models that stop reporting it."""
        device = self.device
        if device is None or device.model not in REMEMBER_EMPTY_MODELS:
            return None
        return {ATTR_OUT_OF_WATER: self._out_of_water}

    # ---- control ----

    def _require(self, entity_id: str | None, what: str) -> str:
        if entity_id is None:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="humidifier_entity_missing",
                translation_placeholders={"entity": what},
            )
        return entity_id

    async def _async_fan(self, service: str, **data: Any) -> None:
        fan = self._require(self._fan_id, "fan")
        await self.hass.services.async_call(
            FAN_DOMAIN, service, {ATTR_ENTITY_ID: fan, **data}, blocking=True
        )

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Turn the fan on."""
        await self._async_fan(SERVICE_TURN_ON)

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Turn the fan off."""
        await self._async_fan(SERVICE_TURN_OFF)

    async def async_set_mode(self, mode: str) -> None:
        """Set the fan's preset."""
        await self._async_fan(SERVICE_SET_PRESET_MODE, **{ATTR_PRESET_MODE: mode})

    async def async_set_humidity(self, humidity: int) -> None:
        """Set the target; a running unit first goes to the mode that follows it.

        A unit that is off only gets the target, so moving the slider does not
        start it.
        """
        target = self._require(self._controls.get(TARGET_KEY), "target humidity")
        device = self.device
        modes = TARGET_MODES.get(device.model or "", ()) if device else ()
        if (
            modes
            and self.is_on
            and self.mode not in modes
            and modes[0] in (self.available_modes or ())
        ):
            await self._async_switch_mode(modes[0])
        await self.hass.services.async_call(
            NUMBER_DOMAIN,
            SERVICE_SET_VALUE,
            {ATTR_ENTITY_ID: target, ATTR_VALUE: humidity},
            blocking=True,
        )

    async def _async_switch_mode(self, mode: str) -> None:
        """Set the preset and wait (a few seconds at most) until the fan shows it."""
        fan = self._require(self._fan_id, "fan")
        switched = asyncio.Event()

        @callback
        def _changed(event: Event[EventStateChangedData]) -> None:
            new = event.data["new_state"]
            if new is not None and new.attributes.get(ATTR_PRESET_MODE) == mode:
                switched.set()

        unsub = async_track_state_change_event(self.hass, [fan], _changed)
        try:
            await self._async_fan(SERVICE_SET_PRESET_MODE, **{ATTR_PRESET_MODE: mode})
            if self.mode != mode:
                async with asyncio.timeout(MODE_TIMEOUT):
                    await switched.wait()
        except TimeoutError:
            _LOGGER.debug(
                "%s: %s did not show mode %s; sending the target anyway",
                self.entity_id,
                fan,
                mode,
            )
        finally:
            unsub()
