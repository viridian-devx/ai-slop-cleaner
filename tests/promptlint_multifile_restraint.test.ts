import { describe, expect, it } from 'vitest';
import { generatePromptLintMarkdown } from '../src/core/export';
import { parsePromptLintJson } from '../src/core/jsonParser';
import {
  buildAttachmentManifestLines,
  buildAttachmentsContextBlock,
  guessAttachmentRole,
} from '../src/core/promptlint/fileExtract';
import { runLocalDiagnosis } from '../src/core/promptlint/localAnalyzer';
import { buildSystemPrompt, buildUserPrompt } from '../src/core/promptlint/prompts';
import type { PromptAttachment } from '../src/core/promptlint/types';
import { en } from '../src/i18n/en';
import { zh } from '../src/i18n/zh';

const SAMPLE_ATTACHMENTS: PromptAttachment[] = [
  {
    id: 'a1',
    name: '统计任务需求说明.docx',
    kind: 'word',
    role: 'spec',
    sizeBytes: 18400,
    status: 'ready',
    extractedText: '先分4部统计每个部小朋友的出行方式和家长头盔情况，再合起来整个幼儿园统计，计算待亏率。',
    charCount: 44,
  },
  {
    id: 'a2',
    name: '手写补充截图.png',
    kind: 'image',
    role: 'screenshot',
    sizeBytes: 120000,
    status: 'image_only',
    extractedText: '',
    charCount: 0,
  },
  {
    id: 'a3',
    name: '旧版扫描件.pdf',
    kind: 'pdf',
    role: 'reference',
    sizeBytes: 850000,
    status: 'scanned_pdf',
    extractedText: '',
    charCount: 0,
    pageCount: 3,
  },
];

describe('PromptLint Multi-File Attachments & Constraint Restraint', () => {
  it('guesses attachment roles accurately across PDF, Word, screenshots, and data files', () => {
    expect(guessAttachmentRole('需求说明书_v2.docx', 'word')).toBe('spec');
    expect(guessAttachmentRole('Q4销售明细表.csv', 'text')).toBe('data');
    expect(guessAttachmentRole('汇报输出模板.docx', 'word')).toBe('template');
    expect(guessAttachmentRole('参考样例.pdf', 'pdf')).toBe('reference');
    expect(guessAttachmentRole('修改稿_draft.docx', 'word')).toBe('draft');
    expect(guessAttachmentRole('页面截图.png', 'image')).toBe('screenshot');
  });

  it('stops penalizing short prompts when files are attached and uses A confirm-first workflow', () => {
    const res = runLocalDiagnosis('按附件要求处理', 'general', 'zh', {
      attachments: SAMPLE_ATTACHMENTS,
      strictness: 'relaxed',
      execMode: 'confirm_first',
    });

    expect(res.score).toBeGreaterThanOrEqual(90);
    expect(res.issues.some((i) => i.ruleId === 'io-missing-input')).toBe(false);
    expect(res.issues.some((i) => i.ruleId === 'incomplete-prompt')).toBe(false);
    expect(res.issues.some((i) => i.ruleId === 'missing-format-global')).toBe(false);
    expect(res.issues.some((i) => i.ruleId === 'missing-constraint-global')).toBe(false);

    // Manifest lists all 3 files & marks image / scanned PDF honestly
    expect(res.optimized_standard).toContain('统计任务需求说明.docx');
    expect(res.optimized_standard).toContain('手写补充截图.png');
    expect(res.optimized_standard).toContain('扫描件/纯图 PDF');
    // Workflow A: confirm first
    expect(res.optimized_standard).toContain('先确认再做');
    expect(res.optimized_standard).toContain('等我确认后再生成正式结果');
    expect(res.attachment_exec_mode).toBe('confirm_first');
  });

  it('supports direct execution mode (B) when requested', () => {
    const res = runLocalDiagnosis('Summarize these attached files', 'analysis', 'en', {
      attachments: SAMPLE_ATTACHMENTS,
      strictness: 'relaxed',
      execMode: 'direct',
    });
    expect(res.optimized_standard).toContain('Read all attachments and complete the task directly');
    expect(res.attachment_exec_mode).toBe('direct');
  });

  it('extracts requirements directly from attached Word/PDF text even when prompt text is minimal', () => {
    const res = runLocalDiagnosis('帮我按文件做', 'general', 'zh', {
      attachments: [SAMPLE_ATTACHMENTS[0]],
      strictness: 'relaxed',
      execMode: 'confirm_first',
    });
    expect(res.requirements?.taskType).toBe('数据统计与汇总');
    expect(res.requirements?.dimensions.some((d) => d.includes('4'))).toBe(true);
    expect(res.requirements?.suspectedTypos.some((t) => t.quote === '待亏率')).toBe(true);
  });

  it('prevents over-constraining in relaxed mode and separates optional suggested_constraints', () => {
    const relaxed = runLocalDiagnosis('帮我总结一下这几份材料', 'analysis', 'zh', {
      attachments: [SAMPLE_ATTACHMENTS[0]],
      strictness: 'relaxed',
    });
    expect(relaxed.optimized_detailed).not.toContain('## 交付前自检');
    expect(relaxed.optimized_detailed).not.toContain('## 输出规范');
    expect(relaxed.suggested_constraints?.length).toBeGreaterThanOrEqual(2);

    const strict = runLocalDiagnosis('帮我总结一下这几份材料', 'analysis', 'zh', {
      attachments: [SAMPLE_ATTACHMENTS[0]],
      strictness: 'strict',
    });
    expect(strict.optimized_detailed).toContain('## 交付前自检');
    expect(strict.suggested_constraints).toEqual([]);

    const md = generatePromptLintMarkdown('帮我总结一下这几份材料', 'analysis', relaxed, 'zh');
    expect(md).toContain('## 可选附加约束');
  });

  it('builds manifest lines and context blocks safely and wires LLM restraint + suggested_constraints', () => {
    const lines = buildAttachmentManifestLines(SAMPLE_ATTACHMENTS, 'zh');
    expect(lines).toHaveLength(3);
    const ctx = buildAttachmentsContextBlock(SAMPLE_ATTACHMENTS);
    expect(ctx).toContain('<attached_file name="统计任务需求说明.docx"');
    expect(ctx).toContain('Scanned/image-based PDF');
    expect(ctx).toContain('Image attachment');

    const zhSys = buildSystemPrompt('general', 'zh', {
      strictness: 'relaxed',
      attachments: SAMPLE_ATTACHMENTS,
      execMode: 'confirm_first',
    });
    expect(zhSys).toContain('约束克制度：克制（松）');
    expect(zhSys).toContain('先确认再做（A）');
    expect(zhSys).toContain('"suggested_constraints"');

    const enSys = buildSystemPrompt('general', 'en', {
      strictness: 'relaxed',
      attachments: SAMPLE_ATTACHMENTS,
      execMode: 'confirm_first',
    });
    expect(enSys).toContain('RELAXED');
    expect(enSys).toContain('CONFIRM FIRST (A)');

    const userPrompt = buildUserPrompt('按附件处理', 'general', 'zh', {
      strictness: 'relaxed',
      attachments: SAMPLE_ATTACHMENTS,
      execMode: 'confirm_first',
    });
    expect(userPrompt).toContain('<attached_file name="统计任务需求说明.docx"');

    const parsed = parsePromptLintJson(
      JSON.stringify({
        score: 92,
        summary: '清晰简洁',
        issues: [],
        optimized_concise: '按附件要求处理。',
        optimized_standard: '按附件处理（先确认）。',
        suggested_constraints: ['关键结论标注来源页码', '看不清的截图文字标 [看不清]'],
      }),
      'zh',
    );
    expect(parsed.suggested_constraints).toEqual(['关键结论标注来源页码', '看不清的截图文字标 [看不清]']);
  });

  it('keeps 100% i18n key parity for all attachment and restraint keys', () => {
    expect(Object.keys(zh.promptlint).sort()).toEqual(Object.keys(en.promptlint).sort());
    expect(Object.keys(zh.toast).sort()).toEqual(Object.keys(en.toast).sort());
  });
});
