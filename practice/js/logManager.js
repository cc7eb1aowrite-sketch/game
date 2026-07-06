// ===========================
// 📘 ログ管理モジュール
// ===========================

// 全ログを保持する配列
window.storyLog = [];

// ---------------------------
// ログの追加
// ---------------------------
function addLogLine(name, text, color = "#91adbd", options = { broadcast: true }) {
  const entry = {
    name,
    text,
    color,
    time: Date.now()
  };

  window.storyLog.push(entry);
  renderLogWindow();

  // WebSocketで他の人にも送る（自分発のときだけ）
  if (options.broadcast && window.ws && window.ws.readyState === WebSocket.OPEN) {
    sendEvent("LOG", { name, text, color });
  }
}

// ---------------------------
// ログウィンドウの表示・非表示
// ---------------------------
function showLogWindow() {
  renderLogWindow();
  document.getElementById("logWindow").classList.add("show");
}

function hideLogWindow() {
  document.getElementById("logWindow").classList.remove("show");
}

// ---------------------------
// ログの描画
// ---------------------------
function renderLogWindow() {
  const logDiv = document.getElementById("logContent");
  if (!logDiv) return;

  logDiv.innerHTML = "";

  window.storyLog.forEach(entry => {
    const time = new Date(entry.time).toLocaleString();

    const line = document.createElement("div");
    line.className = "log-line";
    line.innerHTML = `
      <span class="time">[${time}]</span>
      <span class="name" style="color:${entry.color}">${entry.name}</span>：
      <span class="text">${entry.text}</span>
    `;

    logDiv.appendChild(line);
  });

  logDiv.scrollTop = logDiv.scrollHeight;
}

// ---------------------------
// ログのエクスポート
// ---------------------------
function exportLogAsText() {
  return window.storyLog
    .map(entry => {
      const time = new Date(entry.time).toLocaleString();
      return `[${time}] ${entry.name}: ${entry.text}`;
    })
    .join("\n");
}

function exportLogAsHTML() {
  let html = `
<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<title>ログ</title>
<style>
  body { font-family: sans-serif; padding: 20px; }
  .entry { margin-bottom: 12px; }
  .name { font-weight: bold; }
  .text { margin-left: 8px; }
</style>
</head>
<body>
<h1>ログ</h1>
`;

  window.storyLog.forEach(entry => {
    const time = new Date(entry.time).toLocaleString();
    html += `
<div class="entry">
  <span class="time">[${time}]</span>
  <span class="name" style="color:${entry.color}">${entry.name}</span>：
  <span class="text">${entry.text}</span>
</div>
`;
  });

  html += "</body></html>";
  return html;
}

function exportLogAsJSON() {
  return JSON.stringify(window.storyLog, null, 2);
}

// ---------------------------
// ログの保存ボタン
// ---------------------------
document.getElementById("logExportHtmlBtn")?.addEventListener("click", () => {
  const html = exportLogAsHTML();
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "log.html";
  a.click();

  URL.revokeObjectURL(url);
});

document.getElementById("logExportJsonBtn")?.addEventListener("click", () => {
  const json = exportLogAsJSON();
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "log.json";
  a.click();

  URL.revokeObjectURL(url);
});

// ---------------------------
// ログのインポート
// ---------------------------
document.getElementById("logImportJsonBtn")?.addEventListener("click", () => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/json";

  input.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        window.storyLog = Array.isArray(data) ? data : [];
        renderLogWindow();
        alert("ログを読み込みました！");
      } catch (err) {
        alert("JSONの読み込みに失敗しました");
      }
    };

    reader.readAsText(file);
  };

  input.click();
});


async function loadLogFromServer(roomId) {
  try {
    const res = await fetch(`http://localhost:8081/log/load/${roomId}`);
    const data = await res.json();
    window.storyLog = Array.isArray(data.log) ? data.log : [];
    renderLogWindow();
  } catch (err) {
    console.error("ログの読み込みに失敗しました", err);
  }
}
