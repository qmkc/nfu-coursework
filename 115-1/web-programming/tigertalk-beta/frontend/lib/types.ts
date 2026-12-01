// 所有 id 都是 UUID 字串，不是自增整數，避免從 id 猜出資料量。
export type User = {
  id: string;
  email: string;
  displayName: string;
  // 系統裡第一個註冊的帳號會自動成為管理員（後端邏輯）。
  isAdmin: boolean;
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
  // null 代表未分享；非 null 時可用來組出 /share/?token=... 的公開連結。
  shareToken?: string | null;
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

// 管理員頁面用：跟 User 分開定義，因為這裡多了 createdAt，而一般登入狀態不需要它。
export type AdminUser = {
  id: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
  createdAt: string;
};

// 對應 admin_action_logs 的格式。action 刻意不收斂成 union type——前端只是
// 原樣顯示，不需要照它分支處理。
export type AuditLogEntry = {
  id: string;
  adminUserId: string | null;
  adminEmail: string;
  action: string;
  targetUserId: string | null;
  targetEmail: string | null;
  ipAddress: string;
  userAgent: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
};

// 對應 login_audit_logs 的格式；event 是 'login_success'｜'login_failed'｜'logout'。
export type LoginAuditLogEntry = {
  id: string;
  userId: string | null;
  email: string;
  event: string;
  ipAddress: string;
  userAgent: string | null;
  createdAt: string;
};
