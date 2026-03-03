import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../index';

describe('POST /api/check-status', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app).post('/api/check-status').send({});

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'email is required' });
  });

  it('returns blacklisted status for blocked@example.com', async () => {
    const res = await request(app)
      .post('/api/check-status')
      .send({ email: 'blocked@example.com' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('blacklisted');
    expect(res.body.reason).toContain('policy');
  });

  it('returns admin status for admin@example.com', async () => {
    const res = await request(app)
      .post('/api/check-status')
      .send({ email: 'admin@example.com' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'admin' });
  });

  it('returns allowed status for other emails', async () => {
    const res = await request(app)
      .post('/api/check-status')
      .send({ email: 'random@example.com' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'allowed' });
  });
});

