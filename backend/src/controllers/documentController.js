// The only way to read a file: check permission, then decrypt in memory.
import { Application } from '../models/Application.js';
import { Document } from '../models/Document.js';
import { canViewApplication } from '../services/access.js';
import { readDocument } from '../services/documentService.js';
import { notFound } from '../utils/httpError.js';
import { objectId } from '../utils/input.js';

export async function download(req, res) {
  const doc = await Document.findById(objectId(req.params.id, 'document'));
  const application = doc && (await Application.findById(doc.application));
  if (!application || !canViewApplication(req.user, application)) throw notFound('Document');

  const data = await readDocument(doc);
  res.set({
    'Content-Type': doc.mimeType,
    'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`,
    'Cache-Control': 'no-store',
  });
  res.send(data);
}
