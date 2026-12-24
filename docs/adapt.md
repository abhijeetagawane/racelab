# Adapt a failure pattern to your own web application

RaceLab computes a simulated state machine; a test of your product must instead exercise your real code and define the outcome independently. The example below is an adaptation template. Replace the URL, query parameter, selectors and response schema to match your own application; the placeholders do not refer to a live website.

For stale search, wait until each request has actually arrived, then release response B before A. This avoids relying on an arbitrary sleep to create the race.

```js
import {test, expect} from '@playwright/test';
const gate = () => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  return {wait, release};
};
test('latest search result survives a late response', async ({page}) => {
  const old = gate(), oldSeen = gate(), fresh = gate(), freshSeen = gate();
  await page.route('**/api/search?*', async route => {
    const q = new URL(route.request().url()).searchParams.get('q');
    if (q === 'lap') {
      oldSeen.release();
      await old.wait;
      await route.fulfill({json:{items:['Lap desk']}});
    } else if (q === 'laptop') {
      freshSeen.release();
      await fresh.wait;
      await route.fulfill({json:{items:['Laptop stand']}});
    } else {
      await route.fulfill({json:{items:[]}});
    }
  });
  try {
    await page.goto('/your-search-page');
    await page.getByRole('searchbox').fill('lap');
    await oldSeen.wait;
    await page.getByRole('searchbox').fill('laptop');
    await freshSeen.wait;
    fresh.release();
    await expect(page.getByText('Laptop stand', {exact:true})).toBeVisible();
    const olderResponse = page.waitForResponse(r =>
      new URL(r.url()).searchParams.get('q') === 'lap');
    old.release();
    await olderResponse; // for apps that do not cancel the old request
    // Wait on a real application-specific "response processed" signal if needed.
    await expect(page.getByText('Laptop stand', {exact:true})).toBeVisible();
    await expect(page.getByText('Lap desk', {exact:true})).toHaveCount(0);
  } finally {
    old.release();
    fresh.release();
  }
});
```

If the app aborts response A, test cancellation as a separate acceptable outcome instead of waiting for a response that can no longer arrive. Add an explicit application-specific completion signal; the browser receiving a response does not by itself prove that the UI processed it. Use a test-only mock server, never real checkout, accounts, uploads, or destructive actions.

## Other experiment invariants

- Double submit: send two identical logical operations in an isolated test environment; assert a single authoritative database entry, not merely one confirmation toast.
- Stale optimistic state: apply a newer change and an older snapshot in intentionally reversed order; assert the UI and server-side state independently.
- Lost acknowledgement: distinguish full bytes sent from verified success. Simulate disconnect and acknowledgement loss; assert retry/status verification and the final stored artifact count. A local mock is not a real network reliability certification.
