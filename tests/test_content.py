"""Add device's photos and notes: devices/onboarding.json, parsed and fetched."""

from __future__ import annotations

import copy

from pytest_homeassistant_custom_component.test_util.aiohttp import AiohttpClientMocker

from custom_components.levoit_esphome.const import GITHUB_RAW
from custom_components.levoit_esphome.content import (
    CONTENT_FILE,
    DeviceContent,
    async_fetch_content,
    parse_content,
    photo_for,
    template_folder,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .conftest import CONTENT_JSON, CORE300S, EVEREST_C3, TEMPLATES

URL = f"{GITHUB_RAW}/main/{CONTENT_FILE}"
RAW = "https://raw.githubusercontent.com/tuct/levoit/main"


def test_parse() -> None:
    """Paths become GitHub URLs: a folder a tree, a file a blob; optional fields stay None."""
    data = copy.deepcopy(CONTENT_JSON)
    data["devices"].append(
        {
            "id": "levoit-dual200s",
            "title": "Dual 200S",
            "photo": "docs/images/devices/levoit-dual200s.jpg",
            "guide": "docs/humidifiers.md",
            "status": "planned",
            "summary": "Ultrasonic",
            "open": "easy",
            "routes": ["add_esp", "flash", "add_esp"],
        }
    )
    content = parse_content(data)
    assert list(content) == [
        "levoit-core300s",
        "levoit-everest-air",
        "levoit-mini",
        "levoit-dual200s",
    ]
    assert content["levoit-mini"] == DeviceContent(
        id="levoit-mini",
        title="Levoit Mini",
        photo_url=f"{RAW}/docs/images/devices/levoit-mini.jpg",
        guide_url="https://github.com/tuct/levoit/tree/main/devices/levoit-mini",
        status="custom",
        summary="Custom PCB and 3D parts, reversible",
        open="easy",
        routes=("custom",),
        status_note="Guide + YAML",
        spec=None,
    )
    dual = content["levoit-dual200s"]
    assert dual.guide_url == "https://github.com/tuct/levoit/blob/main/docs/humidifiers.md"
    assert dual.routes == ("add_esp", "flash")  # a repeat dropped
    assert dual.as_dict()["routes"] == ["add_esp", "flash"]


def test_parse_leaves_out_what_it_cannot_use() -> None:
    """A bad entry is skipped, the rest stays; an unknown version or shape gives nothing."""
    good = CONTENT_JSON["devices"][0]
    bad = [
        {**good, "id": "Bad Id"},
        {**good, "id": "a", "photo": "../secret.jpg"},
        {**good, "id": "b", "photo": "https://example.com/x.jpg"},
        {**good, "id": "c", "photo": "docs/x.svg"},
        {**good, "id": "d", "status": "great"},
        {**good, "id": "e", "open": "sideways"},
        {**good, "id": "f", "routes": []},
        {**good, "id": "g", "routes": ["teleport"]},
        {**good, "id": "h", "summary": ""},
        {**good, "id": "i", "summary": "x" * 121},
        {**good, "id": "j", "spec": 5},
        {k: v for k, v in good.items() if k != "title"},
        "not an object",
    ]
    content = parse_content({"version": 1, "devices": [*bad, good, {**good, "title": "again"}]})
    assert list(content) == ["levoit-core300s"]
    assert content["levoit-core300s"].title == "Core 300S"  # the first entry of an id wins
    assert parse_content({"version": 2, "devices": [good]}) == {}
    assert parse_content({"version": 1, "devices": {}}) == {}
    assert parse_content([good]) == {}


def test_template_folder() -> None:
    """The device folder of a template's builder file."""
    assert (
        template_folder("devices/levoit-core300s/levoit-core300s-builder.yaml") == "levoit-core300s"
    )
    assert template_folder("odd.yaml") == ""


async def test_fetch(hass: HomeAssistant, aioclient_mock: AiohttpClientMocker) -> None:
    """Read from main; not there yet (404) is no content, not an error."""
    aioclient_mock.get(URL, json=CONTENT_JSON)
    content = await async_fetch_content(async_get_clientsession(hass))
    assert list(content) == ["levoit-core300s", "levoit-everest-air", "levoit-mini"]

    aioclient_mock.clear_requests()
    aioclient_mock.get(URL, status=404)
    assert await async_fetch_content(async_get_clientsession(hass)) == {}


def test_photo_for() -> None:
    """By the entry that names the model; else by its template's folder; else none."""
    data = copy.deepcopy(CONTENT_JSON)
    data["devices"][2]["models"] = ["MINI", "MINI", "bad"]  # a bad code drops the list
    data["devices"][1]["models"] = ["EVERESTAIR", "SPROUT"]
    content = parse_content(data)
    assert content["levoit-mini"].models == ()
    assert content["levoit-everest-air"].models == ("EVERESTAIR", "SPROUT")
    assert content["levoit-everest-air"].as_dict()["models"] == ["EVERESTAIR", "SPROUT"]
    everest = f"{RAW}/docs/images/devices/levoit-everest-air.jpg"
    assert photo_for("SPROUT", content, TEMPLATES) == everest  # named, no template
    assert photo_for(EVEREST_C3.model, content, TEMPLATES) == everest
    # not named anywhere: the folder of its template
    assert photo_for(CORE300S.model, content, TEMPLATES) == (
        f"{RAW}/docs/images/devices/levoit-core300s.jpg"
    )
    assert photo_for("VITAL100S", content, TEMPLATES) is None
    assert photo_for(None, content, TEMPLATES) is None
    assert photo_for("CORE300S", {}, TEMPLATES) is None


def test_sections_and_wiring() -> None:
    """Guide steps become heading links, wiring per variant image URLs; the rest is dropped."""
    entry = {
        "id": "levoit-oasismist-450s",
        "title": "OasisMist 450S",
        "photo": "docs/images/devices/levoit-oasismist-450s.jpg",
        "guide": "devices/levoit-oasismist-450s",
        "status": "tested",
        "summary": "Warm and cool mist",
        "open": "easy",
        "routes": ["flash", "add_esp"],
        "sections": {
            "disassembly": "2-disassembly",
            "flash": "3-flash-the-original-esp32",
            "add_esp": "4-add-your-own-esp32-recommended",
            "assembly": "5-assembly",
            "other": "6-more",
            "bad": "../x",
        },
        "wiring": {
            "original": "devices/levoit-oasismist-450s/images/wiring-flash.jpg",
            "xiao_c3": "devices/levoit-oasismist-450s/images/wiring-xiao-c3.jpg",
            "s3": "../outside.jpg",
            "custom": "devices/x.jpg",
        },
    }
    content = parse_content({"version": 1, "devices": [entry]})["levoit-oasismist-450s"]
    readme = "https://github.com/tuct/levoit/blob/main/devices/levoit-oasismist-450s/README.md"
    assert content.sections == {
        "disassembly": f"{readme}#2-disassembly",
        "flash": f"{readme}#3-flash-the-original-esp32",
        "add_esp": f"{readme}#4-add-your-own-esp32-recommended",
        "assembly": f"{readme}#5-assembly",
    }
    raw = "https://raw.githubusercontent.com/tuct/levoit/main/devices/levoit-oasismist-450s/images"
    assert content.wiring == {
        "original": f"{raw}/wiring-flash.jpg",
        "xiao_c3": f"{raw}/wiring-xiao-c3.jpg",
    }
    data = content.as_dict()
    assert data["sections"]["assembly"] == f"{readme}#5-assembly"
    assert data["wiring"]["xiao_c3"] == f"{raw}/wiring-xiao-c3.jpg"

    # a guide that is a file links its headings in that file; no fields, no links
    plain = parse_content(
        {
            "version": 1,
            "devices": [
                {
                    **entry,
                    "guide": "docs/humidifiers.md",
                    "sections": {"disassembly": "2-x"},
                    "wiring": "no",
                }
            ],
        }
    )
    only = plain["levoit-oasismist-450s"]
    assert only.sections == {
        "disassembly": "https://github.com/tuct/levoit/blob/main/docs/humidifiers.md#2-x"
    }
    assert only.wiring == {}
