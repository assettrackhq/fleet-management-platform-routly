import fs from 'node:fs/promises';
import path from 'node:path';
import type { MultipartFile } from '@fastify/multipart';
import { LOGO_MIME_TYPES, MAX_LOGO_BYTES } from '@routly/shared';

const UPLOADS_DIR = path.join(process.cwd(), 'uploads', 'logos');
const MAX_FILE_SIZE = MAX_LOGO_BYTES;
// SVG is intentionally NOT allowed: SVGs can embed <script> and, served from the
// app origin, would execute as stored XSS. Only raster images are accepted.
const ALLOWED_MIME_TYPES: readonly string[] = LOGO_MIME_TYPES;
const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg'];
// Extensions to clean up on re-upload (includes the legacy .svg so previously
// uploaded SVG logos are removed when an org uploads a new raster logo).
const CLEANUP_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.svg'];

export class LogoUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LogoUploadError';
  }
}

async function ensureUploadDir(): Promise<void> {
  try {
    await fs.access(UPLOADS_DIR);
  } catch {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
  }
}

function getExtension(filename: string): string {
  return path.extname(filename).toLowerCase();
}

function validateFile(file: MultipartFile): void {
  const ext = getExtension(file.filename);
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new LogoUploadError(`Invalid file type. Allowed: ${ALLOWED_EXTENSIONS.join(', ')}`);
  }
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    throw new LogoUploadError(`Invalid MIME type. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`);
  }
}

// Validate the actual file contents, not just the client-supplied name/MIME.
function validateMagicBytes(buffer: Buffer): void {
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpeg =
    buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (!isPng && !isJpeg) {
    throw new LogoUploadError('File content does not match an allowed image type (PNG or JPEG).');
  }
}

export async function uploadLogo(file: MultipartFile, organizationId: string): Promise<string> {
  validateFile(file);
  await ensureUploadDir();

  const buffer = await file.toBuffer();
  if (buffer.length > MAX_FILE_SIZE) {
    throw new LogoUploadError(`File too large. Maximum size: ${MAX_FILE_SIZE / 1024}KB`);
  }
  validateMagicBytes(buffer);

  // Remove existing logo files for this org
  await deleteLogoFiles(organizationId);

  const ext = getExtension(file.filename);
  const filename = `${organizationId}${ext}`;
  const filepath = path.join(UPLOADS_DIR, filename);

  await fs.writeFile(filepath, buffer);

  return `/uploads/logos/${filename}`;
}

export async function deleteLogo(organizationId: string): Promise<void> {
  await deleteLogoFiles(organizationId);
}

async function deleteLogoFiles(organizationId: string): Promise<void> {
  for (const ext of CLEANUP_EXTENSIONS) {
    const filepath = path.join(UPLOADS_DIR, `${organizationId}${ext}`);
    try {
      await fs.unlink(filepath);
    } catch {
      // File doesn't exist, ignore
    }
  }
}

export async function getLogoAsBase64(logoUrl: string): Promise<string | null> {
  if (!logoUrl) return null;

  const filename = path.basename(logoUrl);
  const filepath = path.join(UPLOADS_DIR, filename);

  try {
    const buffer = await fs.readFile(filepath);
    const ext = getExtension(filename);
    const mimeType = ext === '.svg' ? 'image/svg+xml' : ext === '.png' ? 'image/png' : 'image/jpeg';
    return `data:${mimeType};base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
}
