import type { AircraftAppearance } from "../src/arcade/aircraft-appearance";

export const cosmeticSlots = ["paint", "wings", "engines", "tail"] as const;
export type CosmeticSlot = (typeof cosmeticSlots)[number];

export const slotLabels = {
  paint: "Paint",
  wings: "Wings",
  engines: "Engines",
  tail: "Tail",
} satisfies Record<CosmeticSlot, string>;

type CosmeticStyle = {
  label: string;
  slot: CosmeticSlot;
  value: number;
  gnot: number;
};

export const stockStyles = {
  paint: { label: "Standard paint", slot: "paint", value: 0x748fa7, gnot: 0 },
  wings: { label: "Stock wings", slot: "wings", value: 0, gnot: 0 },
  engines: { label: "Stock engines", slot: "engines", value: 0, gnot: 0 },
  tail: { label: "Stock tail", slot: "tail", value: 0, gnot: 0 },
} satisfies Record<CosmeticSlot, CosmeticStyle>;

export const cosmeticStyles: Record<string, CosmeticStyle> = {
  azure: { label: "Azure livery", slot: "paint", value: 0x65bee8, gnot: 2 },
  ember: { label: "Ember livery", slot: "paint", value: 0xe99366, gnot: 3 },
  frost: { label: "Frost livery", slot: "paint", value: 0xd4e8ed, gnot: 5 },
  "signal-red": {
    label: "Signal Red",
    slot: "paint",
    value: 0xcf4350,
    gnot: 2,
  },
  "solar-gold": {
    label: "Solar Gold",
    slot: "paint",
    value: 0xe9b44c,
    gnot: 5,
  },
  "glacier-blue": {
    label: "Glacier Blue",
    slot: "paint",
    value: 0x4698c3,
    gnot: 3,
  },
  "arctic-white": {
    label: "Arctic White",
    slot: "paint",
    value: 0xeaf2f7,
    gnot: 4,
  },
  "carbon-black": {
    label: "Carbon Black",
    slot: "paint",
    value: 0x303747,
    gnot: 5,
  },
  "broad-sweep": { label: "Broad Sweep", slot: "wings", value: 6, gnot: 7 },
  "short-sweep": { label: "Short Sweep", slot: "wings", value: 7, gnot: 5 },
  "halo-exhaust": {
    label: "Halo Exhaust",
    slot: "engines",
    value: 8,
    gnot: 10,
  },
  "ember-exhaust": {
    label: "Ember Exhaust",
    slot: "engines",
    value: 9,
    gnot: 8,
  },
  "twin-scythe": { label: "Twin Scythe", slot: "tail", value: 10, gnot: 9 },
};

export const stockAppearance: AircraftAppearance = {
  paint: stockStyles.paint.value,
  wings: stockStyles.wings.value,
  engines: stockStyles.engines.value,
  tail: stockStyles.tail.value,
};

export const ugnotPerGnot = 1_000_000n;
