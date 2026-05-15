import sharp from "sharp";
import path from "path";
import fs from "fs";

export type ImageFormat = "instagram" | "tiktok";

const FRAME = {
  width: 1080,
  height: 1350,
  titleZoneTop: 680,
  titleZoneBottom: 815,
  marginLeft: 48,
  marginRight: 48,
  fontSizeBase: 72,
  lineHeight: 82,
};

function wrapText(text: string, maxWidthPx: number, fontSize: number): string[] {
  const charW = fontSize * 0.58;
  const maxChars = Math.floor(maxWidthPx / charW);
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const candidate = cur ? `${cur} ${word}` : word;
    if (candidate.length <= maxChars) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      cur = word.length > maxChars ? word.slice(0, maxChars - 1) + "…" : word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function buildTitleSvg(title: string): string {
  const { width, height, titleZoneTop, titleZoneBottom, marginLeft, marginRight, fontSizeBase, lineHeight } = FRAME;
  const maxTextWidth = width - marginLeft - marginRight;
  let fontSize = fontSizeBase;
  let lines = wrapText(title, maxTextWidth, fontSize);
  const maxLines = Math.floor((titleZoneBottom - titleZoneTop) / lineHeight);
  while (lines.length > maxLines && fontSize > 40) {
    fontSize -= 4;
    lines = wrapText(title, maxTextWidth, fontSize);
  }
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, -2) + "…";
  }
  const totalTextH = lines.length * lineHeight;
  const startY = titleZoneBottom - totalTextH;
  const textEls = lines.map((line, i) => {
    const y = startY + i * lineHeight + fontSize;
    return `<text x="${marginLeft}" y="${y}" font-family="'Arial Black','Arial Bold',Arial,sans-serif" font-weight="900" font-size="${fontSize}" fill="white" filter="url(#ts)">${escapeXml(line)}</text>`;
  }).join("\n");
  return `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs><filter id="ts" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="black" flood-opacity="0.85"/></filter></defs>
  ${textEls}
</svg>`;
}

function buildTikTokSvg(title: string): string {
  const W = 1080, H = 1920;
  const margin = 60;
  const maxTextWidth = W - margin * 2;
  let fontSize = 72;
  let lines = wrapText(title, maxTextWidth, fontSize);
  while (lines.length > 6 && fontSize > 40) { fontSize -= 4; lines = wrapText(title, maxTextWidth, fontSize); }
  const lineH = fontSize * 1.25;
  const totalH = lines.length * lineH;
  const gradH = H * 0.38;
  const textBottom = H - 100;
  const textTop = textBottom - totalH;
  const textEls = lines.map((l, i) => {
    const y = textTop + i * lineH + fontSize;
    return `<text x="${margin}" y="${y}" font-family="'Arial Black',Arial,sans-serif" font-weight="900" font-size="${fontSize}" fill="white" filter="url(#ts)">${escapeXml(l)}</text>`;
  }).join("\n");
  return `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="black" stop-opacity="0"/><stop offset="40%" stop-color="black" stop-opacity="0.6"/><stop offset="100%" stop-color="black" stop-opacity="0.93"/></linearGradient>
    <filter id="ts"><feDropShadow dx="0" dy="2" stdDeviation="5" flood-color="black" flood-opacity="0.85"/></filter>
    <filter id="bs"><feDropShadow dx="0" dy="1" stdDeviation="3" flood-color="black" flood-opacity="0.7"/></filter>
  </defs>
  <rect x="0" y="${H - gradH}" width="${W}" height="${gradH}" fill="url(#g)"/>
  <rect x="0" y="0" width="${W}" height="60" fill="black" fill-opacity="0.45"/>
  <text x="${W/2}" y="42" text-anchor="middle" font-family="'Arial Black',Arial,sans-serif" font-weight="900" font-size="28" fill="white" fill-opacity="0.9" letter-spacing="5" filter="url(#bs)">INDONESIANS.ID</text>
  ${textEls}
  <text x="${W/2}" y="${H - 28}" text-anchor="middle" font-family="'Arial Black',Arial,sans-serif" font-weight="700" font-size="24" fill="white" fill-opacity="0.65" letter-spacing="4" filter="url(#bs)">INDONESIANS.ID</text>
</svg>`;
}

export async function generateSocialImage(imageBuffer: Buffer, title: string, format: ImageFormat): Promise<Buffer> {
  if (format === "tiktok") {
    const W = 1080, H = 1920;
    const bg = await sharp(imageBuffer).resize(W, H, { fit: "cover", position: "centre" }).jpeg({ quality: 92 }).toBuffer();
    const svg = Buffer.from(buildTikTokSvg(title));
    return await sharp(bg).composite([{ input: svg, top: 0, left: 0 }]).png({ compressionLevel: 8 }).toBuffer();
  }

  const { width, height } = FRAME;

  // 1. Resize photo
  const photoBuf = await sharp(imageBuffer).resize(width, height, { fit: "cover", position: "centre" }).raw().toBuffer({ resolveWithObject: true });

  // 2. Load frame
  const framePath = path.join(process.cwd(), "public", "frame-instagram.jpg");
  if (!fs.existsSync(framePath)) throw new Error("Frame file not found: public/frame-instagram.jpg");
  const frameBuf = await sharp(framePath).resize(width, height, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });

  // 3. Screen blend: result = 1-(1-photo)*(1-frame)
  const photoData = photoBuf.data;
  const frameData = frameBuf.data;
  const channels = photoBuf.info.channels;
  const totalPixels = width * height;
  const resultData = Buffer.alloc(totalPixels * channels);
  for (let i = 0; i < totalPixels * channels; i++) {
    const p = photoData[i] / 255;
    const f = frameData[i] / 255;
    resultData[i] = Math.round((1 - (1 - p) * (1 - f)) * 255);
  }

  // 4. Reconstruct as JPEG
  const blended = await sharp(resultData, { raw: { width, height, channels } }).jpeg({ quality: 95 }).toBuffer();

  // 5. Composite title SVG
  const titleSvg = Buffer.from(buildTitleSvg(title));
  return await sharp(blended).composite([{ input: titleSvg, top: 0, left: 0 }]).png({ compressionLevel: 8 }).toBuffer();
}
