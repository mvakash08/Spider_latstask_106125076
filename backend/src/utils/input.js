// Small helpers for validating request input.
import mongoose from 'mongoose';
import { badRequest } from './httpError.js';

// Accepts only real strings, which also blocks MongoDB operator injection like {"$ne": null}.
export function text(value, label, { min = 1, max = 200, optional = false } = {}) {
  if (value !== undefined && value !== null && typeof value !== 'string') throw badRequest(`${label} must be text.`);
  const trimmed = (value ?? '').trim();
  if (!trimmed) {
    if (optional) return '';
    throw badRequest(`${label} is required.`);
  }
  if (trimmed.length < min) throw badRequest(`${label} must be at least ${min} characters.`);
  if (trimmed.length > max) throw badRequest(`${label} must be at most ${max} characters.`);
  return trimmed;
}

// Passwords are not trimmed. bcrypt only reads the first 72 bytes, so longer ones are refused.
export function password(value) {
  if (typeof value !== 'string' || value.length < 8) throw badRequest('Password must be at least 8 characters.');
  if (Buffer.byteLength(value) > 72) throw badRequest('Password is too long (72 bytes maximum).');
  return value;
}

export function objectId(value, label = 'ID') {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value)) throw badRequest(`Invalid ${label}.`);
  return value;
}
