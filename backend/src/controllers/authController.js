import { ROLES } from '../constants.js';
import { User } from '../models/User.js';
import { createToken, hashPassword, publicUser, verifyPassword } from '../services/accounts.js';
import { parseNittRollNumber } from '../services/rollNumber.js';
import { badRequest, conflict, HttpError } from '../utils/httpError.js';
import { password, text } from '../utils/input.js';

// Public: only students can create their own account; department and year come from roll number.
export async function signup(req, res) {
  const rollInput = text(req.body.rollNumber, 'Roll number', { max: 20 });
  const parsed = parseNittRollNumber(rollInput);
  const name = text(req.body.name, 'Name', { min: 2, max: 80 });
  const plain = password(req.body.password);

  if (await User.exists({ loginId: parsed.rollNumber })) {
    throw conflict('An account with this roll number already exists.');
  }

  const department = await User.findOne({
    role: ROLES.OFFICE,
    officeType: 'department',
    isActive: true,
    $or: [{ loginId: parsed.department.loginId }, { name: parsed.department.name }],
  });
  if (!department) {
    throw badRequest(`Department "${parsed.department.name}" is not active yet. Contact administrator.`);
  }

  const user = await User.create({
    role: ROLES.STUDENT,
    loginId: parsed.rollNumber,
    name,
    passwordHash: await hashPassword(plain),
    department: department._id,
    year: parsed.year,
  });
  await user.populate('department', 'name');
  res.status(201).json({ token: createToken(user), user: publicUser(user) });
}

export async function login(req, res) {
  const loginId = text(req.body.loginId, 'Login ID', { max: 40 }).toLowerCase();
  const user = await User.findOne({ loginId }).select('+passwordHash').populate('department', 'name');
  const plain = typeof req.body.password === 'string' ? req.body.password : '';

  // One message for every failure, so attackers cannot discover which IDs exist.
  if (!user || !user.isActive || !(await verifyPassword(plain, user.passwordHash))) {
    throw new HttpError(401, 'Incorrect login ID or password.');
  }
  res.json({ token: createToken(user), user: publicUser(user) });
}

export async function me(req, res) {
  await req.user.populate('department', 'name');
  res.json({ user: publicUser(req.user) });
}
