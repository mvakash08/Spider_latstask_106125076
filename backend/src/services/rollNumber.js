// Parses and validates NIT Trichy B.Tech roll numbers (DDD1YYSSS).
import { NITT_DEPARTMENTS, ROLL_NUMBER_PATTERN, YEARS } from '../constants.js';
import { badRequest } from '../utils/httpError.js';

export function currentAcademicStartYear(now = new Date()) {
  const override = Number(process.env.ACADEMIC_YEAR_START);
  if (Number.isInteger(override) && override >= 2000) return override;
  // Academic year runs July–June (month 0-indexed: July = 6).
  return now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
}

export function parseNittRollNumber(raw, now = new Date()) {
  const roll = typeof raw === 'string' ? raw.trim() : '';
  const match = ROLL_NUMBER_PATTERN.exec(roll);
  if (!match) {
    throw badRequest('Invalid NIT-T B.Tech roll number. Expected 9 digits in DDD1YYSSS format (e.g. 106125076).');
  }

  const [, deptCode, yyText] = match;
  const department = NITT_DEPARTMENTS[deptCode];
  if (!department) {
    throw badRequest(`Unknown department code "${deptCode}" in roll number.`);
  }

  const admissionYear = 2000 + Number(yyText);
  const passoutYear = admissionYear + 4;
  const academicStartYear = currentAcademicStartYear(now);
  const year = academicStartYear - admissionYear + 1;

  if (!YEARS.includes(year)) {
    if (year > 4) {
      throw badRequest(`Batch ${admissionYear} (passout ${passoutYear}) has already graduated.`);
    }
    throw badRequest(`Admission year ${admissionYear} is not valid for the ${academicStartYear}-${String(academicStartYear + 1).slice(-2)} academic year.`);
  }

  return {
    rollNumber: roll,
    deptCode,
    department,
    admissionYear,
    passoutYear,
    year,
  };
}
