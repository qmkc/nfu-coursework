import { apiGet } from './api';
import type { Message } from './types';

// 只用來匯出，不走 useChatStream 的 messages（那邊可能還沒載完舊訊息），自己在這裡分頁撈。
async function fetchFullConversationMessages(
  conversationId: string,
): Promise<Message[]> {
  let all: Message[] = [];
  let beforeId: string | undefined;
  let hasMore = true;

  while (hasMore) {
    const query = beforeId
      ? `conversationId=${conversationId}&beforeId=${beforeId}&limit=200`
      : `conversationId=${conversationId}&limit=200`;
    const data = await apiGet<{ messages: Message[]; hasMore: boolean }>(
      `/messages/list.php?${query}`,
    );
    if (data.messages.length === 0) break;
    all = [...data.messages, ...all];
    hasMore = data.hasMore;
    beforeId = data.messages[0].id;
  }

  return all;
}

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildConversationMarkdown(title: string, messages: Message[]): string {
  const lines = [`# ${title}`, '', `_匯出於 ${formatTimestamp(new Date().toISOString())}_`, ''];

  for (const message of messages) {
    const heading =
      message.role === 'user' ? '### 🧑 使用者' : `### 🤖 ${message.model ?? '助理'}`;
    lines.push('---', '', heading, '', message.content || '_（無文字內容）_');

    for (const attachment of message.attachments ?? []) {
      const url = new URL(attachment.url, window.location.origin).toString();
      lines.push('', `![${attachment.filename}](${url})`);
    }

    lines.push('');
  }

  return lines.join('\n');
}

// 瀏覽器不給 script 直接開「另存」對話框，只能用 <a download> 模擬點擊這招。
function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

// 檔名不能有 / \ : * ? " < > |，乾脆只留中英數字、空白和幾個常見符號。
function sanitizeFilename(title: string): string {
  const cleaned = title.replace(/[/\\:*?"<>|]/g, '').trim();
  return cleaned || '對話';
}

export async function exportConversationAsMarkdown(
  conversationId: string,
  title: string,
): Promise<void> {
  const messages = await fetchFullConversationMessages(conversationId);
  const markdown = buildConversationMarkdown(title, messages);
  downloadTextFile(`${sanitizeFilename(title)}.md`, markdown);
}
