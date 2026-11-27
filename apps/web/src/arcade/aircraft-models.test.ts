import { type BufferGeometry, Mesh, MeshStandardMaterial } from "three";
import { expect, it } from "vitest";
import { createAircraftModels } from "./aircraft-models";

const builds = [
  { name: "Signal Red", paint: 0xcf4350, wings: 6, engines: 8, tail: 10 },
  { name: "Carbon Black", paint: 0x303747, wings: 7, engines: 9, tail: 10 },
];

it.each(builds)(
  "uses $name on every exterior panel with all custom parts installed",
  (appearance) => {
    const { pilot } = createAircraftModels(appearance.paint, appearance);
    for (const [name, count] of [
      ["Fuselage", 1],
      ["Wing", 2],
      ["Engine housing", 2],
      ["Tail fin", 2],
    ] as const) {
      const surfaces = pilot.children.filter((part) => part.name === name);
      expect(surfaces).toHaveLength(count);
      for (const surface of surfaces) {
        expect(surface).toBeInstanceOf(Mesh);
        const { material } = surface as Mesh<
          BufferGeometry,
          MeshStandardMaterial
        >;
        expect(material).toBeInstanceOf(MeshStandardMaterial);
        expect(material.color.getHex()).toBe(appearance.paint);
      }
    }
  },
);
