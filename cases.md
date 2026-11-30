# Cases: likes

> "People want to show they like a quack without having to reply. I want a like button and a like count on every quack. Everyone can like a quack only once, and take the like back."

## Decisions

- You may like your own quack.
- A reply is a quack (ADR 0001), so it can be liked too.
- A deleted quack can't be liked or unliked (404) and its likes are gone. It shows no button and no count.
- Liking twice, or unliking what you don't like, is not an error: the result is the state you asked for (200).
- Whose like it is comes from the session only. Signed-out visitors get 401, and the landing-page preview has no like button.
- The count is always shown, 0 included. Liking needs no confirmation.
- The order of the feed, search and the admin stats don't change.

Out of scope: who liked it, notifications, sorting by likes. Open questions: none.

## Rules (unit tests)

| #   | Given                                    | When                         | Then                                                          |
| --- | ---------------------------------------- | ---------------------------- | ------------------------------------------------------------- |
| U1  | a live quack by someone else             | I like it                    | my like (user from the session) is saved, I get the new state |
| U2  | my own quack                             | I like it                    | it is saved like any other                                    |
| U3  | a reply                                  | I like it                    | it is saved like any other                                    |
| U4  | a quack that is missing or deleted       | I like it                    | not found, nothing is saved                                   |
| U5  | a quack I like                           | I take the like back         | my like is removed, I get the new state                       |
| U6  | a quack that is missing or deleted       | I take the like back         | not found, nothing is removed                                 |
| U7  | a quack with likes                       | the API describes it         | it has the count and whether I liked it                       |
| U8  | a deleted quack                          | the API describes it         | count 0, not liked                                            |
| U9  | count 2, not liked by me                 | the like is predicted        | count 3, liked                                                |
| U10 | count 3, liked by me                     | taking it back is predicted  | count 2, not liked                                            |
| U11 | the state I asked for already holds      | the change is predicted      | nothing changes                                               |
| U12 | a quack with count 2, not liked          | I see it                     | an unpressed button "Like" with the count 2                   |
| U13 | a quack I like                           | I see it                     | the same button, pressed                                      |
| U14 | a quack I don't like                     | I click the button           | it is pressed and counts +1 before the server answers         |
| U15 | a quack I don't like                     | I click and the server fails | it goes back and says "Your like wasn’t saved. Try again."    |
| U16 | a deleted quack / the signed-out preview | I see it                     | no like button                                                |
| U17 | a reply in an open thread                | I click its like button      | the reply shows as liked with the new count                   |

## API behaviour (integration tests)

`PUT /api/quacks/:id/like` and `DELETE /api/quacks/:id/like` answer 200 with `{ likeCount, isLikedByMe }`.

| #   | Given                      | When                             | Then                                          |
| --- | -------------------------- | -------------------------------- | --------------------------------------------- |
| I1  | a new quack                | I read the feed                  | likeCount 0, isLikedByMe false                |
| I2  | a new quack                | I like it                        | 200, count 1, liked; the feed says the same   |
| I3  | a quack I like             | I like it again                  | 200, count stays 1                            |
| I4  | a quack I don't like       | I send ten likes at once         | all 200, count 1, one row                     |
| I5  | a quack I like             | I take it back                   | 200, count 0, not liked                       |
| I6  | a quack I don't like       | I take it back                   | 200, count 0                                  |
| I7  | a quack Alice likes        | Bob likes it, then takes it back | count 2, then 1; Alice's like stays           |
| I8  | a quack Alice likes        | Bob reads the feed               | count 1, isLikedByMe false                    |
| I9  | my own quack               | I like it                        | 200, count 1                                  |
| I10 | a reply                    | I like it                        | 200, count 1; the thread says the same        |
| I11 | a signed-out visitor       | likes or unlikes                 | 401, nothing changes                          |
| I12 | no such quack              | I like or unlike it              | 404                                           |
| I13 | a deleted quack            | I like or unlike it              | 404                                           |
| I14 | a liked quack with a reply | its author deletes it            | no like rows; the tombstone says 0, not liked |
| I15 | a liked quack              | I search for it / open Mine      | the count is there too                        |
| I16 | a body naming another user | I like a quack                   | the like is mine                              |

## End-to-end

- **E1** Given a quack by someone else, when I sign in and click "Like", then the button is pressed and shows 1, also after a reload. When I click again, it shows 0, also after a reload.
- **E2** Given I liked a quack, when its author opens the feed, they see 1 and their own button is not pressed.
