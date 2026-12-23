import type { AttachmentKind, AttachmentRole, Locale, PromptAttachment } from './types';

export const MAX_ATTACHMENTS = 12;
export const MAX_TEXT_PER_FILE = 40_000;
export const MAX_TOTAL_ATTACHMENT_CHARS = 80_000;
export const MAX_IMAGE_SIDE_PX = 1280;
export const SUPPORTED_ATTACHMENT_ACCEPT =
  '.pdf,.docx,.doc,.txt,.md,.markdown,.csv,.tsv,.json,.xml,.yaml,.yml,.log,.sql,.ts,.tsx,.js,.jsx,.py,.html,.css,.png,.jpg,.jpeg,.webp,.gif,.bmp';

export const ATTACHMENT_ROLE_LABELS: Record<Locale, Record<AttachmentRole, string>> = {
  zh: {
    spec: '任务要求/规范',
    data: '原始数据/材料',
    reference: '参考样例',
    draft: '待改稿件',
    template: '输出模板',
    screenshot: '截图/图像',
  },
  en: {
    spec: 'Task Spec',
    data: 'Source Data',
    reference: 'Reference',
    draft: 'Draft to Edit',
    template: 'Output Template',
    screenshot: 'Screenshot',
  },
};

export function detectAttachmentKind(name: string, mimeType = ''): AttachmentKind {
  const lower = name.toLowerCase();
  const mime = mimeType.toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/.test(lower)) return 'image';
  if (mime === 'application/pdf' || lower.endsWith('.pdf')) return 'pdf';
  if (
    mime.includes('wordprocessingml') ||
    mime === 'application/msword' ||
    /\.(docx|doc)$/.test(lower)
  ) {
    return 'word';
  }
  return 'text';
}

export function guessAttachmentRole(
  name: string,
  kind: AttachmentKind,
  sampleText = '',
): AttachmentRole {
  if (kind === 'image') return 'screenshot';
  const hay = `${name}\n${sampleText.slice(0, 600)}`.toLowerCase();
  if (/模板|template|格式要求|排版要求|样表/.test(hay)) return 'template';
  if (/需求|要求|规范|说明书|任务书|brief|spec|prd|rfc|guideline|rubric|requirements?|assignment|题目|评分标准/.test(hay)) {
    return 'spec';
  }
  if (/参考|样例|示例|范文|sample|example|reference|benchmark/.test(hay)) return 'reference';
  if (/草稿|初稿|修改|润色|待改|draft|manuscript|v\d+/.test(hay)) return 'draft';
  if (/数据|报表|明细|统计|日志|表格|清单|csv|excel|log|data|dataset|metrics|report/.test(hay)) {
    return 'data';
  }
  return kind === 'word' || kind === 'pdf' ? 'spec' : 'data';
}

function makeAttachmentId(name: string): string {
  return `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}-${name.slice(0, 12).replace(/\W+/g, '')}`;
}

function truncateText(raw: string): { text: string; charCount: number; truncated: boolean } {
  const cleaned = raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
  if (cleaned.length <= MAX_TEXT_PER_FILE) {
    return { text: cleaned, charCount: cleaned.length, truncated: false };
  }
  return {
    text: cleaned.slice(0, MAX_TEXT_PER_FILE),
    charCount: cleaned.length,
    truncated: true,
  };
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read image data URL.'));
    reader.readAsDataURL(file);
  });
}

async function loadImagePreview(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  const rawUrl = await readFileAsDataUrl(file);
  // Keep small images untouched; resize large screenshots so API payloads stay crisp & compact
  if (file.size <= 260_000 || typeof document === 'undefined' || typeof Image === 'undefined') {
    return { dataUrl: rawUrl, mimeType: file.type || 'image/png' };
  }
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = rawUrl;
    });
    const maxDim = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
    if (!maxDim || maxDim <= MAX_IMAGE_SIDE_PX) {
      return { dataUrl: rawUrl, mimeType: file.type || 'image/png' };
    }
    const scale = MAX_IMAGE_SIDE_PX / maxDim;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return { dataUrl: rawUrl, mimeType: file.type || 'image/png' };
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const compressed = canvas.toDataURL('image/jpeg', 0.84);
    return { dataUrl: compressed, mimeType: 'image/jpeg' };
  } catch {
    return { dataUrl: rawUrl, mimeType: file.type || 'image/png' };
  }
}

async function extractPdfText(file: File): Promise<{ text: string; pageCount: number }> {
  const pdfjs = await import('pdfjs-dist');
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  if (pdfjs.GlobalWorkerOptions && workerMod?.default) {
    pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
  }
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;
  const pages: string[] = [];
  let totalLen = 0;

  for (let i = 1; i <= pageCount; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const lines = content.items
      .map((item) => ('str' in item && typeof item.str === 'string' ? item.str : ''))
      .filter(Boolean)
      .join(' ')
      .replace(/[ \t]+/g, ' ')
      .trim();
    if (lines) {
      pages.push(`[Page ${i}] ${lines}`);
      totalLen += lines.length;
    }
    if (totalLen > MAX_TEXT_PER_FILE * 1.2) break;
  }

  return { text: pages.join('\n\n'), pageCount };
}

async function extractDocxText(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const res = await mammoth.extractRawText({ arrayBuffer });
  return res.value ?? '';
}

/**
 * Extracts text or compact preview locally in the browser/Tauri WebView (zero backend upload).
 */
export async function parseAttachmentFile(file: File, locale: Locale = 'zh'): Promise<PromptAttachment> {
  const name = file.name || (file.type.startsWith('image/') ? 'screenshot.png' : 'attachment.txt');
  const kind = detectAttachmentKind(name, file.type);
  const id = makeAttachmentId(name);

  if (kind === 'image') {
    try {
      const { dataUrl, mimeType } = await loadImagePreview(file);
      return {
        id,
        name,
        kind: 'image',
        role: 'screenshot',
        sizeBytes: file.size,
        status: 'image_only',
        extractedText: '',
        charCount: 0,
        previewDataUrl: dataUrl,
        mimeType,
      };
    } catch (err) {
      return {
        id,
        name,
        kind: 'image',
        role: 'screenshot',
        sizeBytes: file.size,
        status: 'error',
        extractedText: '',
        charCount: 0,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  if (kind === 'word' && name.toLowerCase().endsWith('.doc') && !name.toLowerCase().endsWith('.docx')) {
    return {
      id,
      name,
      kind: 'word',
      role: guessAttachmentRole(name, 'word'),
      sizeBytes: file.size,
      status: 'error',
      extractedText: '',
      charCount: 0,
      error:
        locale === 'zh'
          ? '暂不支持旧版 .doc 二进制格式，请另存为 .docx 或 PDF 后再导入'
          : 'Legacy binary .doc is not supported locally — save as .docx or PDF first.',
    };
  }

  try {
    let rawText = '';
    let pageCount: number | undefined;
    if (kind === 'pdf') {
      const pdfRes = await extractPdfText(file);
      rawText = pdfRes.text;
      pageCount = pdfRes.pageCount;
    } else if (kind === 'word') {
      rawText = await extractDocxText(file);
    } else {
      rawText = await file.text();
    }

    const { text, charCount, truncated } = truncateText(rawText);
    const isScannedPdf =
      kind === 'pdf' && Boolean(pageCount && pageCount > 0) && charCount < Math.max(40, (pageCount ?? 1) * 18);

    return {
      id,
      name,
      kind,
      role: guessAttachmentRole(name, kind, text),
      sizeBytes: file.size,
      status: isScannedPdf ? 'scanned_pdf' : 'ready',
      extractedText: text,
      charCount,
      ...(pageCount ? { pageCount } : {}),
      ...(truncated ? { truncated } : {}),
    };
  } catch (err) {
    return {
      id,
      name,
      kind,
      role: guessAttachmentRole(name, kind),
      sizeBytes: file.size,
      status: 'error',
      extractedText: '',
      charCount: 0,
      error:
        err instanceof Error
          ? err.message
          : locale === 'zh'
            ? '文件解析失败'
            : 'Failed to read file',
    };
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10_240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Formats a compact manifest of attached files for inserting directly into compiled prompts.
 */
export function buildAttachmentManifestLines(
  attachments: PromptAttachment[],
  locale: Locale,
): string[] {
  return attachments.map((att, idx) => {
    const roleLabel = ATTACHMENT_ROLE_LABELS[locale][att.role];
    const meta: string[] = [];
    if (att.pageCount) meta.push(locale === 'zh' ? `${att.pageCount} 页` : `${att.pageCount}p`);
    if (att.status === 'scanned_pdf') {
      meta.push(locale === 'zh' ? '扫描件/纯图 PDF，需视觉识别' : 'scanned/image PDF — visual read required');
    } else if (att.status === 'image_only') {
      meta.push(locale === 'zh' ? '截图，需看图识别' : 'image — read visually');
    } else if (att.status === 'error') {
      meta.push(locale === 'zh' ? '本地未读取成功，请在对话端直接上传' : 'read failed locally — attach directly in chat');
    } else if (att.truncated) {
      meta.push(locale === 'zh' ? `已节选前 ${MAX_TEXT_PER_FILE} 字` : `truncated to ${MAX_TEXT_PER_FILE} chars`);
    }
    const suffix = meta.length > 0 ? `（${meta.join('，')}）` : '';
    return `${idx + 1}. \`${att.name}\` — ${roleLabel}${suffix}`;
  });
}

/**
 * Combines extracted text across attachments with safe total budget for local requirements/LLM analysis.
 */
export function buildAttachmentsContextBlock(attachments: PromptAttachment[]): string {
  if (attachments.length === 0) return '';
  let budget = MAX_TOTAL_ATTACHMENT_CHARS;
  const blocks: string[] = [];

  for (const att of attachments) {
    if (att.status === 'ready' && att.extractedText.trim()) {
      const perFileBudget = Math.min(att.extractedText.length, budget);
      const snippet = perFileBudget > 0 ? att.extractedText.slice(0, perFileBudget) : '';
      budget = Math.max(0, budget - snippet.length);
      const truncFlag = perFileBudget < att.extractedText.length || att.truncated ? ' truncated="true"' : '';
      blocks.push(
        `<attached_file name="${att.name.replace(/"/g, "'")}" kind="${att.kind}" role="${att.role}" status="${att.status}"${truncFlag}>\n${snippet}\n</attached_file>`,
      );
    } else {
      const note =
        att.status === 'image_only'
          ? '[Image attachment — inspect visually if vision is enabled; otherwise note it must be attached directly in the target AI chat.]'
          : att.status === 'scanned_pdf'
            ? '[Scanned/image-based PDF — minimal selectable text extracted locally; target AI must read visually/OCR.]'
            : `[Unreadable locally: ${att.error ?? 'error'}]`;
      blocks.push(
        `<attached_file name="${att.name.replace(/"/g, "'")}" kind="${att.kind}" role="${att.role}" status="${att.status}">\n${note}\n</attached_file>`,
      );
    }
  }

  return blocks.join('\n\n');
}

/**
 * Extracts raw plain text from spec/data/draft attachments to enrich local requirements analysis.
 */
export function getCombinedAttachmentText(attachments: PromptAttachment[], limit = 12_000): string {
  const parts: string[] = [];
  let used = 0;
  // Prioritize task-spec files first so requirements live at the front of the budget
  const sorted = [...attachments].sort((a, b) => {
    const order: Record<AttachmentRole, number> = {
      spec: 0,
      template: 1,
      draft: 2,
      data: 3,
      reference: 4,
      screenshot: 5,
    };
    return order[a.role] - order[b.role];
  });
  for (const att of sorted) {
    if (att.status !== 'ready' || !att.extractedText.trim()) continue;
    const take = Math.min(att.extractedText.length, limit - used);
    if (take <= 0) break;
    parts.push(`[${att.name}]\n${att.extractedText.slice(0, take)}`);
    used += take;
  }
  return parts.join('\n\n');
}
