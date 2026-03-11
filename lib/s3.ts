import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from './env';

const globalForS3 = global as unknown as { s3: S3Client | undefined };

export const s3 =
  globalForS3.s3 ||
  new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: env.S3_FORCE_PATH_STYLE === 'true',
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });

if (process.env.NODE_ENV !== 'production') globalForS3.s3 = s3;

/**
 * Upload a file to S3
 */
export async function uploadToS3(key: string, body: Buffer | Uint8Array | Blob | string, contentType?: string) {
  const command = new PutObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: key,
    Body: body,
    ContentType: contentType,
  });

  await s3.send(command);
  
  if (env.S3_PUBLIC_BASE_URL) {
    return `${env.S3_PUBLIC_BASE_URL}/${key}`;
  }
  return `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com/${key}`;
}

/**
 * Generate a signed URL for reading a file
 */
export async function getSignedDownloadUrl(key: string, expiresIn = 3600) {
  const command = new GetObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: key,
  });

  return getSignedUrl(s3, command, { expiresIn });
}

/**
 * Get object stream from S3 (for proxying)
 */
export async function getS3Object(key: string) {
  // S3 Key should not start with slash
  const cleanKey = key.startsWith('/') ? key.slice(1) : key;
  
  const command = new GetObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: cleanKey,
  });

  return s3.send(command);
}

export async function deleteFromS3(key: string) {
  const cleanKey = key.startsWith('/') ? key.slice(1) : key;
  const command = new DeleteObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: cleanKey,
  });
  await s3.send(command);
}
