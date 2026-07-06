// 全フラグを保持するオブジェクト
window.roomFlags = {};

// フラグ読み込み（ゲーム開始時）
async function loadFlags() {
  const res = await fetch(`http://localhost:8081/flags/load/${window.roomId}`);
  const json = await res.json();
  window.roomFlags = json.flags || {};
  console.log("🚩 フラグ読み込み:", window.roomFlags);
}

// フラグ保存
async function saveFlags() {
  await fetch(`http://localhost:8081/flags/save/${window.roomId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ flags: window.roomFlags })
  });
}

// 条件判定
function checkFlags(cond) {
  return Object.entries(cond).every(([key, val]) => window.roomFlags[key] === val);
}
