// A student's submission. The resolved DAG (nodes + active/skipped edges) is copied from
// the form at submission time, and every action is appended to "history".
import mongoose from 'mongoose';
import { APPLICATION_STATUS, NODE_KINDS, STAGE_STATUS } from '../constants.js';

const { ObjectId, Mixed } = mongoose.Schema.Types;

const answerSchema = new mongoose.Schema(
  { fieldKey: String, label: String, type: { type: String }, value: Mixed },
  { _id: false }
);

const stageSchema = new mongoose.Schema(
  {
    nodeId: String,
    kind: { type: String, enum: NODE_KINDS, default: 'office' },
    office: { type: ObjectId, ref: 'User', required: true },
    officeName: String,
    position: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
    },
    status: { type: String, enum: STAGE_STATUS, default: 'waiting' },
    remarks: String,
    decidedAt: Date,
  },
  { _id: false }
);

const edgeSnapshotSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    from: { type: String, required: true },
    to: { type: String, required: true },
    active: { type: Boolean, default: true },
    conditionLabel: { type: String, default: 'Always' },
    conditionColor: { type: String, default: '#64748b' },
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    action: String, // submitted | approved | rejected | correction_requested | resubmitted | completed
    actorName: String,
    stageIndex: Number,
    nodeId: String,
    officeName: String,
    remarks: String,
    previousAnswers: { type: [answerSchema], default: undefined }, // kept on resubmission
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    form: { type: ObjectId, ref: 'Form', required: true, index: true },
    formTitle: String,
    issuer: { type: ObjectId, ref: 'User', required: true, index: true },
    student: { type: ObjectId, ref: 'User', required: true, index: true },
    answers: [answerSchema],
    stages: [stageSchema],
    edges: { type: [edgeSnapshotSchema], default: [] },
    status: { type: String, enum: Object.values(APPLICATION_STATUS), default: APPLICATION_STATUS.IN_REVIEW },
    history: [historySchema],
    submittedAt: { type: Date, default: Date.now },
    completedAt: Date,
    // Set only while an application is in progress on a single-submission form.
    // The unique index stops two simultaneous submissions.
    activeKey: String,
  },
  // optimisticConcurrency: a save fails if someone else changed the document in between.
  { timestamps: true, optimisticConcurrency: true }
);

applicationSchema.index({ activeKey: 1 }, { unique: true, sparse: true });
applicationSchema.index({ 'stages.office': 1 });

export const Application = mongoose.model('Application', applicationSchema);
