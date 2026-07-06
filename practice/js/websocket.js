// =======================================
// WebSocket 初期化 & clientId 生成
// =======================================
window.ws = new WebSocket("ws://localhost:8081");
window.clientId = crypto.randomUUID();

ws.onopen = () => {
  console.log("WebSocket 接続成功");

  if (window.roomId) {
    console.log("JOIN_ROOM を送信:", window.roomId);
    ws.send(JSON.stringify({
      type: "JOIN_ROOM",
      roomId: window.roomId,
      password: window.roomPassword, // ← これが必要
      clientId: window.clientId
    }));
  }
};



// =======================================
// サーバーからのメッセージ受信 → イベント通知
// =======================================
ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  const type = data.type;
  const payload = data.payload;

  console.log("📨 メッセージ受信:", data);

  if (type === "ERROR") {
    console.error("SERVER ERROR:", data.message);
    alert("サーバーエラー: " + data.message);
    return;
  }

  if (
    data.clientId === window.clientId &&
    ![
      "CHARACTER_REGISTERED",
      "START_COC_CHECK",
      "COC_ALL_REQUEST",   // ← ★これを追加
      "SHOW_CHOICES",
      "SHOW_HOTSPOTS",
      "SHOW_STORY",
      "ITEM_ADDED" // ← ★追加
    ].includes(type)
  ) return;


  if (!["SHOW_STORY", "START_COC_CHECK", "SHOW_CHOICES", "SHOW_HOTSPOTS"].includes(type)
    && data.roomId !== window.roomId) return;

  if (type === "CHARACTER_REGISTERED") {
    window.dispatchEvent(new CustomEvent("CHARACTER_REGISTERED", {
      detail: { character: payload.character }
    }));
    return;
  }

  if (type === "CHARACTER_UPDATED") {
    window.dispatchEvent(new CustomEvent("CHARACTER_UPDATED", {
      detail: { character: payload.character }
    }));
    return;
  }

  if (type === "CHARACTER_DELETED") {
    window.dispatchEvent(new CustomEvent("CHARACTER_DELETED", {
      detail: { id: payload.id }
    }));
    return;
  }

  if (type === "ROOM_STATE") {
    window.isLoadingGame = true; // ★ 復元モードに入る
    const p = payload;

    console.log("ROOM_STATE payload:", payload); // ★これ
    window.currentBG = p.currentBG;
    window.currentLeft = p.currentLeft;
    window.currentCenter = p.currentCenter;
    window.currentRight = p.currentRight;
    const bgImg = document.getElementById("bgImage");
    if (bgImg && window.currentBG) {
      bgImg.src = "/images/" + window.currentBG;
    }

    const leftImg = document.getElementById("charLeft");
    if (leftImg && window.currentLeft) {
      leftImg.src = "/images/" + window.currentLeft;
    }


    const rightImg = document.getElementById("charRight");
    if (rightImg && window.currentRight) {
      rightImg.src = "/images/" + window.currentRight;
    }

    window.savedRoomState = {
      currentBlock: p.currentBlock,
      currentBG: p.currentBG,               // ★追加
      currentLeft: p.currentLeft,           // ★追加
      currentCenter: p.currentCenter,       // ★追加
      currentRight: p.currentRight,         // ★追加
      currentBlockType: p.currentBlockType,
      currentChoices: p.currentChoices,
      currentHotspots: p.currentHotspots,
      flags: p.flags || {},
      items: p.items || [],
      log: p.log || [],
      characterRefs: p.characterRefs || []
    };


    sendEvent("GET_CHARACTER_LIST");
    // window.isLoadingGame = false;
    return;
  }

  if (type === "CHARACTER_LIST") {
    window.dispatchEvent(new CustomEvent("CHARACTER_LIST", {
      detail: data.characters
    }));
    return;
  }

  if (type === "ROOM_JOINED") {
    window.dispatchEvent(new CustomEvent("ROOM_JOINED", { detail: data }));
    return;
  }

  if (type === "UPDATE_BG") {
    // ★ 空文字の bg は無視（背景を消さない）
    if (payload.bg) {
      window.currentBG = payload.bg;
      document.getElementById("bgImage").src = "/images/" + window.currentBG;
    }
    return;
  }

  if (type === "START_COC_CHECK") {
    console.log("🔥 強制 dispatch START_COC_CHECK:", payload);
    window.dispatchEvent(new CustomEvent("START_COC_CHECK", { detail: payload }));
    return;
  }
// ===============================
// ITEM_LIST（部屋入室時の初期アイテム一覧）
// ===============================
if (type === "ITEM_LIST") {
  console.log("📥 ITEM_LIST 受信:", data.items);

  // ★ 辞書形式に変換（重複しない）
  const map = {};
  (data.items || []).forEach(item => {
    map[item.id] = item;
  });

  window.roomItems = map;

  window.dispatchEvent(new Event("ITEM_LIST_UPDATED"));
  return;
}


// ===============================
// ITEM_ADDED（アイテム取得時の追加）
// ===============================
if (type === "ITEM_ADDED") {
  console.log("📥 ITEM_ADDED 受信:", data.item);

  // ★ roomItems を辞書形式で保持
  if (!window.roomItems) window.roomItems = {};

  // ★ ID 重複は上書き（重複しない）
  window.roomItems[data.item.id] = data.item;

  // ★ itemManager.js が待っているイベント
  window.dispatchEvent(new CustomEvent("itemAdded", { detail: data.item }));

  // ★ UI 再描画イベント
  window.dispatchEvent(new Event("ITEM_LIST_UPDATED"));

  return;
}


  if (type === "LOG") {
    if (data.clientId === window.clientId) return;
    addLogLine(payload.name, payload.text, payload.color, { broadcast: false });
    return;
  }

  if (type === "SHOW_CHOICES") {
    console.log("📥 SHOW_CHOICES 受信:", data.choices);

    if (window.showChoicesSync) {
      window.showChoicesSync(data.choices);
    }
    return;
  }

  if (type === "CHOICES_CLOSE") {
    window.dispatchEvent(new CustomEvent("CHOICES_CLOSE"));
    return;
  }

  if (type === "SKILL_POPUP_CLOSE") {
    window.dispatchEvent(new CustomEvent("SKILL_POPUP_CLOSE"));
    return;
  }

  if (type === "DICE_ANIMATION_START") {
    window.dispatchEvent(new CustomEvent("DICE_ANIMATION_START", { detail: payload }));
    return;
  }

  if (type === "DICE_RESULT") {
    window.dispatchEvent(new CustomEvent("DICE_RESULT", { detail: payload }));
    return;
  }


  // -----------------------------
  // COC_ALL_REQUEST（技能選択ポップアップを出す）
  // -----------------------------
  if (type === "COC_ALL_REQUEST") {
    window.dispatchEvent(new CustomEvent("COC_ALL_REQUEST", { detail: payload }));
    return;
  }



  // -----------------------------
  // COC_ALL_RESULT（全員ロール結果）
  // -----------------------------
  if (type === "COC_ALL_RESULT") {
    window.dispatchEvent(new CustomEvent("COC_ALL_RESULT", { detail: payload }));
    return;
  }


  if (type === "SHOW_HOTSPOTS") {
    console.log("📥 SHOW_HOTSPOTS 受信:", data.hotspots);

    if (window.renderHotspotsSync) {
      window.renderHotspotsSync({
        hotspots: data.hotspots,
        flags: window.roomFlags || {}
      });
    }
    return;
  }


  // ✅ 通常のイベント通知（1回だけ）
  console.log("🔥 dispatchEvent 実行:", type, payload);
  window.dispatchEvent(new CustomEvent(type, { detail: payload }));
};


// =======================================
// 共通送信ヘルパー（clientId を必ず付ける）
// =======================================
function sendEvent(type, payload = {}) {
  if (!window.ws || window.ws.readyState !== WebSocket.OPEN) return;

  const message = {
    type,
    roomId: window.roomId,
    clientId: window.clientId,
    payload
  };

  console.log("📤 sendEvent:", message); // ← ここで送信内容を確認！
  window.ws.send(JSON.stringify(message));
}

function dedupeItems(items) {
  const map = new Map();
  for (const item of items) {
    map.set(item.id, item); // 同じIDなら上書き
  }
  return Array.from(map.values());
}
