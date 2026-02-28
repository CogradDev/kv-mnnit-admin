import {
  StorageSharedKeyCredential,
  generateBlobSASQueryParameters,
  BlobSASPermissions,
} from "@azure/storage-blob";

export function generateSasUrl(fileUrl: string): string {
  const account = process.env.AZURE_STORAGE_ACCOUNT_NAME!;
  const key = process.env.AZURE_STORAGE_ACCOUNT_KEY!;
  const container = process.env.AZURE_STORAGE_CONTAINER_NAME ?? "uploads";

  // Extract blob name: everything after /<container>/
  const blobName = new URL(fileUrl).pathname.replace(`/${container}/`, "");

  const credential = new StorageSharedKeyCredential(account, key);
  const expiresOn = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  const sas = generateBlobSASQueryParameters(
    {
      containerName: container,
      blobName,
      permissions: BlobSASPermissions.parse("r"),
      expiresOn,
    },
    credential
  ).toString();

  return `https://${account}.blob.core.windows.net/${container}/${blobName}?${sas}`;
}
