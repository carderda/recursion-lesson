import { expect, test, type Page, type TestInfo } from '@playwright/test'

const CODE = 'if n in cache: return cache[n]\nanswer = fib(n-1) + fib(n-2)\ncache[n] = answer\nreturn answer'
const btn = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' })

async function shot(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready)
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(wide, `${name} scrolls sideways`).toBeLessThanOrEqual(0)
  await page.screenshot({ path: `screenshots/${info.project.name}-${name}.png`, fullPage: true })
}
async function press(page: Page, info: TestInfo, name: string | RegExp) {
  const b = btn(page, name)
  await (info.project.name === 'phone' ? b.tap() : b.click())
}
const mockClaude = (page: Page, on = true) =>
  page.route('**/api/feedback', (r) => (on ? r.fulfill({ json: { message: 'You’ve got all three parts: the repeated work, the saved answers, and the fewer calls that follow.', by: 'claude' } }) : r.abort()))

const RULE = 'if i already did n, hand that back\notherwise add the two before it\nput it in the cache\ngive it back'
/** Stands in for Claude: these lines only. The real one is tried by scripts/try-rules.mjs. */
const LABELS: Record<string, string[]> = {
  'if i already did n, hand that back': ['return'],
  'otherwise add the two before it': ['work'],
  'put it in the cache': ['save'],
  'give it back': ['return'],
  'do the cache thing': ['unclear'],
}
const mockRule = (page: Page, on = true) =>
  page.route('**/api/rule', (r) => {
    if (!on) return r.abort()
    const lines = (r.request().postDataJSON() as { text: string }).text.split('\n')
    return r.fulfill({ json: { lines: lines.map((text, i) => ({ line: i + 1, text, steps: LABELS[text]!.map((d) => ({ when: text.startsWith('if') ? 'saved' : 'always', do: d })) })) } })
  })
async function toBlocks(page: Page, info: TestInfo) {
  await page.getByRole('textbox').fill('anything')
  await press(page, info, 'Run my rule')
  await expect(page.getByText('Claude can’t read it right now.')).toBeVisible()
  await press(page, info, 'Use blocks instead')
}

async function step1(page: Page, info: TestInfo) {
  await shot(page, info, '1a-predict')
  await press(page, info, '5')
  await expect(page.getByText('That’s the number passed in.')).toBeVisible()
  await press(page, info, '15')
  await expect(page.getByTestId('count')).toHaveText('1')
  await press(page, info, 'Open fib(5)')
  await expect(page.locator('[data-path]')).toHaveCount(3)
  await shot(page, info, '1b-opening')
  for (let n = 3; n < 15; n += 2) {
    await page.getByRole('button', { name: /^Open fib/ }).first().click()
    await expect(page.getByTestId('count')).toHaveText(String(n + 2))
  }
  await expect(page.getByRole('button', { name: /^Open fib/ })).toHaveCount(0)
  await expect(page.locator('[data-path]')).toHaveCount(15)
  await expect(page.getByTestId('count')).toHaveText('15')
  await shot(page, info, '1c-counted')
  await press(page, info, 'Watch them run')
}
async function step2(page: Page, info: TestInfo, skip: boolean) {
  await shot(page, info, '2a-walk')
  if (skip) await press(page, info, 'Skip to fib(3)')
  else for (let i = 0; i < 10; i++) await press(page, info, 'Next call')
  await expect(page.locator('[data-current]')).toHaveAttribute('data-path', 'R')
  await press(page, info, 'No, it’s new')
  await expect(page.getByText('Easy to miss')).toBeVisible()
  await shot(page, info, '2b-nudge')
  await press(page, info, 'Yes, seen it')
  await expect(page.locator('[data-repeated]')).toHaveCount(2)
  await expect(page.locator('[data-path="LL"]')).toContainText('call 3')
  await expect(page.locator('[data-path="R"]')).toContainText('call 11')
  await shot(page, info, '2c-seen')
  await press(page, info, 'Build the cache rule')
}
const PLAIN = ['If fib(n) is in the cache, return it', 'Work out fib(n-1) + fib(n-2)', 'Save the answer in the cache', 'Return the answer']
async function place(page: Page, info: TestInfo, names: string[]) {
  for (const [i, name] of names.entries()) {
    await press(page, info, name)
    const slot = page.locator(`[data-slot="${i}"] button`)
    await (info.project.name === 'phone' ? slot.tap() : slot.click())
  }
}
async function step5to7(page: Page, info: TestInfo, claude: boolean) {
  await shot(page, info, '5a-ready')
  await press(page, info, 'Play both runs')
  await expect(page.getByText('15 calls without a cache, 9 with it.')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('Space peaked at 5 both times.')).toBeVisible()
  await shot(page, info, '5c-end')
  await page.getByRole('slider').fill('9')
  await expect(page.locator('[data-tone="ink"]')).toHaveCount(9)
  await shot(page, info, '5b-middle')
  await press(page, info, 'Try fib(6)')
  await press(page, info, 'Lower')
  await expect(page.getByText('not memory')).toBeVisible()
  await shot(page, info, '6a-predict')
  await press(page, info, 'The same')
  await expect(page.getByText('The same: space peaks at 6 both times.')).toBeVisible()
  await expect(page.getByText('6 open + 0 saved')).toBeVisible()
  await shot(page, info, '6b-peak')
  await page.getByRole('slider').fill('11')
  await expect(page.getByText('2 open + 4 saved')).toBeVisible()
  await press(page, info, 'Last step')
  await page.getByRole('textbox').fill('fib does the same work again and again. The cache stores answers so there are fewer calls.')
  await press(page, info, 'Check my answer')
  await expect(page.getByText('all three parts')).toBeVisible()
  await expect(page.getByText(claude ? 'Claude read your sentence.' : 'Checked by looking for key words.')).toBeVisible()
  await shot(page, info, claude ? '7a-claude' : '7a-fallback')
  await press(page, info, 'Finish')
  await expect(page.getByText('memoization')).toHaveCount(1)
  await shot(page, info, '7b-end')
}

test('[RL-M5-04] [RL-M5-02] [RL-M1-01] [RL-M1-03] [RL-M3-05] own-words path, start to finish', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await mockClaude(page)
  await mockRule(page)
  await page.goto('/')
  await step1(page, info)
  await step2(page, info, false)
  // [RL-M3-05] the rule runs as written: a missing step stays missing
  await shot(page, info, '3-rule-empty')
  const rule = page.getByRole('textbox')
  const lines = RULE.split('\n')
  await rule.fill(['do the cache thing', ...lines.slice(1)].join('\n'))
  await press(page, info, 'Run my rule')
  await expect(page.getByText('“do the cache thing” isn’t clear yet.')).toBeVisible()
  await shot(page, info, '3-rule-unclear')
  await rule.fill([lines[0], lines[1], lines[3]].join('\n'))
  await press(page, info, 'Run my rule')
  await expect(page.getByText('a new answer never gets put there. fib(5) still takes 15 calls.')).toBeVisible()
  await shot(page, info, '3-rule-wrong')
  await rule.fill(RULE)
  await btn(page, 'Run my rule').dblclick()
  await expect(page.getByText('Your rule works: fib(5) takes 9 calls instead of 15.')).toBeVisible()
  await page.waitForTimeout(600)
  await shot(page, info, '3-rule-works')
  await press(page, info, 'Write it in Python')
  await expect(page.getByLabel('Your rule')).toContainText('otherwise add the two before it')
  // [RL-M3-04] code with no cache can't pass
  const box = page.getByRole('textbox')
  await shot(page, info, '4a-empty')
  await box.fill('return fib(n-1) + fib(n-2)')
  await press(page, info, 'Run')
  await expect(page.getByText('as many as with no cache')).toBeVisible({ timeout: 40_000 })
  await expect(btn(page, 'Replay your run')).toHaveCount(0)
  await box.fill(CODE.replace('answer = fib(n-1) + fib(n-2)', 'answer = fib(n-1) + fib(n-2'))
  await press(page, info, 'Run')
  await expect(page.getByText('Line 2: Python can’t read this line.')).toBeVisible()
  await shot(page, info, '4b-error')
  await box.fill(CODE)
  await press(page, info, 'Run')
  await expect(page.getByText('It works: fib(5) is 5, in 9 calls.')).toBeVisible()
  await shot(page, info, '4c-pass')
  await press(page, info, 'Replay your run')
  await step5to7(page, info, true)
  expect(errors).toEqual([])
})

test('[RL-M5-04] [RL-M5-02] [RL-M3-04] Python-blocks path, with the feedback function down', async ({ page }, info) => {
  await mockClaude(page, false)
  await mockRule(page, false)
  await page.goto('/')
  await step1(page, info)
  await step2(page, info, true)
  await toBlocks(page, info)
  await press(page, info, 'Python')
  await place(page, info, CODE.split('\n'))
  await press(page, info, 'Check the order')
  await press(page, info, 'Run it')
  await expect(page.getByText('It works: fib(5) is 5, in 9 calls.')).toBeVisible({ timeout: 40_000 })
  await shot(page, info, '4d-blocks-run')
  await press(page, info, 'Replay your run')
  await step5to7(page, info, false)
})

test('[RL-M3-01] [RL-M3-02] the backup blocks, in plain English', async ({ page }, info) => {
  await mockRule(page, false)
  await page.goto('/#step=3')
  await toBlocks(page, info)
  // [RL-M3-02] flipping the view keeps the order
  await shot(page, info, '3a-blocks')
  await place(page, info, [PLAIN[1]!, PLAIN[0]!, PLAIN[2]!, PLAIN[3]!])
  await press(page, info, 'Check the order')
  await expect(page.getByText('By then the work is already done.')).toBeVisible()
  await shot(page, info, '3b-wrong')
  await press(page, info, PLAIN[0]!)
  await press(page, info, PLAIN[1]!)
  await press(page, info, 'Python')
  await expect(page.locator('[data-slot="0"]')).toContainText('if n in cache')
  await shot(page, info, '3c-python')
  await press(page, info, 'Plain English')
  await expect(page.locator('[data-slot="0"]')).toContainText(PLAIN[0]!)
  await btn(page, 'Check the order').dblclick() // a double click doesn't skip past the result
  await expect(page.getByText('That’s the cache rule.')).toBeVisible()
  await page.waitForTimeout(600)
  await press(page, info, 'Write it in Python')
  await expect(page.getByLabel('Your rule')).toContainText(PLAIN[1]!)
})

test('[RL-M5-04] [RL-M2-02] stuck on every question, all the hints', async ({ page }, info) => {
  await page.goto('/')
  for (const step of [1, 2, 3, 4, 6]) {
    await page.goto(`/#step=${step}`)
    await expect(page.locator(`main[data-step="${step}"]`)).toBeVisible({ timeout: 40_000 })
    if (step === 2) await press(page, info, 'Skip to fib(3)')
    await press(page, info, 'Stuck?')
    await expect(page.getByText('Hint 1 of 3')).toBeVisible()
    await press(page, info, 'Next hint')
    await shot(page, info, `hint2-step${step}`)
    await press(page, info, 'Next hint')
    await expect(page.getByText('Hint 3 of 3')).toBeVisible()
    await shot(page, info, `hint3-step${step}`)
    if (step === 3) await expect(btn(page, 'Use blocks instead')).toBeVisible()
    if (step === 4) {
      await press(page, info, 'Show my rule in Python')
      await expect(page.getByLabel('Your rule')).toContainText('cache[n] = answer')
    }
  }
})

test('[RL-M3-03] an endless loop is stopped and the page keeps working', async ({ page }, info) => {
  await page.goto('/#step=4')
  await page.getByRole('textbox').fill('while True: pass')
  await press(page, info, 'Run')
  await expect(page.getByRole('textbox')).not.toBeEditable()
  await expect(page.getByText('still running after 2 seconds')).toBeVisible({ timeout: 40_000 })
  await page.getByRole('textbox').fill(CODE)
  await press(page, info, 'Run')
  await expect(page.getByText('It works')).toBeVisible({ timeout: 40_000 })
})

test('[RL-M3-03] when Python can’t load, the learner can still carry on', async ({ page }, info) => {
  await page.route('**/pyodide/**', (r) => r.abort())
  await page.goto('/#step=4')
  await page.getByRole('textbox').fill(CODE)
  await press(page, info, 'Run')
  await expect(page.getByText('Python didn’t load.')).toBeVisible()
  await press(page, info, 'Carry on with the lesson’s own run')
  await expect(page.getByText('The lesson’s run, next to no cache.')).toBeVisible()
})

test('[RL-M3-01] blocks can be dragged with a mouse, and placed with the keyboard', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'phones tap')
  await mockRule(page, false)
  await page.goto('/#step=3')
  await toBlocks(page, info)
  const b = (await btn(page, PLAIN[0]!).boundingBox())!
  const s = (await page.locator('[data-slot="0"]').boundingBox())!
  await page.mouse.move(b.x + 20, b.y + 20)
  await page.mouse.down()
  await page.mouse.move(s.x + 60, s.y + 20, { steps: 6 })
  await page.mouse.up()
  await expect(page.locator('[data-slot="0"]')).toContainText(PLAIN[0]!)
  await btn(page, PLAIN[1]!).focus()
  await page.keyboard.press('Enter')
  await page.locator('[data-slot="1"] button').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-slot="1"]')).toContainText(PLAIN[1]!)
})
