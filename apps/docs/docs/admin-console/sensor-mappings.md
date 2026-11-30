---
title: "Sensor mappings"
description: "Define how each tracker family names and calibrates its parameters."
sidebar_position: 8
---

# Sensor mappings

A device reports `io_239`. A calculator wants `$pto`. This page connects the two, per tracker family, because the hardware decides the parameter names: two vehicles with the same model report identically whoever owns them. Pick the family (`teltonika`, `queclink`, `concox`, `ruptela`, `custom`). What the console saves is the organisation rung. A sensor marked `inherited` comes from the system rung underneath, which every fleet shares. Editing the system rung requires a super admin and is done outside this screen.

## Editing a sensor

Each row is one sensor with a type badge. The type decides which fields exist:

- `measurement`: sources chain, scale, offset and an optional calibration curve.
- `digital`: sources chain, bit and invert.
- `state`: sources chain and a code-to-label map.
- `virtual`: an expression instead of sources.

Sources are comma-separated raw parameter names such as `io_239, din1`. `Save` writes the family document, invalidates the mapping cache, and the next message uses it.

## Previewing

`Try it against a message` applies the current table to one raw message pasted as JSON. `Resolve` lists every sensor with its value. `null` is the informative answer: the message does not carry what the sensor names. Mappings are written against device documentation and the documentation is often wrong, so preview before saving.

## Effect

Mappings apply at read time to stored data. A corrected mapping fixes how past messages resolve, unlike a calculator change, which needs a backfill.

## Source files

- `apps/admin/src/components/sensor-mappings/SensorMappingsPage.tsx`
- `apps/admin/src/components/sensor-mappings/SensorRow.tsx`
- `apps/admin/src/components/sensor-mappings/MappingPreview.tsx`
- `apps/admin/src/hooks/useSensorMappings.ts`
- `apps/backend/src/routes/admin/sensor-mappings/index.ts`

## Related

- [Sensors: definitions, mappings and calibration](../concepts/sensors.md)
- [Calculators](./calculators.md)
