import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}
function png(size) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4);
  header[8] = 8; header[9] = 6;
  const pixels = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = y * (size * 4 + 1) + 1 + x * 4;
      const nx = x / size, ny = y / size;
      const mark = nx > .28 && nx < .72 && ((ny > .24 && ny < .34) || (ny > .45 && ny < .55) || (ny > .66 && ny < .76) || nx < .39);
      pixels[p] = mark ? 245 : 98;
      pixels[p + 1] = mark ? 242 : 62;
      pixels[p + 2] = mark ? 255 : 191;
      pixels[p + 3] = 255;
    }
  }
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk("IHDR", header), chunk("IDAT", deflateSync(pixels)), chunk("IEND", Buffer.alloc(0))]);
}
const dir = new URL("../src-tauri/icons/", import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(new URL("icon.png", dir), png(32));
const entries = [["ic07", 128], ["ic08", 256], ["ic09", 512]].map(([type, size]) => {
  const image = png(size);
  const header = Buffer.alloc(8);
  header.write(type); header.writeUInt32BE(image.length + 8, 4);
  return Buffer.concat([header, image]);
});
const header = Buffer.alloc(8);
header.write("icns"); header.writeUInt32BE(8 + entries.reduce((sum, item) => sum + item.length, 0), 4);
writeFileSync(new URL("icon.icns", dir), Buffer.concat([header, ...entries]));
