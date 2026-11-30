# 0002 · A like is a row, the count is computed

Status: Accepted · 2026-11-30

## Context

Everyone can like a quack (or a reply, which is a quack) once and take the like back. Every quack shown needs its like count and whether the viewer liked it (`cases.md`). Double clicks and two tabs send the same like at the same moment, and deleting a quack has to take its content with it ([ADR 0001](0001-delete-content-keep-row.md)).

## Decision

A `quack_like` table with the primary key `(quackId, userId)`: the row is the like. The count is counted from the rows on every read and stored nowhere. The delete transaction from ADR 0001 also removes the quack's likes, and a like locks the quack row while it checks that the quack isn't deleted, so the two can't slip past each other.

## Options considered

- **A counter on the quack** (`likeCount`): rejected. The cheapest read, but it doesn't know who liked, so "only once" and "take it back" can't be enforced. Going to rows later would be impossible: the missing people can't be reconstructed.
- **Rows and a counter**: rejected for now. Fast reads, but the count is stored twice, every write has to keep both in step, and every like makes a write to the same quack row. At hundreds of users counting is cheap. A counter can be added and backfilled from the rows whenever reads get slow.
- **Rows with their own `id` and `UNIQUE (quackId, userId)`**: rejected. Works the same, but the pair already identifies the like; nothing refers to a like by id.

## Consequences

- One like per person is guaranteed by the database; liking again is an insert that does nothing.
- The primary key starts with `quackId`, so it also serves the count. `userId` has its own index for deleting a user.
- Every read of quacks counts likes. At millions of likes this needs a counter: a new ADR.
- Tombstones keep their row, so a foreign key cascade doesn't remove likes: the delete transaction has to. Anything new attached to a quack must be added there too.
- "Who liked it" needs no change to the model.
