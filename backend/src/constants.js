// Fixed values shared by models, validation and services.
export const ROLES = { STUDENT: 'student', OFFICE: 'office', ADMIN: 'admin' };
export const OFFICE_TYPES = ['department', 'office'];
export const YEARS = [1, 2, 3, 4];
export const FIELD_TYPES = ['short_text', 'long_text', 'number', 'date', 'select', 'radio', 'checkbox', 'file'];
export const CHOICE_TYPES = ['select', 'radio', 'checkbox'];
export const STAGE_TYPES = ['office', 'student_department'];

export const APPLICATION_STATUS = {
  IN_REVIEW: 'in_review',
  CORRECTION: 'correction_requested',
  REJECTED: 'rejected',
  COMPLETED: 'completed',
};
export const STAGE_STATUS = ['waiting', 'pending', 'approved', 'rejected', 'correction_requested'];
export const DECISIONS = ['approve', 'reject', 'request_correction'];

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
export const MAX_FILES_PER_REQUEST = 10;
export const ROLL_NUMBER_PATTERN = /^(\d{3})1(\d{2})(\d{3})$/;
export const OFFICE_ID_PATTERN = /^[a-z0-9_-]{3,30}$/;

export const NITT_DEPARTMENTS = {
  '101': { loginId: 'civil', name: 'Civil Engineering' },
  '102': { loginId: 'chem', name: 'Chemical Engineering' },
  '103': { loginId: 'mme', name: 'Metallurgical and Materials Engineering' },
  '106': { loginId: 'cse', name: 'Computer Science and Engineering' },
  '107': { loginId: 'eee', name: 'Electrical and Electronics Engineering' },
  '108': { loginId: 'ece', name: 'Electronics and Communication Engineering' },
  '110': { loginId: 'ice', name: 'Instrumentation and Control Engineering' },
  '111': { loginId: 'mech', name: 'Mechanical Engineering' },
  '114': { loginId: 'prod', name: 'Production Engineering' },
};

export const DEFAULT_OFFICES = [
  { loginId: 'academic', name: 'Academic Office', officeType: 'office' },
  { loginId: 'hostel', name: 'Hostel Office', officeType: 'office' },
  { loginId: 'scholarship', name: 'Scholarship Office', officeType: 'office' },
  { loginId: 'welfare', name: 'Dean (Students Welfare) Office', officeType: 'office' },
];
