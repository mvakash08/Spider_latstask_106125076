// One collection for all three roles. Students log in with their roll number.
import mongoose from 'mongoose';
import { OFFICE_TYPES, ROLES, YEARS } from '../constants.js';

const userSchema = new mongoose.Schema(
  {
    role: { type: String, enum: Object.values(ROLES), required: true },
    loginId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    passwordHash: { type: String, required: true, select: false },
    isActive: { type: Boolean, default: true }, // "removed" offices are deactivated, keeping history

    // Student only
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    year: { type: Number, enum: YEARS },

    // Office only
    officeType: { type: String, enum: OFFICE_TYPES },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
