// Converts the simple HTML Shopify produces (product descriptions, policy pages)
// into a Contentful rich text document. Handles paragraphs, headings, lists,
// links, bold, italic, underline and line breaks; other tags keep their text.
import { parse, NodeType, type HTMLElement, type Node } from "node-html-parser";
import {
  BLOCKS,
  INLINES,
  MARKS,
  type Block,
  type Document,
  type Hyperlink,
  type Inline,
  type Text,
} from "@contentful/rich-text-types";

type InlineNode = Text | Inline;
type Mark = { type: string };

const HEADINGS: Record<string, BLOCKS> = {
  h1: BLOCKS.HEADING_1,
  h2: BLOCKS.HEADING_2,
  h3: BLOCKS.HEADING_3,
  h4: BLOCKS.HEADING_4,
  h5: BLOCKS.HEADING_5,
  h6: BLOCKS.HEADING_6,
};
const MARK_TAGS: Record<string, MARKS> = {
  em: MARKS.ITALIC,
  i: MARKS.ITALIC,
  strong: MARKS.BOLD,
  b: MARKS.BOLD,
  u: MARKS.UNDERLINE,
};
// Tags whose children are blocks; they are unwrapped.
const CONTAINERS = new Set(["div", "section", "article", "body", "html", "main", "blockquote"]);

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));

const text = (value: string, marks: Mark[]): Text => ({
  nodeType: "text",
  value,
  marks: [...marks],
  data: {},
});

const tagOf = (node: Node) =>
  node.nodeType === NodeType.ELEMENT_NODE ? (node as HTMLElement).tagName.toLowerCase() : "";

function inlines(nodes: Node[], marks: Mark[] = []): InlineNode[] {
  const out: InlineNode[] = [];
  for (const node of nodes) {
    if (node.nodeType === NodeType.TEXT_NODE) {
      const value = decode(node.rawText).replace(/\s+/g, " ");
      if (value) out.push(text(value, marks));
      continue;
    }
    if (node.nodeType !== NodeType.ELEMENT_NODE) continue;
    const el = node as HTMLElement;
    const tag = tagOf(el);
    if (tag === "br") {
      out.push(text("\n", marks));
    } else if (tag === "a") {
      const link: Hyperlink = {
        nodeType: INLINES.HYPERLINK,
        data: { uri: el.getAttribute("href") ?? "" },
        content: inlines(el.childNodes, marks).filter(
          (n): n is Text => n.nodeType === "text"
        ),
      };
      if (link.content.length) out.push(link);
    } else if (MARK_TAGS[tag]) {
      const mark = { type: MARK_TAGS[tag] };
      const has = marks.some((m) => m.type === mark.type);
      out.push(...inlines(el.childNodes, has ? marks : [...marks, mark]));
    } else {
      out.push(...inlines(el.childNodes, marks));
    }
  }
  return out;
}

// Trims whitespace at the edges of a run of inline nodes and drops empty runs.
function tidy(nodes: InlineNode[]): InlineNode[] {
  const result = nodes.map((n) => ({ ...n }));
  const first = result[0];
  if (first?.nodeType === "text") first.value = first.value.replace(/^\s+/, "");
  const last = result[result.length - 1];
  if (last?.nodeType === "text") last.value = last.value.replace(/\s+$/, "");
  const kept = result.filter((n) => n.nodeType !== "text" || n.value !== "");
  return kept.some((n) => n.nodeType !== "text" || n.value.trim()) ? kept : [];
}

const paragraph = (content: InlineNode[]): Block => ({
  nodeType: BLOCKS.PARAGRAPH,
  data: {},
  content,
});

function blocks(nodes: Node[]): Block[] {
  const out: Block[] = [];
  let pending: Node[] = [];

  // Loose inline content between blocks becomes its own paragraph.
  const flush = () => {
    const content = tidy(inlines(pending));
    if (content.length) out.push(paragraph(content));
    pending = [];
  };

  for (const node of nodes) {
    const tag = tagOf(node);
    const el = node as HTMLElement;
    if (tag === "p") {
      flush();
      const content = tidy(inlines(el.childNodes));
      if (content.length) out.push(paragraph(content));
    } else if (HEADINGS[tag]) {
      flush();
      const content = tidy(inlines(el.childNodes));
      if (content.length) out.push({ nodeType: HEADINGS[tag], data: {}, content });
    } else if (tag === "ul" || tag === "ol") {
      flush();
      const items: Block[] = el.childNodes
        .filter((child) => tagOf(child) === "li")
        .map((li) => ({
          nodeType: BLOCKS.LIST_ITEM,
          data: {},
          content: blocks((li as HTMLElement).childNodes),
        }))
        .filter((item) => item.content.length > 0);
      if (items.length) {
        out.push({
          nodeType: tag === "ul" ? BLOCKS.UL_LIST : BLOCKS.OL_LIST,
          data: {},
          content: items,
        });
      }
    } else if (tag === "hr") {
      flush();
      out.push({ nodeType: BLOCKS.HR, data: {}, content: [] });
    } else if (CONTAINERS.has(tag)) {
      flush();
      out.push(...blocks(el.childNodes));
    } else {
      pending.push(node);
    }
  }
  flush();
  return out;
}

export function htmlToRichText(html: string): Document {
  const root = parse(html, { comment: false });
  return { nodeType: BLOCKS.DOCUMENT, data: {}, content: blocks(root.childNodes) as Document["content"] };
}

// Plain text of a document, for checks and SEO descriptions.
export function richTextToPlain(doc: Document): string {
  const walk = (node: { nodeType: string; value?: string; content?: unknown[] }): string =>
    node.nodeType === "text"
      ? node.value ?? ""
      : (node.content as (typeof node)[] | undefined)?.map(walk).join(
          node.nodeType === BLOCKS.DOCUMENT ? "\n" : ""
        ) ?? "";
  return walk(doc as never);
}
