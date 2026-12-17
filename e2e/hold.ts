// holds a hold to confirm button down until it fills, like a person pressing and holding it. name is the full accessible name, like "Hold to remove Ben"

import type { Page } from '@playwright/test'

// presses the middle of the button, waits past the fill time, then lets go
export async function holdOn(page: Page, name: string) {
  const button = page.getByRole('button', { name, exact: true })
  await button.scrollIntoViewIfNeeded()
  const box = await button.boundingBox()
  if (!box) throw new Error(`no box for hold button "${name}"`)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  // the kit's default hold is 1.2s, hold well past it so a slow frame can't leave the fill short
  await page.waitForTimeout(2500)
  await page.mouse.up()
}
