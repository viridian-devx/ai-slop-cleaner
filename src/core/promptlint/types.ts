export type Locale = 'zh' | 'en';

export type Scenario = 'general' | 'coding' | 'agent' | 'analysis' | 'writing' | 'academic';

export type ConstraintStrictness = 'relaxed' | 'balanced' | 'strict';

export type AttachmentExecMode = 'confirm_first' | 'direct';

export type AttachmentKind = 'pdf' | 'word' | 'image' | 'text';

export type AttachmentRole = 'spec' | 'data' | 'reference' | 'draft' | 'template' | 'screenshot';

export type AttachmentStatus = 'ready' | 'scanned_pdf' | 'image_only' | 'error';

export interface PromptAttachment {
  id: string;
  name: string;
  kind: AttachmentKind;
  role: AttachmentRole;
  sizeBytes: number;
  status: AttachmentStatus;
  extractedText: string;
  charCount: number;
  pageCount?: number;
  truncated?: boolean;
  previewDataUrl?: string;
  mimeType?: string;
  error?: string;
}

export type IssueType =
  | 'vague_term'          // 模糊词 / Vague qualifiers
  | 'redundant_fluff'     // 冗余废话 / Redundant persona & filler
  | 'missing_constraint'  // 缺少边界或防幻觉约束 / Missing guardrails
  | 'missing_format'      // 未指定输出结构或长度 / Missing format or length
  | 'conflict';           // 指令内部逻辑冲突 / Contradictory instructions

export interface PromptIssue {
  type: IssueType;
  quote: string | null;   // Offending snippet from original input, or null if global
  reason: string;         // Concise diagnosis reason
  suggestion: string;     // Concrete actionable fix
  ruleId?: string;        // Local engine rule ID for deterministic fixing
}

export interface RequirementMetric {
  name: string;
  note: string;
}

export interface SuspectedTypo {
  quote: string;
  suggestion: string;
  reason: string;
}

export interface RequirementAnalysis {
  taskType: string;
  objective: string;
  steps: string[];
  dimensions: string[];
  metrics: RequirementMetric[];
  suspectedTypos: SuspectedTypo[];
  openQuestions: string[];
}

export interface DiagnosisResult {
  score: number;              // 0-100 clarity score
  summary: string;            // Single-line verdict
  issues: PromptIssue[];
  optimized_concise: string;  // 精简版: High-density pure de-noised rewrite
  optimized_strict: string;   // 兼容字段: 与普通版 (Standard) 对齐
  optimized_standard?: string; // 普通版: 日常平衡版（去噪 + 明确输入/输出 + 关键约束）
  optimized_detailed?: string; // 详细版: 工程级完整契约（目标/输入规范/执行约束/输出格式/自检清单）
  detected_inputs?: string[];  // 识别到的输入类型标签
  detected_outputs?: string[]; // 识别到的输出形态标签
  requirements?: RequirementAnalysis; // 原生结构化需求分析
  suggested_constraints?: string[];   // 可选附加约束（默认不塞进正文，由用户按需勾选）
  constraint_strictness?: ConstraintStrictness;
  attachment_exec_mode?: AttachmentExecMode;
}

export interface ApiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface ApiProfile extends ApiConfig {
  id: string;
  label: string;
}

export type AnalysisSource = 'example' | 'local' | 'llm';

export interface AnalysisUsage {
  latencyMs?: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  input: string;
  scenario: Scenario;
  source: AnalysisSource;
  model?: string;
  usage?: AnalysisUsage;
  result: DiagnosisResult;
}

export interface LocalHint {
  id: string;
  ruleId: string;
  type: IssueType;
  label: string;
  quote: string | null;
  reason: string;
  suggestion: string;
  start?: number;
  end?: number;
}

export interface ExamplePrompt {
  id: string;
  title: Record<Locale, string>;
  tag: Record<Locale, string>;
  scenario: Scenario;
  input: Record<Locale, string>;
  result: Record<Locale, DiagnosisResult>;
}

export interface CompareEntry {
  profileId: string;
  label: string;
  model: string;
  status: 'loading' | 'success' | 'error';
  result?: DiagnosisResult;
  usage?: AnalysisUsage;
  error?: string;
}

export type ThemeMode = 'dark' | 'light';

export type EngineMode = 'native' | 'byok';

export type OutputTab = 'issues' | 'concise' | 'standard' | 'detailed' | 'requirements' | 'diff';
export type DiffTarget = 'concise' | 'standard' | 'detailed';
export type DiffGranularity = 'word' | 'char';
export type DiffLayout = 'unified' | 'split';

export const ISSUE_TYPE_STYLE: Record<
  IssueType,
  {
    textClass: string;
    badgeClass: string;
    dotClass: string;
    chipClass: string;
  }
> = {
  conflict: {
    textClass: 'text-[#c9373d] dark:text-[#f27c80]',
    badgeClass:
      'border-[#e5484d]/25 bg-[#e5484d]/[0.08] text-[#b4292e] dark:text-[#f58a8d]',
    dotClass: 'bg-[#e5484d]',
    chipClass:
      'border-[#e5484d]/20 bg-[#e5484d]/[0.06] text-[#a5282c] hover:bg-[#e5484d]/[0.12] dark:text-[#f5979a]',
  },
  vague_term: {
    textClass: 'text-[#9e6a03] dark:text-[#e9bd5c]',
    badgeClass:
      'border-[#d99b1e]/30 bg-[#d99b1e]/[0.08] text-[#8a5b00] dark:text-[#ecc368]',
    dotClass: 'bg-[#d99b1e]',
    chipClass:
      'border-[#d99b1e]/25 bg-[#d99b1e]/[0.06] text-[#825600] hover:bg-[#d99b1e]/[0.12] dark:text-[#ecc977]',
  },
  redundant_fluff: {
    textClass: 'text-[#555cc9] dark:text-[#a4acf8]',
    badgeClass:
      'border-[#6e77df]/28 bg-[#6e77df]/[0.08] text-[#454cb5] dark:text-[#abb2f9]',
    dotClass: 'bg-[#6e77df]',
    chipClass:
      'border-[#6e77df]/22 bg-[#6e77df]/[0.06] text-[#4349ad] hover:bg-[#6e77df]/[0.12] dark:text-[#b4bbfa]',
  },
  missing_constraint: {
    textClass: 'text-[#b44c2e] dark:text-[#f0a084]',
    badgeClass:
      'border-[#d96b47]/28 bg-[#d96b47]/[0.08] text-[#a44124] dark:text-[#f0a68b]',
    dotClass: 'bg-[#d96b47]',
    chipClass:
      'border-[#d96b47]/22 bg-[#d96b47]/[0.06] text-[#9b3d22] hover:bg-[#d96b47]/[0.12] dark:text-[#f2ae96]',
  },
  missing_format: {
    textClass: 'text-[#2b6cb0] dark:text-[#86bcf5]',
    badgeClass:
      'border-[#3b82d6]/28 bg-[#3b82d6]/[0.08] text-[#235d99] dark:text-[#8fc1f6]',
    dotClass: 'bg-[#3b82d6]',
    chipClass:
      'border-[#3b82d6]/22 bg-[#3b82d6]/[0.06] text-[#225891] hover:bg-[#3b82d6]/[0.12] dark:text-[#98c6f7]',
  },
};
