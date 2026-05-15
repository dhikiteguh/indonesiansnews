import { NextRequest, NextResponse } from "next/server";
import { generateSocialImage, ImageFormat } from "@/lib/imageGenerator";
import { fetchImageAsBuffer } from "@/lib/scraper";

export const runtime = "nodejs";
export const preferredRegion = "sin1";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { title, imageUrl, format } = body as {
      title?: string;
      imageUrl?: string;
      format?: string;
    };

    if (!title || typeof title !== "string" || title.trim() === "") {
      return NextResponse.json({ error: "Judul artikel wajib diisi." }, { status: 400 });
    }

    if (!imageUrl || typeof imageUrl !== "string" || imageUrl.trim() === "") {
      return NextResponse.json({ error: "URL gambar artikel wajib diisi." }, { status: 400 });
    }

    if (format !== "instagram" && format !== "tiktok") {
      return NextResponse.json(
        { error: 'Format harus "instagram" atau "tiktok".' },
        { status: 400 }
      );
    }

    // Download the article image
    const { buffer: imageBuffer } = await fetchImageAsBuffer(imageUrl);

    // Generate the social media image
    const outputBuffer = await generateSocialImage(
      imageBuffer,
      title.trim(),
      format as ImageFormat
    );

    const filename =
      format === "instagram"
        ? "indonesians-instagram-1080x1350.png"
        : "indonesians-tiktok-1080x1920.png";

    return new NextResponse(outputBuffer as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Terjadi kesalahan saat membuat gambar.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
