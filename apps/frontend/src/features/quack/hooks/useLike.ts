import type { LikeState } from "@/features/quack/api/quackSchemas"

// What the likes will look like once the server has the change.
export const applyLike: (state: LikeState, isLiked: boolean) => LikeState = () => {
  throw new Error("not implemented")
}
