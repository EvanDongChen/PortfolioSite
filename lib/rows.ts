/**
 * The rows of a 3D scene's surfels or glows, eleven numbers each, kept from the
 * start the way the graphics card takes them. A scene has over half a million:
 * gathering them in a plain array and converting it took a quarter of the build.
 */
export class Rows {
  data = new Float32Array(11 << 13);
  length = 0;

  add(a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number) {
    const at = this.length;
    this.length += 11;
    if (this.length > this.data.length) {
      const more = new Float32Array(this.data.length * 2);
      more.set(this.data);
      this.data = more;
    }
    const { data } = this;
    data[at] = a; data[at + 1] = b; data[at + 2] = c; data[at + 3] = d;
    data[at + 4] = e; data[at + 5] = f; data[at + 6] = g; data[at + 7] = h;
    data[at + 8] = i; data[at + 9] = j; data[at + 10] = k;
  }

  /** Just the rows, without the room left over. */
  done() { return this.data.slice(0, this.length); }
}
