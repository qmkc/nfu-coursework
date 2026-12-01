// 所有 id 都是 UUID 字串，不是自增整數，避免從 id 猜出資料量。
export type User = {
  id: string;
  email: string;
  displayName: string;
};

export type Role = 'user' | 'assistant';

export type Attachment = {
  id: string;
  url: string;
  mimeType: string;
  filename: string;
};

export type Message = {
  id: string;
  conversationId: string;
  role: Role;
  content: string;
  provider: string | null;
  model: string | null;
  createdAt: string;
  attachments?: Attachment[];
  // 分支用：伺服器回來的訊息才有，本地樂觀建立的訊息要等回應才補上。
  parentId?: string | null;
  siblingIndex?: number;
  siblingCount?: number;
  siblingIds?: string[];
};

export type Conversation = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  // 只有搜尋結果才有：內容命中的最新訊息 id；純標題命中則為 null。
  matchedMessageId?: string | null;
};

export type ModelInfo = {
  id: string;
  label: string;
};

export type ProviderInfo = {
  id: string;
  label: string;
  models: ModelInfo[];
};

export type ApiError = {
  error: string;
};
