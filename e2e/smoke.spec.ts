import { expect, test } from '@playwright/test';

test.describe('Layer 3 · AntiSlop Studio v1.2.0 E2E smoke', () => {
  test('1280x800 & 960x660 zero overflow, zero console errors, lazy chunks across all 4 modules', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.addInitScript(() => {
      localStorage.setItem('asc_lang_v2', 'zh');
    });

    await page.goto('/');
    await expect(page.locator('[data-tool="slopclean"]')).toBeVisible();

    const checkNoOverflow = async (label: string) => {
      const dims = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
      }));
      expect(dims.scrollW, `${label} horizontal overflow`).toBeLessThanOrEqual(dims.clientW);
    };

    for (const vp of [
      { width: 1280, height: 800 },
      { width: 960, height: 660 },
    ]) {
      await page.setViewportSize(vp);
      const labelBase = `${vp.width}x${vp.height}`;

      // 01 Slop Cleaner
      await page.getByRole('button', { name: /去噪器/ }).click();
      await expect(page.locator('[data-tool="slopclean"]')).toBeVisible();
      await checkNoOverflow(`${labelBase}-cleaner`);

      // 02 Humanizer
      await page.getByRole('button', { name: /降 AI 率/ }).click();
      await expect(page.getByRole('button', { name: /自然化重构/ })).toBeVisible();
      await checkNoOverflow(`${labelBase}-humanizer`);

      // 03 Grammar
      await page.getByRole('button', { name: /语法校对/ }).click();
      await expect(page.getByRole('button', { name: /开始校对/ })).toBeVisible();
      await checkNoOverflow(`${labelBase}-grammar`);

      // 04 PromptLint
      await page.getByRole('button', { name: /提示词优化/ }).click();
      await expect(page.locator('[data-tool="promptlint"]')).toBeVisible();
      await checkNoOverflow(`${labelBase}-promptlint`);
    }

    expect(errors).toEqual([]);
  });

  test('XSS literal safety, theme toggle, long unbroken string wrap, and PromptLint conflict card', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('asc_lang_v2', 'zh');
    });
    await page.goto('/');

    const longUrl = `https://api.example.com/v2/items?token=${'a'.repeat(180)}`;
    const xss = `好的！<script>window.__xss=1</script><img src=x onerror="window.__xss=2"> 延迟 12ms，见 ${longUrl}。`;
    await page.getByRole('textbox').fill(xss);
    await page.getByRole('button', { name: /开始去噪/ }).click();

    await expect(page.locator('body')).toContainText('<script>');
    expect(await page.evaluate(() => (window as unknown as Record<string, unknown>).__xss)).toBeUndefined();

    // Long unbroken URL must not cause horizontal overflow
    const dims = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    }));
    expect(dims.scrollW).toBeLessThanOrEqual(dims.clientW);

    // Toggle dark theme & open CommandPalette + Esc close
    await page.getByTitle(/墨韵深色|纸张浅色/).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.keyboard.press('Control+k');
    await expect(page.locator('kbd', { hasText: 'Esc' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('kbd', { hasText: 'Esc' })).not.toBeVisible();

    // Switch to PromptLint and verify Conflict Pair Card + 3-tier outputs + I/O strip at 960x660
    await page.setViewportSize({ width: 960, height: 660 });
    await page.getByRole('button', { name: /提示词优化/ }).click();
    await page.getByRole('textbox').fill('总结这段报告和 CSV 报表，字数不超过100字，但至少得写够300字。');
    await page.getByRole('button', { name: /诊断并优化/ }).click();
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('不超过100字');
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('至少得写够300字');
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('输入输出识别');
    await page.getByRole('button', { name: '普通版', exact: true }).click();
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('输出：');
    await page.getByRole('button', { name: '详细版', exact: true }).click();
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('## 输出规范');
    await expect(page.locator('[data-tool="promptlint"]')).not.toContainText('## 交付前自检');
    await page.getByRole('button', { name: '严谨', exact: true }).click();
    await page.getByRole('button', { name: /诊断并优化/ }).click();
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('## 交付前自检');
    await page.getByRole('button', { name: '需求分析', exact: true }).click();
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('任务类型');
    // Multi-file attachment + A confirm-first workflow check at 960x660
    const fileInput = page.locator('[data-tool="promptlint"] input[type="file"]');
    await fileInput.setInputFiles({
      name: '需求说明.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('分4个部统计出行方式和头盔佩戴情况，再汇总全园。', 'utf-8'),
    });
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('需求说明.txt');
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('A 先确认再做');
    await page.getByRole('textbox').fill('按附件处理');
    await page.getByRole('button', { name: /诊断并优化/ }).click();
    await page.getByRole('button', { name: '普通版', exact: true }).click();
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('需求说明.txt');
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('先确认再做');
    // Clear attachment before checking clean single-prompt ASR case below
    await page.getByRole('button', { name: 'Remove 需求说明.txt' }).click();
    const plDims = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    }));
    expect(plDims.scrollW).toBeLessThanOrEqual(plDims.clientW);

    // Real ASR kindergarten prompt: verify requirements tab, typo warning, Markdown table, zero Failed to fetch banner
    await page.getByRole('textbox').fill('要统计一下每个部小朋友的出行方式，做一个统计。接下去的话，看一下那个，家长和戴头盔吧。那个就是小朋友戴头盔，结算出一个待亏率。先分4部，各个部统计，再分那个，再合起来，整个幼儿园统计。');
    await page.getByRole('button', { name: /诊断并优化/ }).click();
    await expect(page.locator('[data-tool="promptlint"]')).not.toContainText('Failed to fetch');
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('Markdown 表格');
    await page.getByRole('button', { name: '需求分析', exact: true }).click();
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('数据统计与汇总');
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('待亏率');
    await expect(page.locator('[data-tool="promptlint"]')).toContainText('佩戴率');
    const asrDims = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    }));
    expect(asrDims.scrollW).toBeLessThanOrEqual(asrDims.clientW);
  });

  test('triggers .md report download cleanly in Cleaner', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('asc_lang_v2', 'zh');
    });
    await page.goto('/');

    await page.getByRole('textbox').fill('好的！昨日延迟从 420ms 降到 265ms。\n\n希望这能帮到您！');
    await page.getByRole('button', { name: /开始去噪/ }).click();
    await expect(page.locator('[data-tool="slopclean"]')).toContainText('265ms');

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'MD', exact: true }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.md$/i);
  });
});
