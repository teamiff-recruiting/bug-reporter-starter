export const ALLOWED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'application/pdf',
] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

export const MAX_FILE_SIZE = 5 * 1024 * 1024;

export function validateAttachment(file: File | null): string {
  if (!file) return '';
  if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)) {
    return 'Invalid file type. Allowed: PNG, JPG, PDF.';
  }
  if (file.size > MAX_FILE_SIZE) {
    return 'File too large. Maximum size is 5MB.';
  }
  return '';
}
