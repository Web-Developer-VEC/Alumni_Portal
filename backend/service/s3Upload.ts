import { PutObjectCommand } from "@aws-sdk/client-s3";
import { s3Client } from "../config/aws.js";

const S3_BASE_PREFIX = (process.env.AWS_S3_PREFIX || "static/alumni_data").replace(
  /^\/+|\/+$/g,
  ""
);

export const buildS3Key = (fileName: string): string => {
  const cleanPath = String(fileName || "").replace(/^\/+/, "");
  if (!S3_BASE_PREFIX) return cleanPath;
  if (cleanPath === S3_BASE_PREFIX || cleanPath.startsWith(`${S3_BASE_PREFIX}/`)) {
    return cleanPath;
  }
  return `${S3_BASE_PREFIX}/${cleanPath}`;
};

export const uploadFileToS3 = async (
  fileBuffer: Buffer,
  fileName: string,
  mimetype: string
): Promise<string> => {
  const bucketName = process.env.AWS_BUCKET_NAME;

  if (!bucketName) {
    throw new Error("AWS_BUCKET_NAME is not defined in environment variables");
  }

  const s3Key = buildS3Key(fileName);

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: s3Key,
    Body: fileBuffer,
    ContentType: mimetype,
  });

  await s3Client.send(command);

  // Store only the relative S3 path (e.g. /static/alumni_data/gallery/file.png)
  return `/${s3Key}`;
};
