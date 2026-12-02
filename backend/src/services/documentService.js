// Saves, reads and deletes encrypted documents.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { Document } from '../models/Document.js';
import { decryptFile, encryptFile } from './encryption.js';

const filePath = (storageName) => path.join(env.uploadDir, storageName);

// "file" is the result of validateFile().
export async function saveDocument(file, { applicationId, kind, fieldKey }) {
  const storageName = `${crypto.randomUUID()}.enc`; // never derived from user input
  const { ciphertext, meta } = encryptFile(file.buffer, storageName);

  await fs.mkdir(env.uploadDir, { recursive: true });
  await fs.writeFile(filePath(storageName), ciphertext, { flag: 'wx' });

  return Document.create({
    application: applicationId,
    kind,
    fieldKey,
    originalName: file.safeName,
    mimeType: file.mimeType,
    size: file.size,
    storageName,
    encryption: meta,
  });
}

export async function readDocument(doc) {
  const ciphertext = await fs.readFile(filePath(doc.storageName));
  return decryptFile(ciphertext, doc.encryption, doc.storageName);
}

// Used to clean up if the surrounding operation fails.
export async function removeDocuments(docs) {
  for (const doc of docs) {
    await fs.rm(filePath(doc.storageName), { force: true });
    await Document.deleteOne({ _id: doc._id });
  }
}
