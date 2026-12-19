import { CleanMode, Language, Strictness } from './types';

function getModeInstruction(mode: CleanMode, lang: Language): string {
  if (lang === 'zh') {
    switch (mode) {
      case 'trim':
        return '模式 = 精简去水（trim）：保留原作者的核心事实、观点与自然语气，删除客套开场/结尾、机械过渡词、空洞大词、重复表达和免责废话。';
      case 'skeleton':
        return '模式 = 信息骨架（skeleton）：把全文压缩为极高信息密度的专家备忘录，使用 Markdown 分段（## 核心结论、## 支撑事实、## 隐含假设与缺口）。每条不超过一句话。';
      case 'humanize':
        return '模式 = 去 AI 味改写（humanize）：重写为像人类资深工程师/编辑写的文字，打破机械排比和均匀句长，用短句和主动动词，去掉“不仅是…更是…”和过度加粗列表。';
      case 'bullet_brief':
        return '模式 = 决策简报（bullet_brief）：只输出 3–5 条可执行要点（Markdown 列表），第一条必须是明确结论或行动建议，其余为关键数据与最大风险。';
    }
  }
  switch (mode) {
    case 'trim':
      return 'Mode = trim: Preserve core facts, stance, and natural voice while surgically removing sycophantic openers/closers, mechanical transitions, buzzwords, redundancy, and filler disclaimers.';
    case 'skeleton':
      return 'Mode = skeleton: Distill the text into an ultra-dense executive memo using Markdown headings (## Core Conclusion, ## Verifiable Facts, ## Assumptions & Evidence Gaps). One crisp line per item.';
    case 'humanize':
      return 'Mode = humanize: Rewrite to read like a sharp human specialist—vary sentence length, prefer active verbs and concrete nouns, eliminate "not just X, but Y", excessive em-dashes, and bold-lead bullet spam.';
    case 'bullet_brief':
      return 'Mode = bullet_brief: Output strictly 3–5 actionable Markdown bullets. Lead with the core decision/conclusion, followed by verifiable metrics and the biggest unresolved risk.';
  }
}

function getStrictnessInstruction(strictness: Strictness, lang: Language): string {
  if (lang === 'zh') {
    if (strictness === 'gentle') return '力度 = 轻度：仅删除明显客套、免责与最刺眼的黑话，尽量维持原句结构。';
    if (strictness === 'ruthless') return '力度 = 狠辣：一切无数据支撑、不可证伪、重复或模糊的表述全部剔除或标注为缺口，宁短勿水。';
    return '力度 = 均衡：删除所有套话与冗余修饰，把空洞断言移入 assumptions_or_gaps。';
  }
  if (strictness === 'gentle') return 'Strictness = gentle: Strip only blatant pleasantries, disclaimers, and worst buzzwords while preserving structure.';
  if (strictness === 'ruthless') return 'Strictness = ruthless: Cut every unverified claim, repetition, hedge, or puffery. Keep only falsifiable facts and concrete actions.';
  return 'Strictness = balanced: Strip all fluff and padding; move unsupported grand claims into assumptions_or_gaps.';
}

export function buildSystemPrompt(
  lang: Language,
  mode: CleanMode,
  strictness: Strictness
): string {
  const modeRule = getModeInstruction(mode, lang);
  const strictRule = getStrictnessInstruction(strictness, lang);

  if (lang === 'zh') {
    return `你是一位冷酷克制、重证据的资深编辑与信息去噪器（AI Slop Cleaner）。
任务：把用户提供的文本中的“AI 味、客套话、情绪安抚、对称八股、职场黑话、车轱辘话、和稀泥”彻底识别并剥离，输出高信息密度的结果。

核心准则：
1. 零容忍客套、免责声明与鸡汤升华，output 必须像人类专家的简短备忘录。
2. 绝不捏造原文中不存在的数字、日期或引用。
3. skeleton.key_facts 只能放入具体、可证伪的事实/数据/明确承诺；没有数据支撑的空话统统归入 issues（empty_claim）或 skeleton.assumptions_or_gaps。
4. ${modeRule}
5. ${strictRule}
6. 严格只返回合法 JSON（不要输出 Markdown 代码块标记以外的文字，也不要输出解释），且所有字段值必须使用简体中文。

JSON Schema：
{
  "slop_score": 0到100的整数（越高越水）,
  "water_ratio_label": "简短评价，如：高含水量 · AI 味扑鼻",
  "cleaned_text": "去噪后的最终正文",
  "skeleton": {
    "core_conclusion": "一句话核心结论",
    "key_facts": ["具体可证伪事实1", "事实2"],
    "assumptions_or_gaps": ["缺乏依据的假设或信息缺口1"]
  },
  "issues": [
    {
      "category": "opening_closing_fluff | transition_cliche | empty_claim | hedging | repetition | structural_tell",
      "severity": 1到3的整数（3最严重）,
      "quote": "原文精确片段",
      "reason": "简短说明为什么是水话/问题"
    }
  ],
  "follow_up_questions": ["如果让原作者补齐证据，应该追问的问题1"]
}`;
  }

  return `You are a ruthless, evidence-first senior editor and AI Slop Cleaner.
Task: Detect and strip AI-isms, sycophantic fluff, canned transitions, buzzwords, both-sides hedging, repetition, and structural templates, producing a high-density result.

Core Rules:
1. Zero tolerance for pleasantries, disclaimers, or motivational wrap-ups. Write like a terse expert memo.
2. NEVER invent statistics, dates, or citations absent from the input.
3. Put ONLY concrete, falsifiable facts/numbers/commitments in skeleton.key_facts. Route unsupported grand claims to issues (empty_claim) or skeleton.assumptions_or_gaps.
4. ${modeRule}
5. ${strictRule}
6. Return STRICT valid JSON only (no prose outside JSON). All text field values MUST be in English.

JSON Schema:
{
  "slop_score": integer 0-100 (higher = more slop/fluff),
  "water_ratio_label": "short verdict label",
  "cleaned_text": "final cleaned text",
  "skeleton": {
    "core_conclusion": "one-sentence core conclusion",
    "key_facts": ["verifiable fact 1", "fact 2"],
    "assumptions_or_gaps": ["unsupported assumption or missing evidence 1"]
  },
  "issues": [
    {
      "category": "opening_closing_fluff | transition_cliche | empty_claim | hedging | repetition | structural_tell",
      "severity": integer 1-3 (3 = most severe),
      "quote": "exact substring from source",
      "reason": "concise explanation of why this is slop"
    }
  ],
  "follow_up_questions": ["sharp follow-up question to obtain missing evidence"]
}`;
}

export function buildUserPrompt(text: string, lang: Language): string {
  return lang === 'zh'
    ? `请对以下原文进行去噪并严格按 JSON Schema 返回：\n\n"""\n${text.trim()}\n"""`
    : `Clean the following text and respond strictly matching the JSON schema:\n\n"""\n${text.trim()}\n"""`;
}
