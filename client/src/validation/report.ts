import { z } from 'zod';

export const ISSUE_TYPES = [
  'Bug',
  'Feature Request',
  'Improvement',
  'Documentation',
  'Other',
] as const;

export const reportSchema = z.object({
  issueType: z.string().min(1, 'Issue type is required.'),
  description: z.string().min(1, 'Description is required.'),
  contactName: z.string().min(1, 'Name is required.'),
  contactEmail: z.string().email('A valid email address is required.'),
});

export type ReportFormData = z.infer<typeof reportSchema>;
export type ReportFormErrors = Partial<Record<keyof ReportFormData | 'attachment', string>>;
