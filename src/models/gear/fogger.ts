// Fogger: the outlet of an ultrasonic reptile fogger. A ribbed black hose hangs down the back glass, held by a ring on two
// suction cups, and ends in a wide spout a little above the ground or the water, where the cold fog rolls out. The machine
// and its bottle of fresh water are out of sight, under the tank with the other lines. In the Bowl the spout hangs from a
// clip over the lip. Origin = the ring.
import { type BufferGeometry, Vector3 } from "three";
import { BLACK, CHARCOAL, curve, GearMesher, type Route, v3 } from "./kit";
import { lipClip } from "./mister";

const HOSE = 0.105, THIN = 0.065;
/** the middle of the spout's mouth, and the way it faces */
export const MOUTH = new Vector3(0, -0.13, 0.27), BLOWS = new Vector3(0, -0.55, 0.835).normalize();
/** how far the spout reaches down from the ring */
export const REACH = 0.24;

/** `long`: how much ribbed hose there is above the ring, before it goes over into the smooth line out */
export function fogger(long = 0.5, round = false, route?: Route): BufferGeometry {
  const m = new GearMesher(), F = v3(0, 0, 1);
  // ---- the hose: rings pressed in all the way along, down through the ring and round to the spout
  const line = curve([v3(0, long, 0), v3(0, long * 0.5, 0), v3(0, 0.02, 0), v3(0, -0.055, 0.045), MOUTH.clone().addScaledVector(BLOWS, -0.12)], Math.round((long + 0.25) / 0.0115));
  const n = line.length - 1;
  m.rubber().tube(line, (u) => HOSE * (0.86 + 0.14 * Math.abs(Math.sin((u * n * Math.PI) / 5))), 18, BLACK);
  // ---- the spout: a cuff on the hose, flaring to a rounded lip; dark inside
  const root = MOUTH.clone().addScaledVector(BLOWS, -0.17);
  m.plastic(0.4).lathe(root, BLOWS, [[0, 0], [0.122, 0], [0.122, 0.06], [0.112, 0.07], [0.15, 0.16], [0.152, 0.175], [0.138, 0.175], [0.1, 0.09], [0, 0.085]], 32, CHARCOAL, 0.008);
  m.plastic(0).lathe(root.clone().addScaledVector(BLOWS, 0.086), BLOWS, [[0, 0], [0.098, 0], [0.098, 0.004], [0, 0.004]], 24, 0x050607, 0.001);
  // ---- what holds it
  m.plastic(0.35).lathe(v3(0, -0.02, 0), v3(0, 1, 0), [[0.1, 0], [0.126, 0], [0.126, 0.07], [0.1, 0.07]], 28, CHARCOAL, 0.008);
  if (round) lipClip(m, 0, 0.23);
  else {
    m.plastic(0.35).box(v3(0, -0.02, -0.15), 0.1, 0.07, 0.1, CHARCOAL, { ease: 0.01 }); // the ring's arm, and the bar with the cups
    m.plastic(0.35).box(v3(0, -0.02, -0.21), 0.34, 0.07, 0.03, CHARCOAL, { ease: 0.01 });
    for (const s of [-1, 1]) m.cup(v3(s * 0.12, 0.015, -0.296), F, 0.095, 0.075);
  }
  // ---- the cuff where the ribbed hose is pushed onto the smooth line
  m.plastic(0.4).lathe(v3(0, long - 0.05, 0), v3(0, 1, 0), [[0, 0], [0.118, 0], [0.118, 0.07], [THIN + 0.015, 0.1], [THIN + 0.012, 0.13], [0, 0.13]], 24, CHARCOAL, 0.008);
  m.lead(v3(0, long + 0.06, 0), route, THIN, BLACK, { sides: 12 });
  return m.build();
}
