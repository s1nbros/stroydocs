/**
 * Issues short-lived tokens so the browser can upload drawings straight to Vercel Blob
 * (no 4.5 MB function body limit). Needs BLOB_READ_WRITE_TOKEN — set automatically when a
 * Blob store is connected to the Vercel project.
 */
import type { APIRoute } from "astro";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { UPLOAD_LIMITS, blobToken } from "../../lib/inquiry";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const token = blobToken();
  if (!token) return Response.json({ error: "not_configured" }, { status: 503 });

  try {
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request,
      token,
      onBeforeGenerateToken: async (pathname) => {
        const lower = pathname.toLowerCase();
        if (!lower.startsWith("inquiries/") || !UPLOAD_LIMITS.extensions.some((ext) => lower.endsWith(ext))) {
          throw new Error("File type not allowed");
        }
        return {
          maximumSizeInBytes: UPLOAD_LIMITS.maxFileBytes,
          addRandomSuffix: true,
          validUntil: Date.now() + 60 * 60 * 1000,
        };
      },
    });
    return Response.json(result);
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }
};
