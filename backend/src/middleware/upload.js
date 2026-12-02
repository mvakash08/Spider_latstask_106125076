// Multer keeps uploads in memory, so an unencrypted file is never written to disk.
import multer from 'multer';
import { MAX_FILE_SIZE, MAX_FILES_PER_REQUEST } from '../constants.js';

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES_PER_REQUEST,
    fields: 10,
    fieldSize: 200 * 1024,
  },
  defParamCharset: 'utf8',
});
