// Salinity meters, for the shop pictures (they're hand-held, not kept in the tank):
//  - Hydrometer: a swing-arm meter, a clear plastic box with a scale and a pointer that floats on the sample
//  - Refractometer: a hand-held tube with a rubber eyepiece and a blue prism flap at the far end
import { BoxGeometry, BufferGeometry, CylinderGeometry, MathUtils } from "three";
import { lerpHex, merge, paint, roundBar } from "#models/geo";

export function hydrometer(): BufferGeometry {
  return merge([
    // the clear box, a little water in its lower half
    paint(roundBar(1.0, 0.9, 0.3, 0.08), (_x, y, _z, o) => lerpHex(0x8fcbe0, 0xe6f4f8, MathUtils.smoothstep(y, -0.1, 0.05), o), true),
    // the scale card: red / green / red bands, one box each (a single box has no vertices where the bands meet)
    paint(new BoxGeometry(0.28, 0.12, 0.02), (_x, _y, _z, o) => o.setHex(0xff6a6a), true).translate(-0.26, 0.28, 0.16),
    paint(new BoxGeometry(0.24, 0.12, 0.02), (_x, _y, _z, o) => o.setHex(0x3fcf8e), true).translate(0, 0.28, 0.16),
    paint(new BoxGeometry(0.28, 0.12, 0.02), (_x, _y, _z, o) => o.setHex(0xff6a6a), true).translate(0.26, 0.28, 0.16),
    // the pointer on its pivot
    paint(new BoxGeometry(0.04, 0.5, 0.02), (_x, _y, _z, o) => o.setHex(0x1f2a33), true).translate(0, 0.02, 0).rotateZ(-0.12).translate(0, 0, 0.17),
    paint(new CylinderGeometry(0.04, 0.04, 0.05, 12), (_x, _y, _z, o) => o.setHex(0x1f2a33), true).rotateX(Math.PI / 2).translate(0, -0.22, 0.17),
  ]);
}

export function refractometer(): BufferGeometry {
  return merge([
    paint(new CylinderGeometry(0.12, 0.14, 1.3, 18), (_x, y, _z, o) => lerpHex(0x8a949c, 0xd4dadf, y / 1.3 + 0.5, o), true).rotateZ(Math.PI / 2),
    // the rubber eyepiece
    paint(new CylinderGeometry(0.16, 0.16, 0.25, 18), (_x, _y, _z, o) => o.setHex(0x22282e), true).rotateZ(Math.PI / 2).translate(-0.72, 0, 0),
    // the prism and its blue daylight flap
    paint(new BoxGeometry(0.34, 0.05, 0.22), (_x, _y, _z, o) => o.setHex(0x3a7ad8), true).translate(0.5, 0.16, 0),
    paint(new BoxGeometry(0.34, 0.08, 0.24), (_x, _y, _z, o) => o.setHex(0x22282e), true).translate(0.5, 0.1, 0),
  ]);
}
