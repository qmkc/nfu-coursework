-- TigerTalk 資料庫結構
-- 匯入方式：docker exec -i tigertalk-mysql mysql -uroot -proot tigertalk < backend/sql/schema.sql

-- 主鍵統一用 PHP 端產生的 UUIDv7（見 backend/lib/Uuid.php），不用自增 id；
-- UUIDv7 開頭即為時間戳記，字串排序就能得知建立先後，分支功能靠這點判斷「哪個較新」。

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS conversations (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  title VARCHAR(255) NOT NULL DEFAULT '新對話',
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
