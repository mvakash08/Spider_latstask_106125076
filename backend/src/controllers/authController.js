import { ROLES, ROLL_NUMBER_PATTERN, YEARS } from '../constants.js';
import { User } from '../models/User.js';
import { createToken, hashPassword, publicUser, verifyPassword } from '../services/accounts.js';
import { badRequest, conflict, HttpError } from '../utils/httpError.js';
import { objectId, password, text } from '../utils/input.js';

// Public: only students can create their own account.
export async function signup(req, res) {
  const rollNumber = text(req.body.rollNumber, 'Roll number', { max: 20 });
  if (!ROLL_NUMBER_PATTERN.test(rollNumber)) throw badRequest('Roll number must be exactly 9 digits.');
  const name = text(req.body.name, 'Name', { min: 2, max: 80 });
  const plain = password(req.body.password);
  const year = Number(req.body.year);
  if (!YEARS.includes(year)) throw badRequest('Choose your academic year.');

  const department = await User.findOne({
    _id: objectId(req.body.department, 'department'),
    role: ROLES.OFFICE,
    officeType: 'department',
    isActive: true,
  });
  if (!department) throw badRequest('Choose a valid department.');
  if (await User.exists({ loginId: rollNumber })) throw conflict('An account with this roll number already exists.');

  const user = await User.create({
    role: ROLES.STUDENT,
    loginId: rollNumber,
    name,
    passwordHash: await hashPassword(plain),
    department: department._id,
    year,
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
