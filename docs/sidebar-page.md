# Use and set up your purifiers

Turn on **Settings → Devices & services → Levoit ESPHome → ⚙ (Configure) →
Show in the sidebar** for a *Levoit ESPHome* page, visible to admins only. It
has three tabs and updates live. It is a plain web component served by the
integration; nothing is loaded from outside Home Assistant. After updating the
integration, reload the browser once to get the new page.

## Devices tab

Every purifier as a card, for using them. A line on top counts the purifiers
running, off and offline, and names the one with the worst air. Each card has a
small photo of the model (from tuct/levoit; an outline drawing while it loads
or where there is none), an air quality dot, power, the mode and the speed,
PM2.5, AQI (the level 1–4 and its word, *1 Very good* to *4 Poor*) and the
current CADR, the filter left, and the time left when a timer runs. Chips under
the model show an update that is out and the purifier's group (tinted while
the group runs it). Offline cards keep their controls, greyed out. Click a
card for the device's page. With purifiers and humidifiers, each kind has a
section of its own: *Air purifiers* first, then *Humidifiers*.

<img src="https://raw.githubusercontent.com/tuct/levoit-esphome-ha/main/images/overview.png?v=0.6.8" width="720" alt="Devices: purifiers as cards with power, mode and speed, PM2.5, AQI and CADR">

## Device page

On top, power, mode and speed with PM2.5, AQI and CADR (the Eleva 300X also
shows its AQI index, 0–500). Below, the **history** of the last 12 hours, 24
hours, 7 days or 30 days from Home Assistant's statistics, in one chart: PM2.5 as an area
(left axis), CADR as a dashed line (right axis) and the air quality level as a
coloured band under it; the legend chips switch each one on and off. A
purifier in a group shows a banner with the group's status and what a change
here does.

Then the settings, grouped instead of one long list: *Automatic* (auto mode,
room size only when it applies), *Sleep* (the Vital 200S custom profile: quick
clean, sleep, then daytime mode), *Quiet period* (Eleva 300X, start and end as
times), *Timer* (quick picks and the time left), *Display & panel*, *Filter*
(life %, lifetime, reset) and *Info*. For the Core 200S / 300S / 400S / 600S,
Vital 100S / 200S, Everest Air and Eleva 300X, and the humidifiers (below);
other models link to Home Assistant's device page. It needs no Device Builder config: the settings are
found by their entity names, as the tuct/levoit configs name them (or as the
device's config does, when there is one).

<img src="https://raw.githubusercontent.com/tuct/levoit-esphome-ha/main/images/device-page.png?v=0.6.8" width="720" alt="A device page: power, mode and speed, PM2.5, AQI and CADR, the 24 hour history in one chart, and the settings">

### Humidifiers

The Classic 300S, OasisMist 450S, LV600S and Superior 6000S have a page too: the target,
and what their [humidifier entity](entities.md#humidifier) does not cover. On top: power, the
mode and the mist level (the fan's speeds, 1–9 on the OasisMist 450S), what it does ("Auto · to 55
%", "target reached"), humidity, temperature and the running mist level, and
the humidity history. Alerts for a removed or empty tank and a due cleaning.
An empty or removed tank also shows next to the status, on the device's card and
in the line on top of the Devices tab; on the OasisMist 450S it stays there after
the unit has switched itself off.
Then:

| Section | What | Models |
|---|---|---|
| *Auto* (OasisMist 450S) / *Auto* or *Sleep* (Classic 300S) / *Humidity* (LV600S, Superior 6000S) | target humidity (a running unit goes to that mode first), auto off (in Auto only), humidity mode, auto profile | as the model has them |
| *Mist* | warm mist (off, 1–3) | OasisMist 450S, LV600S |
| *Drying* | drying now, dry level, auto dry after power off and when the water runs out | Superior 6000S |
| *Timer* | quick picks and the time left; in hours on the Superior 6000S; with the unit on only on the OasisMist 450S and Classic 300S | all |
| *Night light* | on / off, brightness, colour: the panel's three colours or any other | OasisMist 450S |
| *Display & panel* | display, child lock | as the model has them |
| *Water & cleaning* | tank in place, water, the cleaning reminder with its interval, *Cleaning done* | tank and water as the model reports them; the reminder on the OasisMist 450S |
| *Filter* | life %, lifetime, reset | Superior 6000S |

The night light stays a Home Assistant light entity; the page only calls it.

<img src="https://raw.githubusercontent.com/tuct/levoit-esphome-ha/main/images/humidifier-page.png?v=0.11.0" width="720" alt="The OasisMist 450S page: running in Manual at mist 3, with humidity, temperature and mist level, the 24 hour humidity history, and the settings for auto, mist, timer, night light, display, water and cleaning">


## Dashboard cards

Cards for any Home Assistant dashboard, for every user (not only admins). The
integration loads them on every page: no resource to add. In the dashboard
editor, *Add card* lists them as **Levoit purifier**, **Levoit group**,
**Levoit humidifier** and **Levoit list**. Each card's picker offers only its
own kind: purifiers, groups or humidifiers.

### Purifier card

```yaml
type: custom:levoit-purifier-card
entity: fan.levoit_core600s_c3_fan   # the purifier's fan
show: [pm25, aqi, cadr, filter, group]   # no key: all; a new card lists them
controls: [speed, mode]                  # default: both
grid_options:
  columns: 12   # 6 = medium / small, 3 = compact
  rows: 4       # 4 = large / medium, 2 = small, 1 = compact
```

The card follows its size in a sections view: **large** (12 × 4) with PM2.5,
AQI and CADR, the speeds and a mode list; **medium** (6 × 4) with PM2.5 large,
CADR, filter, speeds and modes; **small** (6 × 2) with the speeds; **compact**
(6 × 1 or 3 × 1) with the state only. The icon or the name opens the fan's
dialog; on the small and compact cards the icon turns it on and off. Turbo
shows as the top speed (the Everest Air's Turbo mode, the Eleva's level 4).
In Sleep, Auto or Pet the speeds are dimmed and show what it runs at; picking
one switches to Manual.

<img src="https://raw.githubusercontent.com/tuct/levoit-esphome-ha/main/images/cards-purifier.png?v=0.6.8" width="720" alt="The purifier card in its sizes: large with PM2.5, AQI, CADR, speeds and mode; small with the speeds; medium with PM2.5 large, the speeds and the modes; compact with the state only">

### Group card

```yaml
type: custom:levoit-group-card
entity: fan.living_room   # the group's fan (or group: <its id>)
show: [pm25, aqi, cadr, members]   # no key: all; a new card lists them
controls: [mode, level]            # default: both
grid_options:
  columns: 12   # 6 = medium / small, 3 = compact
  rows: 5       # 4 = medium, 2 = small, 1 = compact
```

**Large** (12 × 5): the status with the level as 4 bars, PM2.5 (and how it is
combined, "avg of 4"), the AQI index, the total CADR, a chip per purifier with
what it runs at, Auto / Manual and the levels. **Medium** (6 × 4): PM2.5 large
with the air quality, the purifiers and CADR, Auto / Manual and the levels.
**Small** (6 × 2): Auto and the levels in one row. **Compact** (6 × 1 or
3 × 1): "Auto · L4 · 360 µg/m³". The power button (on small cards the icon) is
the group's control: off turns its purifiers off and greys out the controls.
A level switches the group to Manual at that level. Without an AQI index the
group shows its air quality (its own thresholds, 1–4).

<img src="https://raw.githubusercontent.com/tuct/levoit-esphome-ha/main/images/cards-group.png?v=0.6.8" width="720" alt="The group card in its sizes: large with the level bars, PM2.5, AQI index, CADR, its purifiers, Auto or Manual and the levels; medium; small with Auto and the levels in one row; compact">

### Humidifier card

```yaml
type: custom:levoit-humidifier-card
entity: humidifier.bedroom   # the humidifier entity (OasisMist 450S, LV600S, Superior 6000S)
show: [humidity, temperature, mist, water]   # no key: all; a new card lists them
controls: [target, mode, mist]               # default: all
grid_options:
  columns: 12   # 6 = medium / small, 3 = compact
  rows: 4       # 4 = large / medium, 2 = small, 1 = compact
```

**Large** (12 × 4): the status ("Auto · to 55 % · target reached"), tiles for
the humidity, target, temperature and current mist level, a target slider, the
mist levels and a mode list. **Medium** (6 × 4): the humidity large with the
target, temperature and mist, the slider and the modes. **Small** (6 × 2): the
target with − and + (5 % steps). **Compact** (6 × 1 or 3 × 1): the state and
the humidity. *Tank out*, *Tank empty* and *Cleaning due* show as a warning.

The card calls the humidifier entity, so a new target switches a running unit
to the mode that follows it first, as the entity does (Auto on the OasisMist
450S, Humidity on the LV600S and Superior 6000S). The mist levels set the fan:
in Manual they show the level, in the other modes they are dimmed, and picking
one switches to Manual.

<img src="https://raw.githubusercontent.com/tuct/levoit-esphome-ha/main/images/cards-humidifier.png?v=0.11.0" width="720" alt="The humidifier card in its sizes: large with humidity, target, temperature, mist level, target slider, mist levels and mode; medium; small with the target; compact with the state only">

### List card

```yaml
type: custom:levoit-list-card
title: Levoit
items: all            # purifiers (groups and purifiers) / groups / devices /
                      # humidifiers / a list of group ids, fans and humidifiers
nest_members: true    # the purifiers under their group
controls: [mode, speed, power]
grid_options:
  columns: 12         # 6 = narrow: the controls on a second line
  rows: auto
```

A row per group, purifier and humidifier: a purifier's PM2.5 and air quality,
a humidifier's humidity and target (or its tank warning), the mode and the
speed (for a group the level, for a humidifier the mist level) as lists, and
power. With both kinds, purifiers (and their groups) and humidifiers each get
a section. The name opens the dialog.

<img src="https://raw.githubusercontent.com/tuct/levoit-esphome-ha/main/images/cards-list.png?v=0.6.8" width="720" alt="The list card: a group with its two purifiers under it, then the other purifiers, each with PM2.5, mode, speed or level and power; narrow at 6 columns with the lists on a second line">

[← Back to the README](../README.md)
