// A form: its questions, who may fill it, and the workflow its applications follow.
import mongoose from 'mongoose';
import { FIELD_TYPES, STAGE_TYPES } from '../constants.js';

const { ObjectId } = mongoose.Schema.Types;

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

const stageSchema = new mongoose.Schema(
  {
    type: { type: String, enum: STAGE_TYPES, required: true },
    office: { type: ObjectId, ref: 'User' }, // empty when type is "student_department"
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
    workflow: [stageSchema],
    allowMultiple: { type: Boolean, default: false },
    deadline: Date,
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
  },
  { timestamps: true }
);

export const Form = mongoose.model('Form', formSchema);
