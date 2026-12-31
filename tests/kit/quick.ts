// Imported before anything else of the game: shapes are built, but not the way their surfaces face the light (normals). Nobody
// looks at them here, and working them out was most of the time a test took.
import { BufferAttribute, BufferGeometry } from "three";

BufferGeometry.prototype.computeVertexNormals = function () {
  const p = this.getAttribute("position");
  if (p && !this.getAttribute("normal")) this.setAttribute("normal", new BufferAttribute(new Float32Array(p.count * 3), 3));
};
