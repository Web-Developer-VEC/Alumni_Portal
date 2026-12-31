import {
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { s3Client } from "../config/aws.js";
export const deleteFileFromS3 = async (
  fileUrl: string
): Promise<void> => {
  const bucketName = process.env.AWS_BUCKET_NAME;

  if (!bucketName) {
    throw new Error("AWS_BUCKET_NAME is not defined in environment variables");
  }

  const pathname = /^https?:\/\//i.test(fileUrl)
    ? new URL(fileUrl).pathname
    : fileUrl;

  // Remove leading "/"
  const key = decodeURIComponent(
    pathname.replace(/^\/+/, "")
  );

  await s3Client.send(
    new DeleteObjectCommand({
      Bucket: bucketName,
      Key: key,
    })
  );
};