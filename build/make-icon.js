/**
 * Generates the Windows app icon from build/icon.svg.
 *
 *   512 and 1024 PNG masters  -> build/icon.png (used by mac/linux, and
 *                                as the electron-builder fallback)
 *   multi-size .ico           -> build/icon.ico (16/24/32/48/64/128/256)
 *
 * Usage: npm run gen:icon
 */
'use strict';

const path = require('node:path');
const fs = require('node:fs/promises');
const sharp = require('sharp');

const buildDir = __dirname;
const svgPath = path.join(buildDir, 'icon.svg');
const pngPath = path.join(buildDir, 'icon.png');
const icoPath = path.join(buildDir, 'icon.ico');

/** Sizes Windows actually picks from, smallest to largest. */
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

async function main() {
  // png-to-ico v3 is ESM-only, so it has to be imported dynamically.
  const { default: pngToIco } = await import('png-to-ico');
  const svg = await fs.readFile(svgPath);

  // Master PNG. Density is raised so the vector rasterises crisply at 512px.
  await sharp(svg, { density: 384 })
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toFile(pngPath);
  console.log(`png  512x512  -> ${path.relative(process.cwd(), pngPath)}`);

  // One PNG buffer per ICO size, then let png-to-ico pack them.
  const frames = await Promise.all(
    ICO_SIZES.map((size) =>
      sharp(svg, { density: 384 })
        .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png({ compressionLevel: 9 })
        .toBuffer(),
    ),
  );

  const ico = await pngToIco(frames);
  await fs.writeFile(icoPath, ico);
  console.log(
    `ico  ${ICO_SIZES.join(', ')}  -> ${path.relative(process.cwd(), icoPath)} (${(
      ico.length / 1024
    ).toFixed(1)} KB)`,
  );
}

main().catch((error) => {
  console.error('Icon generation failed:', error);
  process.exitCode = 1;
});
