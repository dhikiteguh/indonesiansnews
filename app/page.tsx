"use client";

import { useState, useCallback } from "react";

interface ArticleData {
  title: string;
  description: string;
  imageUrl: string;
  url: string;
}

type AppState = "idle" | "loading" | "success" | "error";

const DownloadIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="7 10 12 15 17 10"/>
    <line x1="12" y1="15" x2="12" y2="3"/>
  </svg>
);

const ExternalLinkIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
    <polyline points="15 3 21 3 21 9"/>
    <line x1="10" y1="14" x2="21" y2="3"/>
  </svg>
);

export default function Home() {
  const [url, setUrl] = useState("");
  const [state, setState] = useState<AppState>("idle");
  const [article, setArticle] = useState<ArticleData | null>(null);
  const [error, setError] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualImageUrl, setManualImageUrl] = useState("");
  const [downloadingFormat, setDownloadingFormat] = useState<string | null>(null);

  const handleGenerate = useCallback(async () => {
    if (!url.trim()) {
      setError("Masukkan URL artikel terlebih dahulu.");
      setState("error");
      return;
    }

    setState("loading");
    setError("");
    setArticle(null);

    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Gagal mengambil data artikel.");
      }

      setArticle(data as ArticleData);
      setManualTitle((data as ArticleData).title || "");
      setManualImageUrl((data as ArticleData).imageUrl || "");
      setState("success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan.";
      setError(msg);
      setState("error");
    }
  }, [url]);

  const handleDownload = useCallback(
    async (format: "instagram" | "tiktok") => {
      if (!article) return;
      setDownloadingFormat(format);

      try {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: article.title,
            imageUrl: article.imageUrl,
            format,
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Gagal membuat gambar.");
        }

        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download =
          format === "instagram"
            ? "indonesians-instagram-1080x1350.png"
            : "indonesians-tiktok-1080x1920.png";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(objectUrl);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Download gagal.";
        alert("Error: " + msg);
      } finally {
        setDownloadingFormat(null);
      }
    },
    [article]
  );

  const handleManualGenerate = useCallback(() => {
    const title = manualTitle.trim();
    const imageUrl = manualImageUrl.trim();

    if (!title) {
      setError("Judul manual wajib diisi.");
      setState("error");
      return;
    }

    if (!imageUrl) {
      setError("URL gambar manual wajib diisi.");
      setState("error");
      return;
    }

    try {
      new URL(imageUrl);
    } catch {
      setError("URL gambar manual tidak valid.");
      setState("error");
      return;
    }

    setArticle({
      title,
      description: "Data artikel diisi manual karena halaman tidak dapat dibaca otomatis.",
      imageUrl,
      url: url.trim() || "https://www.indonesians.id/",
    });
    setError("");
    setState("success");
  }, [manualImageUrl, manualTitle, url]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleGenerate();
  };

  const handleReset = () => {
    setArticle(null);
    setState("idle");
    setError("");
    setUrl("");
    setManualTitle("");
    setManualImageUrl("");
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      {/* Header */}
      <header
        style={{
          borderBottom: "1px solid var(--border)",
          padding: "20px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "var(--surface)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: "var(--accent)",
              boxShadow: "0 0 12px var(--accent)",
            }}
          />
          <span
            style={{
              fontFamily: "'DM Mono', monospace",
              fontSize: 13,
              color: "var(--text-secondary)",
              letterSpacing: "0.05em",
            }}
          >
            INDONESIANS.ID
          </span>
        </div>
        <span
          style={{
            fontSize: 12,
            color: "var(--text-muted)",
            fontFamily: "'DM Mono', monospace",
          }}
        >
          Social Post Generator
        </span>
      </header>

      <main
        style={{
          maxWidth: 760,
          margin: "0 auto",
          padding: "60px 24px",
        }}
      >
        {/* Hero */}
        <div style={{ marginBottom: 56, textAlign: "center" }}>
          <div
            style={{
              display: "inline-block",
              padding: "4px 14px",
              background: "rgba(230, 57, 70, 0.12)",
              border: "1px solid rgba(230, 57, 70, 0.3)",
              borderRadius: 100,
              fontSize: 12,
              color: "var(--accent)",
              fontFamily: "'DM Mono', monospace",
              letterSpacing: "0.08em",
              marginBottom: 24,
            }}
          >
            AUTO GENERATE
          </div>
          <h1
            style={{
              fontSize: "clamp(32px, 5vw, 52px)",
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
              color: "var(--text-primary)",
              marginBottom: 16,
            }}
          >
            Social Post
            <br />
            <span style={{ color: "var(--accent)" }}>Generator</span>
          </h1>
          <p
            style={{
              fontSize: 16,
              color: "var(--text-secondary)",
              lineHeight: 1.6,
              maxWidth: 500,
              margin: "0 auto",
            }}
          >
            Masukkan URL artikel dari{" "}
            <strong style={{ color: "var(--text-primary)" }}>
              indonesians.id
            </strong>
            , sistem akan otomatis membuat konten visual untuk Instagram &amp;
            TikTok.
          </p>
        </div>

        {/* Input Section */}
        {state !== "success" && (
          <div
            className="fade-in-up"
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 16,
              padding: "28px",
              marginBottom: 24,
            }}
          >
            <label
              style={{
                display: "block",
                fontSize: 12,
                fontFamily: "'DM Mono', monospace",
                color: "var(--text-muted)",
                letterSpacing: "0.08em",
                marginBottom: 10,
              }}
            >
              URL ARTIKEL
            </label>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="https://indonesians.id/artikel/..."
                disabled={state === "loading"}
                style={{
                  flex: 1,
                  minWidth: 240,
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  padding: "14px 16px",
                  color: "var(--text-primary)",
                  fontSize: 15,
                  fontFamily: "'DM Mono', monospace",
                  outline: "none",
                  transition: "border-color 0.2s",
                }}
                onFocus={(e) =>
                  (e.target.style.borderColor = "rgba(230,57,70,0.6)")
                }
                onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
              />
              <button
                onClick={handleGenerate}
                disabled={state === "loading"}
                style={{
                  padding: "14px 28px",
                  background:
                    state === "loading"
                      ? "var(--surface-2)"
                      : "var(--accent)",
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: state === "loading" ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  whiteSpace: "nowrap",
                  transition: "background 0.2s, transform 0.1s",
                }}
                onMouseEnter={(e) => {
                  if (state !== "loading")
                    (e.target as HTMLButtonElement).style.background =
                      "var(--accent-dim)";
                }}
                onMouseLeave={(e) => {
                  if (state !== "loading")
                    (e.target as HTMLButtonElement).style.background =
                      "var(--accent)";
                }}
              >
                {state === "loading" ? (
                  <>
                    <span className="spinner" />
                    Memproses...
                  </>
                ) : (
                  "Generate →"
                )}
              </button>
            </div>

            {state === "error" && error && (
              <div
                style={{
                  marginTop: 14,
                  padding: "12px 16px",
                  background: "rgba(230, 57, 70, 0.08)",
                  border: "1px solid rgba(230, 57, 70, 0.25)",
                  borderRadius: 8,
                  color: "#ff6b75",
                  fontSize: 14,
                  lineHeight: 1.5,
                }}
              >
                ⚠ {error}
              </div>
            )}

            {state === "error" && (
              <div
                style={{
                  marginTop: 18,
                  padding: "18px",
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                }}
              >
                <p
                  style={{
                    fontSize: 12,
                    fontFamily: "'DM Mono', monospace",
                    color: "var(--text-muted)",
                    letterSpacing: "0.08em",
                    marginBottom: 12,
                  }}
                >
                  MODE MANUAL
                </p>
                <p
                  style={{
                    fontSize: 13,
                    color: "var(--text-secondary)",
                    lineHeight: 1.6,
                    marginBottom: 14,
                  }}
                >
                  Jika server indonesians.id menolak akses otomatis, isi judul dan URL gambar langsung dari CDN artikel, lalu lanjutkan membuat desain.
                </p>
                <div style={{ display: "grid", gap: 10 }}>
                  <input
                    type="text"
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="Judul artikel"
                    style={{
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 10,
                      padding: "13px 14px",
                      color: "var(--text-primary)",
                      fontSize: 14,
                      outline: "none",
                    }}
                  />
                  <input
                    type="url"
                    value={manualImageUrl}
                    onChange={(e) => setManualImageUrl(e.target.value)}
                    placeholder="https://static.promediateknologi.id/.../gambar.webp"
                    style={{
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 10,
                      padding: "13px 14px",
                      color: "var(--text-primary)",
                      fontSize: 14,
                      outline: "none",
                    }}
                  />
                  <button
                    onClick={handleManualGenerate}
                    style={{
                      padding: "13px 18px",
                      background: "var(--accent)",
                      color: "white",
                      border: "none",
                      borderRadius: 10,
                      fontSize: 14,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Gunakan data manual →
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Loading state */}
        {state === "loading" && (
          <div
            style={{
              textAlign: "center",
              padding: "40px 0",
              color: "var(--text-muted)",
              fontSize: 14,
            }}
          >
            <div
              className="spinner"
              style={{ margin: "0 auto 16px", width: 32, height: 32 }}
            />
            <p>Mengambil data artikel...</p>
          </div>
        )}

        {/* Success: Article Preview + Download */}
        {state === "success" && article && (
          <div className="fade-in-up">
            {/* Article Preview Card */}
            <div
              style={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: 16,
                overflow: "hidden",
                marginBottom: 20,
              }}
            >
              {/* Image preview */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={article.imageUrl}
                alt={article.title}
                style={{
                  width: "100%",
                  height: 280,
                  objectFit: "cover",
                  display: "block",
                  background: "var(--surface-2)",
                }}
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
              <div style={{ padding: "24px 28px" }}>
                <p
                  style={{
                    fontSize: 11,
                    fontFamily: "'DM Mono', monospace",
                    color: "var(--accent)",
                    letterSpacing: "0.1em",
                    marginBottom: 10,
                  }}
                >
                  ARTIKEL DITEMUKAN
                </p>
                <h2
                  style={{
                    fontSize: 22,
                    fontWeight: 700,
                    lineHeight: 1.3,
                    color: "var(--text-primary)",
                    marginBottom: 12,
                    letterSpacing: "-0.02em",
                  }}
                >
                  {article.title}
                </h2>
                {article.description && (
                  <p
                    style={{
                      fontSize: 14,
                      color: "var(--text-secondary)",
                      lineHeight: 1.6,
                      display: "-webkit-box",
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                      marginBottom: 14,
                    }}
                  >
                    {article.description}
                  </p>
                )}
                <a
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12,
                    color: "var(--text-muted)",
                    fontFamily: "'DM Mono', monospace",
                    textDecoration: "none",
                    transition: "color 0.2s",
                  }}
                  onMouseEnter={(e) =>
                    ((e.target as HTMLAnchorElement).style.color =
                      "var(--accent)")
                  }
                  onMouseLeave={(e) =>
                    ((e.target as HTMLAnchorElement).style.color =
                      "var(--text-muted)")
                  }
                >
                  <ExternalLinkIcon />
                  Buka artikel asli
                </a>
              </div>
            </div>

            {/* Download Buttons */}
            <div
              style={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: 16,
                padding: "28px",
                marginBottom: 20,
              }}
            >
              <p
                style={{
                  fontSize: 12,
                  fontFamily: "'DM Mono', monospace",
                  color: "var(--text-muted)",
                  letterSpacing: "0.08em",
                  marginBottom: 20,
                }}
              >
                DOWNLOAD GAMBAR
              </p>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 12,
                }}
              >
                <DownloadButton
                  label="Instagram Feed"
                  sublabel="1080 × 1350 px"
                  format="instagram"
                  loading={downloadingFormat === "instagram"}
                  disabled={!!downloadingFormat}
                  onClick={() => handleDownload("instagram")}
                />
                <DownloadButton
                  label="TikTok / Story"
                  sublabel="1080 × 1920 px"
                  format="tiktok"
                  loading={downloadingFormat === "tiktok"}
                  disabled={!!downloadingFormat}
                  onClick={() => handleDownload("tiktok")}
                />
              </div>
            </div>

            {/* New generate button */}
            <div style={{ textAlign: "center" }}>
              <button
                onClick={handleReset}
                style={{
                  background: "transparent",
                  border: "1px solid var(--border)",
                  color: "var(--text-secondary)",
                  padding: "10px 24px",
                  borderRadius: 8,
                  fontSize: 14,
                  cursor: "pointer",
                  transition: "all 0.2s",
                }}
                onMouseEnter={(e) => {
                  (e.target as HTMLButtonElement).style.borderColor =
                    "var(--text-secondary)";
                  (e.target as HTMLButtonElement).style.color =
                    "var(--text-primary)";
                }}
                onMouseLeave={(e) => {
                  (e.target as HTMLButtonElement).style.borderColor =
                    "var(--border)";
                  (e.target as HTMLButtonElement).style.color =
                    "var(--text-secondary)";
                }}
              >
                ← Generate artikel baru
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer
        style={{
          borderTop: "1px solid var(--border)",
          padding: "20px 24px",
          textAlign: "center",
          marginTop: 60,
        }}
      >
        <p
          style={{
            fontSize: 12,
            color: "var(--text-muted)",
            fontFamily: "'DM Mono', monospace",
          }}
        >
          © {new Date().getFullYear()} Indonesians.id — Internal Tool
        </p>
      </footer>
    </div>
  );
}

/* ---- Download Button Component ---- */
interface DownloadButtonProps {
  label: string;
  sublabel: string;
  format: "instagram" | "tiktok";
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
}

function DownloadButton({
  label,
  sublabel,
  format,
  loading,
  disabled,
  onClick,
}: DownloadButtonProps) {
  const emoji = format === "instagram" ? "📷" : "📱";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        background: loading
          ? "var(--surface-2)"
          : "linear-gradient(135deg, var(--surface-2) 0%, rgba(230,57,70,0.08) 100%)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: "20px 16px",
        cursor: disabled ? "not-allowed" : "pointer",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
        transition: "all 0.2s",
        opacity: disabled && !loading ? 0.5 : 1,
      }}
      onMouseEnter={(e) => {
        if (!disabled) {
          (e.currentTarget as HTMLButtonElement).style.borderColor =
            "rgba(230,57,70,0.4)";
          (e.currentTarget as HTMLButtonElement).style.background =
            "linear-gradient(135deg, var(--surface-2) 0%, rgba(230,57,70,0.14) 100%)";
        }
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLButtonElement).style.borderColor =
          "var(--border)";
        (e.currentTarget as HTMLButtonElement).style.background =
          "linear-gradient(135deg, var(--surface-2) 0%, rgba(230,57,70,0.08) 100%)";
      }}
    >
      {loading ? (
        <span className="spinner" style={{ width: 22, height: 22 }} />
      ) : (
        <span style={{ fontSize: 28 }}>{emoji}</span>
      )}
      <div>
        <p
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: "var(--text-primary)",
            marginBottom: 2,
          }}
        >
          {loading ? "Membuat..." : label}
        </p>
        <p
          style={{
            fontSize: 11,
            color: "var(--text-muted)",
            fontFamily: "'DM Mono', monospace",
          }}
        >
          {sublabel}
        </p>
      </div>
      {!loading && (
        <div style={{ color: "var(--accent)", marginTop: 4 }}>
          <DownloadIcon />
        </div>
      )}
    </button>
  );
}
