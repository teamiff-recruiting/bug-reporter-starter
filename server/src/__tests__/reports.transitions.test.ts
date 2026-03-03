import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../index';

async function createNewReport() {
  const res = await request(app)
    .post('/api/reports')
    .field('issueType', 'Bug')
    .field('description', 'Transition test')
    .field('contactName', 'Tester')
    .field('contactEmail', 'tester@example.com');

  expect(res.status).toBe(201);
  return res.body as { id: string };
}

describe('Report status transitions', () => {
  it('handles approve, resolve, reopen idempotently', async () => {
    const { id } = await createNewReport();

    const approve1 = await request(app).post(`/api/reports/${id}/approve`);
    expect(approve1.status).toBe(200);
    expect(approve1.body.status).toBe('APPROVED');
    expect(typeof approve1.body.approvedAt).toBe('number');
    const firstApprovedAt = approve1.body.approvedAt;

    const approve2 = await request(app).post(`/api/reports/${id}/approve`);
    expect(approve2.status).toBe(200);
    expect(approve2.body.status).toBe('APPROVED');
    expect(approve2.body.approvedAt).toBe(firstApprovedAt);

    const resolve1 = await request(app).post(`/api/reports/${id}/resolve`);
    expect(resolve1.status).toBe(200);
    expect(resolve1.body.status).toBe('RESOLVED');
    expect(resolve1.body.approvedAt).toBe(firstApprovedAt);

    const resolve2 = await request(app).post(`/api/reports/${id}/resolve`);
    expect(resolve2.status).toBe(200);
    expect(resolve2.body.status).toBe('RESOLVED');
    expect(resolve2.body.approvedAt).toBe(firstApprovedAt);

    const reopen = await request(app).post(`/api/reports/${id}/reopen`);
    expect(reopen.status).toBe(200);
    expect(reopen.body.status).toBe('NEW');
    expect(reopen.body.approvedAt).toBeUndefined();
  });

  it('returns 404 when approving a non-existent report', async () => {
    const res = await request(app).post('/api/reports/does-not-exist/approve');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Report not found' });
  });
});

