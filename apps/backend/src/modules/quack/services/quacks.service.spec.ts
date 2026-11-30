// Example unit test — the pattern to copy for your own services.
// The repository is mocked, so the test exercises the service in isolation.
import { Poll, Quack, QuackRef } from '@/modules/quack/domain/quack';
import { QuackRepository } from '@/modules/quack/repositories/quack.repository';
import { Identity } from '@/shared/auth/domain/identity';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { mock } from 'jest-mock-extended';
import { QuacksService } from './quacks.service';

const aQuack = (overrides: Partial<Quack> = {}): Quack => ({
  id: 'q1',
  text: 'quack quack',
  mood: null,
  userId: 'u1',
  createdAt: new Date('2026-01-01T12:00:00Z'),
  updatedAt: new Date('2026-01-01T12:00:00Z'),
  poll: null,
  parentId: null,
  deletedAt: null,
  replyCount: 0,
  likeCount: 0,
  isLikedByMe: false,
  user: { id: 'u1', name: 'Caffeinated Duck', username: 'CaffeinatedDuck' },
  ...overrides,
});

const aRef = (userId: string, overrides: Partial<QuackRef> = {}): QuackRef => ({
  userId,
  parentId: null,
  deletedAt: null,
  ...overrides,
});

describe('QuacksService', () => {
  it('returns quacks as seen by the signed-in user', async () => {
    const quacks = [
      aQuack({
        poll: {
          options: [
            { id: 'o1', text: 'Pizza', voteCount: 2 },
            { id: 'o2', text: 'Sushi', voteCount: 0 },
          ],
          myOptionId: 'o1',
        },
      }),
    ];
    const repository = mock<QuackRepository>();
    repository.getQuacks.mockResolvedValue({ items: quacks, nextOffset: null });

    const service = new QuacksService(repository);
    const user = { id: 'u1' } as Identity;

    await expect(service.getQuacks(user, { search: 'lunch' })).resolves.toEqual(
      { items: quacks, nextOffset: null },
    );
    // "my vote" in each poll is resolved for the viewer from the session
    expect(repository.getQuacks).toHaveBeenCalledWith('u1', {
      search: 'lunch',
    });
  });

  it('creates a quack owned by the signed-in user', async () => {
    const created = aQuack({ id: 'q2', text: 'hello' });
    const repository = mock<QuackRepository>();
    repository.createQuack.mockResolvedValue(created);

    const service = new QuacksService(repository);
    const user = { id: 'u1' } as Identity;

    await expect(service.createQuack(user, { text: 'hello' })).resolves.toEqual(
      created,
    );
    // the author comes from the session, not from the caller's payload
    expect(repository.createQuack).toHaveBeenCalledWith({
      text: 'hello',
      userId: 'u1',
    });
  });

  it('creates a poll with the options in the order they were given', async () => {
    const repository = mock<QuackRepository>();
    repository.createQuack.mockResolvedValue(aQuack());

    const service = new QuacksService(repository);
    const user = { id: 'u1' } as Identity;

    await service.createQuack(user, {
      text: 'Lunch?',
      pollOptions: ['Pizza', 'Sushi'],
    });

    expect(repository.createQuack).toHaveBeenCalledWith({
      text: 'Lunch?',
      userId: 'u1',
      pollOptions: ['Pizza', 'Sushi'],
    });
  });

  it('passes the "mine" filter on with the viewer from the session', async () => {
    const repository = mock<QuackRepository>();
    repository.getQuacks.mockResolvedValue({ items: [], nextOffset: null });

    const service = new QuacksService(repository);

    await service.getQuacks({ id: 'u1' } as Identity, { mine: true });

    expect(repository.getQuacks).toHaveBeenCalledWith('u1', { mine: true });
  });

  describe('deleting', () => {
    const user = { id: 'u1', role: 'user' } as Identity;

    it('deletes a quack its author asks to delete', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(aRef('u1'));

      const service = new QuacksService(repository);

      await service.deleteQuack(user, 'q1');

      expect(repository.deleteQuack).toHaveBeenCalledWith('q1', 'u1');
    });

    it("refuses to delete someone else's quack", async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(aRef('u2'));

      const service = new QuacksService(repository);

      await expect(service.deleteQuack(user, 'q1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(repository.deleteQuack).not.toHaveBeenCalled();
      expect(repository.deleteAnyQuack).not.toHaveBeenCalled();
    });

    it.each(['admin', 'moderator'])(
      "lets an %s delete someone else's quack",
      async (role) => {
        const repository = mock<QuackRepository>();
        repository.getQuackRef.mockResolvedValue(aRef('u2'));

        const service = new QuacksService(repository);

        await service.deleteQuack({ id: 'u9', role } as Identity, 'q1');

        expect(repository.deleteAnyQuack).toHaveBeenCalledWith('q1');
      },
    );

    it('reports a missing quack to an admin too', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(null);

      const service = new QuacksService(repository);

      await expect(
        service.deleteQuack({ id: 'u9', role: 'admin' } as Identity, 'nope'),
      ).rejects.toThrow(NotFoundException);
      expect(repository.deleteAnyQuack).not.toHaveBeenCalled();
    });

    it('reports a quack that was already deleted as missing', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(
        aRef('u1', { deletedAt: new Date() }),
      );

      const service = new QuacksService(repository);

      await expect(service.deleteQuack(user, 'q1')).rejects.toThrow(
        NotFoundException,
      );
      await expect(
        service.deleteQuack({ id: 'u9', role: 'admin' } as Identity, 'q1'),
      ).rejects.toThrow(NotFoundException);
      expect(repository.deleteQuack).not.toHaveBeenCalled();
      expect(repository.deleteAnyQuack).not.toHaveBeenCalled();
    });

    it('reports a quack that does not exist', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(null);

      const service = new QuacksService(repository);

      await expect(service.deleteQuack(user, 'nope')).rejects.toThrow(
        NotFoundException,
      );
      expect(repository.deleteQuack).not.toHaveBeenCalled();
    });
  });

  describe('replying', () => {
    const user = { id: 'u2', role: 'user' } as Identity;

    it('creates a reply owned by the signed-in user under the quack', async () => {
      const reply = aQuack({ id: 'r1', userId: 'u2', parentId: 'q1' });
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(aRef('u1'));
      repository.createQuack.mockResolvedValue(reply);

      const service = new QuacksService(repository);

      await expect(
        service.createReply(user, 'q1', { text: 'me too' }),
      ).resolves.toEqual(reply);
      // the author comes from the session, the parent from the URL
      expect(repository.createQuack).toHaveBeenCalledWith({
        text: 'me too',
        parentId: 'q1',
        userId: 'u2',
      });
    });

    it.each([
      ['does not exist', null],
      ['was deleted', aRef('u1', { deletedAt: new Date() })],
    ])('refuses a reply to a quack that %s', async (_label, ref) => {
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(ref);

      const service = new QuacksService(repository);

      await expect(
        service.createReply(user, 'q1', { text: 'hello?' }),
      ).rejects.toThrow(NotFoundException);
      expect(repository.createQuack).not.toHaveBeenCalled();
    });

    it('refuses a reply to a reply', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(aRef('u1', { parentId: 'q0' }));

      const service = new QuacksService(repository);

      await expect(
        service.createReply(user, 'r1', { text: 'deeper' }),
      ).rejects.toThrow(BadRequestException);
      expect(repository.createQuack).not.toHaveBeenCalled();
    });

    it('lists the replies under a deleted quack too', async () => {
      const replies = [aQuack({ id: 'r1', parentId: 'q1' })];
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(
        aRef('u1', { deletedAt: new Date() }),
      );
      repository.getReplies.mockResolvedValue(replies);

      const service = new QuacksService(repository);

      await expect(service.getReplies(user, 'q1')).resolves.toEqual(replies);
      expect(repository.getReplies).toHaveBeenCalledWith('q1', 'u2');
    });

    it('reports replies to a quack that does not exist', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(null);

      const service = new QuacksService(repository);

      await expect(service.getReplies(user, 'nope')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('liking', () => {
    const me = { id: 'u1', role: 'user' } as Identity;

    // "Someone else's, my own, a reply": the service must not tell them apart.
    it.each([
      ["U1: someone else's quack", aRef('u2')],
      ['U2: my own quack', aRef('u1')],
      ['U3: a reply', aRef('u2', { parentId: 'q0' })],
    ])('%s: saves my like and returns the new state', async (_label, ref) => {
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(ref);
      repository.saveLike.mockResolvedValue(true);
      repository.getLikeState.mockResolvedValue({
        likeCount: 3,
        isLikedByMe: true,
      });

      const result = new QuacksService(repository).like(me, 'q1');

      await expect(result).resolves.toEqual({
        likeCount: 3,
        isLikedByMe: true,
      });
      expect(repository.saveLike).toHaveBeenCalledWith('q1', 'u1');
      expect(repository.getLikeState).toHaveBeenCalledWith('q1', 'u1');
    });

    it('U4: reports a missing or deleted quack', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(null);
      repository.saveLike.mockResolvedValue(false);

      const service = new QuacksService(repository);

      await expect(
        (async (): Promise<unknown> => service.like(me, 'q1'))(),
      ).rejects.toThrow(NotFoundException);
    });

    it('U5: removes my like and returns the new state', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(aRef('u2'));
      repository.deleteLike.mockResolvedValue(true);
      repository.getLikeState.mockResolvedValue({
        likeCount: 2,
        isLikedByMe: false,
      });

      const result = new QuacksService(repository).unlike(me, 'q1');

      await expect(result).resolves.toEqual({
        likeCount: 2,
        isLikedByMe: false,
      });
      expect(repository.deleteLike).toHaveBeenCalledWith('q1', 'u1');
      expect(repository.getLikeState).toHaveBeenCalledWith('q1', 'u1');
    });

    it('U6: reports a missing or deleted quack when taking a like back', async () => {
      const repository = mock<QuackRepository>();
      repository.getQuackRef.mockResolvedValue(null);
      repository.deleteLike.mockResolvedValue(false);

      const service = new QuacksService(repository);

      await expect(
        (async (): Promise<unknown> => service.unlike(me, 'q1'))(),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('voting', () => {
    const user = { id: 'u1' } as Identity;
    const aPoll = (overrides: Partial<Poll> = {}): Poll => ({
      options: [
        { id: 'o1', text: 'Pizza', voteCount: 0 },
        { id: 'o2', text: 'Sushi', voteCount: 0 },
      ],
      myOptionId: null,
      ...overrides,
    });

    it('saves the vote for the signed-in user and returns the fresh counts', async () => {
      const afterVote = aPoll({
        options: [
          { id: 'o1', text: 'Pizza', voteCount: 0 },
          { id: 'o2', text: 'Sushi', voteCount: 1 },
        ],
        myOptionId: 'o2',
      });
      const repository = mock<QuackRepository>();
      repository.getPoll
        .mockResolvedValueOnce(aPoll())
        .mockResolvedValueOnce(afterVote);

      const service = new QuacksService(repository);

      await expect(service.vote(user, 'q1', 'o2')).resolves.toEqual(afterVote);
      expect(repository.saveVote).toHaveBeenCalledWith({
        quackId: 'q1',
        userId: 'u1',
        optionId: 'o2',
      });
    });

    it('rejects an option that belongs to another poll', async () => {
      const repository = mock<QuackRepository>();
      repository.getPoll.mockResolvedValue(aPoll());

      const service = new QuacksService(repository);

      await expect(service.vote(user, 'q1', 'other')).rejects.toThrow(
        BadRequestException,
      );
      expect(repository.saveVote).not.toHaveBeenCalled();
    });

    it('rejects a vote on a quack without a poll', async () => {
      const repository = mock<QuackRepository>();
      repository.getPoll.mockResolvedValue(null);

      const service = new QuacksService(repository);

      await expect(service.vote(user, 'q1', 'o1')).rejects.toThrow(
        NotFoundException,
      );
      expect(repository.saveVote).not.toHaveBeenCalled();
    });

    it('takes the vote of the signed-in user back', async () => {
      const repository = mock<QuackRepository>();
      repository.getPoll
        .mockResolvedValueOnce(aPoll({ myOptionId: 'o1' }))
        .mockResolvedValueOnce(aPoll());

      const service = new QuacksService(repository);

      await expect(service.removeVote(user, 'q1')).resolves.toEqual(aPoll());
      expect(repository.deleteVote).toHaveBeenCalledWith('q1', 'u1');
    });

    it('rejects taking a vote back on a quack without a poll', async () => {
      const repository = mock<QuackRepository>();
      repository.getPoll.mockResolvedValue(null);

      const service = new QuacksService(repository);

      await expect(service.removeVote(user, 'q1')).rejects.toThrow(
        NotFoundException,
      );
      expect(repository.deleteVote).not.toHaveBeenCalled();
    });
  });
});
