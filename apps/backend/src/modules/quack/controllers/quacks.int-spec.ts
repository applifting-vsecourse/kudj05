// Example integration test — real HTTP requests, the real app, a real database.
import { IntApp, startIntApp } from '@/test/int-app';

describe('GET /api/quacks', () => {
  let app: IntApp;

  beforeAll(async () => {
    app = await startIntApp();
  });
  beforeEach(() => app.clean());
  afterAll(() => app.close());

  it('returns 401 to a signed-out visitor', async () => {
    const response = await app.visitor().get('/api/quacks');
    expect(response.status).toBe(401);
  });

  it('returns 200 to a signed-in user', async () => {
    const { agent } = await app.signUp('Alice');

    const response = await agent.get('/api/quacks');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [], nextOffset: null });
  });
});
