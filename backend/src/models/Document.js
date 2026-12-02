// Metadata for an uploaded file. The encrypted bytes live on disk; the per-file
// key is stored here only in wrapped (encrypted) form.
import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
  {
    application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true, index: true },
    kind: { type: String, enum: ['submission', 'outcome'], required: true },
    fieldKey: String,
    originalName: String,
    mimeType: String,
    size: Number,
    superseded: { type: Boolean, default: false }, // replaced during a correction
    storageName: { type: String, required: true },
    encryption: {
      iv: Buffer,
      authTag: Buffer,
      wrappedKey: Buffer,
      wrapIv: Buffer,
      wrapTag: Buffer,
    },
  },
  { timestamps: true }
);

export const Document = mongoose.model('Document', documentSchema);
