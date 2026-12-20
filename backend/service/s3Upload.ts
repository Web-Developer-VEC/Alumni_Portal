import { PutObjectCommand } from "@aws-sdk/client-s3";
import { s3Client } from "../config/aws.js";

export const uploadFileToS3 = async (
  fileBuffer: Buffer,
  fileName: string,
  mimetype: string
): Promise<string> => {
  const bucketName = process.env.AWS_BUCKET_NAME;

  if (!bucketName) {
    throw new Error("AWS_BUCKET_NAME is not defined in environment variables");
  }

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: fileName,
    Body: fileBuffer,
    ContentType: mimetype,
  });

  await s3Client.send(command);

  // Store only the relative S3 path (e.g. /gallery/file.png); frontend prepends VITE_S3_BASE_URL
  const cleanPath = String(fileName || "").replace(/^\/+/, "");
  return `/${cleanPath}`;
};
