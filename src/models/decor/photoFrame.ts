// A black photo stand with a hand-drawn fish on its card, or the player's own picture (ui/photo.ts picks and crops it).
// It stood beside the tank while the game had a room. NOTHING USES IT RIGHT NOW: it is kept to become a piece of decor.
// The player's picture stays in the save (`state.photo`) meanwhile, ready to be handed to `setPhoto`.
import { BoxGeometry, type BufferGeometry, CircleGeometry, Color, CustomBlending, DoubleSide, DstColorFactor, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, OneFactor, Path, PlaneGeometry, SRGBColorSpace, Shape, type Texture, TextureLoader, Vector3, ZeroFactor } from "three";
import { merge, paint } from "#models/geo";
import { DOODLE_CENTER, DOODLE_EYE, DOODLE_STROKES, strokePath } from "#scene/fishDoodle";
import { decorMat } from "#scene/materials";

export interface PhotoFrame {
  /** the whole stand, on y = 0, facing +z */
  group: Group;
  /** its window, for holding or tapping it (never drawn) */
  hit: Mesh;
  /** a little light of its own, for dark surroundings (hidden to start with) */
  light: Group;
  /** show the player's own picture (a data URL), or the fish drawing again. Call with undefined before disposing: it frees the texture */
  setPhoto(url: string | undefined): void;
}

const col = (hex: number) => (_x: number, _y: number, _z: number, o: Color) => o.setHex(hex);
/** a plain box, a touch lighter toward the top */
const box = (w: number, h: number, d: number, hex: number, x: number, y: number, z: number) =>
  paint(new BoxGeometry(w, h, d), (_x, py, _z, o) => o.setHex(hex).offsetHSL(0, 0, (py / Math.max(h, 0.6)) * 0.05)).translate(x, y, z);

/** The hand-drawn fish (scene/fishDoodle.ts, also on the app icon) in black ink. Centered, facing +z. */
function fishDoodle(): BufferGeometry[] {
  const INK = 0x1c1a1a, S = 0.0096, LINE = 0.017;
  const [cx, cy] = DOODLE_CENTER;
  const at = (x: number, y: number) => new Vector3((x - cx) * S, (cy - y) * S, 0); // (the drawing's y runs down)
  const out: BufferGeometry[] = [];
  const dot = (p: Vector3, r: number) => out.push(paint(new CircleGeometry(r, 6), col(INK)).translate(p.x, p.y, p.z));
  for (const stroke of DOODLE_STROKES) {
    const width = LINE * stroke.width;
    const path = strokePath(stroke).map(([x, y]) => at(x, y));
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      const len = a.distanceTo(b);
      const seg = new PlaneGeometry(len, width).rotateZ(Math.atan2(b.y - a.y, b.x - a.x)).translate((a.x + b.x) / 2, (a.y + b.y) / 2, 0);
      out.push(paint(seg, col(INK)));
    }
    for (const p of path) dot(p, width / 2); // round the joints and ends
  }
  dot(at(...DOODLE_EYE.at), LINE * DOODLE_EYE.r); // eye
  return out;
}

/** the photo stand: frame size, how far it leans back, and the border round its window */
const STAND = { W: 1.15, H: 1.77, T: 0.14, LEAN: 0.17, BORDER: 0.13 };

/** the window's picture and hold target, set into the stand the same way its parts are */
function photoWindow() {
  const { W, H, T, LEAN, BORDER } = STAND;
  const w = W - BORDER * 2 + 0.04, h = H - BORDER * 2 + 0.04;
  const stand = new Group();
  const lean = new Group();
  lean.position.y = T * Math.sin(LEAN);
  lean.rotation.x = -LEAN;
  stand.add(lean);
  const material = new MeshStandardMaterial({ roughness: 0.8, fog: false });
  const picture = new Mesh(new PlaneGeometry(w, h), material);
  picture.position.set(0, H / 2, -0.043); // just in front of the card with the drawing on it
  picture.visible = false;
  const hit = new Mesh(new PlaneGeometry(W, H), new MeshBasicMaterial({ visible: false, side: DoubleSide }));
  hit.position.set(0, H / 2, 0.01);
  // the picture light lays nothing over the picture, it only multiplies what is there: color × (1 + light). One sheet
  // can at most double it, so there are two (the second a little warm)
  const light = new Group();
  for (const [i, c] of [new Color(1, 1, 1), new Color(0.62, 0.5, 0.34)].entries()) {
    const sheet = new Mesh(new PlaneGeometry(W - 0.06, H - 0.06), new MeshBasicMaterial({
      color: c, fog: false, toneMapped: false, transparent: true, depthWrite: false,
      blending: CustomBlending, blendSrc: DstColorFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    }));
    sheet.position.set(0, H / 2, 0.012 + i * 0.002);
    light.add(sheet);
  }
  light.visible = false;
  lean.add(picture, hit, light);
  const setPhoto = (url: string | undefined) => {
    material.map?.dispose();
    material.map = null;
    picture.visible = false;
    material.needsUpdate = true;
    if (!url) return;
    const texture: Texture = new TextureLoader().load(url, () => {
      if (material.map === texture) picture.visible = true; // (a newer picture may have replaced it meanwhile)
    });
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    material.map = texture;
  };
  return { stand, hit, light, setPhoto };
}

/**
 * A black L-shaped photo stand: a frame with one tall window, leaning back, and a flat foot behind it that curves up into
 * its back.
 * It stands on y = 0, facing +z.
 */
function photoStand(): BufferGeometry[] {
  const { W, H, T, LEAN, BORDER } = STAND, FOOT = 0.6, RISE = 0.34;
  const BLACK = 0x1d1d21;
  const ww = W - BORDER * 2, wh = H - BORDER * 2, wy = BORDER, r = 0.08; // the same border all round

  // the frame's face, with a rounded window
  const face = new Shape();
  face.moveTo(-W / 2, 0).lineTo(W / 2, 0).lineTo(W / 2, H).lineTo(-W / 2, H).closePath();
  const x0 = -ww / 2, x1 = ww / 2, y1 = wy + wh;
  const hole = new Path();
  hole.moveTo(x0, wy + r).lineTo(x0, y1 - r).quadraticCurveTo(x0, y1, x0 + r, y1);
  hole.lineTo(x1 - r, y1).quadraticCurveTo(x1, y1, x1, y1 - r);
  hole.lineTo(x1, wy + r).quadraticCurveTo(x1, wy, x1 - r, wy);
  hole.lineTo(x0 + r, wy).quadraticCurveTo(x0, wy, x0, wy + r);
  face.holes.push(hole);
  const parts = [
    paint(new ExtrudeGeometry(face, { depth: T, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -T), col(BLACK)),
    box(W - 0.06, H - 0.06, 0.02, BLACK, 0, H / 2, -T + 0.025), // back plate, just inside so it never flickers against the frame
    box(W - 0.2, 0.006, 0.025, 0x050506, 0, H + 0.003, -T / 2), // the slot the picture slides into
  ];

  // the card, set a little way into the window, with the fish doodle in the middle
  parts.push(paint(new PlaneGeometry(ww + 0.04, wh + 0.04), col(0xf4f2ec)).translate(0, wy + wh / 2, -0.05));
  for (const g of fishDoodle()) parts.push(g.translate(0, wy + wh / 2, -0.046));

  // lean the frame back, with its back bottom edge on the table
  const lift = T * Math.sin(LEAN);
  for (const g of parts) g.rotateX(-LEAN).translate(0, lift, 0);

  // the foot, drawn side on (x is depth, y is height) and extruded across the frame's width
  const back = T * Math.cos(LEAN); // where the frame's back face meets the table
  const onBack = (y: number, in_ = 0) => [-y * Math.sin(LEAN) - back + in_, y * Math.cos(LEAN)] as const;
  const foot = new Shape();
  foot.moveTo(-back + 0.05, 0).lineTo(-back - FOOT, 0).lineTo(-back - FOOT, 0.04).lineTo(-back - 0.28, 0.06);
  foot.quadraticCurveTo(...onBack(0.05, -0.03), ...onBack(RISE, -0.004));
  foot.lineTo(...onBack(RISE, 0.05)).closePath(); // ends inside the frame's back, behind the picture
  parts.push(paint(new ExtrudeGeometry(foot, { depth: W, bevelEnabled: false, curveSegments: 10 }).rotateY(-Math.PI / 2).translate(W / 2, 0, 0), col(0x25252a)));
  return parts;
}

export function createPhotoFrame(): PhotoFrame {
  const { stand: group, hit, light, setPhoto } = photoWindow();
  group.add(new Mesh(merge(photoStand()), decorMat));
  return { group, hit, light, setPhoto };
}
