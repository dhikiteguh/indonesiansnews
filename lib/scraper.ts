import * as cheerio from "cheerio";

export interface ArticleData {
  title: string;
  description: string;
  imageUrl: string;
  url: string;
}

type FetchAttempt = {
  url: string;
  label: string;
};

type FetchResult = {
  html: string;
  finalUrl: string;
  attemptLabel: string;
};

const ALLOWED_HOSTNAMES = ["indonesians.id", "www.indonesians.id"];
const FETCH_TIMEOUT_MS = 20000;
const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;
const IMAGE_REFERER = "https://www.indonesians.id/";

const DESKTOP_BROWSER_HEADERS: HeadersInit = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
  "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
  "Cache-Control": "no-cache",
  Pragma: "no-cache",
  Referer: IMAGE_REFERER,
  "Upgrade-Insecure-Requests": "1",
};

const SIMPLE_BROWSER_HEADERS: HeadersInit = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
  Referer: IMAGE_REFERER,
};

const IMAGE_HEADERS: HeadersInit = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
  "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8",
  Referer: IMAGE_REFERER,
};

const REQUEST_PROFILES: Array<{ name: string; headers: HeadersInit }> = [
  { name: "desktop", headers: DESKTOP_BROWSER_HEADERS },
  { name: "simple", headers: SIMPLE_BROWSER_HEADERS },
];

function cleanText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function uniq<T>(items: T[]): T[] {
  return Array.from(new Set(items));
}

export function validateUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("URL tidak valid. Pastikan format URL sudah benar.");
  }

  if (!ALLOWED_HOSTNAMES.includes(parsed.hostname)) {
    throw new Error(
      `URL harus berasal dari domain indonesians.id. Domain "${parsed.hostname}" tidak diizinkan.`
    );
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("URL harus menggunakan protokol http atau https.");
  }

  return parsed;
}

function withHostname(parsed: URL, hostname: string): string {
  const copy = new URL(parsed.href);
  copy.protocol = "https:";
  copy.hostname = hostname;
  return copy.href;
}

function buildAmpUrl(rawUrl: string): string | null {
  const parsed = new URL(rawUrl);
  const segments = parsed.pathname.split("/").filter(Boolean);

  if (segments.length < 3) return null;
  if (segments[1] === "amp") return parsed.href;

  const amp = new URL(parsed.href);
  amp.protocol = "https:";
  amp.hostname = "www.indonesians.id";
  amp.pathname = `/${segments[0]}/amp/${segments.slice(1).join("/")}`;
  return amp.href;
}

function buildArticleFetchAttempts(parsed: URL): FetchAttempt[] {
  const httpsOriginal = new URL(parsed.href);
  httpsOriginal.protocol = "https:";

  const candidates: FetchAttempt[] = [
    { url: httpsOriginal.href, label: "original" },
    { url: withHostname(httpsOriginal, "www.indonesians.id"), label: "www" },
    { url: withHostname(httpsOriginal, "indonesians.id"), label: "non-www" },
  ];

  for (const item of [...candidates]) {
    const ampUrl = buildAmpUrl(item.url);
    if (ampUrl) candidates.push({ url: ampUrl, label: `${item.label}-amp` });
  }

  const seen = new Set<string>();
  return candidates.filter((item) => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}

async function fetchTextOnce(url: string, headers: HeadersInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    return await fetch(url, {
      signal: controller.signal,
      headers,
      redirect: "follow",
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchHtmlFromCandidates(parsed: URL): Promise<FetchResult> {
  const attempts = buildArticleFetchAttempts(parsed);
  const errors: string[] = [];

  for (const attempt of attempts) {
    for (const profile of REQUEST_PROFILES) {
      try {
        const response = await fetchTextOnce(attempt.url, profile.headers);
        const contentType = response.headers.get("content-type") || "";

        if (!response.ok) {
          errors.push(`${attempt.label}/${profile.name}: ${response.status}`);
          continue;
        }

        if (!contentType.includes("text/html")) {
          errors.push(`${attempt.label}/${profile.name}: bukan HTML (${contentType || "unknown"})`);
          continue;
        }

        const html = await response.text();
        if (!html || html.trim().length < 100) {
          errors.push(`${attempt.label}/${profile.name}: HTML kosong`);
          continue;
        }

        return {
          html,
          finalUrl: response.url || attempt.url,
          attemptLabel: `${attempt.label}/${profile.name}`,
        };
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          errors.push(`${attempt.label}/${profile.name}: timeout`);
        } else if (err instanceof Error) {
          errors.push(`${attempt.label}/${profile.name}: ${err.message}`);
        } else {
          errors.push(`${attempt.label}/${profile.name}: gagal mengambil halaman`);
        }
      }
    }
  }

  const statusSummary = errors.join("; ");
  if (statusSummary.includes("403")) {
    throw new Error(
      "Halaman ditolak oleh server indonesians.id dari server aplikasi. Sistem sudah mencoba URL normal dan AMP, tetapi masih menerima 403. Aktifkan allowlist IP server/Vercel di hosting indonesians.id, atau gunakan mode manual dengan memasukkan judul dan URL gambar. Detail: " +
        statusSummary
    );
  }

  if (statusSummary.includes("404")) {
    throw new Error("Artikel tidak ditemukan. Periksa kembali URL yang dimasukkan.");
  }

  if (statusSummary.includes("429")) {
    throw new Error("Terlalu banyak request ke indonesians.id. Coba lagi beberapa saat.");
  }

  throw new Error(
    "Gagal mengambil halaman artikel. Detail percobaan: " +
      (statusSummary || "tidak ada respons dari server")
  );
}

export async function fetchHtml(url: string): Promise<string> {
  const parsed = validateUrl(url);
  const result = await fetchHtmlFromCandidates(parsed);
  return result.html;
}

function toAbsoluteUrl(src: string, baseUrl: string): string {
  if (!src) return "";
  try {
    return new URL(src, baseUrl).href;
  } catch {
    return "";
  }
}

function getSrcFromSrcset(srcset?: string): string {
  if (!srcset) return "";
  const candidates = srcset
    .split(",")
    .map((part) => part.trim().split(/\s+/)[0])
    .filter(Boolean);

  return candidates[candidates.length - 1] || "";
}

function isIgnoredImage(src: string): boolean {
  const lower = src.toLowerCase();
  return (
    !src ||
    lower.startsWith("data:") ||
    lower.includes("/blank.png") ||
    lower.includes("placeholder") ||
    lower.includes("photo-author") ||
    lower.includes("/author/") ||
    lower.includes("/avatar") ||
    lower.includes("logo") ||
    lower.endsWith(".svg")
  );
}

function parseJsonLdValue(raw: string): unknown[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

function flattenJsonLd(value: unknown): Record<string, unknown>[] {
  if (!value || typeof value !== "object") return [];

  if (Array.isArray(value)) {
    return value.flatMap((item) => flattenJsonLd(item));
  }

  const obj = value as Record<string, unknown>;
  const result = [obj];

  if (Array.isArray(obj["@graph"])) {
    result.push(...flattenJsonLd(obj["@graph"]));
  }

  if (obj.mainEntity) {
    result.push(...flattenJsonLd(obj.mainEntity));
  }

  return result;
}

function getJsonLdObjects($: cheerio.CheerioAPI): Record<string, unknown>[] {
  const objects: Record<string, unknown>[] = [];

  $('script[type="application/ld+json"]').each((_i, el) => {
    const raw = $(el).contents().text();
    for (const item of parseJsonLdValue(raw)) {
      objects.push(...flattenJsonLd(item));
    }
  });

  return objects;
}

function typeMatches(value: unknown, expected: string[]): boolean {
  const types = Array.isArray(value) ? value : [value];
  return types.some(
    (type) =>
      typeof type === "string" &&
      expected.some((expectedType) => type.toLowerCase().includes(expectedType.toLowerCase()))
  );
}

function getJsonLdArticle($: cheerio.CheerioAPI): Record<string, unknown> | undefined {
  return getJsonLdObjects($).find((obj) =>
    typeMatches(obj["@type"], ["NewsArticle", "Article", "BlogPosting"])
  );
}

function readJsonLdString(value: unknown): string {
  if (typeof value === "string") return cleanText(value);
  if (Array.isArray(value)) return value.map(readJsonLdString).find(Boolean) || "";
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return readJsonLdString(obj.url || obj.contentUrl || obj["@id"]);
  }
  return "";
}

function extractTitle($: cheerio.CheerioAPI): string {
  const articleLd = getJsonLdArticle($);
  const sources = [
    $('meta[property="og:title"]').attr("content"),
    $('meta[name="twitter:title"]').attr("content"),
    readJsonLdString(articleLd?.headline),
    readJsonLdString(articleLd?.name),
    $("h1").first().text(),
    $("title").text(),
  ];

  for (const src of sources) {
    const value = cleanText(src || "").replace(/\s+-\s+Indonesians\.id$/i, "");
    if (value.length > 0) return value;
  }

  throw new Error(
    "Judul artikel tidak ditemukan. Pastikan halaman adalah artikel dari indonesians.id."
  );
}

function pushImageCandidate(candidates: string[], src: string | undefined, baseUrl: string) {
  if (!src) return;
  const absolute = toAbsoluteUrl(src, baseUrl);
  if (!absolute || isIgnoredImage(absolute)) return;
  candidates.push(absolute);
}

function extractImage($: cheerio.CheerioAPI, baseUrl: string): string {
  const candidates: string[] = [];
  const articleLd = getJsonLdArticle($);

  pushImageCandidate(candidates, $('meta[property="og:image:secure_url"]').attr("content"), baseUrl);
  pushImageCandidate(candidates, $('meta[property="og:image"]').attr("content"), baseUrl);
  pushImageCandidate(candidates, $('meta[name="twitter:image"]').attr("content"), baseUrl);
  pushImageCandidate(candidates, readJsonLdString(articleLd?.image), baseUrl);
  pushImageCandidate(candidates, readJsonLdString(articleLd?.thumbnailUrl), baseUrl);

  const containers = [
    "article",
    "main",
    ".entry-content",
    ".post-content",
    ".article-content",
    ".read__content",
    ".detail__body",
    "body",
  ];

  for (const container of containers) {
    $(container)
      .find("img, amp-img, picture source")
      .each((_i, el) => {
        const node = $(el);
        const rawSrc =
          node.attr("src") ||
          node.attr("data-src") ||
          node.attr("data-lazy-src") ||
          node.attr("data-original") ||
          node.attr("data-amp-src") ||
          getSrcFromSrcset(node.attr("srcset")) ||
          getSrcFromSrcset(node.attr("data-srcset")) ||
          "";

        pushImageCandidate(candidates, rawSrc, baseUrl);
      });

    if (candidates.length > 0) break;
  }

  const validCandidates = uniq(candidates).filter((src) => !isIgnoredImage(src));
  if (validCandidates.length > 0) return validCandidates[0];

  throw new Error(
    "Gambar utama artikel tidak ditemukan. Pastikan artikel memiliki featured image atau gunakan mode manual dengan URL gambar."
  );
}

function extractDescription($: cheerio.CheerioAPI): string {
  const articleLd = getJsonLdArticle($);
  const sources = [
    $('meta[name="description"]').attr("content"),
    $('meta[property="og:description"]').attr("content"),
    $('meta[name="twitter:description"]').attr("content"),
    readJsonLdString(articleLd?.description),
  ];

  for (const src of sources) {
    const value = cleanText(src || "");
    if (value.length > 0) return value;
  }

  const firstP = cleanText($("article p, main p, .entry-content p, .article-content p").first().text());
  if (firstP.length > 0) return firstP.substring(0, 300);

  return "";
}

export async function scrapeArticle(url: string): Promise<ArticleData> {
  const parsed = validateUrl(url);
  const { html, finalUrl } = await fetchHtmlFromCandidates(parsed);
  const $ = cheerio.load(html);

  const title = extractTitle($);
  const imageUrl = extractImage($, finalUrl);
  const description = extractDescription($);

  return {
    title,
    description,
    imageUrl,
    url: parsed.href,
  };
}

export async function fetchImageAsBuffer(
  imageUrl: string
): Promise<{ buffer: Buffer; contentType: string }> {
  let parsed: URL;
  try {
    parsed = new URL(imageUrl);
  } catch {
    throw new Error("URL gambar tidak valid.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("URL gambar harus menggunakan protokol http atau https.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(parsed.href, {
      signal: controller.signal,
      headers: {
        ...IMAGE_HEADERS,
        Referer: parsed.hostname.includes("promediateknologi.id")
          ? "https://www.indonesians.id/"
          : IMAGE_REFERER,
      },
      redirect: "follow",
      cache: "no-store",
    });

    if (!response.ok) {
      if (response.status === 403) {
        throw new Error(
          "Gambar ditolak oleh server asal (403). Gunakan URL gambar langsung dari CDN/static.promediateknologi.id atau unggah gambar ke storage yang dapat diakses publik."
        );
      }
      throw new Error(`Gagal mengunduh gambar: status ${response.status}`);
    }

    const contentType = response.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) {
      throw new Error("URL gambar tidak mengarah ke file gambar yang valid.");
    }

    const contentLength = response.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > MAX_IMAGE_SIZE_BYTES) {
      throw new Error("Ukuran gambar terlalu besar (maks 10MB).");
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_IMAGE_SIZE_BYTES) {
      throw new Error("Ukuran gambar terlalu besar (maks 10MB).");
    }

    return {
      buffer: Buffer.from(arrayBuffer),
      contentType,
    };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Waktu unduh gambar habis.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
