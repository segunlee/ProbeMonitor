// Seeded noise keeps the sky stable across redraws.
function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function paintSky(canvas) {
  const w = (canvas.width = innerWidth),
    h = (canvas.height = innerHeight),
    c = canvas.getContext("2d"),
    rand = random(92);
  c.fillStyle = "#02050d";
  c.fillRect(0, 0, w, h);
  // Fractal value noise. Compute at half resolution, then upscale once.
  const layer = document.createElement("canvas"),
    nx = (layer.width = Math.ceil(w / 2)),
    ny = (layer.height = Math.ceil(h / 2));
  const ctx = layer.getContext("2d"),
    pixels = ctx.createImageData(nx, ny);
  const field = Float32Array.from({ length: 65536 }, rand);
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j;
    const at = (x, y) => field[(x & 255) + ((y & 255) << 8)];
    return (
      (1 - b) * ((1 - a) * at(i, j) + a * at(i + 1, j)) +
      b * ((1 - a) * at(i, j + 1) + a * at(i + 1, j + 1))
    );
  }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = i / nx,
        y = j / ny;
      let n = 0;
      for (let f = 5, amp = 0.45; f < 650; f *= 2, amp *= 0.68)
        n += amp * (noise(x * f, y * f) - 0.5);
      const band = y - 0.86 + 0.72 * x + n * 0.45;
      const glow = Math.exp(-band * band * 15) * Math.max(0, 0.49 + n * 1.7);
      const idx = (j * nx + i) * 4;
      pixels.data[idx] = 3 + glow * (23 + 15 * x);
      pixels.data[idx + 1] = 6 + glow * 45;
      pixels.data[idx + 2] = 14 + glow * 86;
      pixels.data[idx + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);
  c.drawImage(layer, 0, 0, w, h);
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < (w * h) / 150; i++) {
    const x = rand() * w,
      y = rand() * h,
      r = 0.25 + rand() ** 9 * 1.2;
    c.fillStyle = "rgba(195,223,255," + (0.12 + rand() * 0.68) + ")";
    c.fillRect(x, y, r, r);
    if (r > 1.42) {
      c.fillStyle = "#78bcff26";
      c.fillRect(x - 3, y, 7, 1);
      c.fillRect(x, y - 3, 1, 7);
    }
  }
}
export function planetTexture(id) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext("2d"),
    rand = random(id.charCodeAt(0));
  c.fillStyle = "#e4e5e8";
  c.fillRect(0, 0, 512, 256);
  for (let j = 0; j < 256; j++) {
    c.fillStyle =
      "rgba(80,48,18," + rand() * (id === "jupiter" ? 0.42 : 0.13) + ")";
    c.fillRect(0, j, 512, 1 + 4 * rand());
  }
  for (let j = 0; j < 900; j++) {
    const x = rand() * 512,
      y = rand() * 256,
      r = rand() * 9;
    c.fillStyle = j % 2 ? "#ffffff26" : "#24140917";
    if (
      id === "earth" &&
      Math.sin(x / 40) + Math.cos(y / 23) + Math.sin((x + y) / 18) > 0.7
    )
      c.fillStyle = "#aecd7a";
    c.beginPath();
    c.ellipse(
      x,
      y,
      r,
      ["jupiter", "saturn"].includes(id) ? r * 0.2 : r,
      0,
      0,
      7,
    );
    c.fill();
  }
  return canvas;
}
