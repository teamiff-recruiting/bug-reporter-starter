import express, { Request, Response } from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();
const PORT = 4000;

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'application/pdf'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${uuidv4()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type. Allowed types: PNG, JPG, PDF.`));
    }
  },
});

app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());

app.use('/uploads', express.static(UPLOADS_DIR));

interface Report {
  id: string;
  issueType: string;
  description: string;
  contactName: string;
  contactEmail: string;
  status: 'NEW' | 'APPROVED' | 'RESOLVED';
  createdAt: number;
  approvedAt?: number;
  attachmentUrl: string;
}

interface UserStatusEntry {
  email: string;
  status: 'allowed' | 'blacklisted' | 'admin';
  reason?: string;
}

const reports: Report[] = [
  {
    id: uuidv4(),
    issueType: 'Bug',
    description: 'Application crashes when clicking the submit button twice quickly',
    contactName: 'Alice Johnson',
    contactEmail: 'alice@example.com',
    status: 'NEW',
    createdAt: Date.now() - 86400000 * 3,
    attachmentUrl: '/uploads/placeholder.txt'
  },
  {
    id: uuidv4(),
    issueType: 'Feature Request',
    description: 'Add dark mode support for better accessibility',
    contactName: 'Bob Smith',
    contactEmail: 'bob@example.com',
    status: 'APPROVED',
    createdAt: Date.now() - 86400000 * 5,
    approvedAt: Date.now() - 86400000 * 2,
    attachmentUrl: '/uploads/placeholder.txt'
  },
  {
    id: uuidv4(),
    issueType: 'Bug',
    description: 'Form validation not working on mobile devices',
    contactName: 'Carol Davis',
    contactEmail: 'carol@example.com',
    status: 'RESOLVED',
    createdAt: Date.now() - 86400000 * 7,
    approvedAt: Date.now() - 86400000 * 4,
    attachmentUrl: '/uploads/placeholder.txt'
  }
];

const ISSUE_TYPES = ['Bug', 'Feature Request', 'Improvement', 'Documentation', 'Other'];
const CONTACT_NAMES = [
  'Test User',
  'Demo Account',
  'Jane Doe',
  'John Doe',
  'Alex Smith',
  'Taylor Lee',
  'Sam Cohen',
];
const CONTACT_EMAILS = [
  'test@example.com',
  'demo@example.com',
  'qa@example.com',
  'reporter@example.com',
  'user@example.com',
];

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function createRandomReport(): Report {
  const now = Date.now();
  const daysAgo = Math.floor(Math.random() * 14);
  const createdAt = now - daysAgo * 86400000;

  const status: Report['status'] = randomItem(['NEW', 'APPROVED', 'RESOLVED']);

  let approvedAt: number | undefined;
  if (status === 'APPROVED' || status === 'RESOLVED') {
    const hoursToApprove = Math.floor(Math.random() * 72);
    approvedAt = createdAt + hoursToApprove * 60 * 60 * 1000;
  }

  const issueType = randomItem(ISSUE_TYPES);
  const contactName = randomItem(CONTACT_NAMES);
  const contactEmail = randomItem(CONTACT_EMAILS);

  const descriptionTemplates = [
    `Random test: ${issueType} affecting navigation flow.`,
    `Seeded example for QA: user ${contactName} reports an intermittent issue.`,
    'Generated test report to validate filters, sorting, and pagination.',
    'Synthetic bug report created for statistics and dashboard testing.',
    'Auto-generated report to exercise NEW / APPROVED / RESOLVED states.',
  ];

  const description = randomItem(descriptionTemplates);

  return {
    id: uuidv4(),
    issueType,
    description,
    contactName,
    contactEmail,
    status,
    createdAt,
    approvedAt,
    attachmentUrl: '',
  };
}

/** Same as createRandomReport but with fixed contactEmail (and optional contactName) for "My Reports" seed. */
function createRandomReportForContact(
  contactEmail: string,
  contactName: string = 'Test User',
): Report {
  const now = Date.now();
  const daysAgo = Math.floor(Math.random() * 14);
  const createdAt = now - daysAgo * 86400000;

  const status: Report['status'] = randomItem(['NEW', 'APPROVED', 'RESOLVED']);

  let approvedAt: number | undefined;
  if (status === 'APPROVED' || status === 'RESOLVED') {
    const hoursToApprove = Math.floor(Math.random() * 72);
    approvedAt = createdAt + hoursToApprove * 60 * 60 * 1000;
  }

  const issueType = randomItem(ISSUE_TYPES);

  const descriptionTemplates = [
    `Random test: ${issueType} affecting navigation flow.`,
    `Seeded example for QA: user ${contactName} reports an intermittent issue.`,
    'Generated test report to validate filters, sorting, and pagination.',
    'Synthetic bug report created for statistics and dashboard testing.',
    'Auto-generated report to exercise NEW / APPROVED / RESOLVED states.',
  ];

  const description = randomItem(descriptionTemplates);

  return {
    id: uuidv4(),
    issueType,
    description,
    contactName,
    contactEmail,
    status,
    createdAt,
    approvedAt,
    attachmentUrl: '',
  };
}

const userStatuses: UserStatusEntry[] = [
  { email: 'admin@example.com', status: 'admin' },
  { email: 'blocked@example.com', status: 'blacklisted', reason: 'Account suspended due to policy violation' },
  { email: 'spam@test.com', status: 'blacklisted', reason: 'Multiple spam reports received' }
];

const reportBodySchema = z.object({
  issueType: z.string().min(1, 'issueType is required.'),
  description: z.string().min(1, 'description is required.'),
  contactName: z.string().min(1, 'contactName is required.'),
  contactEmail: z.string().email('A valid contactEmail is required.'),
});

app.get('/api/reports', (_req: Request, res: Response) => {
  res.json(reports);
});

app.post('/api/reports', (req: Request, res: Response) => {
  upload.single('attachment')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'File too large. Maximum size is 5MB.' });
        return;
      }
      res.status(400).json({ error: `Upload error: ${err.message}` });
      return;
    }
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }

    const rawBody = req.body as Record<string, unknown>;
    const parsed = reportBodySchema.safeParse({
      issueType: typeof rawBody.issueType === 'string' ? rawBody.issueType.trim() : '',
      description: typeof rawBody.description === 'string' ? rawBody.description.trim() : '',
      contactName: typeof rawBody.contactName === 'string' ? rawBody.contactName.trim() : '',
      contactEmail: typeof rawBody.contactEmail === 'string' ? rawBody.contactEmail.trim() : '',
    });

    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }

    const { issueType, description, contactName, contactEmail } = parsed.data;
    const attachmentUrl = req.file ? `/uploads/${req.file.filename}` : '';

    const newReport: Report = {
      id: uuidv4(),
      issueType,
      description,
      contactName,
      contactEmail,
      status: 'NEW',
      createdAt: Date.now(),
      attachmentUrl,
    };

    reports.push(newReport);
    res.status(201).json(newReport);
  });
});

app.post('/api/check-status', (req: Request, res: Response) => {
  const { email } = req.body;

  if (!email || typeof email !== 'string' || !email.trim()) {
    res.status(400).json({ error: 'email is required' });
    return;
  }

  const normalised = email.trim().toLowerCase();
  const entry = userStatuses.find(
    (u) => u.email.toLowerCase() === normalised
  );

  if (entry?.status === 'blacklisted') {
    res.status(200).json({ status: 'blacklisted', reason: entry.reason });
    return;
  }

  if (entry?.status === 'admin') {
    res.status(200).json({ status: 'admin' });
    return;
  }

  res.status(200).json({ status: 'allowed' });
});

const seedBodySchema = z.object({
  count: z.number().int().min(1, 'count must be at least 1').max(100, 'count must be at most 100'),
  contactEmail: z.string().email().optional(),
  contactName: z.string().min(1).optional(),
});

app.post('/api/reports/test-seed', (req: Request, res: Response) => {
  const raw = req.body as { count?: unknown; contactEmail?: unknown; contactName?: unknown };
  const parsed = seedBodySchema.safeParse({
    count:
      typeof raw.count === 'string'
        ? Number.parseInt(raw.count, 10)
        : raw.count,
    contactEmail: typeof raw.contactEmail === 'string' ? raw.contactEmail.trim() || undefined : undefined,
    contactName: typeof raw.contactName === 'string' ? raw.contactName.trim() || undefined : undefined,
  });

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    res.status(400).json({ error: issue.message });
    return;
  }

  const { count, contactEmail, contactName } = parsed.data;
  const created: Report[] = [];
  const name = contactName ?? (contactEmail ? 'Test User' : undefined);

  for (let i = 0; i < count; i++) {
    const report = contactEmail
      ? createRandomReportForContact(contactEmail, name ?? 'Test User')
      : createRandomReport();
    reports.push(report);
    created.push(report);
  }

  res.status(201).json(created);
});

app.post('/api/reports/:id/approve', (req: Request, res: Response) => {
  const report = reports.find((r) => r.id === req.params.id);

  if (!report) {
    res.status(404).json({ error: 'Report not found' });
    return;
  }

  if (report.status === 'NEW') {
    report.status = 'APPROVED';
    if (!report.approvedAt) {
      report.approvedAt = Date.now();
    }
  }

  res.json(report);
});

app.post('/api/reports/:id/resolve', (req: Request, res: Response) => {
  const report = reports.find((r) => r.id === req.params.id);

  if (!report) {
    res.status(404).json({ error: 'Report not found' });
    return;
  }

  if (report.status !== 'RESOLVED') {
    report.status = 'RESOLVED';
  }

  res.json(report);
});

app.post('/api/reports/:id/reopen', (req: Request, res: Response) => {
  const report = reports.find((r) => r.id === req.params.id);

  if (!report) {
    res.status(404).json({ error: 'Report not found' });
    return;
  }

  if (report.status === 'APPROVED' || report.status === 'RESOLVED') {
    report.status = 'NEW';
    delete report.approvedAt;
  }

  res.json(report);
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`API available at http://localhost:${PORT}/api`);
    console.log(`Uploads served at http://localhost:${PORT}/uploads`);
  });
}
