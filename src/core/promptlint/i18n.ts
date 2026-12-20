import type { IssueType, Locale, Scenario } from './types';

export function detectPromptLocale(text: string, fallback: Locale = 'zh'): Locale {
  // Ignore placeholders, code blocks, and inline code so ZH tech prompts with SQL/TS/vars stay ZH
  const prose = text.replace(/```[\s\S]*?(?:```|$)|`[^`\n]+`|\{\{[^}\n]*\}\}/g, ' ');
  const cjk = (prose.match(/[\u3400-\u4dbf\u4e00-\u9fff]/g) ?? []).length;
  const latin = (prose.match(/[A-Za-z]/g) ?? []).length;
  if (cjk === 0 && latin === 0) return fallback;
  if (cjk >= 6) return 'zh';
  if (cjk >= 4 && cjk * 2.5 >= latin) return 'zh';
  if (latin > cjk * 2.5) return 'en';
  return fallback;
}

export const SCENARIO_LABELS: Record<
  Locale,
  Record<Scenario, { label: string; shortLabel: string; description: string }>
> = {
  zh: {
    general: { label: '通用', shortLabel: '通用', description: '日常问答、调研、方案拆解' },
    coding: { label: '代码', shortLabel: '代码', description: '排错调试、重构、接口实现' },
    agent: { label: 'Agent', shortLabel: 'Agent', description: '系统提示词、工具调用、防注入边界' },
    analysis: { label: '分析', shortLabel: '分析', description: '长文提炼、报告研判、对比' },
    writing: { label: '写作', shortLabel: '写作', description: '邮件、文案、结构改写' },
    academic: { label: '学术', shortLabel: '学术', description: '论文润色、文献综述、方法严谨性' },
  },
  en: {
    general: { label: 'General', shortLabel: 'General', description: 'Q&A, research, planning' },
    coding: { label: 'Code', shortLabel: 'Code', description: 'Debugging, refactor, API design' },
    agent: { label: 'Agent', shortLabel: 'Agent', description: 'System prompts, tool rules, injection safety' },
    analysis: { label: 'Analysis', shortLabel: 'Analysis', description: 'Summaries, reports, comparisons' },
    writing: { label: 'Writing', shortLabel: 'Writing', description: 'Emails, copywriting, editing' },
    academic: { label: 'Academic', shortLabel: 'Academic', description: 'Papers, literature review, rigor' },
  },
};

export const ISSUE_LABELS: Record<
  Locale,
  Record<IssueType, { label: string; shortLabel: string }>
> = {
  zh: {
    vague_term: { label: '模糊词', shortLabel: '模糊' },
    redundant_fluff: { label: '冗余废话', shortLabel: '冗余' },
    missing_constraint: { label: '缺失约束', shortLabel: '约束' },
    missing_format: { label: '缺失格式', shortLabel: '格式' },
    conflict: { label: '逻辑冲突', shortLabel: '冲突' },
  },
  en: {
    vague_term: { label: 'Vague', shortLabel: 'Vague' },
    redundant_fluff: { label: 'Fluff', shortLabel: 'Fluff' },
    missing_constraint: { label: 'No Guardrail', shortLabel: 'Guardrail' },
    missing_format: { label: 'No Format', shortLabel: 'Format' },
    conflict: { label: 'Conflict', shortLabel: 'Conflict' },
  },
};
