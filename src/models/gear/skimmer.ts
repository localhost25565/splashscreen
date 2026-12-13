// Protein Skimmer: a hang-on-back reef skimmer. A dark pump body hangs inside the glass; above the rim stands the clear
// reaction tube full of fine white bubbles, crowned by the collection cup where brown skimmate (the foamed-out waste)
// collects. Built from the top of the rim down (origin = where it hooks over the back glass), like the filter.
import { BufferGeometry, Color, CylinderGeometry, MathUtils } from "three";
import { blob, combine, hash3 } from "#models/critters/kit";
import { lerpHex, paint, roundBar } from "#models/geo";

const WHITE = new Color(0xffffff);

export function skimmer(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  // the pump body in the water, rounded off
  const body = roundBar(0.55, 1.1, 0.42, 0.08);
  body.rotateZ(Math.PI / 2);
  parts.push(paint(body, (_x, y, _z, o) => lerpHex(0x26303a, 0x4a5a68, (y + 0.55) / 1.1, o), true).translate(0, -0.65, 0));
  // the hook over the rim
  parts.push(paint(new CylinderGeometry(0.05, 0.05, 0.5, 10), (_x, _y, _z, o) => o.setHex(0x26303a), true).rotateX(Math.PI / 2).translate(0, 0.02, -0.12));
  // the reaction tube above the rim: clear acrylic, milky with micro bubbles, more foam toward the top
  parts.push(paint(new CylinderGeometry(0.16, 0.16, 0.9, 20, 8), (x, y, z, o) => {
    const t = (y + 0.45) / 0.9;
    lerpHex(0xcfe6ee, 0xf6fbfc, t, o);
    if (hash3(Math.floor(x * 40), Math.floor(y * 40), Math.floor(z * 40)) > 0.8) o.lerp(WHITE, 0.6);
  }, true).translate(0, 0.5, 0.02));
  // the collection cup with brown skimmate in it, and its lid
  parts.push(paint(new CylinderGeometry(0.2, 0.18, 0.28, 20), (_x, y, _z, o) => lerpHex(0x7a5a2a, 0xd8e6ea, MathUtils.smoothstep(y, -0.05, 0.05), o), true).translate(0, 1.08, 0.02));
  parts.push(paint(new CylinderGeometry(0.21, 0.21, 0.05, 20), (_x, _y, _z, o) => o.setHex(0x26303a), true).translate(0, 1.245, 0.02));
  // the air intake on its side
  parts.push(blob([0.2, 0.15, 0.02], [0.05, 0.05, 0.05], 0x26303a, [0, 0, 0], [6, 5]));
  return combine(parts);
}
