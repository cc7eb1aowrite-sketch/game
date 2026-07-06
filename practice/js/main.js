// ===========================
// 🎮 メインメニュー処理
// ===========================

// ★ すでに宣言されていたら上書きしない
if (window.roomId === undefined) {
  const urlParams = new URLSearchParams(window.location.search);
  window.roomId = urlParams.get("room");
}

window.addEventListener("DOMContentLoaded", () => {

  document.getElementById("startBtn")?.addEventListener("click", () => {
    document.getElementById("main-menu").style.opacity = 0;
    setTimeout(() => {
      window.location.href = `story.html?room=${window.roomId}`;
    }, 500);
  });

document.getElementById("openCharBtn")?.addEventListener("click", () => {
  window.location.href = `register.html?room=${window.roomId}&password=${window.roomPassword}`;
});


document.getElementById("openCharListBtn")?.addEventListener("click", () => {
  window.location.href = `charlist.html?room=${window.roomId}&password=${window.roomPassword}`;
});


  const openPartyBtn = document.getElementById("openPartyBtn");
  openPartyBtn?.addEventListener("click", () => {
    openRoleAssignModal?.();
  });

});




// ===========================
// 📋 キャラ一覧ページ用
// ===========================
async function updateCharacterListView() {
 const chars = window.characters || [];
  const list = document.getElementById("characterList");
  if (!list) return;
  list.innerHTML = "";

  if (chars.length === 0) {
    list.textContent = "キャラが登録されていません。";
    return;
  }

  for (const char of chars) {
    const div = document.createElement("div");
    div.className = "char-list-item";

    div.innerHTML = `
      <strong>${char.role}：${char.name}</strong>
      <img class="char-icon-preview">
      <button class="editCharBtn" data-id="${char.id}">編集</button>
    `;

    list.appendChild(div);

    // ★ サーバ保存方式：URL を直接表示
    const img = div.querySelector(".char-icon-preview");
    img.src = char.images.iconUrl || "";
  }

  document.querySelectorAll(".editCharBtn").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;

      // 現在のURLから roomId を取得
      const params = new URLSearchParams(location.search);
      const roomId = params.get("room");

      // roomId と id の両方を付けて遷移
      // goTo(`edit.html?room=${roomId}&id=${id}`);
      goTo(`edit.html?room=${window.roomId}&password=${window.roomPassword}&id=${id}`);

    });
  });
}


// ===========================
// ✏ 編集ページ用（IndexedDB対応版）
// ===========================
async function openEditModal(id) {
  const char = characters.find(c => c.id === id);

  if (!char) return;
  console.log("EDIT MODE oldImages:", char.images);

  currentCharacter = char;
  oldImages = char.images;

  window.editingCharId = id;
  document.getElementById("editColor").value = char.color || "#ffffff";

  // 役職
  const roleSelect = document.getElementById("editRoleSelect");
  updateRoleSelect(roleSelect, id);
  roleSelect.value = char.role;

  // 入力欄
  document.getElementById("editName").value = char.name;
  // ★ 追加：色を反映 
  document.getElementById("editColor").value = char.color || "#ffffff";


  document.getElementById("editScaleFull").value = char.scaleFull;
  document.getElementById("editScaleFullValue").textContent = char.scaleFull.toFixed(2);

  document.getElementById("editPosY").value = char.posY;
  document.getElementById("editPosYValue").textContent = char.posY + "%";

  document.getElementById("editScaleIcon").value = char.scaleIcon;
  document.getElementById("editScaleIconValue").textContent = char.scaleIcon.toFixed(2);

  // プレビュー要素
  const stage = document.querySelector('[data-stage="edit"]');
  const img = stage.querySelector('[data-char-center]');
  const icon = stage.querySelector('[data-icon]');
  const nameBox = stage.querySelector('[data-name]');


  nameBox.textContent = `${char.role} ${char.name}`;
  // ===========================
  // ★ サーバ保存方式：URL を直接表示
  // ===========================
  img.src = char.images.fullUrl || "";
  icon.src = char.images.iconUrl || "";


  // スケール・位置反映
  img.style.setProperty("--scale", char.scaleFull);
  img.style.setProperty("--posY", char.posY + "%");

  icon.style.transform = `scale(${char.scaleIcon})`;

  // ステータス・技能
  showCharacterStatusEditable(char);
  showCharacterSkillsEditable(char);

  // 最後に反映
  applyEditFullTransform();
  applyEditIconTransform();
}

function goTo(page) {
  const url = new URL(page, location.origin);

  if (!url.searchParams.has("room") && window.roomId) {
    url.searchParams.set("room", window.roomId);
  }
  if (!url.searchParams.has("password") && window.roomPassword) {
    url.searchParams.set("password", window.roomPassword);
  }

  window.location.href = url.toString();
}
