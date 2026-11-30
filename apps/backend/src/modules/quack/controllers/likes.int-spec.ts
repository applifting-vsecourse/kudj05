// The API cases I1–I16 from cases.md.
import { IntApp, SignedInUser, startIntApp } from '@/test/int-app';

type LikeState = { likeCount: number; isLikedByMe: boolean };
type QuackBody = LikeState & { id: string };

describe('likes', () => {
  let app: IntApp;
  let alice: SignedInUser;
  let bob: SignedInUser;
  let quackId: string;

  const post = async (by: SignedInUser, text: string): Promise<string> => {
    const response = await by.agent.post('/api/quacks').send({ text });
    expect(response.status).toBe(201);
    return response.body.id as string;
  };
  const postReply = async (by: SignedInUser): Promise<string> => {
    const response = await by.agent
      .post(`/api/quacks/${quackId}/replies`)
      .send({ text: 'a reply' });
    expect(response.status).toBe(201);
    return response.body.id as string;
  };
  const like = async (by: SignedInUser, id = quackId): Promise<LikeState> => {
    const response = await by.agent.put(`/api/quacks/${id}/like`);
    expect(response.status).toBe(200);
    return response.body as LikeState;
  };
  const unlike = async (by: SignedInUser, id = quackId): Promise<LikeState> => {
    const response = await by.agent.delete(`/api/quacks/${id}/like`);
    expect(response.status).toBe(200);
    return response.body as LikeState;
  };
  const list = async (
    by: SignedInUser,
    path = '/api/quacks',
  ): Promise<QuackBody[]> => {
    const response = await by.agent.get(path);
    expect(response.status).toBe(200);
    return (response.body.items ?? response.body) as QuackBody[];
  };
  const inFeed = async (by: SignedInUser): Promise<LikeState> => {
    const quack = (await list(by)).find(({ id }) => id === quackId);
    return {
      likeCount: quack!.likeCount,
      isLikedByMe: quack!.isLikedByMe,
    };
  };

  beforeAll(async () => {
    app = await startIntApp();
  });
  beforeEach(async () => {
    await app.clean();
    alice = await app.signUp('Alice');
    bob = await app.signUp('Bob');
    quackId = await post(alice, 'Like me');
  });
  afterAll(() => app.close());

  it('I1: a new quack has no likes', async () => {
    expect(await inFeed(bob)).toEqual({ likeCount: 0, isLikedByMe: false });
  });

  it('I2: liking counts, in the answer and in the feed', async () => {
    const liked = { likeCount: 1, isLikedByMe: true };
    expect(await like(bob)).toEqual(liked);
    expect(await inFeed(bob)).toEqual(liked);
  });

  it('I3: liking twice counts once', async () => {
    await like(bob);
    expect(await like(bob)).toEqual({ likeCount: 1, isLikedByMe: true });
  });

  it('I4: ten likes at once count once', async () => {
    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        bob.agent.put(`/api/quacks/${quackId}/like`),
      ),
    );

    expect(responses.map(({ status }) => status)).toEqual(Array(10).fill(200));
    expect(await app.prisma.quackLike.count()).toBe(1);
    expect(await inFeed(bob)).toEqual({ likeCount: 1, isLikedByMe: true });
  });

  it('I5: a like can be taken back', async () => {
    await like(bob);
    const unliked = { likeCount: 0, isLikedByMe: false };
    expect(await unlike(bob)).toEqual(unliked);
    expect(await inFeed(bob)).toEqual(unliked);
  });

  it('I6: taking back a like that is not there changes nothing', async () => {
    expect(await unlike(bob)).toEqual({ likeCount: 0, isLikedByMe: false });
  });

  it("I7: one person's like does not touch another's", async () => {
    await like(alice);
    expect(await like(bob)).toEqual({ likeCount: 2, isLikedByMe: true });
    expect(await unlike(bob)).toEqual({ likeCount: 1, isLikedByMe: false });
    expect(await inFeed(alice)).toEqual({ likeCount: 1, isLikedByMe: true });
  });

  it("I8: someone else's like is counted but is not mine", async () => {
    await like(alice);
    expect(await inFeed(bob)).toEqual({ likeCount: 1, isLikedByMe: false });
  });

  it('I9: I may like my own quack', async () => {
    expect(await like(alice)).toEqual({ likeCount: 1, isLikedByMe: true });
  });

  it('I10: a reply can be liked', async () => {
    const replyId = await postReply(bob);
    expect(await like(alice, replyId)).toEqual({
      likeCount: 1,
      isLikedByMe: true,
    });
    const [reply] = await list(alice, `/api/quacks/${quackId}/replies`);
    expect(reply).toMatchObject({ likeCount: 1, isLikedByMe: true });
    // the like belongs to the reply, not to the quack above it
    expect(await inFeed(alice)).toEqual({ likeCount: 0, isLikedByMe: false });
  });

  it('I11: a signed-out visitor can neither like nor unlike', async () => {
    await like(bob);
    const path = `/api/quacks/${quackId}/like`;
    expect((await app.visitor().put(path)).status).toBe(401);
    expect((await app.visitor().delete(path)).status).toBe(401);
    expect(await inFeed(bob)).toEqual({ likeCount: 1, isLikedByMe: true });
  });

  it('I12: liking or unliking a quack that does not exist is 404', async () => {
    const path = '/api/quacks/nope/like';
    expect((await bob.agent.put(path)).status).toBe(404);
    expect((await bob.agent.delete(path)).status).toBe(404);
  });

  it('I13: liking or unliking a deleted quack is 404', async () => {
    await postReply(bob);
    await alice.agent.delete(`/api/quacks/${quackId}`);
    const path = `/api/quacks/${quackId}/like`;
    expect((await bob.agent.put(path)).status).toBe(404);
    expect((await bob.agent.delete(path)).status).toBe(404);
    expect(await app.prisma.quackLike.count()).toBe(0);
  });

  it('I14: deleting a quack deletes its likes', async () => {
    await like(bob);
    await postReply(bob);
    await alice.agent.delete(`/api/quacks/${quackId}`);

    expect(await app.prisma.quackLike.count()).toBe(0);
    expect(await inFeed(bob)).toEqual({ likeCount: 0, isLikedByMe: false });
  });

  it.each(['search=like', 'mine=true'])(
    'I15: the count is there with ?%s',
    async (query) => {
      await like(alice);
      const [quack] = await list(alice, `/api/quacks?${query}`);
      expect(quack).toMatchObject({ likeCount: 1, isLikedByMe: true });
    },
  );

  it('I16: whose like it is comes from the session, not from the body', async () => {
    const response = await bob.agent
      .put(`/api/quacks/${quackId}/like`)
      .send({ userId: alice.id });

    expect(response.status).toBe(200);
    expect((await inFeed(alice)).isLikedByMe).toBe(false);
    expect((await inFeed(bob)).isLikedByMe).toBe(true);
  });
});
