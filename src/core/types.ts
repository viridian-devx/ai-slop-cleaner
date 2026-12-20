import type {
  DiagnosisResult as PromptDiagnosisResult,
  Scenario as PromptScenario,
} from './promptlint/types';

export type Language = 'zh' | 'en';
export type Theme = 'light' | 'dark';
export type ActiveModule = 'cleaner' | 'humanizer' | 'grammar' | 'promptlint';
export type EngineMode = 'auto' | 'local' | 'llm';

export type SlopCategory =
  | 'opening_closing_fluff'
  | 'transition_cliche'
  | 'empty_claim'
  | 'hedging'
  | 'repetition'
  | 'structural_tell';

export type SlopSeverity = 1 | 2 | 3;
export type Strictness = 'gentle' | 'balanced' | 'ruthless';

export const SLOP_CATEGORIES: SlopCategory[] = [
  'opening_closing_fluff',
  'transition_cliche',
  'empty_claim',
  'hedging',
  'repetition',
  'structural_tell',
];

export interface SlopIssue {
  id: string;
  category: SlopCategory;
  severity: SlopSeverity;
  quote: string;
  reason: string;
  start?: number;
  end?: number;
  replacement?: string;
  source?: 'rule' | 'algorithm' | 'llm';
}

export interface SlopRule {
  id: string;
  category: SlopCategory;
  severity: SlopSeverity;
  pattern: RegExp;
  reason: string;
  replacement?: string;
  stripAt?: 'gentle' | 'balanced' | 'ruthless';
  stripMode?: 'phrase' | 'sentence' | 'keep_flag';
}

export interface CustomRule {
  id: string;
  lang: Language | 'both';
  category: SlopCategory;
  pattern: string;
  isRegex: boolean;
  severity: SlopSeverity;
  reason: string;
  replacement?: string;
  enabled: boolean;
}

export interface RuleMatch {
  id: string;
  ruleId: string;
  category: SlopCategory;
  severity: SlopSeverity;
  quote: string;
  reason: string;
  start: number;
  end: number;
  replacement?: string;
  stripAt?: 'gentle' | 'balanced' | 'ruthless';
  stripMode?: 'phrase' | 'sentence' | 'keep_flag';
  isCustom?: boolean;
}

export interface TextMetrics {
  chars: number;
  charsNoSpace: number;
  words: number;
  sentences: number;
  paragraphs: number;
  avgSentenceWords: number;
  burstinessCV: number;
  concreteFactCount: number;
  infoDensity: number;
  emDashCount: number;
  boldLeadBulletCount: number;
  bulletCount: number;
  emojiCount: number;
  estimatedReadSeconds: number;
}

export type CategoryBreakdown = Record<
  SlopCategory,
  {
    count: number;
    score: number;
  }
>;

// ---------- Module 1: Slop Cleaner ----------
/**
 * article: Keep complete, flowing, human-readable prose paragraphs (NO bullet lists!).
 * concise_article: Tighter compression while preserving natural article paragraphs.
 * skeleton: Explicit structured summary (Conclusion + Facts + Gaps).
 */
export type CleanMode = 'article' | 'concise_article' | 'skeleton';

export interface InformationSkeleton {
  core_conclusion: string;
  key_facts: string[];
  assumptions_or_gaps: string[];
}

export interface CleanerResult {
  slop_score: number;
  water_ratio_label: string;
  cleaned_text: string;
  skeleton: InformationSkeleton;
  issues: SlopIssue[];
  engine?: 'local' | 'llm' | 'demo';
  mode?: CleanMode;
  language?: Language;
  model?: string;
  latencyMs?: number;
  category_breakdown?: CategoryBreakdown;
  metrics_before?: TextMetrics;
  metrics_after?: TextMetrics;
  follow_up_questions?: string[];
}

// ---------- Module 2: Humanizer ----------
export type RewriteStyle = 'academic' | 'casual' | 'professional';
export type Intensity = 'light' | 'balanced' | 'deep';

export interface LocalMetrics {
  /** Heuristic 0-100 writing-rhythm estimate — NOT an official commercial detector score */
  ai_risk_score: number;
  avg_sentence_len: number;
  /** Standard deviation of sentence lengths (higher = richer rhythm) */
  burstiness: number;
  /** Coefficient of variation (std / mean) */
  burstiness_cv: number;
  /** Paragraph length symmetry (0-100, higher = suspiciously uniform) */
  paragraph_symmetry: number;
  /** Unique-word lexical diversity ratio (0-1) */
  lexical_diversity: number;
  /** Connector / transition word rate per 100 words */
  connector_density: number;
  flagged_words: string[];
  sentence_count: number;
  word_count: number;
}

export interface RewriteResult {
  rewritten_text: string;
  changes_summary: string[];
  preserved_facts_note: string;
  engine?: 'local' | 'llm' | 'demo';
  style?: RewriteStyle;
  intensity?: Intensity;
  language?: Language;
  model?: string;
  latencyMs?: number;
  metrics_before?: LocalMetrics;
  metrics_after?: LocalMetrics;
}

// ---------- Module 3: Grammar Checker ----------
export type GrammarSeverity = 'error' | 'warning' | 'style';
export type GrammarMode = 'strict' | 'polish';

export type GrammarCategory =
  | 'spelling_typo'
  | 'punctuation'
  | 'grammar_structure'
  | 'word_choice'
  | 'awkward_expression';

export const GRAMMAR_CATEGORIES: GrammarCategory[] = [
  'spelling_typo',
  'punctuation',
  'grammar_structure',
  'word_choice',
  'awkward_expression',
];

export interface GrammarIssue {
  id: string;
  severity: GrammarSeverity;
  category: GrammarCategory;
  original: string;
  corrected: string;
  explanation: string;
  start?: number;
  end?: number;
  source?: 'rule' | 'llm';
}

export interface GrammarResult {
  score: number;
  summary: string;
  corrected_text: string;
  issues: GrammarIssue[];
  engine?: 'local' | 'llm' | 'demo';
  mode?: GrammarMode;
  language?: Language;
  model?: string;
  latencyMs?: number;
}

// ---------- Shared Config / History / Diff ----------
export interface ApiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
}

export type ProviderPresetId =
  | 'ollama'
  | 'lmstudio'
  | 'deepseek'
  | 'openai'
  | 'gemini'
  | 'openrouter'
  | 'siliconflow'
  | 'custom';

export interface ProviderPreset {
  id: ProviderPresetId;
  name: string;
  baseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  isLocal: boolean;
  keyRequired: boolean;
}

export interface ApiProfile {
  id: string;
  name: string;
  presetId: ProviderPresetId;
  config: ApiConfig;
}

export interface AppSettings {
  profiles: ApiProfile[];
  activeProfileId: string;
  engineMode: EngineMode;
  sessionOnlyKeys: boolean;
  customRules: CustomRule[];
  whitelist: string[];
}

export interface HistoryEntry {
  id: string;
  module: ActiveModule;
  timestamp: number;
  title: string;
  language: Language;
  engine: 'local' | 'llm' | 'demo';
  primaryMetric: number;
  inputText: string;
  cleanerResult?: CleanerResult;
  humanizerResult?: RewriteResult;
  grammarResult?: GrammarResult;
  promptResult?: PromptDiagnosisResult;
  promptScenario?: PromptScenario;
  pinned?: boolean;
}

export interface CleanerExample {
  id: string;
  lang: Language;
  title: string;
  subtitle: string;
  input: string;
  mode: CleanMode;
  result: CleanerResult;
}

export interface HumanizerExample {
  id: string;
  lang: Language;
  title: string;
  subtitle: string;
  style: RewriteStyle;
  input: string;
  result: RewriteResult;
}

export interface GrammarExample {
  id: string;
  lang: Language;
  title: string;
  subtitle: string;
  mode: GrammarMode;
  input: string;
  result: GrammarResult;
}

export interface DiffToken {
  value: string;
  added?: boolean;
  removed?: boolean;
}

export interface DiffStats {
  added: number;
  removed: number;
  unchanged: number;
}
