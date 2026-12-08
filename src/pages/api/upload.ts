/**
 * Lets the browser upload drawings straight to Vercel Blob (no 4.5 MB function body limit):
 * returns a short-lived presigned upload URL scoped to one file. Works with the store connected
 * to the Vercel project — OIDC (BLOB_STORE_ID) or a read-write token (BLOB_READ_WRITE_TOKEN).
 */
import type { APIRoute } from "astro";
import { issueSignedToken } from "@vercel/blob";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { UPLOAD_LIMITS, blobToken } from "../../lib/inquiry";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const token = blobToken();
  if (!token && !process.env.BLOB_STORE_ID) return Response.json({ error: "not_configured" }, { status: 503 });

  try {
    const body = (await request.json()) as HandleUploadPresignedBody;
    const result = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname) => {
        const lower = pathname.toLowerCase();
        if (!lower.startsWith("inquiries/") || !UPLOAD_LIMITS.extensions.some((ext) => lower.endsWith(ext))) {
          throw new Error("File type not allowed");
        }
        const validUntil = Date.now() + 60 * 60 * 1000;
        const signed = await issueSignedToken({
          token,
          pathname,
          operations: ["put"],
          validUntil,
          maximumSizeInBytes: UPLOAD_LIMITS.maxFileBytes,
        });
        return {
          token: signed,
          urlOptions: { validUntil, maximumSizeInBytes: UPLOAD_LIMITS.maxFileBytes, addRandomSuffix: true },
        };
      },
    });
    return Response.json(result);
  } catch (err) {
    console.error("Upload token error", err);
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }
};
