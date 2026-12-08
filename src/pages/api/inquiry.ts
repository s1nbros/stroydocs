/**
 * Receives the inquiry (contact details + links to files already uploaded to Vercel Blob)
 * and emails it to the office. Needs RESEND_API_KEY and a verified stroydocs.net domain in Resend.
 */
import type { APIRoute } from "astro";
import { Resend } from "resend";
import { INQUIRY_FROM, INQUIRY_TO, UPLOAD_LIMITS } from "../../lib/inquiry";

export const prerender = false;

type InFile = { url: string; name: string; size: number };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
const isBlobUrl = (u: string) => {
  try {
    const url = new URL(u);
    return url.protocol === "https:" && url.hostname.endsWith(".blob.vercel-storage.com") && url.pathname.startsWith("/inquiries/");
  } catch {
    return false;
  }
};

export const POST: APIRoute = async ({ request }) => {
  if (!process.env.RESEND_API_KEY) return Response.json({ error: "not_configured" }, { status: 503 });

  let data: Record<string, unknown>;
  try {
    data = await request.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  // Bots fill every field, people never see this one
  if (clean(data.website, 200)) return Response.json({ ok: true });

  const name = clean(data.name, 120);
  const phone = clean(data.phone, 40);
  const email = clean(data.email, 160);
  const type = clean(data.project_type, 80);
  const message = clean(data.message, 4000);
  const files: InFile[] = Array.isArray(data.files)
    ? (data.files as InFile[])
        .slice(0, UPLOAD_LIMITS.maxFiles)
        .filter((f) => f && isBlobUrl(String(f.url)))
        .map((f) => ({ url: String(f.url), name: clean(f.name, 200) || "file", size: Math.max(0, Number(f.size) || 0) }))
    : [];

  if (!name || !phone) return Response.json({ error: "missing_fields" }, { status: 422 });
  const emailOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const total = files.reduce((s, f) => s + f.size, 0);
  const attach = files.length > 0 && total <= UPLOAD_LIMITS.attachBytes;

  const rows = [
    ["Име", name],
    ["Телефон", phone],
    ["Имейл", email || "—"],
    ["Тип обект", type || "—"],
  ];
  const html = `
<div style="font-family:Arial,sans-serif;font-size:15px;color:#0d1522;line-height:1.5">
  <h2 style="margin:0 0 16px">Ново запитване от сайта</h2>
  <table style="border-collapse:collapse">${rows
    .map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#667">${k}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>`)
    .join("")}</table>
  ${message ? `<p style="margin:20px 0 6px;color:#667">Бележка</p><p style="margin:0;white-space:pre-wrap">${esc(message)}</p>` : ""}
  <p style="margin:20px 0 6px;color:#667">Файлове (${files.length})${files.length ? ` · ${mb(total)}${attach ? " · прикачени към писмото" : " · само като линкове, твърде големи за прикачване"}` : ""}</p>
  ${
    files.length
      ? `<ol style="margin:0;padding-left:20px">${files.map((f) => `<li><a href="${esc(f.url)}">${esc(f.name)}</a> <span style="color:#667">(${mb(f.size)})</span></li>`).join("")}</ol>`
      : "<p style=\"margin:0\">Без файлове.</p>"
  }
</div>`;
  const text = [
    "Ново запитване от сайта",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    message && `\nБележка:\n${message}`,
    `\nФайлове (${files.length}):`,
    ...files.map((f) => `- ${f.name} (${mb(f.size)}): ${f.url}`),
  ]
    .filter(Boolean)
    .join("\n");

  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: INQUIRY_FROM,
    to: INQUIRY_TO,
    replyTo: email && emailOk ? email : undefined,
    subject: `Запитване: ${name}${type ? ` · ${type}` : ""}${files.length ? ` · ${files.length} файла` : ""}`,
    html,
    text,
    attachments: attach ? files.map((f) => ({ path: f.url, filename: f.name })) : undefined,
  });

  if (error) {
    console.error("Resend error", error);
    return Response.json({ error: "send_failed" }, { status: 502 });
  }
  return Response.json({ ok: true });
};
