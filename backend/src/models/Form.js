// A form: its questions, who may fill it, and the DAG workflow its applications follow.
import mongoose from 'mongoose';
import { CONDITION_FIELDS, CONDITION_MATCH_MODES, CONDITION_OPS, FIELD_TYPES, NODE_KINDS } from '../constants.js';

const { ObjectId, Mixed } = mongoose.Schema.Types;

const fieldSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, enum: FIELD_TYPES, required: true },
    required: { type: Boolean, default: false },
    options: [String],
    helpText: String,
  },
  { _id: false }
);

const conditionRuleSchema = new mongoose.Schema(
  {
    field: { type: String, enum: CONDITION_FIELDS, required: true },
    op: { type: String, enum: CONDITION_OPS, required: true },
    values: { type: [Mixed], required: true },
  },
  { _id: false }
);

const conditionSchema = new mongoose.Schema(
  {
    match: { type: String, enum: CONDITION_MATCH_MODES, default: 'all' },
    rules: { type: [conditionRuleSchema], default: [] },
  },
  { _id: false }
);

const workflowNodeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    kind: { type: String, enum: NODE_KINDS, required: true },
    office: { type: ObjectId, ref: 'User' }, // set only when kind is "office"
    position: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
    },
  },
  { _id: false }
);

const workflowEdgeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    from: { type: String, required: true },
    to: { type: String, required: true },
    condition: { type: conditionSchema, default: null },
  },
  { _id: false }
);

const workflowGraphSchema = new mongoose.Schema(
  {
    nodes: { type: [workflowNodeSchema], default: [] },
    edges: { type: [workflowEdgeSchema], default: [] },
  },
  { _id: false }
);

const formSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: String,
    issuer: { type: ObjectId, ref: 'User', required: true, index: true },
    fields: [fieldSchema],
    // Empty arrays mean "no restriction".
    audience: {
      departments: [{ type: ObjectId, ref: 'User' }],
      years: [Number],
    },
    workflow: { type: workflowGraphSchema, required: true },
    allowMultiple: { type: Boolean, default: false },
    deadline: Date,
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
  },
  { timestamps: true }
);

export const Form = mongoose.model('Form', formSchema);
