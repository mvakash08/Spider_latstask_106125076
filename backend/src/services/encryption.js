// Envelope encryption with AES-256-GCM:
//  1. every file gets its own random data key,
//  2. the data key is encrypted ("wrapped") with the master key.
// The master key is never stored next to the files or in the database.
import crypto from 'node:crypto';
import { env } from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';
const TAG_LENGTH = 16;

function seal(key, plain, context) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  cipher.setAAD(Buffer.from(context)); // ties the ciphertext to one particular file
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  return { iv, data, authTag: cipher.getAuthTag() };
}

// Throws if the data, tag, key or context do not match (tamper detection).
function open(key, { iv, data, authTag }, context) {
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

export function encryptFile(plain, context) {
  const dataKey = crypto.randomBytes(32);
  const file = seal(dataKey, plain, context);
  const wrapped = seal(env.masterKey, dataKey, context);
  return {
    ciphertext: file.data,
    meta: { iv: file.iv, authTag: file.authTag, wrappedKey: wrapped.data, wrapIv: wrapped.iv, wrapTag: wrapped.authTag },
  };
}

export function decryptFile(ciphertext, meta, context) {
  const dataKey = open(env.masterKey, { iv: meta.wrapIv, data: meta.wrappedKey, authTag: meta.wrapTag }, context);
  return open(dataKey, { iv: meta.iv, data: ciphertext, authTag: meta.authTag }, context);
}
