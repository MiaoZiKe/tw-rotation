#!/usr/bin/env python3
"""前文長度守門（2026-11-30 Andy：「聊天室 TOKEN 超過設定額度 需要有機制防範」）。

掛在 .claude/settings.json 的三個時機：
- UserPromptSubmit：每一輪開頭量一次前文長度，≥20 萬就提醒「準備交接」。
- PostToolUse：每次工具做完量一次，跨過新門檻才提醒一次（不洗版）；
  工具輸出過大（>2 萬字）也提醒一次，之後改用 tail／limit。
- PreToolUse（Read）：讀 >80KB 的檔案又沒給 offset／limit → 擋下，請改用 grep 或分段讀。

量法：讀 transcript 尾巴最後一筆 assistant 的 usage，
input + cache_read + cache_creation ＝ 下一步要重讀的前文大小。
任何錯誤都安靜結束（exit 0），絕不擋正常工作。規則全文見 docs/ops/token_saving.md。
"""
import json
import os
import sys

BANDS = [  # (門檻, 等級, 提醒文字)
    (150_000, 1, "前文已達 {k} 萬 token（子聊天室目標上限 15 萬）。之後指令輸出只印 tail、少看大圖、不讀整份大檔；子聊天室交件後就收，不接新主題。"),
    (200_000, 2, "前文已達 {k} 萬 token，接近 25 萬交接線。現在就把進行中、待辦、子聊天室 id 寫進交接檔（docs/marketing/channels/<頻道>/handoff_<日期>.md），手上這一步做完就交接。"),
    (250_000, 3, "前文已達 {k} 萬 token，超過 25 萬上限：停止接新工作，立刻寫交接檔並通知上層（主控／頻道主對話）開新聊天室接手，本聊天室只做收尾。"),
]
BIG_OUTPUT_CHARS = 20_000
BIG_READ_BYTES = 80_000


def context_tokens(path):
    try:
        size = os.path.getsize(path)
        with open(path, "rb") as f:
            f.seek(max(0, size - 600_000))
            lines = f.read().decode("utf-8", "ignore").splitlines()
    except OSError:
        return 0
    for line in reversed(lines):
        if '"usage"' not in line:
            continue
        try:
            u = json.loads(line)["message"]["usage"]
        except (ValueError, KeyError, TypeError):
            continue
        return (u.get("input_tokens", 0) + u.get("cache_read_input_tokens", 0)
                + u.get("cache_creation_input_tokens", 0))
    return 0


def band_of(tokens):
    hit = None
    for limit, level, msg in BANDS:
        if tokens >= limit:
            hit = (level, msg)
    return hit


def state_path(sid):
    return os.path.join("/tmp", f"ctx_guard_{sid or 'x'}.json")


def load_state(sid):
    try:
        with open(state_path(sid)) as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def save_state(sid, st):
    try:
        with open(state_path(sid), "w") as f:
            json.dump(st, f)
    except OSError:
        pass


def emit(event, text):
    print(json.dumps({"hookSpecificOutput": {"hookEventName": event, "additionalContext": text}},
                     ensure_ascii=False))


def main():
    data = json.load(sys.stdin)
    event = data.get("hook_event_name", "")
    sid = data.get("session_id", "")

    if event == "PreToolUse":
        ti = data.get("tool_input") or {}
        p = ti.get("file_path", "")
        if p and not ti.get("limit") and not ti.get("offset") and not p.lower().endswith(
                (".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf", ".ipynb")):
            try:
                sz = os.path.getsize(p)
            except OSError:
                return
            if sz > BIG_READ_BYTES:
                print(json.dumps({"hookSpecificOutput": {
                    "hookEventName": "PreToolUse", "permissionDecision": "deny",
                    "permissionDecisionReason": (
                        f"省 token 守門：這個檔 {sz // 1000} KB，整份讀進前文之後每一步都要重讀。"
                        "請先用 grep 找段落、再用 offset／limit 只讀需要的幾十行。")}},
                    ensure_ascii=False))
        return

    tokens = context_tokens(data.get("transcript_path", ""))
    hit = band_of(tokens)
    st = load_state(sid)
    notes = []

    if event == "PostToolUse":
        resp = data.get("tool_response")
        n = len(resp) if isinstance(resp, str) else len(json.dumps(resp, ensure_ascii=False)) if resp else 0
        if n > BIG_OUTPUT_CHARS and not st.get("big_warned"):
            notes.append(f"上一個工具輸出約 {n // 1000} 千字，已整段進前文。之後指令加 | tail、讀檔給 limit、查別的聊天室用 get_session 不要用 list_events。")
            st["big_warned"] = True
        if hit and hit[0] > st.get("band", 0):
            notes.append(hit[1].format(k=round(tokens / 10000, 1)))
            st["band"] = hit[0]
        if notes:
            save_state(sid, st)
            emit(event, "【省 token 守門】" + " ".join(notes))
        return

    if event == "UserPromptSubmit" and hit and hit[0] >= 2:
        emit(event, "【省 token 守門】" + hit[1].format(k=round(tokens / 10000, 1)))


if __name__ == "__main__":
    try:
        main()
    except Exception:  # 守門自己壞掉也不能擋工作
        pass
    sys.exit(0)
