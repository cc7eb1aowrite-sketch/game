

function addItem(itemObj, storyIndex) {
  const itemEntry = {
    id: itemObj.id,
    name: itemObj.name,
    desc: itemObj.desc || "",
    detail: itemObj.detail || "",
    category: itemObj.category || "",
    image: itemObj.image || "",
    storyIndex: storyIndex,
    timestamp: new Date().toLocaleString()
  };

  console.log(`📤 アイテム取得リクエスト: ${itemEntry.name}`);

  // サーバーに送信（重複チェックはサーバー側で行う）
  if (window.ws && window.ws.readyState === WebSocket.OPEN) {
    sendEvent("ADD_ITEM", { item: itemEntry });
  }
}



document.getElementById("itemButton").onclick = renderItemWindow;

function renderItemWindow(filterCategory = "すべて") {
  const itemsMap = window.roomItems || {};
  const items = Object.values(itemsMap); // ★辞書 → 配列

  console.log("🧪 表示対象アイテム:", itemsMap);
  renderCategoryTabs(items);

  const list = document.getElementById("itemList");
  list.innerHTML = "";

  const filtered = filterCategory === "すべて"
    ? items
    : items.filter(i => i.category === filterCategory);

  filtered.forEach(i => {
    const box = document.createElement("div");
    box.className = "item-entry";

    box.innerHTML = `
      <img src="../images/item/${i.image}" class="item-thumb">
      <div class="item-info">
        <div class="item-name">${i.name}</div>
        <div class="item-desc">${i.desc}</div>
        <div class="item-meta">カテゴリ：${i.category}</div>
      </div>
    `;

    box.onclick = () => openItemDetail(i);
    list.appendChild(box);
  });

  document.getElementById("itemWindow").classList.remove("hidden");
}


function closeItemWindow() {
  document.getElementById("itemWindow").classList.add("hidden");
}



// 探索エリアクリック
document.addEventListener("click", function (e) {
  if (e.target.classList.contains("hotspot")) {
    const nextId = e.target.dataset.jump;
    showStoryById(nextId);
  }
});



function showExploreAreas(exploreList) {
  const layer = document.getElementById("exploreLayer");
  layer.innerHTML = "";

  exploreList.forEach(e => {
    const spot = document.createElement("div");
    spot.className = "hotspot";
    spot.style.left = e.left + "px";
    spot.style.top = e.top + "px";
    spot.style.width = e.width + "px";
    spot.style.height = e.height + "px";
    spot.dataset.jump = e.jump;
    layer.appendChild(spot);
  });

  layer.style.display = "block";
}

function hideExploreAreas() {
  const layer = document.getElementById("exploreLayer");
  layer.innerHTML = "";
  layer.style.display = "none";
}

function openItemDetail(item) {
  // タイトル
  document.getElementById("detailTitle").textContent = item.name;

  // 説明（detail があれば優先）
  const text = item.detail || item.desc;
  document.getElementById("detailText").textContent = text;

  // カテゴリ（表示したい場合）
  const categoryBox = document.getElementById("detailCategory");
  if (categoryBox) {
    categoryBox.textContent = item.category ? `カテゴリ：${item.category}` : "";
  }

  // 画像
  const img = document.getElementById("detailImage");
  if (item.image) {
    img.src = `../images/item/${item.image}`;
    img.style.display = "block";
  } else {
    img.style.display = "none";
  }

  document.getElementById("itemDetailWindow").classList.remove("hidden");
}


function closeItemDetail() {
  document.getElementById("itemDetailWindow").classList.add("hidden");
}


function renderItemList() {
  const list = document.getElementById("itemList");
  list.innerHTML = "";

  playerItems.forEach(item => {
    const div = document.createElement("div");
    div.className = "item-entry";
    div.textContent = item.name;

    // ★ クリックで詳細を開く
    div.onclick = () => openItemDetail(item);

    list.appendChild(div);
  });
}

function renderCategoryTabs(items) {
  const tabBox = document.getElementById("itemCategoryTabs");
  tabBox.innerHTML = "";

  const categories = ["すべて", ...new Set(items.map(i => i.category || "その他"))];

  categories.forEach(cat => {
    const tab = document.createElement("div");
    tab.className = "category-tab";
    tab.textContent = cat;

    tab.onclick = () => {
      document.querySelectorAll(".category-tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      renderItemWindow(cat);
    };

    tabBox.appendChild(tab);
  });
}




// ===========================
// ✏ 編集ページ用
// ===========================
async function openEditModal(id) {


  const chars = window.characters || [];
  const char = chars.find(c => c.id === id);
  if (!char) return;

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

  // ★ サーバ保存方式：URL を直接表示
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

// ===============================
// ITEM_ADDED を受け取って UI を更新
// ===============================
window.addEventListener("itemAdded", (e) => {
  const item = e.detail;

  if (!window.roomItems) window.roomItems = {};

  // ★ 辞書形式で追加（重複しない）
  window.roomItems[item.id] = item;

  console.log("🟢 itemAdded 受信 → UI 更新:", item);

  // ★ UI 再描画
  window.dispatchEvent(new Event("ITEM_LIST_UPDATED"));
});


// アイテム一覧を取得する関数
async function loadItemsFromServer(roomId) {
  try {
    const res = await fetch(`http://localhost:8081/items/load/${roomId}`);
    const data = await res.json();
    console.log("📦 サーバーから受け取った items:", data);

    const map = {};
    (data.items || []).forEach(item => {
      map[item.id] = item;
    });

    window.roomItems = map;
    window.dispatchEvent(new Event("ITEM_LIST_UPDATED"));
  } catch (err) {
    console.error("❌ アイテムの読み込みに失敗しました", err);
  }
}


// ✅ アイテム一覧が更新されたら再描画（DOMContentLoadedの外に出す！）
window.addEventListener("ITEM_LIST_UPDATED", () => {
  const itemWindow = document.getElementById("itemWindow");
  if (itemWindow && !itemWindow.classList.contains("hidden")) {
    renderItemWindow(); // ★内部で辞書→配列変換するのでOK
  } else {
    console.log("📬 新しいアイテムが追加されました！");
  }
});


// 初期化処理
window.addEventListener("DOMContentLoaded", async () => {
  const urlParams = new URLSearchParams(window.location.search);
  window.roomId = urlParams.get("room");

  if (!window.roomId) {
    console.error("❌ roomId が指定されていません！");
    return;
  }

  // 必要ならここで loadItemsFromServer(window.roomId) を呼ぶ
});

