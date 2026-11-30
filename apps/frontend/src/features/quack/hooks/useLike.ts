import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query"

import { likeQuack } from "@/features/quack/api/likeQuack"
import { quackKeys } from "@/features/quack/api/quackKeys"
import type { LikeState, Quack, QuackPage } from "@/features/quack/api/quackSchemas"

const ALL_LIKES_KEY = ["quack-like"] as const

// What the likes will look like once the server has the change.
export function applyLike(state: LikeState, isLiked: boolean): LikeState {
  if (state.isLikedByMe === isLiked) return state
  return { likeCount: state.likeCount + (isLiked ? 1 : -1), isLikedByMe: isLiked }
}

type LikeUpdate = (state: LikeState) => LikeState

// A quack deleted in the meantime has no likes to update.
const updateLikes = (quacks: Quack[], quackId: string, update: LikeUpdate): Quack[] =>
  quacks.map((quack) => {
    if (quack.id !== quackId || quack.isDeleted) return quack
    const { likeCount, isLikedByMe } = update(quack)
    return { ...quack, likeCount, isLikedByMe }
  })

// The like shows at once (optimistically) in every cached list and thread holding the quack,
// and is put back if the server refuses it.
export function useLike(quackId: string, { likeCount, isLikedByMe }: LikeState) {
  const queryClient = useQueryClient()
  const lists = { queryKey: quackKeys.all() }
  const threads = { queryKey: quackKeys.allReplies() }
  const mutationKey = [...ALL_LIKES_KEY, quackId]

  const updateCaches = (update: LikeUpdate) => {
    queryClient.setQueriesData<InfiniteData<QuackPage>>(
      lists,
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: updateLikes(page.items, quackId, update),
          })),
        },
    )
    queryClient.setQueriesData<Quack[]>(
      threads,
      (replies) => replies && updateLikes(replies, quackId, update),
    )
  }

  const mutation = useMutation({
    mutationKey,
    mutationFn: ({ isLiked }: { isLiked: boolean }) => likeQuack({ quackId, isLiked }),
    onMutate: async ({ isLiked }) => {
      const previous: LikeState = { likeCount, isLikedByMe }
      // A refetch landing after this would overwrite the optimistic like with older counts.
      await Promise.all([queryClient.cancelQueries(lists), queryClient.cancelQueries(threads)])
      updateCaches((state) => applyLike(state, isLiked))
      return { previous }
    },
    // Only this quack goes back, so likes of other quacks made meanwhile stay.
    onError: (_error, _variables, context) => {
      if (context) updateCaches(() => context.previous)
    },
    // The server's answer includes other people's likes, so it replaces the guess.
    onSuccess: (state) => updateCaches(() => state),
    onSettled: () => {
      // While another like is on its way, a refetch could bring back the state before it;
      // the last one to settle refetches for all. Not awaited, so the button is free again.
      if (queryClient.isMutating({ mutationKey: ALL_LIKES_KEY }) > 1) return
      void queryClient.invalidateQueries(lists)
      void queryClient.invalidateQueries(threads)
    },
  })

  const setLiked = (isLiked: boolean) => {
    // One like at a time, so requests can't overtake each other. Asked of the client rather than
    // of this hook: the same quack may have been clicked in a list or tab that is gone by now.
    if (queryClient.isMutating({ mutationKey }) > 0) return
    mutation.mutate({ isLiked })
  }

  return { setLiked, isPending: mutation.isPending, isError: mutation.isError }
}
