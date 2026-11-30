import { Heart } from "lucide-react"

import { Toggle } from "@/components/ui/toggle"
import { cn } from "@/lib/utils"

import type { LikeState } from "@/features/quack/api/quackSchemas"
import { useLike } from "@/features/quack/hooks/useLike"

type QuackLikeProps = {
  quackId: string
  likes: LikeState
}

// Sits in a wrapping row of actions; the error takes a line of its own under it.
export function QuackLike({ quackId, likes }: QuackLikeProps) {
  const like = useLike(quackId, likes)

  return (
    <>
      <Toggle
        size="sm"
        pressed={likes.isLikedByMe}
        onPressedChange={like.setLiked}
        aria-busy={like.isPending}
        className="px-3 text-muted-foreground"
      >
        {/* Filled when pressed, so the state doesn't rest on colour alone. */}
        <Heart
          aria-hidden
          className={cn(likes.isLikedByMe && "fill-current")}
        />
        Like <span className="tabular-nums">{likes.likeCount}</span>
      </Toggle>
      {/* Cleared by the next attempt: a new like resets the mutation. */}
      {like.isError ? (
        <p
          role="alert"
          className="order-last basis-full pl-3 text-sm text-destructive"
        >
          Your like wasn’t saved. Try again.
        </p>
      ) : null}
    </>
  )
}
