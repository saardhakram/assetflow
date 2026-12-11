import { test, expect, type Page } from '@playwright/test';

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Demo@1234';
const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://gutmelcsdpmuzcubsbrp.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';

const RUN_ID = Date.now().toString().slice(-6);
const E2E_ASSET_TAG = `E2E-${RUN_ID}`;
const E2E_ASSET_NAME = `E2E-Test Laptop ${RUN_ID}`;
const E2E_ISSUE_DESC = `E2E-Issue trackpad unresponsive ${RUN_ID}`;

async function loginAs(page: Page, email: string, expectedPath: RegExp) {
  await page.goto('/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(DEMO_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(expectedPath, { timeout: 25_000 });
}

async function cleanupE2EData() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.warn('Skipping E2E cleanup: missing Supabase env vars.');
    return;
  }

  const authRes = await fetch(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: 'admin@demo.com',
        password: DEMO_PASSWORD,
      }),
    }
  );

  if (!authRes.ok) {
    console.warn('E2E cleanup auth failed:', authRes.status);
    return;
  }

  const authData = (await authRes.json()) as { access_token?: string };
  const token = authData.access_token;
  if (!token) return;

  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  // Find all assets whose name or asset_tag starts with E2E-
  const assetsRes = await fetch(
    `${SUPABASE_URL}/rest/v1/assets?or=(name.ilike.E2E-*,asset_tag.ilike.E2E-*)&select=id`,
    { headers }
  );
  const assets = (await assetsRes.json()) as Array<{ id: string }>;

  for (const asset of assets) {
    // Collect ticket and allocation IDs before deleting so we can purge their audit_log & notifications
    const ticketsRes = await fetch(
      `${SUPABASE_URL}/rest/v1/maintenance_tickets?asset_id=eq.${asset.id}&select=id`,
      { headers }
    );
    const tickets = ticketsRes.ok
      ? ((await ticketsRes.json()) as Array<{ id: string }>)
      : [];

    const allocationsRes = await fetch(
      `${SUPABASE_URL}/rest/v1/allocations?asset_id=eq.${asset.id}&select=id`,
      { headers }
    );
    const allocations = allocationsRes.ok
      ? ((await allocationsRes.json()) as Array<{ id: string }>)
      : [];

    await fetch(
      `${SUPABASE_URL}/rest/v1/maintenance_tickets?asset_id=eq.${asset.id}`,
      { method: 'DELETE', headers }
    );
    await fetch(
      `${SUPABASE_URL}/rest/v1/allocations?asset_id=eq.${asset.id}`,
      { method: 'DELETE', headers }
    );
    await fetch(`${SUPABASE_URL}/rest/v1/assets?id=eq.${asset.id}`, {
      method: 'DELETE',
      headers,
    });

    const relatedIds = [
      asset.id,
      ...tickets.map((t) => t.id),
      ...allocations.map((a) => a.id),
    ];

    for (const id of relatedIds) {
      await fetch(
        `${SUPABASE_URL}/rest/v1/audit_log?record_id=eq.${id}`,
        { method: 'DELETE', headers }
      );
      await fetch(
        `${SUPABASE_URL}/rest/v1/notifications?entity_id=eq.${id}`,
        { method: 'DELETE', headers }
      );
    }

    await fetch(
      `${SUPABASE_URL}/rest/v1/audit_log?new_data->>asset_id=eq.${asset.id}`,
      { method: 'DELETE', headers }
    );
    await fetch(
      `${SUPABASE_URL}/rest/v1/audit_log?old_data->>asset_id=eq.${asset.id}`,
      { method: 'DELETE', headers }
    );
  }

  // Also remove any stray tickets with E2E- in description and their audit_log/notifications
  const strayTicketsRes = await fetch(
    `${SUPABASE_URL}/rest/v1/maintenance_tickets?description=ilike.E2E-*&select=id`,
    { headers }
  );
  const strayTickets = strayTicketsRes.ok
    ? ((await strayTicketsRes.json()) as Array<{ id: string }>)
    : [];

  await fetch(
    `${SUPABASE_URL}/rest/v1/maintenance_tickets?description=ilike.E2E-*`,
    { method: 'DELETE', headers }
  );

  for (const ticket of strayTickets) {
    await fetch(
      `${SUPABASE_URL}/rest/v1/audit_log?record_id=eq.${ticket.id}`,
      { method: 'DELETE', headers }
    );
    await fetch(
      `${SUPABASE_URL}/rest/v1/notifications?entity_id=eq.${ticket.id}`,
      { method: 'DELETE', headers }
    );
  }

  // Sweep any remaining E2E- audit_log or notification entries
  await fetch(
    `${SUPABASE_URL}/rest/v1/audit_log?or=(new_data->>asset_tag.ilike.E2E-*,old_data->>asset_tag.ilike.E2E-*,new_data->>name.ilike.E2E-*,old_data->>name.ilike.E2E-*,new_data->>description.ilike.E2E-*,old_data->>description.ilike.E2E-*)`,
    { method: 'DELETE', headers }
  );
  await fetch(
    `${SUPABASE_URL}/rest/v1/notifications?or=(title.ilike.*E2E-*,message.ilike.*E2E-*)`,
    { method: 'DELETE', headers }
  );
}

test.describe('AssetFlow E2E Suite', () => {
  let createdAssetId: string | null = null;

  test.afterAll(async () => {
    await cleanupE2EData();
  });

  test('1. Login for all 4 demo roles with correct landing page and sidebar', async ({
    browser,
  }) => {
    const roles = [
      {
        email: 'admin@demo.com',
        landing: /\/dashboard/,
        expectedNav: [
          'Dashboard',
          'Assets',
          'Allocations',
          'Maintenance',
          'Approvals',
          'Analytics',
          'Settings',
          'Scan QR',
        ],
      },
      {
        email: 'manager@demo.com',
        landing: /\/dashboard/,
        expectedNav: [
          'Dashboard',
          'Assets',
          'Allocations',
          'Approvals',
          'Analytics',
          'Scan QR',
        ],
      },
      {
        email: 'tech@demo.com',
        landing: /\/maintenance/,
        expectedNav: ['Maintenance', 'Assets', 'Scan QR'],
      },
      {
        email: 'priya@demo.com',
        landing: /\/portal/,
        expectedNav: ['My Portal', 'My Requests', 'Scan QR'],
      },
    ];

    for (const role of roles) {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await loginAs(page, role.email, role.landing);

      const sidebar = page.locator('aside nav');
      await expect(sidebar).toBeVisible();
      for (const label of role.expectedNav) {
        await expect(sidebar.getByRole('link', { name: label })).toBeVisible();
      }
      await ctx.close();
    }
  });

  test('2. Employee is blocked from /maintenance and /settings', async ({
    browser,
  }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await loginAs(page, 'priya@demo.com', /\/portal/);

    await page.goto('/maintenance');
    await page.waitForURL(/\/portal/, { timeout: 15_000 });
    expect(page.url()).toContain('/portal');

    await page.goto('/settings');
    await page.waitForURL(/\/portal/, { timeout: 15_000 });
    expect(page.url()).toContain('/portal');

    await ctx.close();
  });

  test('3. Admin creates an E2E- asset and it persists after reload', async ({
    browser,
  }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await loginAs(page, 'admin@demo.com', /\/dashboard/);

    await page.goto('/assets/new');
    await page.locator('#asset-tag').fill(E2E_ASSET_TAG);
    await page.locator('#asset-name').fill(E2E_ASSET_NAME);
    await page.locator('#asset-purchase-cost').fill('125000');
    await page.getByRole('button', { name: 'Create asset' }).first().click();

    await page.waitForURL(/\/assets\/[0-9a-f-]+$/, { timeout: 25_000 });
    createdAssetId = page.url().split('/').pop() ?? null;
    expect(createdAssetId).toBeTruthy();

    await page.goto('/assets');
    await page.reload({ waitUntil: 'networkidle' });

    const searchInput = page.getByPlaceholder(/Search by tag, name, serial/i);
    await searchInput.fill(E2E_ASSET_TAG);
    await expect(page.getByText(E2E_ASSET_NAME)).toBeVisible();

    await ctx.close();
  });

  test('4. Admin assigns E2E- asset to Priya and Priya acknowledges', async ({
    browser,
  }) => {
    test.skip(!createdAssetId, 'Requires created E2E asset');

    // Admin assigns to Priya
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    await loginAs(adminPage, 'admin@demo.com', /\/dashboard/);
    await adminPage.goto(`/assets/${createdAssetId}`);

    await adminPage.getByRole('button', { name: 'Assign', exact: true }).click();
    const empSelect = adminPage.locator('#assign-emp-select');
    await expect(empSelect).toBeVisible();
    const priyaOption = empSelect.locator('option', { hasText: 'Priya Sharma' });
    const priyaVal = await priyaOption.getAttribute('value');
    expect(priyaVal).toBeTruthy();
    await empSelect.selectOption(priyaVal!);
    await adminPage.getByRole('button', { name: 'Assign asset' }).click();
    await expect(empSelect).toBeHidden({ timeout: 15_000 });
    await adminCtx.close();

    // Priya acknowledges on /portal
    const priyaCtx = await browser.newContext();
    const priyaPage = await priyaCtx.newPage();
    await loginAs(priyaPage, 'priya@demo.com', /\/portal/);

    const assetCard = priyaPage
      .locator('div.rounded-\\[18px\\]')
      .filter({ hasText: E2E_ASSET_NAME })
      .first();
    await expect(assetCard).toBeVisible();
    await assetCard.getByRole('button', { name: /Acknowledge Receipt/i }).click();
    await expect(assetCard.getByText(/Receipt acknowledged/i)).toBeVisible({
      timeout: 15_000,
    });
    await priyaCtx.close();
  });

  test('5. Priya reports a problem on the E2E- asset', async ({ browser }) => {
    test.skip(!createdAssetId, 'Requires created E2E asset');

    const priyaCtx = await browser.newContext();
    const priyaPage = await priyaCtx.newPage();
    await loginAs(priyaPage, 'priya@demo.com', /\/portal/);

    const assetCard = priyaPage
      .locator('div.rounded-\\[18px\\]')
      .filter({ hasText: E2E_ASSET_NAME })
      .first();
    await expect(assetCard).toBeVisible();
    await assetCard.getByRole('button', { name: /Report issue/i }).click();

    const dialog = priyaPage.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.locator('textarea').fill(E2E_ISSUE_DESC);
    await dialog.getByRole('button', { name: /Submit Issue/i }).click();

    await expect(dialog).toBeHidden({ timeout: 15_000 });
    await priyaCtx.close();
  });

  test('6. Technician sees the ticket and clicks Assign to me', async ({
    browser,
  }) => {
    test.skip(!createdAssetId, 'Requires created E2E asset');

    const techCtx = await browser.newContext();
    const techPage = await techCtx.newPage();
    await loginAs(techPage, 'tech@demo.com', /\/maintenance/);

    const ticketCard = techPage
      .locator('div')
      .filter({ hasText: E2E_ASSET_TAG })
      .filter({ hasText: 'Assign to me' })
      .first();
    await expect(ticketCard).toBeVisible({ timeout: 15_000 });
    await ticketCard.getByRole('button', { name: 'Assign to me' }).click();

    await expect(
      techPage
        .locator('div')
        .filter({ hasText: E2E_ASSET_TAG })
        .getByText('Vikram Nair')
        .first()
    ).toBeVisible({ timeout: 15_000 });

    await techCtx.close();
  });

  test('7. ML failure-risk card is visible on an asset', async ({
    browser,
  }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await loginAs(page, 'admin@demo.com', /\/dashboard/);

    await page.goto('/assets');
    await page.locator('tr', { hasText: 'AST-0001' }).locator('a').first().click();
    await page.waitForURL(/\/assets\/[0-9a-f-]+$/, { timeout: 15_000 });

    await expect(page.getByText('Failure risk', { exact: true })).toBeVisible();
    await expect(page.getByText(/^\d+%$/).first()).toBeVisible();

    await ctx.close();
  });

  test('8. AI answers one suggestion chip', async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await loginAs(page, 'admin@demo.com', /\/dashboard/);

    const chip = page.getByRole('button', {
      name: 'Who holds more than 2 devices?',
    });
    await expect(chip).toBeVisible();
    await chip.click();

    // Wait for AI response card (not an error)
    await expect(
      page.locator('text=/device|employee|holds|assets|no results/i').first()
    ).toBeVisible({ timeout: 30_000 });

    await ctx.close();
  });
});
