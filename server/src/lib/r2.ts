/**
 * Cloudflare R2 client — S3-compatible object storage.
 *
 * R2 speaks the S3 API, so we reuse the AWS SDK's S3Client pointed at
 * R2's account-specific endpoint instead of AWS. No egress fees, unlike S3.
 */

import {
    DeleteObjectCommand,
    GetObjectCommand,
    PutObjectCommand,
    S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import 'dotenv/config';

// ---------------------------------------------------------------------------
// Env-var guards
// ---------------------------------------------------------------------------

function requireEnv(name: string): string {
    const value = process.env[name];
    if (!value) throw new Error(`[r2] Missing required environment variable: ${name}`);
    return value;
}

const R2_ACCOUNT_ID      = requireEnv('R2_ACCOUNT_ID');
const R2_ACCESS_KEY_ID   = requireEnv('R2_ACCESS_KEY_ID');
const R2_SECRET_ACCESS_KEY = requireEnv('R2_SECRET_ACCESS_KEY');
const R2_BUCKET_NAME     = requireEnv('R2_BUCKET_NAME');
const R2_PUBLIC_URL      = process.env.R2_PUBLIC_URL; // optional — set if bucket has a custom domain

// ---------------------------------------------------------------------------
// Singleton S3 client pointed at R2
// ---------------------------------------------------------------------------

export const r2Client = new S3Client({
    region: 'auto', // R2 ignores region; the SDK still requires the field
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
    },
});

// ---------------------------------------------------------------------------
// Public helpers
// ---------------------------------------------------------------------------

/**
 * Uploads a file buffer to R2.
 *
 * @param key         - Object key/path, e.g. `cases/{caseId}/evidence/{id}.pdf`
 * @param body        - Raw file bytes.
 * @param contentType - MIME type, e.g. `"application/pdf"`.
 * @returns The stored key (safe to save in Postgres as `r2ObjectKey`).
 */
export async function uploadToR2(
    key: string,
    body: Buffer | Uint8Array,
    contentType: string,
): Promise<string> {
    await r2Client.send(
        new PutObjectCommand({
            Bucket: R2_BUCKET_NAME,
            Key: key,
            Body: body,
            ContentType: contentType,
        }),
    );
    return key;
}

/**
 * Downloads an object from R2 as a `Buffer`.
 * Use for server-side processing (e.g. feeding a PDF into the parser pipeline).
 */
export async function downloadFromR2(key: string): Promise<Buffer> {
    const response = await r2Client.send(
        new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }),
    );

    if (!response.Body) {
        throw new Error(`[r2] Object not found or empty: ${key}`);
    }

    const chunks: Uint8Array[] = [];
    for await (const chunk of response.Body as AsyncIterable<Uint8Array>) {
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

/**
 * Deletes an object from R2.
 * Call this when an EvidenceFile is deleted, alongside Pinecone cleanup.
 */
export async function deleteFromR2(key: string): Promise<void> {
    await r2Client.send(
        new DeleteObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }),
    );
}

/**
 * Generates a time-limited signed URL for private, direct client access
 * (e.g. letting the browser preview a PDF without proxying bytes through Express).
 *
 * @param key              - Object key.
 * @param expiresInSeconds - URL validity window (default: 1 hour).
 */
export async function getSignedR2Url(
    key: string,
    expiresInSeconds = 3_600,
): Promise<string> {
    const command = new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key });
    return getSignedUrl(r2Client, command, { expiresIn: expiresInSeconds });
}

/**
 * Returns a permanent public URL if the bucket has a custom domain configured,
 * otherwise falls back to a 1-hour signed URL.
 */
export async function getR2Url(key: string): Promise<string> {
    if (R2_PUBLIC_URL) return `${R2_PUBLIC_URL}/${key}`;
    return getSignedR2Url(key);
}
