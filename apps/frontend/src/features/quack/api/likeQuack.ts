import { api } from "@/lib/api-client"

import { likeStateSchema, type LikeState } from "@/features/quack/api/quackSchemas"

// Either way the server answers with the likes as they are now.
export async function likeQuack(input: { quackId: string; isLiked: boolean }): Promise<LikeState> {
  const path = `quacks/${encodeURIComponent(input.quackId)}/like`
  const json = input.isLiked ? await api.put(path).json() : await api.delete(path).json()
  return likeStateSchema.parse(json)
}
