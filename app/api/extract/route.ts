import { NextRequest, NextResponse } from "next/server";
import { scrapeArticle } from "@/lib/scraper";

export const runtime = "nodejs";
export const preferredRegion = "sin1";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { url } = body as { url?: string };

    if (!url || typeof url !== "string" || url.trim() === "") {
      return NextResponse.json(
        { error: "URL artikel wajib diisi." },
        { status: 400 }
      );
    }

    const article = await scrapeArticle(url.trim());

    return NextResponse.json(article);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Terjadi kesalahan tidak diketahui.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
