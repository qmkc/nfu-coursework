-- TigerTalk 資料庫結構
-- 匯入方式：docker exec -i tigertalk-mysql mysql -uroot -proot tigertalk < backend/sql/schema.sql

-- 主鍵統一用 PHP 端產生的 UUIDv7（見 backend/lib/Uuid.php），不用自增 id；
-- UUIDv7 開頭即為時間戳記，字串排序就能得知建立先後，分支功能靠這點判斷「哪個較新」。

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  -- 系統裡的第一個帳號（註冊時 users 資料表還是空的）自動設成管理員，
  -- 這樣即使 app.allowRegistration 關掉，也一定留有一條能開通帳號的路。
  is_admin TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS conversations (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  title VARCHAR(255) NOT NULL DEFAULT '新對話',
  -- 公開分享用：NULL 代表未分享；分享連結就是 /share/?token=<share_token>，
  -- 用隨機 token 而非對話 id，避免猜 id 就能看到別人的對話。
  share_token CHAR(32) NULL UNIQUE,
  shared_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_conversations_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_conversations_user (user_id, updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- messages 是樹狀結構，parent_id 指向上一則訊息；編輯／重新產生都只新增兄弟節點，
-- 不刪除舊訊息，conversations.active_leaf_id 記錄目前顯示的是哪個分支。
CREATE TABLE IF NOT EXISTS messages (
  id CHAR(36) PRIMARY KEY,
  conversation_id CHAR(36) NOT NULL,
  parent_id CHAR(36) NULL,
  role ENUM('user', 'assistant') NOT NULL,
  content LONGTEXT NOT NULL,
  provider VARCHAR(50) NULL,
  model VARCHAR(100) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_messages_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  -- 用 SET NULL 而非 CASCADE：自我參照的 CASCADE 會逐層遞迴，
  -- MySQL 限制遞迴深度最多 15 層，稍長的對話就會刪不掉。
  CONSTRAINT fk_messages_parent FOREIGN KEY (parent_id) REFERENCES messages(id) ON DELETE SET NULL,
  INDEX idx_messages_conversation (conversation_id, id),
  INDEX idx_messages_parent (parent_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- active_leaf_id 指向 messages.id，但 conversations 定義在 messages 之前，
-- 所以只能等 messages 建好後再用 ALTER TABLE 補上。
ALTER TABLE conversations
  ADD COLUMN active_leaf_id CHAR(36) NULL,
  ADD CONSTRAINT fk_conversations_active_leaf FOREIGN KEY (active_leaf_id) REFERENCES messages(id) ON DELETE SET NULL;

-- message_id 一開始是 NULL：檔案會先上傳，訊息建立後 messages/send.php 才回填。
CREATE TABLE IF NOT EXISTS attachments (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  message_id CHAR(36) NULL,
  filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INT UNSIGNED NOT NULL,
  storage_path VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_attachments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_attachments_message FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
  INDEX idx_attachments_message (message_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 登入／註冊節流用（見 backend/lib/RateLimiter.php）；key_hash 存的是
-- "login:1.2.3.4" 這種字串的 sha256，不直接存原始 IP／email。
CREATE TABLE IF NOT EXISTS rate_limit_attempts (
  id CHAR(36) PRIMARY KEY,
  key_hash CHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_rate_limit_key_created (key_hash, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 管理操作稽核日誌（見 backend/lib/AuditLog.php）。admin_email／target_email 是
-- 動作發生當下的快照，刻意不只靠 FK 查 users 表——使用者改 email、或帳號後來
-- 被刪除（兩個 FK 都是 ON DELETE SET NULL，不會跟著 CASCADE 消失），
-- 日誌本身仍要看得出「當時是誰、對誰」做了什麼。
CREATE TABLE IF NOT EXISTS admin_action_logs (
  id CHAR(36) PRIMARY KEY,
  admin_user_id CHAR(36) NULL,
  admin_email VARCHAR(255) NOT NULL,
  action VARCHAR(50) NOT NULL,
  target_user_id CHAR(36) NULL,
  target_email VARCHAR(255) NULL,
  ip_address VARCHAR(45) NOT NULL,
  user_agent VARCHAR(255) NULL,
  details JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admin_action_logs_admin FOREIGN KEY (admin_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_admin_action_logs_target FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_admin_action_logs_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 身分驗證事件（登入成功／登入失敗／登出），跟上面 admin_action_logs 分開放：
-- 那張表記的是「管理員對別人做了什麼」，這張記的是「每個使用者自己的登入活動」，
-- 性質不同，欄位需求也不一樣（這裡每個人都會有紀錄，不是只有管理員）。
-- email 一樣存快照：登入失敗時甚至可能沒有對應的 user_id（帳號不存在）。
CREATE TABLE IF NOT EXISTS login_audit_logs (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  email VARCHAR(255) NOT NULL,
  event VARCHAR(20) NOT NULL,
  ip_address VARCHAR(45) NOT NULL,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_login_audit_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_login_audit_logs_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
