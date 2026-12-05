import sharp from 'sharp';
import { resolve } from 'path';

const PUBLIC_DIR = resolve(process.cwd(), 'public');

/**
 * Generates an SVG for StudyNest's brand mark.
 * - maskable=false: rounded dark card with subtle border & centered play triangle (transparent outer corners)
 * - maskable=true: solid #0a0a0a full-bleed square with play triangle scaled well inside the central 80% safe zone
 */
function buildIconSvg({ size, maskable, rounded = true }) {
    const cx = size / 2;
    const cy = size / 2;
    // Play triangle scale: maskable keeps artwork within ~44% of canvas (well inside 80% safe circle)
    const scale = maskable ? 0.44 : 0.52;
    const r = size * scale * 0.5;
    // Visual optical shift slightly right for play triangle
    const offsetX = r * 0.14;
    const p1x = (cx - r * 0.72 + offsetX).toFixed(2);
    const p1y = (cy - r * 0.88).toFixed(2);
    const p2x = (cx + r * 0.96 + offsetX).toFixed(2);
    const p2y = cy.toFixed(2);
    const p3x = (cx - r * 0.72 + offsetX).toFixed(2);
    const p3y = (cy + r * 0.88).toFixed(2);
    const cornerRadius = Math.round(size * 0.06);

    const bgRect = maskable || !rounded
        ? `<rect width="${size}" height="${size}" fill="#0a0a0a" />`
        : `<rect x="${Math.round(size * 0.04)}" y="${Math.round(size * 0.04)}" width="${Math.round(size * 0.92)}" height="${Math.round(size * 0.92)}" rx="${Math.round(size * 0.22)}" fill="#0a0a0a" stroke="#2a2a2a" stroke-width="${Math.max(2, Math.round(size * 0.015))}" />`;

    return `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${bgRect}
  <path
    d="M ${p1x} ${p1y} L ${p2x} ${p2y} L ${p3x} ${p3y} Z"
    fill="#ffffff"
    stroke="#ffffff"
    stroke-width="${cornerRadius}"
    stroke-linejoin="round"
  />
</svg>`.trim();
}

async function generate() {
    const outputs = [
        { filename: 'icon-192.png', size: 192, maskable: false, rounded: true },
        { filename: 'icon-512.png', size: 512, maskable: false, rounded: true },
        { filename: 'icon-maskable-192.png', size: 192, maskable: true, rounded: false },
        { filename: 'icon-maskable-512.png', size: 512, maskable: true, rounded: false },
        { filename: 'apple-touch-icon.png', size: 180, maskable: false, rounded: false },
    ];

    for (const item of outputs) {
        const svg = Buffer.from(buildIconSvg(item));
        const outPath = resolve(PUBLIC_DIR, item.filename);
        await sharp(svg).png({ compressionLevel: 9 }).toFile(outPath);
        console.log(`Generated ${item.filename} (${item.size}x${item.size})`);
    }
}

generate().catch((err) => {
    console.error(err);
    process.exit(1);
});
