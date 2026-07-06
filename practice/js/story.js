//------------------------------------------------------
// ストーリーデータ
//------------------------------------------------------
let storyData = [];
let storyIdMap = {};

let currentBG = "";
let currentBgm = "";
let currentLeft = "";
let currentCenter = "";
let currentRight = "";

let userInteracted = false;
window.storyLog = [];
window.logData = [];


//------------------------------------------------------
// クリックしたらユーザー操作済み扱い（BGM再生を許可）
//------------------------------------------------------
window.addEventListener("click", () => {
  userInteracted = true;

  const player = document.getElementById("bgmPlayer");
  if (player?.src && player.paused) {
    player.play().catch(err => console.warn("手動再生失敗:", err));
  }
});

//



//------------------------------------------------------
// ストーリー読み込み（story.json）
//------------------------------------------------------
async function loadStory() {
  const res = await fetch("../story/story.json");
  const json = await res.json();
  storyData = json.story;

  storyIdMap = {};
  storyData.forEach((b, i) => {
    if (b.id) storyIdMap[b.id] = i;
  });

  console.log("Story loaded:", storyData.length, "blocks");
}

function showStoryById(blockId) {
  console.log("📖 showStoryById:", blockId);
  window.currentBlockId = blockId;

  // --- 1. ROOM_STATE の初回復元 ---
  if (window.savedRoomState) {
    console.log("🧩 ROOM_STATE を復元します");

    const s = window.savedRoomState;

    // ブロックID復元
    if (s.currentBlock) {
      blockId = s.currentBlock;
      window.currentBlockId = blockId;
    }

    // 背景・立ち絵復元
    window.currentBG = s.currentBG || "";
    if (s.currentLeft) window.currentLeft = s.currentLeft;
    if (s.currentCenter) window.currentCenter = s.currentCenter;
    if (s.currentRight) window.currentRight = s.currentRight;

    window.roomFlags = s.flags || {};
    window.roomItems = s.items || [];
    window.storyLog = s.log || [];

    renderLogWindow?.();

    // ★ 復元直後は UI 初期化を止めるためのフラグ
    window.justRestored = true;

    // --- 選択肢復元 ---
    if (s.currentBlockType === "choice" && s.currentChoices) {

      if (s.currentBG) {
        window.currentBG = s.currentBG;
        document.getElementById("bgImage").src = "/images/" + window.currentBG;

        // サーバーにも背景を通知
        sendEvent("UPDATE_BG", { bg: window.currentBG });
      }

      showChoicesSync(s.currentChoices);
      window.savedRoomState = null;
      window.isLoadingGame = false;
      return;
    }

    // --- ホットスポット復元 ---
    if (s.currentBlockType === "hotspot" && s.currentHotspots) {

      if (s.currentBG) {
        window.currentBG = s.currentBG;
        document.getElementById("bgImage").src = "/images/" + window.currentBG;

        // サーバーにも背景を通知
        sendEvent("UPDATE_BG", { bg: window.currentBG });
      }

      renderHotspotsSync({
        hotspots: s.currentHotspots,
        flags: s.flags
      });

      window.savedRoomState = null;
      window.isLoadingGame = false;
      return;
    }

    // 通常復元
    window.savedRoomState = null;
    window.isLoadingGame = false;
  }

  // --- 2. ブロック取得 ---
  const index = storyIdMap[blockId];
  if (index === undefined) {
    console.warn("❌ storyIdMap に存在しない blockId:", blockId);
    return;
  }
  const block = storyData[index];

  // --- 3. UI 初期化 ---
  const choiceBox = document.getElementById("choiceBox");

  // ★ 復元直後は UI 初期化をスキップ
  if (!window.isLoadingGame && !window.justRestored) {
    if (choiceBox) {
      choiceBox.style.display = "none";
      choiceBox.innerHTML = "";
    }
    document.getElementById("hotspotContainer").innerHTML = "";
  }
  // --- 4. 話者名 ---
  // --- 4. 話者名とフェイス ---
  const nameBox = document.getElementById("storyName");
  const face = document.getElementById("faceMain");

  const speakerKey = block.speaker ?? "";
  const speakerChar = window.findCharacter
    ? window.findCharacter(speakerKey)
    : (window.characters || []).find(c =>
      c.role === speakerKey || c.name === speakerKey
    );

  if (speakerChar) {
    // --- 話者名 ---
    nameBox.style.display = "block";
    nameBox.innerHTML = `<span style="color:${speakerChar.color}">${speakerChar.name}</span>`;

    // --- フェイス ---
    if (speakerChar.images?.iconUrl) {
      face.src = speakerChar.images.iconUrl;
      face.style.opacity = "1";
      face.style.transform = `scale(${speakerChar.scaleIcon || 1})`;
    } else {
      // アイコンが無い場合は非表示
      face.style.opacity = "0";
    }

  } else {
    // --- 話者なし（地の文など）---
    nameBox.style.display = "none";
    face.style.opacity = "0";   // ← これが重要
  }


  // --- 5. テキスト ---
  const text = (window.replaceCharVars ? window.replaceCharVars(block.text ?? "") : (block.text ?? ""));
  document.getElementById("storyText").innerHTML = text.replace(/\n/g, "<br>");

  // --- 7. 背景処理 ---
  const bgImg = document.getElementById("bgImage");

  if (block.bg) {
    window.currentBG = block.bg;
    bgImg.src = "/images/" + window.currentBG;
    sendEvent("UPDATE_BG", { bg: window.currentBG });

    // ★ 復元直後の初期化フラグ解除
    window.justRestored = false;
  }

  if (window.currentBG) {
    bgImg.src = "/images/" + window.currentBG;
  }

  // --- 8. 立ち絵 ---
  // if (block.left) window.currentLeft = block.left;
  // if (block.center) window.currentCenter = block.center;
  // if (block.right) window.currentRight = block.right;
  if (block.left !== undefined) window.currentLeft = block.left;
  if (block.center !== undefined) window.currentCenter = block.center;
  if (block.right !== undefined) window.currentRight = block.right;


  if (window.updateFaces) {
    window.updateFaces({
      left: window.currentLeft,
      center: window.currentCenter,
      right: window.currentRight,
      speaker: block.speaker
    });
  }

  sendEvent("UPDATE_CHARA", {
    left: window.currentLeft,
    center: window.currentCenter,
    right: window.currentRight
  });

  // --- 9. BGM ---
  if (block.bgm !== undefined) window.currentBgm = block.bgm;
  if (window.currentBgm) updateBGM(window.currentBgm);

  // --- 10. 選択肢 ---
  if (block.choices) {
    showChoicesSync(block.choices);
    window.justRestored = false;
    return;
  }

  // --- 11. ホットスポット ---
  if (block.hotspots) {
    renderHotspotsSync({
      hotspots: block.hotspots,
      flags: window.roomFlags || {}
    });
  }

  // ★ 復元直後の初期化フラグ解除
  window.justRestored = false;
}



//------------------------------------------------------
// BGM更新
//------------------------------------------------------
function updateBGM(bgmPath) {
  const player = document.getElementById("bgmPlayer");
  if (!player) return;

  const current = player.dataset.bgm || "";
  if (current === bgmPath) return;

  player.dataset.bgm = bgmPath;
  player.src = bgmPath;

  if (userInteracted) {
    player.play().catch(err => console.warn("BGM再生失敗:", err));
  }
}


//------------------------------------------------------
// 選択肢（同期版）
//------------------------------------------------------
function showChoicesSync(choices) {
  const choiceBox = document.getElementById("choiceBox");
  choiceBox.innerHTML = "";
  choiceBox.style.display = "block";

  choices.forEach(c => {
    const btn = document.createElement("button");
    btn.className = "choice-btn";
    btn.textContent = c.text;

    btn.onclick = () => {
      choiceBox.style.display = "none";

      // ★ ログはサーバーが送るので、ここでは送らない
      sendEvent("CHOICE_SELECTED", { jump: c.jump });
    };

    choiceBox.appendChild(btn);
  });
}


// ===============================
// 🔥 ホットスポット同期描画（探索済み対応）
// ===============================
window.renderHotspotsSync = function ({ hotspots }) {
  const container = document.getElementById("hotspotContainer");
  container.innerHTML = ""; // 既存をクリア

  if (!hotspots || hotspots.length === 0) return;

  const flags = window.roomFlags || {};

  hotspots.forEach(h => {
    const div = document.createElement("div");
    div.className = "hotspot";

    div.style.left = h.left + "px";
    div.style.top = h.top + "px";
    div.style.width = h.width + "px";
    div.style.height = h.height + "px";

    // ★★★ これが無いと遷移後も残る
    div.dataset.jump = h.jump;

    const flagKey = "hotspot_" + h.jump;
    const isVisited = flags[flagKey];

    if (isVisited) {
      div.classList.add("hotspot-visited");
      div.style.pointerEvents = "none";
    }

    div.onclick = () => {
      sendEvent("HOTSPOT_USED", { jump: h.jump });
    };

    container.appendChild(div);
  });
};


// ===============================
// プレイヤー入力（チャット）
// ===============================

const playerInput = document.getElementById("playerInput");
const sendBtn = document.getElementById("sendBtn");

// プレイヤー発言をストーリーウインドウに表示
function showPlayerMessage(text) {
  const storyText = document.getElementById("storyText");

  // ★既存のテキストウインドウに追加
  storyText.innerHTML += `<div class="player-line">${text}</div>`;
}

// プレイヤーが送信したとき
function handlePlayerSend() {
  const text = playerInput.value.trim();
  if (!text) return;

  document.getElementById("storyText").innerHTML = "";
  showPlayerMessage(text);

  const chars = window.characters || [];
  const playerChar = chars.find(c => c.role === window.playerRole);

  const name = playerChar?.name || "PLAYER";
  const color = playerChar?.color || "#fcb";
  const iconUrl = playerChar?.images?.iconUrl || "";

  // ★ サーバーへ送信（ログはサーバーが送る）
  sendEvent("PLAYER_CHAT", {
    name,
    text,
    color
  });

  // ★ 話者フェイスを表示
  const nameBox = document.getElementById("storyName");
  nameBox.style.display = "block";
  nameBox.innerHTML = `<span style="color:${color}">${name}</span>`;

  const face = document.getElementById("faceMain");
  if (iconUrl) {
    face.src = iconUrl;
    face.style.opacity = "1";
    face.style.transform = `scale(${playerChar.scaleIcon || 1})`;
  }

  playerInput.value = "";
}



// ===============================
// プレイヤーキャラ選択の反映
// ===============================
const playerSelect = document.getElementById("playerCharacterSelect");

// 初期値をセット
window.playerRole = playerSelect.value;

// 選択変更時に更新
playerSelect.addEventListener("change", () => {
  window.playerRole = playerSelect.value;
  console.log("playerRole set to:", window.playerRole);
});



// 送信ボタン
sendBtn.addEventListener("click", handlePlayerSend);

// 入力欄で Enter → 送信
playerInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault(); // 改行防止
    handlePlayerSend();
  }
});
// ===============================
// Next ボタン
// ===============================
document.getElementById("nextBtn").onclick = () => {
  sendEvent("STORY_NEXT");
};

// ===============================
// イベント受信処理
// ===============================


// CoCチェック
window.addEventListener("START_COC_CHECK", (e) => {
  if (window.handleCocCheck) {
    window.handleCocCheck(e.detail);
  }
});

// ストーリー表示
window.addEventListener("SHOW_STORY", (e) => {
  console.log("📥 SHOW_STORY イベント受信:", e.detail);
  if (e.detail?.blockId) {
    showStoryById(e.detail.blockId);
  } else {
    console.warn("⚠️ SHOW_STORY に blockId がありません:", e.detail);
  }
});


// 選択肢表示
window.addEventListener("SHOW_CHOICES", (e) => {
  showChoicesSync(e.detail);
});

// ホットスポット表示
window.addEventListener("SHOW_HOTSPOTS", (e) => {
  renderHotspotsSync({ hotspots: e.detail });
});

// アイテム追加
window.addEventListener("ITEM_ADDED", (e) => {
  const item = e.detail;
  if (!window.roomItems) window.roomItems = [];

  if (window.roomItems.find(i => i.id === item.id)) {
    console.log(`⚠️ ITEM_ADDED: すでに所持しているためスキップ: ${item.id}`);
    return;
  }

  window.roomItems.push(item);
  console.log("📩 ITEM_ADDED 受信:", item);
  window.dispatchEvent(new Event("ITEM_LIST_UPDATED"));
});

// ROOM_JOINED → アイテムとログを読み込む
window.addEventListener("ROOM_JOINED", (e) => {
  const roomId = e.detail.roomId;
  if (!roomId) {
    console.warn("ROOM_JOINED に roomId が含まれていません");
    return;
  }
  loadItemsFromServer(roomId);
  loadLogFromServer(roomId);
});

// ===============================
// 🎯 選択肢を強制的に閉じる（同期用）
// ===============================
window.addEventListener("CHOICES_CLOSE", () => {
  const box = document.getElementById("choiceBox");
  if (box) {
    box.style.display = "none";
    box.innerHTML = "";
  }
});

// ===============================
// 🎯 技能ポップアップを閉じる（同期用）
// ===============================
window.addEventListener("SKILL_POPUP_CLOSE", () => {
  const popup = document.getElementById("skillRollPopup");
  if (popup) {
    popup.classList.add("hidden");
    popup.style.display = "none";
    popup.dataset.closedDuringRoll = "false";
  }
});

// ===============================
// 🎲 同期ダイス演出（開始）
// ===============================
window.addEventListener("DICE_ANIMATION_START", (e) => {
  if (window.startDiceAnimation) {
    window.startDiceAnimation(e.detail);
  }
});

// ===============================
// 🎲 同期ダイス演出（終了）
// ===============================
window.addEventListener("DICE_RESULT", (e) => {
  if (window.finishDiceAnimation) {
    window.finishDiceAnimation(e.detail);
  }
});

//------------------------------------------------------
// 初期化
//------------------------------------------------------
window.addEventListener("DOMContentLoaded", () => {
  loadStory();
});


// ===============================
// Next を進める共通関数
// ===============================
function triggerNext() {
  const nextBtn = document.getElementById("nextBtn");
  if (nextBtn) nextBtn.click();
}


// ===============================
// Enter / Space で進む
// ===============================
document.addEventListener("keydown", (e) => {
  const active = document.activeElement;

  // 入力欄にフォーカスしているときは無効
  if (active && active.id === "playerInput") return;

  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    triggerNext();
  }
});


// ===============================
// 画面クリックで進む（関数化）
// ===============================
function storyClickAdvance(e) {
  if (!e.target.closest("#storyScreen")) return;
  const choiceBox = document.getElementById("choiceBox");

  // 選択肢が表示されているときは無効
  if (choiceBox && choiceBox.style.display !== "none") return;

  // ボタン類をクリックしたときは無効
  if (e.target.closest(".small-btn")) return;

  triggerNext();
}

// ★ 最初の登録
document.addEventListener("click", storyClickAdvance);


document.addEventListener("DOMContentLoaded", () => {
  console.log("✅ SHOW_STORY リスナを登録します");
  window.addEventListener("SHOW_STORY", (e) => {
    console.log("📥 SHOW_STORY イベント受信:", e.detail);
    if (e.detail?.blockId) {
      showStoryById(e.detail.blockId);
    } else {
      console.warn("⚠️ SHOW_STORY に blockId がありません:", e.detail);
    }
  });
});
