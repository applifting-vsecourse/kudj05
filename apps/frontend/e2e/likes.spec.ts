import { expect, test } from "@playwright/test"

import { postQuack, signIn } from "./helpers"

const AUTHOR = { email: "caffeinatedduck@example.com", password: "password1" }
const FAN = { email: "deepduckthoughts@example.com", password: "password2" }

// E1 and E2 from cases.md
test("a like counts for everyone, survives a reload and can be taken back", async ({ browser }) => {
  const text = `Like me ${Date.now()}`
  const author = await browser.newPage()
  await signIn(author, AUTHOR.email, AUTHOR.password)
  await postQuack(author, text)

  const fan = await browser.newPage()
  await signIn(fan, FAN.email, FAN.password)
  const like = fan
    .getByRole("article")
    .filter({ hasText: text })
    .getByRole("button", { name: /^Like/ })
  await expect(like).toHaveText(/0/)

  // The screen changes before the server has the like, so a reload has to wait for the answer.
  const saved = () => fan.waitForResponse((response) => response.url().endsWith("/like"))

  const liked = saved()
  await like.click()
  await expect(like).toHaveAttribute("aria-pressed", "true")
  await expect(like).toHaveText(/1/)
  expect((await liked).status()).toBe(200)
  await fan.reload()
  await expect(like).toHaveAttribute("aria-pressed", "true")
  await expect(like).toHaveText(/1/)

  // E2: the author sees the like, but it isn't theirs
  await author.reload()
  const authorsView = author
    .getByRole("article")
    .filter({ hasText: text })
    .getByRole("button", { name: /^Like/ })
  await expect(authorsView).toHaveText(/1/)
  await expect(authorsView).toHaveAttribute("aria-pressed", "false")

  const unliked = saved()
  await like.click()
  await expect(like).toHaveAttribute("aria-pressed", "false")
  await expect(like).toHaveText(/0/)
  expect((await unliked).status()).toBe(200)
  await fan.reload()
  await expect(like).toHaveAttribute("aria-pressed", "false")
  await expect(like).toHaveText(/0/)
})
