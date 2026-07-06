// ===============================
// オートセーブ状態フラグ
// ===============================
window.isAutoSaving = false;


//------------------------------------------------------
// Save Window
//------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("saveBtn").onclick = openSaveWindow;
});

function openSaveWindow() {
  window.isInSaveMenu = true;

  // ★ クリック進行イベントを解除
  document.removeEventListener("click", storyClickAdvance);

  renderSaveSlots();
  document.getElementById("saveWindowOverlay").classList.remove("hidden");
}


function closeSaveWindow() {
  window.isInSaveMenu = false;
  document.getElementById("saveWindowOverlay").classList.add("hidden");

  // ★ クリック進行イベントを再登録
  document.addEventListener("click", storyClickAdvance);

  // ★ 現在のシーンを再構築
  if (window.currentBlockId) {
    showStoryById(window.currentBlockId);
  }
}



//------------------------------------------------------
// Save Slot UI
//------------------------------------------------------
async function renderSaveSlots() {
  const box = document.getElementById("saveSlotContainer");
  box.innerHTML = "";

  for (let i = 1; i < 6; i++) {
    const info = await getSaveInfo(i);

    const slot = document.createElement("div");
    slot.className = "save-slot";

    // ★ ラベル（0だけ AUTO）
    const label = (i === 0) ? "AUTO" : `スロット ${i}`;

    // ★ ボタンの生成（0だけ保存・削除不可）
    let buttons = "";

    if (i === 0) {
      buttons = `
        <button onclick="loadGame(${i})">ロード</button>
      `;
      slot.classList.add("disabled-slot");
    } else {
      buttons = `
        <button onclick="saveGame(${i})">保存</button>
        <button onclick="loadGame(${i})">ロード</button>
        <button onclick="deleteSave(${i})">削除</button>
      `;
    }

    slot.innerHTML = `
      <div class="save-info">
        <div>${label}</div>
        ${info
        ? `
              <div>${info.timestamp}</div>
              <div class="save-preview">
                <span class="speaker">${info.lastSpeaker || ""}</span>：
                <span class="text">${info.lastPreview || ""}</span>
              </div>
            `
        : `<div>未保存</div>`
      }
      </div>
      <div class="save-buttons">
        ${buttons}
      </div>
    `;

    box.appendChild(slot);
  }
}


//------------------------------------------------------
// SAVE
//------------------------------------------------------
async function saveGame(slot = 0) {
  if (window.isAutoSaving) return;
  window.isAutoSaving = true;

  const bgmPlayer = document.getElementById("bgmPlayer");
  window.currentBgm = bgmPlayer?.src || "";
  // ★ 現在のブロック情報を取得
  const block = storyData[storyIdMap[window.currentBlockId]];

  // ★ セーブ用の話者名
  const speaker = block?.speaker || "Narrator";

  // ★ セーブ用のテキスト冒頭（20文字くらい）
  const text = (block?.text || "").replace(/\n/g, " ");
  const preview = text.slice(0, 20);

  const saveData = {
    currentBlock: window.currentBlockId,
    currentBG: window.currentBG || "",
    currentBgm: window.currentBgm || "",
    currentLeft: window.currentLeft || "",
    currentCenter: window.currentCenter || "",
    currentRight: window.currentRight || "",
    flags: window.roomFlags || {},
    items: window.roomItems || [],

    // ★ IDとロールだけを保存
    characterRefs: (window.characters || []).map(c => ({
      id: c.id,
      role: c.role
    })),


    log: window.storyLog || [],

    // ★ ここを追加！
    lastSpeaker: speaker,
    lastPreview: preview,

    timestamp: new Date().toLocaleString()
  };


  await fetch(`http://localhost:8081/save/${window.roomId}/${slot}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(saveData)
  });

  if (slot !== 0) {
    alert(`スロット ${slot} に保存しました`);
    renderSaveSlots();
  }

  window.isAutoSaving = false;
}


//------------------------------------------------------
// LOAD
//------------------------------------------------------
async function loadGame(slot = 0) {
  window.isLoadingGame = true;
  document.removeEventListener("click", storyClickAdvance);

  const res = await fetch(`http://localhost:8081/load/${window.roomId}/${slot}`);
  if (!res.ok) {
    alert("セーブデータがありません");
    window.isLoadingGame = false;
    return;
  }

  const save = await res.json();
  console.log("🔄 LOAD blockId:", save.currentBlock);

  // ★ 状態を savedRoomState に保存（表示は SHOW_STORY で行う）
  window.savedRoomState = {
    
    currentBlock: save.currentBlock,
    currentBG: save.currentBG || "",
    currentBgm: save.currentBgm || "",
    currentLeft: save.currentLeft || "",
    currentCenter: save.currentCenter || "",
    currentRight: save.currentRight || "",
    characterRefs: save.characterRefs || []
  };
window.currentBlockId = save.currentBlock;

  window.roomItems = save.items || [];
  window.roomFlags = save.flags || {};
  window.roomLog = save.log || [];

  // ログ復元
  renderLogWindow();

  // キャラ一覧を再取得（→ CHARACTER_LIST でロール復元）
  sendEvent("GET_CHARACTER_LIST");

  // 表示は SHOW_STORY で行う
  document.addEventListener("click", storyClickAdvance);
  window.isLoadingGame = false;

  sendEvent("LOAD_SYNC", { blockId: save.currentBlock });

  if (slot !== 0) {
    alert(`スロット ${slot} をロードしました`);
  }
}





//------------------------------------------------------
// DELETE
//------------------------------------------------------
async function deleteSave(slot = 0) {
  await fetch(`http://localhost:8081/save/${window.roomId}/${slot}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}"
  });

  alert(`スロット ${slot} を削除しました`);
  renderSaveSlots();
}


//------------------------------------------------------
// INFO
//------------------------------------------------------
async function getSaveInfo(slot = 0) {
  const res = await fetch(`http://localhost:8081/load/${window.roomId}/${slot}`);
  if (!res.ok) return null;

  const data = await res.json();
  return {
    timestamp: data.timestamp,
    currentBlock: data.currentBlock
  };
}



//------------------------------------------------------
window.saveGame = saveGame;
window.loadGame = loadGame;
window.deleteSave = deleteSave;
window.getSaveInfo = getSaveInfo;
