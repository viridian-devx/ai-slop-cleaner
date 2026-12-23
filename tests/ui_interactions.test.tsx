// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { FactGuardBar } from '../src/components/FactGuardBar';
import { RedPenMarkup } from '../src/components/RedPenMarkup';
import { EXAMPLE_PROMPTS } from '../src/core/promptlint/examples';
import type { RedPenEdit } from '../src/core/redPen';
import { LanguageProvider } from '../src/i18n';

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('asc_lang_v2', 'zh');
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }
  if (!window.scrollTo) {
    window.scrollTo = vi.fn();
  }
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Layer 2 · Component & App interaction tests', () => {
  it('toggles individual Red-Pen edit restore, shows warn annotation, and resets all', () => {
    const onToggleReject = vi.fn();
    const onResetAll = vi.fn();
    const edits: RedPenEdit[] = [
      {
        id: '0-3-del-0',
        start: 0,
        end: 3,
        original: '好的！',
        replacement: '',
        kind: 'delete',
        category: 'opening_closing_fluff',
        reason: '客套开场',
      },
      {
        id: '3-7-warn-1',
        start: 3,
        end: 7,
        original: '显著提升',
        replacement: '显著提升',
        kind: 'warn',
        category: 'empty_claim',
        reason: '建议补充具体指标',
      },
    ];

    const { rerender } = render(
      <RedPenMarkup
        original="好的！显著提升效果。"
        edits={edits}
        rejectedIds={new Set()}
        lang="zh"
        onToggleReject={onToggleReject}
        onResetAll={onResetAll}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '好的！' }));
    expect(onToggleReject).toHaveBeenCalledWith('0-3-del-0');

    // Warn-only click reveals annotation without calling onToggleReject
    fireEvent.click(screen.getByRole('button', { name: '显著提升' }));
    expect(onToggleReject).toHaveBeenCalledTimes(1);
    expect(screen.getByText('建议补充具体指标')).toBeInTheDocument();

    rerender(
      <RedPenMarkup
        original="好的！显著提升效果。"
        edits={edits}
        rejectedIds={new Set(['0-3-del-0'])}
        lang="zh"
        onToggleReject={onToggleReject}
        onResetAll={onResetAll}
      />
    );
    expect(screen.getByText('已手动保留 1 处')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /全部重置/ }));
    expect(onResetAll).toHaveBeenCalledTimes(1);
  });

  it('updates FactGuardBar from amber warning to green preserved on restore', () => {
    const { rerender } = render(
      <LanguageProvider>
        <FactGuardBar facts={[{ value: '18.4%', kind: 'number', preserved: false }]} />
      </LanguageProvider>
    );
    expect(screen.getByText(/18\.4%/)).toBeInTheDocument();
    expect(screen.getByText(/需核对/)).toBeInTheDocument();

    rerender(
      <LanguageProvider>
        <FactGuardBar facts={[{ value: '18.4%', kind: 'number', preserved: true }]} />
      </LanguageProvider>
    );
    expect(screen.getByText(/全部保留/)).toBeInTheDocument();
  });

  it('disables Cleaner Run button on empty input and renders XSS payload as literal text', async () => {
    render(
      <LanguageProvider>
        <App />
      </LanguageProvider>
    );

    const textarea = await screen.findByRole('textbox');
    const runBtn = screen.getByRole('button', { name: /开始去噪/ });
    expect(runBtn).toBeDisabled();

    const xssPayload = '好的！<script>window.__xss=1</script><img src=x onerror="window.__xss=2">延迟 12ms。';
    fireEvent.change(textarea, { target: { value: xssPayload } });
    expect(runBtn).not.toBeDisabled();
    fireEvent.click(runBtn);

    await waitFor(() => {
      expect(screen.getAllByText(/<script>/).length).toBeGreaterThanOrEqual(1);
    });
    expect((window as unknown as Record<string, unknown>).__xss).toBeUndefined();
  });

  it('shows cross-intent banner in Cleaner and clears stale destination result on handoff', async () => {
    render(
      <LanguageProvider>
        <App />
      </LanguageProvider>
    );

    const textarea = await screen.findByRole('textbox');
    const promptInput = '请你扮演资深架构师，帮我写一段重构方案并输出 JSON 格式，禁止编造。';
    fireEvent.change(textarea, { target: { value: promptInput } });

    const handoffBtn = await screen.findByRole('button', { name: /一键带去提示词优化/ });
    fireEvent.click(handoffBtn);

    await waitFor(() => {
      expect(document.querySelector('[data-tool="promptlint"]')).not.toBeNull();
    });
    const plTextarea = await screen.findByRole('textbox');
    expect((plTextarea as HTMLTextAreaElement).value).toBe(promptInput);
  });

  it('syncs PromptLint demo on language switch ONLY when not dirty', async () => {
    render(
      <LanguageProvider>
        <App />
      </LanguageProvider>
    );

    // Switch to PromptLint via sidebar button
    fireEvent.click(screen.getByRole('button', { name: /提示词优化/ }));
    await waitFor(() => {
      expect(document.querySelector('[data-tool="promptlint"]')).not.toBeNull();
    });

    // Open built-in demo menu and pick the first demo
    const examplesTrigger = await screen.findByRole('button', { name: /演示样例/ });
    fireEvent.click(examplesTrigger);
    const firstDemo = EXAMPLE_PROMPTS[0];
    const demoItem = await screen.findByRole('button', {
      name: new RegExp(firstDemo.title.zh.slice(0, 4)),
    });
    fireEvent.click(demoItem);

    const plTextarea = (await screen.findByRole('textbox')) as HTMLTextAreaElement;
    await waitFor(() => {
      expect(plTextarea.value).toBe(firstDemo.input.zh);
    });

    // Switch language ZH -> EN while clean (!dirty): demo must switch to EN text
    fireEvent.click(screen.getByRole('button', { name: 'Toggle language' }));
    await waitFor(() => {
      expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe(firstDemo.input.en);
    });

    const enDirtyText = `${firstDemo.input.en} custom-edit`;
    fireEvent.change(screen.getByRole('textbox'), { target: { value: enDirtyText } });

    // Switch language EN -> ZH while dirty: user's edited input must NEVER be overwritten
    fireEvent.click(screen.getByRole('button', { name: 'Toggle language' }));
    await waitFor(() => {
      expect(document.documentElement.lang).toBe('zh-CN');
    });
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe(enDirtyText);
  });

  it('switches PromptLint across 精简版 / 普通版 / 详细版 tabs and displays detected I/O', async () => {
    render(
      <LanguageProvider>
        <App />
      </LanguageProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /提示词优化/ }));
    await waitFor(() => {
      expect(document.querySelector('[data-tool="promptlint"]')).not.toBeNull();
    });

    const plTextarea = await screen.findByRole('textbox');
    fireEvent.change(plTextarea, {
      target: { value: '请帮我排查这个报错日志 TypeError，并分析 {{code}}，给出最小 diff 补丁。' },
    });
    fireEvent.click(screen.getByRole('button', { name: /诊断并优化/ }));

    await waitFor(() => {
      expect(screen.getByText(/输入输出识别/)).toBeInTheDocument();
    });
    expect(screen.getByText(/报错堆栈 \/ 日志/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '普通版' }));
    expect(await screen.findByText(/普通版：平衡日常可用/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '详细版' }));
    expect(await screen.findByText(/## 输出规范/)).toBeInTheDocument();
    // Default 'balanced' restraint must NOT dump unrequested self-check walls
    expect(screen.queryByText(/## 交付前自检/)).not.toBeInTheDocument();
    expect(screen.getByText(/可选附加约束/)).toBeInTheDocument();

    // Switching explicitly to '严谨' restores full contract with self-checks
    fireEvent.click(screen.getByRole('button', { name: '严谨' }));
    fireEvent.click(screen.getByRole('button', { name: /诊断并优化/ }));
    expect(await screen.findByText(/## 交付前自检/)).toBeInTheDocument();
  });
});
