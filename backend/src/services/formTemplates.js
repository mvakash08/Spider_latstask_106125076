// Standard NIT-T form templates (distilled from official forms) used both for
// initial seeding and as reusable templates in the office Form Builder.
import crypto from 'node:crypto';

const f = (label, type, extra = {}) => ({
  label,
  type,
  required: true,
  options: [],
  helpText: '',
  ...extra,
});

export const FORM_TEMPLATES = [
  {
    id: 'exam_compensation',
    category: 'Academic',
    issuerLoginId: 'academic',
    title: 'Requisition for Compensation Assessment',
    description:
      'Apply for compensation assessment if you missed an examination due to medical reasons, institute-level sports, or endorsed technical events.',
    workflowLoginIds: ['student_department', 'academic'],
    allowMultiple: true,
    fields: [
      f('Programme', 'select', { options: ['B.Tech.', 'B.Arch.', 'B.Sc. B.Ed.', 'M.Tech.', 'M.Arch.', 'M.Sc.', 'MCA', 'MBA', 'MA'] }),
      f('Semester', 'select', { options: ['1', '2', '3', '4', '5', '6', '7', '8'] }),
      f('Section', 'select', { options: ['A', 'B', 'Not applicable'] }),
      f('Session', 'short_text', { helpText: 'Example: July 2026 or January 2027' }),
      f('Courses for Compensation Assessment', 'long_text', {
        helpText: 'List each missed course: Course Code, Course Title, and Course Faculty Name (one per line).',
      }),
      f('Reason for Absence', 'radio', {
        options: ['Medical (NIT-T Hospital)', 'Off-campus Institute Sports (SAS / Dean SW)', 'Endorsed Technical Event / Conference'],
      }),
      f('Supporting Certificate / Endorsement Letter', 'file', {
        helpText: 'Upload NIT-T Hospital medical certificate, official SAS/Dean SW sports letter, or HoD-endorsed technical event proof.',
      }),
    ],
  },
  {
    id: 'od_individual',
    category: 'Academic',
    issuerLoginId: 'academic',
    title: 'On-Duty (OD) Request — Individual',
    description: 'For individual participation in off-campus institute-level sports activities or technical events/conferences.',
    workflowLoginIds: ['student_department', 'academic'],
    allowMultiple: true,
    fields: [
      f('Programme', 'select', { options: ['B.Tech.', 'B.Arch.', 'B.Sc. B.Ed.', 'M.Tech.', 'M.Arch.', 'M.Sc.', 'MCA', 'MBA', 'MA'] }),
      f('Semester', 'select', { options: ['1', '2', '3', '4', '5', '6', '7', '8'] }),
      f('Section', 'select', { options: ['A', 'B', 'Not applicable'] }),
      f('Session', 'short_text', { helpText: 'Example: July 2026 or January 2027' }),
      f('OD Category', 'radio', {
        options: ['Technical event / conference (IEEE, ASCE, ASME, etc.)', 'Off-campus institute-level sports activity'],
      }),
      f('Event Name & Venue', 'short_text', { helpText: 'Name of conference/event/tournament and organizing venue' }),
      f('Purpose of Participation', 'select', {
        options: ['Paper presentation', 'Poster presentation', 'Technical event / hackathon', 'Sports competition'],
      }),
      f('From Date', 'date'),
      f('To Date', 'date'),
      f('Number of Days', 'number'),
      f('Faculty / SAS Officer / Dean SW Name', 'short_text', { helpText: 'Endorsing faculty member, SAS officer, or Associate Dean (SW)' }),
      f('Proof of Acceptance / Official Letter', 'file', {
        helpText: 'Upload acceptance letter, participation proof, or official SAS/Dean SW sports letter.',
      }),
    ],
  },
  {
    id: 'od_group_tech',
    category: 'Academic',
    issuerLoginId: 'academic',
    title: 'On-Duty (OD) Request — Group (Technical Events)',
    description: 'For student teams participating together in off-campus technical events, conferences, or competitions.',
    workflowLoginIds: ['student_department', 'academic'],
    allowMultiple: true,
    fields: [
      f('Programme', 'select', { options: ['B.Tech.', 'B.Arch.', 'B.Sc. B.Ed.', 'M.Tech.', 'M.Arch.', 'M.Sc.', 'MCA', 'MBA', 'MA'] }),
      f('Semester', 'select', { options: ['1', '2', '3', '4', '5', '6', '7', '8'] }),
      f('Section', 'select', { options: ['A', 'B', 'Not applicable'] }),
      f('Session', 'short_text', { helpText: 'Example: July 2026 or January 2027' }),
      f('Event Name & Venue', 'short_text'),
      f('Purpose of Participation', 'select', { options: ['Paper presentation', 'Poster presentation', 'Technical event / competition'] }),
      f('From Date', 'date'),
      f('To Date', 'date'),
      f('Number of Days', 'number'),
      f('Team Members (up to 10)', 'long_text', {
        helpText: 'One student per line: Roll Number, Name, Department, Year (I-IV), Section (A/B).',
      }),
      f('Faculty Advisor Name', 'short_text'),
      f('Proof of Acceptance / Invitation', 'file'),
    ],
  },
  {
    id: 'bonafide_scholarship',
    category: 'Scholarship',
    issuerLoginId: 'scholarship',
    title: 'Bonafide Certificate — Scholarship',
    description: 'Apply for a bonafide certificate specifically for fresh or renewal scholarship applications.',
    workflowLoginIds: ['student_department', 'hostel', 'scholarship'],
    allowMultiple: false,
    fields: [
      f("Father's / Mother's Name", 'short_text'),
      f('Current Semester', 'select', { options: ['1', '2', '3', '4', '5', '6', '7', '8'] }),
      f('Hostel Name & Room No.', 'short_text', { helpText: 'Enter "Day Scholar" if not staying in a hostel' }),
      f('Staying on Campus Since', 'date'),
      f('Name of the Scholarship Scheme', 'short_text'),
      f('Applied Academic Year', 'short_text', { helpText: 'Example: 2026-27' }),
      f('Scholarship Application Status', 'radio', { options: ['Fresh Application', 'Renewal'] }),
      f('Previous Year Amount Received (if Renewal)', 'short_text', { required: false, helpText: 'Amount in Rs. and date if applicable' }),
      f('Date of Birth', 'date'),
      f('Gender', 'radio', { options: ['Male', 'Female', 'Other'] }),
      f('Current Annual Family Income', 'radio', { options: ['Less than 1 Lakh', '1 Lakh to 5 Lakh', 'More than 5 Lakh'] }),
      f('Applied for Fee Refund?', 'radio', { options: ['Yes', 'No'] }),
      f('Enclosed Documents Checklist', 'checkbox', {
        required: false,
        options: [
          'Scholarship Application Form',
          'Annual Family Income Certificate',
          'Category Certificate',
          'Aadhaar Card',
          'Front Page of Bank Passbook',
          'Institute Fee Receipts',
          'Previous Semester / 12th Mark Sheet',
        ],
      }),
      f('Passport Size Photo', 'file'),
      f('Supporting Documents (Merged PDF)', 'file', {
        helpText: 'Merge your enclosed photocopies (income/category certificate, fee receipt, passbook, mark sheet) into one PDF.',
      }),
    ],
  },
  {
    id: 'bonafide_other',
    category: 'Students Welfare',
    issuerLoginId: 'welfare',
    title: 'Bonafide Certificate — Other Purposes',
    description: 'Bonafide certificate for purposes other than scholarship or educational loan (e.g. passport, visa, internship, bank account).',
    workflowLoginIds: ['student_department', 'hostel', 'welfare'],
    allowMultiple: true,
    fields: [
      f("Father's / Mother's Name", 'short_text'),
      f('Current Semester', 'select', { options: ['1', '2', '3', '4', '5', '6', '7', '8'] }),
      f('Present Hostel / Campus Address', 'long_text', { helpText: 'Hostel name & room number, or residential address' }),
      f('Staying in Campus Since', 'date'),
      f('Date of Birth', 'date'),
      f('Purpose of Certificate', 'short_text', { helpText: 'Note: Scholarship and Educational Loan have separate forms.' }),
      f('Passport Size Photo', 'file'),
      f('Institute ID Card / Supporting Proof', 'file', { required: false }),
    ],
  },
  {
    id: 'hostel_exchange',
    category: 'Hostel',
    issuerLoginId: 'hostel',
    title: 'Hostel Room Change / Exchange',
    description: 'Request a hostel room transfer or a mutual room exchange with another student.',
    workflowLoginIds: ['hostel'],
    allowMultiple: false,
    fields: [
      f('Request Type', 'radio', { options: ['Room Change / Transfer', 'Mutual Room Exchange'] }),
      f('Current Hostel Name', 'short_text'),
      f('Current Room Number', 'short_text'),
      f('Preferred New Hostel', 'short_text'),
      f('Preferred New Room Number (if any)', 'short_text', { required: false }),
      f('Mutual Exchange Partner Name & Roll No.', 'short_text', {
        required: false,
        helpText: 'Required if applying for a mutual room exchange.',
      }),
      f('Reason for Room Change / Exchange', 'long_text'),
    ],
  },
  {
    id: 'scholarship_renewal',
    category: 'Scholarship',
    issuerLoginId: 'scholarship',
    title: 'Scholarship Renewal Application (2026-27)',
    description: 'Essential details and verification documents for annual scholarship renewal (IIT/NIT/Central Universities scheme).',
    workflowLoginIds: ['hostel', 'scholarship'],
    allowMultiple: false,
    fields: [
      f("Father / Mother / Guardian's Name", 'short_text'),
      f("Guardian's Occupation & Annual Family Income (Rs.)", 'short_text'),
      f('Date of Birth', 'date'),
      f('Gender', 'radio', { options: ['Male', 'Female', 'Third Gender'] }),
      f('Community', 'select', { options: ['BC', 'MBC', 'DNC', 'SC / ST', 'General / EWS', 'Other'] }),
      f('Native District & Permanent Address', 'long_text'),
      f('Hosteller Status', 'radio', { options: ['Paid Hostel', 'Free Hostel', 'Day Scholar'] }),
      f('Hostel Name & Room No. (if Hosteller)', 'short_text', { required: false }),
      f('Previous Year (2025-26) Sanctioned Scholarship Amount (Rs.)', 'number'),
      f('Total Institute Fees Paid in 2026-27 (Rs.)', 'number'),
      f('Bank Account Details (Bank, Branch, Account No., IFSC)', 'long_text'),
      f('Passport / Stamp Size Photograph', 'file'),
      f('Self-Attested Fees Paid Receipts (2026-27)', 'file'),
      f('Bank Passbook First Page', 'file'),
      f('Annual Family Income Certificate / Self-Declaration', 'file'),
    ],
  },
];

export function buildFormFields(templateFields) {
  return templateFields.map((field) => ({
    key: `q_${crypto.randomUUID().slice(0, 8)}`,
    label: field.label,
    type: field.type,
    required: Boolean(field.required),
    options: field.options ? [...field.options] : [],
    helpText: field.helpText || '',
  }));
}

export function resolveWorkflowIds(workflowLoginIds, officeByLoginId) {
  return workflowLoginIds.map((entry) => {
    if (entry === 'student_department') return { type: 'student_department' };
    const office = officeByLoginId.get(entry);
    if (!office) throw new Error(`Missing default office "${entry}" for form template.`);
    return { type: 'office', office: office._id };
  });
}
