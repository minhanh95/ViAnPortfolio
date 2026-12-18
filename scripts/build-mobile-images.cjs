// Run from the repository root with Node and sharp. Only write derived files.
// Rebuild the width lists from the same project records used by the site.
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
global.window = {};
require("../projects-data.js");

async function build() {
  let data = fs.readFileSync("projects-data.js", "utf8");
  const newline = data.includes("\r\n") ? "\r\n" : "\n";
  data = data.replace(/^    mobileWidths: \{\r?\n[^}]+    \},\r?\n/gm, "");
  for (const project of window.VANLAB_PROJECTS) {
    if (project.slug === "ps-iris") continue;
    const entries = [];
    for (const file of new Set([project.coverPath, ...project.detailImages])) {
      if (!/^assets\/projects\/.+\.(jpg|webp)$/.test(file)) continue;
      const original = file.replace(/\.jpg$/, ".avif");
      const bytes = fs.statSync(original).size;
      if (bytes < (file === project.coverPath ? 50000 : 100000)) continue;

      const { width } = await sharp(original).metadata();
      const widths = [];
      for (const size of [480, 864]) {
        if (size > width * 0.8) continue;
        const scaled = sharp(file).resize({ width: size });
        const image = original.endsWith(".avif")
          ? await scaled.avif({ quality: 65, effort: 4 }).toBuffer()
          : await scaled.webp({ quality: 87 }).toBuffer();
        if (image.length > bytes * 0.8) continue;
        fs.writeFileSync(original.replace(/\.(avif|webp)$/, "-" + size + ".$1"), image);
        widths.push(size);
      }
      // The existing AVIF may itself be smaller than the source JPEG.
      if (widths.length) entries.push(`      "${path.basename(file)}": [${[...widths, width].join(", ")}],`);
    }
    const cover = '    coverPath: "' + project.coverPath + '",';
    if (!data.includes(cover)) throw new Error("Missing " + cover);
    const block = entries.length ? ["    mobileWidths: {", ...entries, "    },", ""].join(newline) : "";
    data = data.replace(cover, block + cover);
  }
  fs.writeFileSync("projects-data.js", data);
}

build().catch(error => { console.error(error); process.exitCode = 1; });
