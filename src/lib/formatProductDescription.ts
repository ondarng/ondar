export type InlineSegment =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "italic"; text: string }
  | { type: "bold-italic"; text: string };

export type DescriptionBlock =
  | { type: "paragraph"; segments: InlineSegment[] }
  | { type: "list"; items: InlineSegment[][] };

function decodeBasicEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Converts legacy markdown (**bold**, *italic*, • bullet) or plain text
 * into clean HTML for the WYSIWYG editor without showing raw asterisks.
 */
export function legacyDescriptionToEditorHtml(raw: string): string {
  if (!raw || !raw.trim()) return "";
  if (/<(b|strong|i|em|ul|ol|li|p|div|br)\b/i.test(raw)) {
    return sanitizeRichDescriptionHtml(raw);
  }

  const lines = raw.split(/\r?\n/);
  const out: string[] = [];
  let inList = false;

  const formatInline = (line: string) =>
    escapeHtml(line)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>");

  for (const line of lines) {
    const trimmed = line.trim();
    const bulletMatch = trimmed.match(/^(?:•|-|\*)\s+(.*)$/);
    if (bulletMatch) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${formatInline(bulletMatch[1])}</li>`);
    } else {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      if (!trimmed) {
        out.push("<p><br></p>");
      } else {
        out.push(`<p>${formatInline(line)}</p>`);
      }
    }
  }
  if (inList) out.push("</ul>");
  return out.join("");
}

/**
 * Strips unsafe tags, scripts, event handlers, and inline styles,
 * keeping only basic formatting tags (strong/b, em/i, ul, ol, li, p, br).
 */
export function sanitizeRichDescriptionHtml(html: string): string {
  if (!html) return "";

  let cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9]+)(?:\s[^>]*)?>/g, (full, rawTag: string) => {
    const tag = rawTag.toLowerCase();
    const isClosing = full.startsWith("</");
    if (tag === "br") return isClosing ? "" : "<br>";
    if (tag === "b" || tag === "strong") return isClosing ? "</strong>" : "<strong>";
    if (tag === "i" || tag === "em") return isClosing ? "</em>" : "<em>";
    if (tag === "ul" || tag === "ol") return isClosing ? "</ul>" : "<ul>";
    if (tag === "li") return isClosing ? "</li>" : "<li>";
    if (tag === "p" || tag === "div") return isClosing ? "</p>" : "<p>";
    return "";
  });

  // Return empty string if there is no visible text content
  const plainCheck = decodeBasicEntities(cleaned.replace(/<[^>]+>/g, "")).trim();
  return plainCheck ? cleaned : "";
}

function parseInlineMarkdownOrText(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", text: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      segments.push({ type: "bold", text: token.slice(2, -2) });
    } else if (token.startsWith("*") && token.endsWith("*")) {
      segments.push({ type: "italic", text: token.slice(1, -1) });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ type: "text", text: text.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ type: "text", text }];
}

function parseInlineHtml(htmlFragment: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const tokenRegex = /(<\/?(?:strong|b|em|i|br)\b[^>]*>)/gi;
  const parts = htmlFragment.split(tokenRegex).filter((p) => p !== "");

  let bold = false;
  let italic = false;

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === "<strong>" || lower === "<b>") {
      bold = true;
      continue;
    }
    if (lower === "</strong>" || lower === "</b>") {
      bold = false;
      continue;
    }
    if (lower === "<em>" || lower === "<i>") {
      italic = true;
      continue;
    }
    if (lower === "</em>" || lower === "</i>") {
      italic = false;
      continue;
    }
    if (lower.startsWith("<br")) {
      segments.push({ type: "text", text: "\n" });
      continue;
    }
    if (lower.startsWith("<")) {
      continue;
    }

    const decoded = decodeBasicEntities(part);
    if (!decoded) continue;

    if (bold && italic) {
      segments.push({ type: "bold-italic", text: decoded });
    } else if (bold) {
      segments.push({ type: "bold", text: decoded });
    } else if (italic) {
      segments.push({ type: "italic", text: decoded });
    } else {
      segments.push(...parseInlineMarkdownOrText(decoded));
    }
  }

  return segments;
}

/**
 * Parses either WYSIWYG HTML or legacy plain/markdown product descriptions
 * into structured blocks for safe React rendering (no dangerouslySetInnerHTML).
 */
export function parseFormattedDescription(raw: string | null | undefined): DescriptionBlock[] {
  if (!raw || !raw.trim()) return [];

  const sanitized = sanitizeRichDescriptionHtml(raw);
  const hasHtml = /<(strong|em|ul|li|p|br)\b/i.test(sanitized);

  if (!hasHtml) {
    const lines = raw.split(/\r?\n/);
    const blocks: DescriptionBlock[] = [];
    let listItems: InlineSegment[][] = [];

    const flushList = () => {
      if (listItems.length > 0) {
        blocks.push({ type: "list", items: listItems });
        listItems = [];
      }
    };

    for (const line of lines) {
      const trimmed = line.trim();
      const bulletMatch = trimmed.match(/^(?:•|-|\*)\s+(.*)$/);
      if (bulletMatch) {
        listItems.push(parseInlineMarkdownOrText(bulletMatch[1]));
      } else {
        flushList();
        if (trimmed) {
          blocks.push({ type: "paragraph", segments: parseInlineMarkdownOrText(line) });
        }
      }
    }
    flushList();
    return blocks;
  }

  const blocks: DescriptionBlock[] = [];
  const blockRegex = /<(ul|ol)[^>]*>([\s\S]*?)<\/\1>|<(p|div)[^>]*>([\s\S]*?)<\/\3>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushLooseFragment = (fragment: string) => {
    const cleaned = decodeBasicEntities(fragment.replace(/<[^>]+>/g, "")).trim();
    if (!cleaned) return;
    const segs = parseInlineHtml(fragment);
    if (segs.length > 0) {
      blocks.push({ type: "paragraph", segments: segs });
    }
  };

  while ((match = blockRegex.exec(sanitized)) !== null) {
    if (match.index > lastIndex) {
      pushLooseFragment(sanitized.slice(lastIndex, match.index));
    }

    if (match[1]) {
      // <ul> or <ol>
      const inner = match[2] || "";
      const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
      const items: InlineSegment[][] = [];
      let liMatch: RegExpExecArray | null;
      while ((liMatch = liRegex.exec(inner)) !== null) {
        const segs = parseInlineHtml(liMatch[1]);
        if (segs.length > 0) items.push(segs);
      }
      if (items.length > 0) {
        blocks.push({ type: "list", items });
      }
    } else if (match[3]) {
      // <p> or <div>
      const inner = match[4] || "";
      const segs = parseInlineHtml(inner);
      if (segs.some((s) => s.text.trim())) {
        blocks.push({ type: "paragraph", segments: segs });
      }
    }

    lastIndex = blockRegex.lastIndex;
  }

  if (lastIndex < sanitized.length) {
    pushLooseFragment(sanitized.slice(lastIndex));
  }

  return blocks;
}
