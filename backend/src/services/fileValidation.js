// Only PDF, JPG and PNG are accepted. The file's first bytes are checked too,
// because the name and the browser-supplied type can be faked.
import path from 'node:path';
import { badRequest } from '../utils/httpError.js';

const ALLOWED = [
  { mime: 'application/pdf', extensions: ['.pdf'], signature: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { mime: 'image/png', extensions: ['.png'], signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: 'image/jpeg', extensions: ['.jpg', '.jpeg'], signature: [0xff, 0xd8, 0xff] },
];

// Returns the multer file with a cleaned name and a trusted MIME type.
export function validateFile(file) {
  const name = path.basename(file.originalname).replace(/[\x00-\x1f"\\/]/g, '_').slice(-120);
  const extension = path.extname(name).toLowerCase();
  const type = ALLOWED.find((t) => t.extensions.includes(extension));

  if (!type) throw badRequest(`"${name}" is not allowed. Upload a PDF, JPG or PNG file.`);
  if (file.size === 0) throw badRequest(`"${name}" is empty.`);
  if (!type.signature.every((byte, i) => file.buffer[i] === byte)) {
    throw badRequest(`"${name}" does not look like a real ${extension.slice(1).toUpperCase()} file.`);
  }
  return { ...file, safeName: name, mimeType: type.mime };
}
