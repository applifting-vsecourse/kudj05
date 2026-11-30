import { describe, expect, it } from "vitest"

import { applyLike } from "@/features/quack/hooks/useLike"

describe("applyLike", () => {
  it("U9: liking adds one", () => {
    expect(applyLike({ likeCount: 2, isLikedByMe: false }, true)).toEqual({
      likeCount: 3,
      isLikedByMe: true,
    })
  })

  it("U10: taking the like back removes one", () => {
    expect(applyLike({ likeCount: 3, isLikedByMe: true }, false)).toEqual({
      likeCount: 2,
      isLikedByMe: false,
    })
  })

  it.each([true, false])("U11: changes nothing when liked is already %s", (isLikedByMe) => {
    const state = { likeCount: 2, isLikedByMe }
    expect(applyLike(state, isLikedByMe)).toEqual(state)
  })
})
