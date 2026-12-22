// Client-side NIT-T B.Tech roll number decoder (DDD1YYSSS) for instant signup feedback.
// The backend performs the authoritative validation.
export const NITT_DEPARTMENTS = {
  '101': 'Civil Engineering',
  '102': 'Chemical Engineering',
  '103': 'Metallurgical and Materials Engineering',
  '106': 'Computer Science and Engineering',
  '107': 'Electrical and Electronics Engineering',
  '108': 'Electronics and Communication Engineering',
  '110': 'Instrumentation and Control Engineering',
  '111': 'Mechanical Engineering',
  '114': 'Production Engineering',
};

const PATTERN = /^(\d{3})1(\d{2})(\d{3})$/;

export function decodeRollNumber(raw, now = new Date()) {
  const roll = String(raw || '').trim();
  if (!roll) return null;
  if (!/^\d{9}$/.test(roll)) {
    return { valid: false, reason: 'Roll number must be 9 digits (DDD1YYSSS, e.g. 106125076).' };
  }
  const match = PATTERN.exec(roll);
  if (!match) {
    return { valid: false, reason: '4th digit must be 1 for B.Tech (e.g. 106125076).' };
  }
  const [, deptCode, yyText] = match;
  const department = NITT_DEPARTMENTS[deptCode];
  if (!department) {
    return { valid: false, reason: `Unknown NIT-T B.Tech department code "${deptCode}".` };
  }

  const admissionYear = 2000 + Number(yyText);
  const passoutYear = admissionYear + 4;
  const academicStartYear = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  const year = academicStartYear - admissionYear + 1;

  if (year > 4) {
    return { valid: false, reason: `Batch ${admissionYear} (passout ${passoutYear}) has already graduated.` };
  }
  if (year < 1) {
    return { valid: false, reason: `Admission year ${admissionYear} is not valid for the current academic year.` };
  }

  return { valid: true, deptCode, department, admissionYear, passoutYear, year };
}
