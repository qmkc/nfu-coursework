import { findAndReplace } from 'mdast-util-find-and-replace';
import type { Root, PhrasingContent } from 'mdast';
import type { Plugin } from 'unified';

// 做成工廠函式：search term 要到渲染時才知道，沒法寫成靜態的 remark attacher，
// 所以用閉包把 term 包進去再回傳 unified 要的 attacher。
export function remarkHighlight(term: string): Plugin<[], Root> {
  return function attacher() {
    return function transformer(tree: Root) {
      const trimmed = term.trim();
      if (!trimmed) return;

      const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'gi');

      findAndReplace(tree, [
        [
          regex,
          (match: string) =>
            ({
              type: 'mark',
              children: [{ type: 'text', value: match }],
              // mdast 沒有內建的 mark 節點，用 data.hName 讓 remark-rehype
              // 轉成真正的 <mark> 元素。
              data: { hName: 'mark', hProperties: {} },
            }) as unknown as PhrasingContent,
        ],
      ]);
    };
  };
}
