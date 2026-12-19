export type Language = 'zh' | 'en';
export type Theme = 'dark' | 'light';

export type CleanMode = 'trim' | 'skeleton' | 'humanize' | 'bullet_brief';
export type EngineMode = 'auto' | 'local' | 'llm';
export type Strictness = 'gentle' | 'balanced' | 'ruthless';

export type SlopCategory =
  | 'opening_closing_fluff'
  | 'transition_cliche'
  | 'empty_claim'
  | 'hedging'
  | 'repetition'
  | 'structural_tell';

export type SlopSeverity = 1 | 2 | 3;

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
  /** Minimum strictness required to strip/rewrite automatically in local mode */
  stripAt?: Strictness;
  /** Strip the entire clause/sentence containing this match when cleaning */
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
  stripAt?: Strictness;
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
  /** Coefficient of variation of sentence lengths; lower values look more robotic */
  burstinessCV: number;
  concreteFactCount: number;
  /** Concrete signals per 100 word-equivalents (0-100 scale) */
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
  // Enriched v0.2 metadata
  engine?: 'local' | 'llm' | 'demo';
  mode?: CleanMode;
  strictness?: Strictness;
  language?: Language;
  model?: string;
  latencyMs?: number;
  category_breakdown?: CategoryBreakdown;
  metrics_before?: TextMetrics;
  metrics_after?: TextMetrics;
  follow_up_questions?: string[];
  warnings?: string[];
}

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
  docsUrl?: string;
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
  strictness: Strictness;
  sessionOnlyKeys: boolean;
  customRules: CustomRule[];
  whitelist: string[];
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  title: string;
  language: Language;
  mode: CleanMode;
  engine: 'local' | 'llm' | 'demo';
  slopScore: number;
  compressionPct: number;
  inputText: string;
  result: CleanerResult;
  pinned?: boolean;
}

export interface BuiltinExample {
  id: string;
  lang: Language;
  tag: string;
  title: string;
  subtitle: string;
  input: string;
  result: CleanerResult;
}

export interface BatchItem {
  id: string;
  label: string;
  input: string;
  status: 'pending' | 'running' | 'done' | 'error';
  result?: CleanerResult;
  error?: string;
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
