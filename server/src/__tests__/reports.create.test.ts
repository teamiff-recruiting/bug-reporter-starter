import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../index';

const BASE_FIELDS = {
  issueType: 'Bug',
  description: 'Something is broken',
  contactName: 'Alice Example',
  contactEmail: 'alice@example.com',
};

describe('POST /api/reports (multipart create)', () => {
  it('creates report without attachment', async () => {
    const res = await request(app)
      .post('/api/reports')
      .field('issueType', BASE_FIELDS.issueType)
      .field('description', BASE_FIELDS.description)
      .field('contactName', BASE_FIELDS.contactName)
      .field('contactEmail', BASE_FIELDS.contactEmail);

    expect(res.status).toBe(201);
    const body = res.body;

    expect(typeof body.id).toBe('string');
    expect(body.status).toBe('NEW');
    expect(typeof body.createdAt).toBe('number');
    expect(body.issueType).toBe(BASE_FIELDS.issueType);
    expect(body.contactEmail).toBe(BASE_FIELDS.contactEmail);
    expect(body.attachmentUrl).toBe('');

    const listRes = await request(app).get('/api/reports');
    expect(listRes.status).toBe(200);

    const created = (listRes.body as any[]).find((r) => r.id === body.id);
    expect(created).toBeTruthy();
    expect(created.status).toBe('NEW');
  });

  it('rejects missing required fields', async () => {
    const res = await request(app)
      .post('/api/reports')
      .field('issueType', BASE_FIELDS.issueType)
      .field('description', '') // missing description
      .field('contactName', BASE_FIELDS.contactName)
      .field('contactEmail', BASE_FIELDS.contactEmail);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'description is required.' });
  });

  it('rejects invalid email', async () => {
    const res = await request(app)
      .post('/api/reports')
      .field('issueType', BASE_FIELDS.issueType)
      .field('description', BASE_FIELDS.description)
      .field('contactName', BASE_FIELDS.contactName)
      .field('contactEmail', 'not-an-email');

    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error).toBe('A valid contactEmail is required.');
  });

  it('rejects invalid file type', async () => {
    const res = await request(app)
      .post('/api/reports')
      .field('issueType', BASE_FIELDS.issueType)
      .field('description', BASE_FIELDS.description)
      .field('contactName', BASE_FIELDS.contactName)
      .field('contactEmail', BASE_FIELDS.contactEmail)
      .attach('attachment', Buffer.from('hello'), {
        filename: 'x.txt',
        contentType: 'text/plain',
      });

    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error).toContain('Invalid file type');
  });

  it('rejects file larger than 5MB', async () => {
    const bigBuffer = Buffer.alloc(5 * 1024 * 1024 + 1, 0);

    const res = await request(app)
      .post('/api/reports')
      .field('issueType', BASE_FIELDS.issueType)
      .field('description', BASE_FIELDS.description)
      .field('contactName', BASE_FIELDS.contactName)
      .field('contactEmail', BASE_FIELDS.contactEmail)
      .attach('attachment', bigBuffer, {
        filename: 'large.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error).toContain('File too large');
  });
});

