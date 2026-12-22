// Every API endpoint in one place, with the role allowed to call it.
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import * as analytics from '../controllers/analyticsController.js';
import * as applications from '../controllers/applicationController.js';
import * as auth from '../controllers/authController.js';
import * as documents from '../controllers/documentController.js';
import * as forms from '../controllers/formController.js';
import * as offices from '../controllers/officeController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

// Slows down password guessing.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  skip: () => env.isTest,
  message: { message: 'Too many attempts. Please wait a few minutes.' },
});

const student = requireRole('student');
const office = requireRole('office');
const admin = requireRole('admin');
const studentOrOffice = requireRole('student', 'office');

export const router = Router();

// Public
router.get('/health', (req, res) => res.json({ ok: true }));
router.get('/departments', offices.listDepartments);
router.post('/auth/signup', authLimiter, auth.signup);
router.post('/auth/login', authLimiter, auth.login);

// Everything below needs a valid token.
router.use(requireAuth);
router.get('/auth/me', auth.me);

router.get('/offices/directory', office, offices.directory);
router.get('/offices', admin, offices.listOffices);
router.post('/offices', admin, offices.createOffice);
router.delete('/offices/:id', admin, offices.removeOffice);
router.post('/offices/:id/restore', admin, offices.restoreOffice);

router.get('/forms', studentOrOffice, forms.listForms);
router.get('/forms/templates', office, forms.listTemplates);
router.post('/forms', office, forms.createForm);
router.get('/forms/:id', studentOrOffice, forms.getForm);
router.put('/forms/:id', office, forms.updateForm);
router.patch('/forms/:id/settings', office, forms.updateFormSettings);
router.delete('/forms/:id', office, forms.deleteForm);
router.get('/forms/:id/applications', office, forms.listFormApplications);
router.post('/forms/:id/applications', student, upload.any(), applications.submit);

router.get('/applications', studentOrOffice, applications.list);
router.get('/applications/:id', studentOrOffice, applications.getOne);
router.put('/applications/:id', student, upload.any(), applications.resubmit);
router.post('/applications/:id/decision', office, upload.single('outcome'), applications.decide);

router.get('/documents/:id/download', studentOrOffice, documents.download);

router.get('/analytics', requireRole('admin', 'office'), analytics.overview);
