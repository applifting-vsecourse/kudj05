// The like button where people meet it: in the feed and in a thread (cases U12–U17).
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { api } from "@/lib/api-client"

import type { Quack } from "@/features/quack/api/quackSchemas"
import { QuackFeed } from "@/features/quack/components/QuackFeed"
import { QuackItem } from "@/features/quack/components/QuackItem"

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

type LiveQuack = Extract<Quack, { isDeleted: false }>

const quack = (overrides: Partial<LiveQuack> = {}): LiveQuack => ({
  id: "q1",
  text: "Crumbs at the pond",
  mood: null,
  poll: null,
  userId: "u1",
  createdAt: new Date("2026-01-01T12:00:00Z"),
  user: { id: "u1", name: "Caffeinated Duck", username: "CaffeinatedDuck" },
  isDeleted: false,
  parentId: null,
  replyCount: 0,
  likeCount: 2,
  isLikedByMe: false,
  ...overrides,
})

const tombstone: Quack = {
  ...quack({ replyCount: 1, likeCount: 0 }),
  isDeleted: true,
  text: "",
  userId: null,
  user: null,
}

const answer = (body: unknown) => ({ json: () => Promise.resolve(body) }) as never
const neverAnswers = { json: () => new Promise(() => undefined) } as never

// Stands in for the backend, for the feed and for the thread under q1.
const serve = (feed: Quack[], replies: Quack[] = []) => {
  vi.mocked(api.get).mockImplementation(((url: string) =>
    answer(url === "quacks" ? { items: feed, nextOffset: null } : replies)) as typeof api.get)
}

const renderFeed = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <QuackFeed currentUserId="u9" />
    </QueryClientProvider>,
  )

const LIKE = { name: /^Like/ }

describe("like button", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset()
    vi.mocked(api.put).mockReset()
    vi.mocked(api.delete).mockReset()
  })

  it("U12: shows the count and that I don't like it", async () => {
    serve([quack()])
    renderFeed()
    await screen.findByText("Crumbs at the pond")

    const button = screen.getByRole("button", LIKE)
    expect(button).toHaveAttribute("aria-pressed", "false")
    expect(button).toHaveTextContent("2")
  })

  it("U13: shows that I like it", async () => {
    serve([quack({ isLikedByMe: true })])
    renderFeed()
    await screen.findByText("Crumbs at the pond")

    expect(screen.getByRole("button", LIKE)).toHaveAttribute("aria-pressed", "true")
  })

  it("U14: likes before the server answers", async () => {
    serve([quack()])
    vi.mocked(api.put).mockReturnValue(neverAnswers)
    renderFeed()
    await screen.findByText("Crumbs at the pond")

    await userEvent.click(screen.getByRole("button", LIKE))

    expect(api.put).toHaveBeenCalledWith("quacks/q1/like")
    await waitFor(() => expect(screen.getByRole("button", LIKE)).toHaveTextContent("3"))
    expect(screen.getByRole("button", LIKE)).toHaveAttribute("aria-pressed", "true")
  })

  it("U14: takes the like back before the server answers", async () => {
    serve([quack({ isLikedByMe: true })])
    vi.mocked(api.delete).mockReturnValue(neverAnswers)
    renderFeed()
    await screen.findByText("Crumbs at the pond")

    await userEvent.click(screen.getByRole("button", LIKE))

    expect(api.delete).toHaveBeenCalledWith("quacks/q1/like")
    await waitFor(() => expect(screen.getByRole("button", LIKE)).toHaveTextContent("1"))
    expect(screen.getByRole("button", LIKE)).toHaveAttribute("aria-pressed", "false")
  })

  it("U15: goes back and says so when the server fails", async () => {
    serve([quack()])
    vi.mocked(api.put).mockReturnValue({ json: () => Promise.reject(new Error("boom")) } as never)
    renderFeed()
    await screen.findByText("Crumbs at the pond")

    await userEvent.click(screen.getByRole("button", LIKE))

    expect(await screen.findByText("Your like wasn’t saved. Try again.")).toBeInTheDocument()
    expect(screen.getByRole("button", LIKE)).toHaveTextContent("2")
    expect(screen.getByRole("button", LIKE)).toHaveAttribute("aria-pressed", "false")
  })

  it("U16: a deleted quack has none, a live one next to it does", async () => {
    serve([tombstone, quack({ id: "q2" })])
    renderFeed()
    await screen.findByText("This quack was deleted.")

    expect(screen.getAllByRole("button", LIKE)).toHaveLength(1)
  })

  it("U16: the signed-out preview has none, a signed-in view does", () => {
    const { rerender } = render(
      <QueryClientProvider client={new QueryClient()}>
        <QuackItem quack={quack()} />
      </QueryClientProvider>,
    )
    expect(screen.getByRole("button", LIKE)).toBeInTheDocument()

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <QuackItem
          quack={quack()}
          hasReplies={false}
        />
      </QueryClientProvider>,
    )
    expect(screen.queryByRole("button", LIKE)).not.toBeInTheDocument()
  })

  it("U17: likes a reply in an open thread", async () => {
    const reply = quack({ id: "r1", text: "count me in", parentId: "q1", likeCount: 0 })
    serve([quack({ replyCount: 1 })], [reply])
    vi.mocked(api.put).mockReturnValue(neverAnswers)
    renderFeed()
    await userEvent.click(await screen.findByRole("button", { name: "1 reply" }))
    await screen.findByText("count me in")

    const replyItem = screen.getAllByRole("article").at(-1)!
    await userEvent.click(within(replyItem).getByRole("button", LIKE))

    expect(api.put).toHaveBeenCalledWith("quacks/r1/like")
    await waitFor(() => expect(within(replyItem).getByRole("button", LIKE)).toHaveTextContent("1"))
    expect(within(replyItem).getByRole("button", LIKE)).toHaveAttribute("aria-pressed", "true")
  })
})
