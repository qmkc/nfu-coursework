'use client';

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Eye,
  Pencil,
  RotateCcw,
  Sigma,
} from 'lucide-react';
import {
  Streamdown,
  CodeBlock as StreamdownCodeBlock,
  CodeBlockCopyButton,
  useIsCodeFenceIncomplete,
  type HighlightToken,
} from 'streamdown';
import { code as shikiCodePlugin } from '@streamdown/code';
import { cjk as cjkPlugin } from '@streamdown/cjk';
import { createMathPlugin } from '@streamdown/math';
import { mermaid as mermaidPlugin } from '@streamdown/mermaid';
import remarkGfm from 'remark-gfm';
import 'katex/dist/katex.min.css';
import { useColorMode } from '@/lib/color-mode-context';
import { useThrottledValue } from '@/hooks/useThrottledValue';
import { useAuth } from '@/lib/auth-context';
import { remarkHighlight } from '@/lib/remark-highlight';
import { Avatar } from '@/components/ui/Avatar';
import { IconButton } from '@/components/ui/IconButton';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { Tooltip } from '@/components/ui/Tooltip';
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
} from '@/components/ui/ContextMenu';
import type { Message } from '@/lib/types';

// 預設關閉單 "$" 數學語法是為了不誤判金額，但聊天情境公式比金額常見，故開啟
const mathPlugin = createMathPlugin({ singleDollarTextMath: true });

type MessageBubbleProps = {
  message: Message;
  showRegenerate: boolean;
  onEditSave: (newContent: string) => void;
  onRegenerate: () => void;
  onSwitchBranch: (messageId: string) => void;
  highlighted: boolean;
  highlightTerm?: string;
  isGenerating: boolean;
  // 公開分享頁用：隱藏編輯／重新產生／切換分支，只留複製。
  readOnly?: boolean;
};

function svgToDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

// iso 是 UTC 時間（後端有加 "Z"），不帶 timeZone 參數時 toLocaleString 會自動轉成本地時區
function formatMessageTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

// 串流中途的 SVG 常有未閉合標籤，但 <img> 要求合法 XML，這裡補上缺的結束標籤才能即時顯示
function closeUnclosedXmlTags(xml: string): string {
  const stack: string[] = [];
  const n = xml.length;
  let i = 0;
  let truncateAt = n;

  while (i < n) {
    if (xml[i] !== '<') {
      i++;
      continue;
    }

    if (xml.startsWith('<!--', i)) {
      const end = xml.indexOf('-->', i + 4);
      if (end === -1) {
        truncateAt = i;
        break;
      }
      i = end + 3;
      continue;
    }

    if (xml.startsWith('<![CDATA[', i)) {
      const end = xml.indexOf(']]>', i + 9);
      if (end === -1) {
        truncateAt = i;
        break;
      }
      i = end + 3;
      continue;
    }

    if (xml[i + 1] === '?' || xml[i + 1] === '!') {
      const end = xml.indexOf('>', i + 1);
      if (end === -1) {
        truncateAt = i;
        break;
      }
      i = end + 1;
      continue;
    }

    let j = i + 1;
    let quote: string | null = null;
    while (j < n) {
      const ch = xml[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      j++;
    }

    if (j >= n) {
      truncateAt = i;
      break;
    }

    const tagContent = xml.slice(i + 1, j);
    if (tagContent.startsWith('/')) {
      const name = tagContent.slice(1).trim();
      const idx = stack.lastIndexOf(name);
      if (idx !== -1) stack.splice(idx, 1);
    } else if (!tagContent.trimEnd().endsWith('/')) {
      const name = /^([a-zA-Z_:][\w:.-]*)/.exec(tagContent)?.[1];
      if (name) stack.push(name);
    }

    i = j + 1;
  }

  const closingTags = stack
    .slice()
    .reverse()
    .map((tag) => `</${tag}>`)
    .join('');

  return xml.slice(0, truncateAt) + closingTags;
}

function useShikiTokens(
  code: string,
  language: Parameters<typeof shikiCodePlugin.highlight>[0]['language'],
  isIncomplete: boolean,
): HighlightToken[][] | null {
  const [tokens, setTokens] = useState<HighlightToken[][] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const result = shikiCodePlugin.highlight(
      {
        code,
        language,
        isIncomplete,
        themes: shikiCodePlugin.getThemes(),
      },
      (asyncResult) => {
        if (!cancelled) setTokens(asyncResult.tokens);
      },
    );
    if (result) setTokens(result.tokens);
    return () => {
      cancelled = true;
    };
  }, [code, language, isIncomplete]);

  return tokens;
}

function HighlightedCode({
  code,
  tokenLines,
  mode,
}: {
  code: string;
  tokenLines: HighlightToken[][] | null;
  mode: 'light' | 'dark';
}) {
  if (tokenLines == null) {
    return <code className="text-ink">{code}</code>;
  }
  return (
    <code>
      {tokenLines.map((line, lineIndex) => (
        <Fragment key={lineIndex}>
          {line.map((token, tokenIndex) => (
            <span
              key={tokenIndex}
              style={{
                color:
                  mode === 'dark'
                    ? (token.htmlStyle?.['--shiki-dark'] ??
                      token.htmlStyle?.color)
                    : token.htmlStyle?.color,
              }}
            >
              {token.content}
            </span>
          ))}
          {lineIndex < tokenLines.length - 1 ? '\n' : null}
        </Fragment>
      ))}
    </code>
  );
}

function PreviewToolbar({
  language,
  showCode,
  onToggleCode,
  showPreview,
  onTogglePreview,
  copied,
  onCopy,
}: {
  language: string;
  showCode: boolean;
  onToggleCode: () => void;
  showPreview: boolean;
  onTogglePreview: () => void;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="flex items-center justify-between border-b border-line px-3 py-1">
      <span className="text-xs text-muted">{language}</span>
      <div className="flex items-center gap-1">
        <Tooltip label={showCode ? '隱藏程式碼' : '顯示程式碼'}>
          <IconButton size="sm" active={showCode} onClick={onToggleCode}>
            <Code2 size={14} />
          </IconButton>
        </Tooltip>
        <Tooltip label={showPreview ? '隱藏預覽' : '顯示預覽'}>
          <IconButton size="sm" active={showPreview} onClick={onTogglePreview}>
            <Eye size={14} />
          </IconButton>
        </Tooltip>
        <Tooltip label={copied ? '已複製' : '複製程式碼'}>
          <IconButton size="sm" onClick={onCopy}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </IconButton>
        </Tooltip>
      </div>
    </div>
  );
}

function SvgPreview({
  code,
  isGenerating,
}: {
  code: string;
  isGenerating: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [showCode, setShowCode] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [imageFailed, setImageFailed] = useState(false);
  const { mode } = useColorMode();

  const throttledCode = useThrottledValue(code, 200);
  const tokenLines = useShikiTokens(throttledCode, 'xml', isGenerating);
  const previewSvg = closeUnclosedXmlTags(throttledCode);

  useEffect(() => {
    setImageFailed(false);
  }, [previewSvg]);

  const canPreview = showPreview && !imageFailed;

  const displayCode = showCode || !canPreview;
  const bothVisible = displayCode && canPreview;

  async function handleCopy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-bg not-prose">
      <PreviewToolbar
        language="svg"
        showCode={showCode}
        onToggleCode={() => setShowCode((v) => !v)}
        showPreview={showPreview}
        onTogglePreview={() => setShowPreview((v) => !v)}
        copied={copied}
        onCopy={handleCopy}
      />

      <div className={bothVisible ? 'grid grid-cols-1 sm:grid-cols-2' : ''}>
        {displayCode && (
          <pre
            className="m-0 overflow-auto p-3"
            style={{
              maxHeight: 320,
              fontFamily: 'inherit',
              fontSize: '0.85em',
            }}
          >
            <HighlightedCode
              code={throttledCode}
              tokenLines={tokenLines}
              mode={mode}
            />
          </pre>
        )}

        {canPreview && (
          <img
            src={svgToDataUrl(previewSvg)}
            alt="SVG 預覽"
            onError={() => setImageFailed(true)}
            className={`h-80 w-full bg-white object-contain p-4 ${
              bothVisible
                ? 'border-t border-line sm:border-l sm:border-t-0'
                : ''
            }`}
          />
        )}
      </div>
    </div>
  );
}

function MermaidPreview({
  code,
  isGenerating,
}: {
  code: string;
  isGenerating: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [showCode, setShowCode] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [svg, setSvg] = useState<string | null>(null);
  const [renderFailed, setRenderFailed] = useState(false);
  const { mode } = useColorMode();
  const diagramId = useRef(
    `mermaid-preview-${Math.random().toString(36).slice(2)}`,
  );

  const throttledCode = useThrottledValue(code, 300);
  const tokenLines = useShikiTokens(throttledCode, 'mermaid', isGenerating);

  useEffect(() => {
    let cancelled = false;
    const instance = mermaidPlugin.getMermaid({
      // 明確釘住 strict（套件預設也是，但不依賴它）：避免升級後預設跑掉，
      // 讓下面的 dangerouslySetInnerHTML 被 AI 回應內容注入腳本。
      securityLevel: 'strict',
      theme: mode === 'dark' ? 'dark' : 'default',
    });
    instance
      .render(diagramId.current, throttledCode)
      .then(({ svg: rendered }) => {
        if (cancelled) return;
        setSvg(rendered);
        setRenderFailed(false);
      })
      .catch(() => {
        // 串流中語法本就不完整，沿用上次畫出的圖；串流結束後仍失敗才算錯誤
        if (!cancelled && !isGenerating) setRenderFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [throttledCode, mode, isGenerating]);

  const canPreview = showPreview && svg != null;
  const displayCode = showCode || !canPreview;
  const bothVisible = displayCode && canPreview;

  async function handleCopy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-bg not-prose">
      <PreviewToolbar
        language="mermaid"
        showCode={showCode}
        onToggleCode={() => setShowCode((v) => !v)}
        showPreview={showPreview}
        onTogglePreview={() => setShowPreview((v) => !v)}
        copied={copied}
        onCopy={handleCopy}
      />

      <div className={bothVisible ? 'grid grid-cols-1 sm:grid-cols-2' : ''}>
        {displayCode && (
          <pre
            className="m-0 overflow-auto p-3"
            style={{
              maxHeight: 320,
              fontFamily: 'inherit',
              fontSize: '0.85em',
            }}
          >
            <HighlightedCode
              code={throttledCode}
              tokenLines={tokenLines}
              mode={mode}
            />
          </pre>
        )}

        {canPreview && (
          <div
            className={`overflow-auto bg-bg p-4 ${
              bothVisible
                ? 'border-t border-line sm:border-l sm:border-t-0'
                : ''
            }`}
            style={{ maxHeight: 320 }}
            // 這是 mermaid 自己產生並轉義過的 SVG，不是未過濾的使用者輸入
            dangerouslySetInnerHTML={{ __html: svg ?? '' }}
          />
        )}

        {!canPreview && !isGenerating && renderFailed && (
          <p className="p-3 text-xs text-danger">圖表語法錯誤，無法預覽。</p>
        )}
      </div>
    </div>
  );
}

// sandbox 只給 allow-scripts、不給 allow-same-origin，iframe 內的程式碼無法碰到 cookie 或主站資料
function LiveHtmlPreview({
  code,
  isGenerating,
}: {
  code: string;
  isGenerating: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const { mode } = useColorMode();

  const throttledCode = useThrottledValue(code, 300);
  const tokenLines = useShikiTokens(throttledCode, 'html', isGenerating);

  const bothVisible = showCode && showPreview;

  async function handleCopy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-bg not-prose">
      <PreviewToolbar
        language="html:live"
        showCode={showCode}
        onToggleCode={() => setShowCode((v) => !v)}
        showPreview={showPreview}
        onTogglePreview={() => setShowPreview((v) => !v)}
        copied={copied}
        onCopy={handleCopy}
      />

      <div className={bothVisible ? 'grid grid-cols-1 sm:grid-cols-2' : ''}>
        {showCode && (
          <pre
            className="m-0 overflow-auto p-3"
            style={{
              maxHeight: 448,
              fontFamily: 'inherit',
              fontSize: '0.85em',
            }}
          >
            <HighlightedCode
              code={throttledCode}
              tokenLines={tokenLines}
              mode={mode}
            />
          </pre>
        )}

        {showPreview && (
          <iframe
            srcDoc={throttledCode}
            sandbox="allow-scripts"
            title="互動預覽"
            className={`h-112 w-full bg-white ${
              bothVisible
                ? 'border-t border-line sm:border-l sm:border-t-0'
                : ''
            }`}
          />
        )}
      </div>
    </div>
  );
}

function CodeBlock({
  className,
  children,
  isGenerating,
}: {
  className?: string;
  children?: ReactNode;
  isGenerating: boolean;
}) {
  const isIncomplete = useIsCodeFenceIncomplete();
  // 用 \S+ 而非 \w+，否則 "html:live" 這種帶變體名稱的標籤冒號後會被截斷
  const languageTag = /language-(\S+)/.exec(className ?? '')?.[1];
  const code = String(children ?? '').replace(/\n$/, '');

  if (!languageTag) {
    return <code className={className}>{children}</code>;
  }

  const [language, variant] = languageTag.split(':');

  const isSvg =
    language === 'svg' ||
    (language === 'xml' && /^\s*(<\?xml[^>]*\?>\s*)?<svg[\s>]/i.test(code));

  if (isSvg) {
    return <SvgPreview code={code} isGenerating={isGenerating} />;
  }

  if (language === 'mermaid') {
    return <MermaidPreview code={code} isGenerating={isGenerating} />;
  }

  // 只有明確標成 "html:live" 才即時執行，一般 ```html 只顯示程式碼
  if (language === 'html' && variant === 'live') {
    return <LiveHtmlPreview code={code} isGenerating={isGenerating} />;
  }

  return (
    <StreamdownCodeBlock
      code={code}
      language={language}
      isIncomplete={isIncomplete}
    >
      <CodeBlockCopyButton />
    </StreamdownCodeBlock>
  );
}

export function MessageBubble({
  message,
  showRegenerate,
  onEditSave,
  onRegenerate,
  onSwitchBranch,
  highlighted,
  highlightTerm,
  isGenerating,
  readOnly = false,
}: MessageBubbleProps) {
  const { user } = useAuth();
  const { mode } = useColorMode();
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState(message.content);
  const [copied, setCopied] = useState(false);
  // 右鍵點到的 KaTeX 公式的原始 LaTeX（讀 KaTeX 輸出的 MathML annotation）
  const [mathSource, setMathSource] = useState<string | null>(null);
  const isUser = message.role === 'user';
  const rowRef = useRef<HTMLDivElement>(null);

  function handleContentContextMenu(event: ReactMouseEvent<HTMLDivElement>) {
    const mathEl = (event.target as HTMLElement).closest?.(
      '.katex-display, .katex',
    );
    const tex =
      mathEl?.querySelector('annotation[encoding="application/x-tex"]')
        ?.textContent ?? null;
    setMathSource(tex);
  }

  async function handleCopyMath() {
    if (mathSource) await navigator.clipboard.writeText(mathSource);
  }

  const throttledContent = useThrottledValue(message.content, 150);

  useEffect(() => {
    if (highlighted) {
      rowRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [highlighted]);

  const avatarLetter = (message.model ?? message.provider ?? 'AI')
    .charAt(0)
    .toUpperCase();

  const proseClassName = isUser
    ? 'prose prose-sm prose-invert-chat max-w-none wrap-break-word prose-code:font-normal prose-code:text-[0.85em] prose-code:before:content-none prose-code:after:content-none prose-code:rounded prose-code:bg-accent-contrast/15 prose-img:rounded-lg'
    : 'prose prose-sm prose-chat max-w-none wrap-break-word prose-code:font-normal prose-code:text-[0.85em] prose-code:before:content-none prose-code:after:content-none prose-code:rounded prose-code:bg-ink/5 prose-img:rounded-lg';

  async function handleCopy() {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function handleSave() {
    const trimmed = editValue.trim();
    if (trimmed) onEditSave(trimmed);
    setEditing(false);
  }

  return (
    <div
      ref={rowRef}
      className={`group flex w-full px-3 py-1.5 sm:px-6 ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <ContextMenu>
        <ContextMenuTrigger disabled={editing} asChild>
          <div
            className={`flex w-[90%] min-w-50 max-w-3xl gap-2 ${isUser ? 'justify-end' : ''}`}
            onContextMenu={handleContentContextMenu}
          >
            {!isUser && (
              <Avatar
                size={28}
                variant="outline"
                className="mt-0.5 shrink-0 text-[13px]"
              >
                {avatarLetter}
              </Avatar>
            )}

            <div className={`min-w-0 ${isUser ? '' : 'w-full'}`}>
              {!isUser && (
                <span className="mb-1 block text-xs font-semibold text-muted">
                  {message.model ?? '助理'}
                </span>
              )}

              {message.attachments && message.attachments.length > 0 && (
                <div
                  className={`mb-2 flex flex-wrap gap-2 ${isUser ? 'justify-end' : ''}`}
                >
                  {message.attachments.map((attachment) => (
                    <img
                      key={attachment.id}
                      src={attachment.url}
                      alt={attachment.filename}
                      className="h-30 w-30 rounded-lg border border-line object-cover"
                    />
                  ))}
                </div>
              )}

              {editing ? (
                <div className="flex w-full max-w-130 flex-col gap-2">
                  <Textarea
                    autoFocus
                    maxRows={10}
                    value={editValue}
                    onChange={(event) => setEditValue(event.target.value)}
                    className="rounded-lg border border-line px-3 py-2"
                  />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={handleSave}>
                      儲存並重新產生
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditing(false)}
                    >
                      取消
                    </Button>
                  </div>
                </div>
              ) : message.content ? (
                <div
                  className={`transition-shadow duration-700 ${highlighted ? 'ring-2 ring-accent' : ''} ${
                    isUser
                      ? 'rounded-2xl rounded-br-sm bg-accent px-4 py-2.5 text-accent-contrast'
                      : 'rounded-2xl rounded-bl-sm border border-line bg-surface px-4 py-2.5 text-ink'
                  }`}
                >
                  <div className={proseClassName}>
                    <Streamdown
                      remarkPlugins={[
                        remarkGfm,
                        ...(highlighted && highlightTerm
                          ? [remarkHighlight(highlightTerm)]
                          : []),
                      ]}
                      allowedTags={{ mark: [] }}
                      plugins={{
                        code: shikiCodePlugin,
                        cjk: cjkPlugin,
                        math: mathPlugin,
                        mermaid: mermaidPlugin,
                      }}
                      mermaid={{
                        config: { theme: mode === 'dark' ? 'dark' : 'default' },
                      }}
                      components={{
                        code: (props) => (
                          <CodeBlock {...props} isGenerating={isGenerating} />
                        ),
                        pre: ({ children }) => <>{children}</>,

                        mark: ({ children }) => (
                          <mark className="rounded bg-yellow-300/90 px-0.5 text-black">
                            {children}
                          </mark>
                        ),
                      }}
                    >
                      {throttledContent}
                    </Streamdown>
                  </div>
                </div>
              ) : !isUser ? (
                <div className="rounded-2xl rounded-bl-sm border border-line bg-surface px-4 py-2.5 text-sm text-muted">
                  正在輸入…
                </div>
              ) : null}

              {!editing && (
                <div
                  className={`mt-1 flex items-center gap-0.5 opacity-0 pointer-events-none transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 ${isUser ? 'justify-end' : ''}`}
                >
                  {!readOnly &&
                    message.siblingCount != null &&
                    message.siblingCount > 1 &&
                    message.siblingIds != null &&
                    message.siblingIndex != null && (
                      <div className="mr-1 flex items-center gap-0.5 text-xs text-muted">
                        <IconButton
                          size="sm"
                          disabled={message.siblingIndex <= 0}
                          onClick={() =>
                            onSwitchBranch(
                              message.siblingIds![message.siblingIndex! - 1],
                            )
                          }
                        >
                          <ChevronLeft size={14} />
                        </IconButton>
                        <span>
                          {message.siblingIndex + 1}/{message.siblingCount}
                        </span>
                        <IconButton
                          size="sm"
                          disabled={
                            message.siblingIndex >= message.siblingCount - 1
                          }
                          onClick={() =>
                            onSwitchBranch(
                              message.siblingIds![message.siblingIndex! + 1],
                            )
                          }
                        >
                          <ChevronRight size={14} />
                        </IconButton>
                      </div>
                    )}

                  <Tooltip label={copied ? '已複製' : '複製'}>
                    <IconButton size="sm" onClick={handleCopy}>
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                    </IconButton>
                  </Tooltip>

                  {!readOnly && isUser && (
                    <Tooltip label="編輯並重新產生">
                      <IconButton
                        size="sm"
                        onClick={() => {
                          setEditValue(message.content);
                          setEditing(true);
                        }}
                      >
                        <Pencil size={14} />
                      </IconButton>
                    </Tooltip>
                  )}

                  {!readOnly && !isUser && showRegenerate && (
                    <Tooltip label="重新產生回覆">
                      <IconButton size="sm" onClick={onRegenerate}>
                        <RotateCcw size={14} />
                      </IconButton>
                    </Tooltip>
                  )}

                  <span className="ml-1 whitespace-nowrap text-xs text-muted">
                    {formatMessageTimestamp(message.createdAt)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          {mathSource && (
            <ContextMenuItem onSelect={handleCopyMath}>
              <Sigma size={14} />
              複製數學公式
            </ContextMenuItem>
          )}
          <ContextMenuItem onSelect={handleCopy}>
            <Copy size={14} />
            複製
          </ContextMenuItem>
          {!readOnly && isUser && (
            <ContextMenuItem
              onSelect={() => {
                setEditValue(message.content);
                setEditing(true);
              }}
            >
              <Pencil size={14} />
              編輯並重新產生
            </ContextMenuItem>
          )}
          {!readOnly && !isUser && showRegenerate && (
            <ContextMenuItem onSelect={onRegenerate}>
              <RotateCcw size={14} />
              重新產生回覆
            </ContextMenuItem>
          )}
        </ContextMenuContent>
      </ContextMenu>
    </div>
  );
}
