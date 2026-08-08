// Azure Blob Storage Configuration (High Quality File Uploads)

export const azureStorageConfig = {
  accountName: import.meta.env.VITE_AZURE_STORAGE_ACCOUNT || "sprs",
  containerName: import.meta.env.VITE_AZURE_STORAGE_CONTAINER || "sprs-media",
  sasToken: import.meta.env.VITE_AZURE_STORAGE_SAS_TOKEN || "",
};
