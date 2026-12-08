/** Limits shared by the browser and the server for the inquiry form. */
export const UPLOAD_LIMITS = {
  maxFiles: 10,
  maxFileBytes: 100 * 1024 * 1024, // 100 MB per file
  maxTotalBytes: 300 * 1024 * 1024, // 300 MB per inquiry
  /** Files up to this total are attached to the email; bigger sets are sent as download links only. */
  attachBytes: 25 * 1024 * 1024,
  extensions: [".pdf", ".dwg", ".dxf", ".xls", ".xlsx", ".doc", ".docx", ".jpg", ".jpeg", ".png", ".heic", ".zip", ".rar", ".7z"],
};

export const INQUIRY_TO = "info@stroydocs.net";
/** Sender address — the domain must be verified in Resend. */
export const INQUIRY_FROM = "StroyDocs сайт <forms@stroydocs.net>";

/**
 * Vercel Blob read-write token. Vercel names it BLOB_READ_WRITE_TOKEN by default, or
 * <PREFIX>_READ_WRITE_TOKEN when the store was connected with a custom prefix — accept both.
 */
export const blobToken = (): string | undefined =>
  process.env.BLOB_READ_WRITE_TOKEN ||
  Object.entries(process.env).find(([k, v]) => k.endsWith("_READ_WRITE_TOKEN") && v?.startsWith("vercel_blob_rw_"))?.[1];
