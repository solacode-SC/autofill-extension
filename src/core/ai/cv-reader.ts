import JSZip from 'jszip';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export interface ParsedCVFile {
  filename: string;
  mimeType: string;
  base64Pdf?: string;
  extractedText?: string;
  extractedLinks?: string[];
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function resolvePdfWorkerSrc(): string {
  if (typeof chrome !== 'undefined' && chrome.runtime?.getURL) {
    const clean = pdfWorkerUrl.replace(/^\/+/, '');
    if (!clean.startsWith('chrome-extension://') && !clean.startsWith('http')) {
      return chrome.runtime.getURL(clean);
    }
  }
  return pdfWorkerUrl;
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function extractInlineUrls(text: string): string[] {
  const matches = text.match(/(?:https?:\/\/|mailto:)[^\s)>,;"']+/gi) ?? [];
  return matches.map((u) => u.replace(/[.,;!?]+$/, ''));
}

function appendLinksSection(text: string, links: string[]): string {
  const unique = [...new Set(links.map((l) => l.trim()).filter(Boolean))];
  if (unique.length === 0) return text;
  return `${text}\n\nEMBEDDED DOCUMENT LINKS:\n${unique.map((u) => `- ${u}`).join('\n')}`;
}

async function extractPdfTextAndLinks(buffer: ArrayBuffer): Promise<{
  text: string;
  links: string[];
}> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = resolvePdfWorkerSrc();

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer.slice(0)),
    useWorkerFetch: false,
    isEvalSupported: false,
    disableFontFace: true,
  });

  const pdf = await withTimeout(
    loadingTask.promise,
    12_000,
    'PDF parser timed out. Try exporting your CV as DOCX or TXT.'
  );

  const pages: string[] = [];
  const links: string[] = [];
  const maxPages = Math.min(pdf.numPages, 12);

  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter((s) => s.trim().length > 0);
    const pageText = strings.join(' ');
    pages.push(pageText);

    // Extract clickable PDF hyperlink annotations (LinkedIn, GitHub, Portfolio, mailto, etc.)
    try {
      const annotations = (await page.getAnnotations()) as Array<{
        url?: string;
        unsafeUrl?: string;
      }>;
      for (const ann of annotations) {
        const href = ann.url || ann.unsafeUrl;
        if (href && /^(https?:\/\/|mailto:)/i.test(href)) {
          links.push(href);
        }
      }
    } catch {
      // Ignore annotation read errors on individual pages
    }

    links.push(...extractInlineUrls(pageText));
  }

  await pdf.destroy();
  const baseText = pages.join('\n\n').trim();
  const uniqueLinks = [...new Set(links)];
  return {
    text: baseText ? appendLinksSection(baseText, uniqueLinks) : '',
    links: uniqueLinks,
  };
}

async function extractDocxTextAndLinks(buffer: ArrayBuffer): Promise<{
  text: string;
  links: string[];
}> {
  const zip = await JSZip.loadAsync(buffer);
  const docXml = zip.file('word/document.xml');
  if (!docXml) {
    throw new Error('Could not find document content inside DOCX file.');
  }
  const xmlText = await docXml.async('text');
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const paragraphs = Array.from(doc.getElementsByTagName('w:p'));
  const lines = paragraphs
    .map((p) => {
      const runs = Array.from(p.getElementsByTagName('w:t'));
      return runs.map((r) => r.textContent ?? '').join('');
    })
    .filter((line) => line.trim().length > 0);

  const links: string[] = [];

  // Extract external hyperlink targets from DOCX relationships
  const relsFile = zip.file('word/_rels/document.xml.rels');
  if (relsFile) {
    try {
      const relsXml = await relsFile.async('text');
      const relsDoc = parser.parseFromString(relsXml, 'application/xml');
      const rels = Array.from(relsDoc.getElementsByTagName('Relationship'));
      for (const rel of rels) {
        const target = rel.getAttribute('Target') ?? '';
        const mode = rel.getAttribute('TargetMode') ?? '';
        if (mode === 'External' && /^(https?:\/\/|mailto:)/i.test(target)) {
          links.push(target);
        }
      }
    } catch {
      // Ignore rels parse error
    }
  }

  const baseText = lines.join('\n');
  links.push(...extractInlineUrls(baseText));
  const uniqueLinks = [...new Set(links)];

  return {
    text: baseText ? appendLinksSection(baseText, uniqueLinks) : '',
    links: uniqueLinks,
  };
}

export async function readCVFile(file: File): Promise<ParsedCVFile> {
  const maxBytes = 10 * 1024 * 1024; // 10MB limit
  if (file.size > maxBytes) {
    throw new Error('File is too large (max 10 MB).');
  }

  const lower = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    let extractedText = '';
    let extractedLinks: string[] = [];
    try {
      const res = await extractPdfTextAndLinks(buffer);
      extractedText = res.text;
      extractedLinks = res.links;
    } catch {
      extractedText = '';
    }
    const base64Pdf =
      !extractedText || buffer.byteLength < 4 * 1024 * 1024
        ? arrayBufferToBase64(buffer)
        : undefined;

    return {
      filename: file.name,
      mimeType: 'application/pdf',
      base64Pdf,
      extractedText: extractedText || undefined,
      extractedLinks,
    };
  }

  if (
    lower.endsWith('.docx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const res = await extractDocxTextAndLinks(buffer);
    if (!res.text.trim()) {
      throw new Error('The DOCX file appears to be empty.');
    }
    return {
      filename: file.name,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      extractedText: res.text,
      extractedLinks: res.links,
    };
  }

  if (lower.endsWith('.txt') || lower.endsWith('.md') || file.type.startsWith('text/')) {
    const rawText = new TextDecoder().decode(buffer).trim();
    if (!rawText) {
      throw new Error('The text file appears to be empty.');
    }
    const links = [...new Set(extractInlineUrls(rawText))];
    return {
      filename: file.name,
      mimeType: 'text/plain',
      extractedText: appendLinksSection(rawText, links),
      extractedLinks: links,
    };
  }

  throw new Error('Unsupported file type. Please upload a PDF, DOCX, or TXT file.');
}
