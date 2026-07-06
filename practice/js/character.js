//------------------------------------------------------
// キャラクター管理（WebSocket同期版）
//------------------------------------------------------

// グローバルキャラ一覧
window.characters = [];

// キャラ検索（役職 or 名前）
window.findCharacter = function (key) {
  if (!key) return null;
  key = key.trim();

  return window.characters.find(c =>
    c.id === key ||
    c.name.trim() === key ||
    c.role?.trim() === key
  ) || null;
};



// キャラ名置換
window.replaceCharVars = function (text) {
  if (!text) return "";
  return text.replace(/\{(.*?)\}/g, (_, key) => {
    const c = window.findCharacter(key);
    return c ? c.name : key;
  });
};

//------------------------------------------------------
// 立ち絵更新（story.js から呼ばれる）
//------------------------------------------------------
window.updateFaces = function (block) {
  const leftChar = window.findCharacter(block.left);
  const centerChar = window.findCharacter(block.center);
  const rightChar = window.findCharacter(block.right);
  const speakerChar = window.findCharacter(block.speaker);

  const leftImg = document.querySelector("[data-char-left], #charLeft");
  const centerImg = document.querySelector("[data-char-center], #charCenter");
  const rightImg = document.querySelector("[data-char-right], #charRight");
  const mainImg = document.querySelector("[data-icon], #faceMain");

  // 左
  if (leftImg) {
    if (leftChar) {
      leftImg.src = leftChar.images.fullUrl || "";
      leftImg.style.opacity = "1";
      leftImg.style.setProperty("--scale", leftChar.scaleFull || 1);
      leftImg.style.setProperty("--posY", (leftChar.posY ?? 0) + "%");
    } else {
      leftImg.style.opacity = "0";
    }
  }

  // 中央
  if (centerImg) {
    if (centerChar) {
      centerImg.src = centerChar.images.fullUrl || "";
      centerImg.style.opacity = "1";
      centerImg.style.setProperty("--scale", centerChar.scaleFull || 1);
      centerImg.style.setProperty("--posY", (centerChar.posY ?? 0) + "%");
    } else {
      centerImg.style.opacity = "0";
    }
  }

  // 右
  if (rightImg) {
    if (rightChar) {
      rightImg.src = rightChar.images.fullUrl || "";
      rightImg.style.opacity = "1";
      rightImg.style.setProperty("--scale", rightChar.scaleFull || 1);
      rightImg.style.setProperty("--posY", (rightChar.posY ?? 0) + "%");
    } else {
      rightImg.style.opacity = "0";
    }
  }

  // 話者アイコン
  if (mainImg) {
    if (speakerChar) {
      mainImg.src = speakerChar.images.iconUrl || "";
      mainImg.style.opacity = "1";
      mainImg.style.transform = `scale(${speakerChar.scaleIcon || 1})`;
    } else {
      mainImg.style.opacity = "0";
    }
  }
};

//------------------------------------------------------
// JSON読み込み（reg 用）
//------------------------------------------------------
function loadCharacterFromJson() {
  const jsonText = document.getElementById("regJsonInput").value;
  if (!jsonText.trim()) return;

  try {
    const obj = JSON.parse(jsonText);
    const data = obj.data;

    // 名前
    document.getElementById("regName").value = data.name || "";

    // ステータス
    const statusTableBody = document.querySelector("#regStatusTable tbody");
    statusTableBody.innerHTML = "";
    if (data.status) {
      data.status.forEach(s => {
        const row = document.createElement("tr");
        row.innerHTML = `
          <td>${s.label}</td>
          <td><input type="number" class="status-value" value="${s.value}"></td>
          <td><input type="number" class="status-max" value="${s.max}"></td>
        `;
        statusTableBody.appendChild(row);
      });
    }

    // 能力値（params）
    const skillsTableBody = document.querySelector("#regSkillsTable tbody");
    skillsTableBody.innerHTML = "";
    if (data.params) {
      data.params.forEach(p => {
        const row = document.createElement("tr");
        row.innerHTML = `
          <td>${p.label}</td>
          <td><input type="number" class="skill-value" value="${p.value}"></td>
        `;
        skillsTableBody.appendChild(row);
      });
    }

    // 技能（commands）
    if (data.commands) {
      const lines = data.commands.split("\n");
      lines.forEach(line => {
        const m = line.match(/CCB<=([0-9]+)\s+(.+)/);
        if (!m) return;

        const value = Number(m[1]);
        const label = m[2];

        const row = document.createElement("tr");
        row.innerHTML = `
          <td>${label}</td>
          <td><input type="number" class="skill-value" value="${value}"></td>
        `;
        skillsTableBody.appendChild(row);
      });
    }

    alert("JSONを読み込みました。ステータス・技能を編集できます。");

  } catch (e) {
    alert("JSONの解析に失敗しました。");
    console.error(e);
  }
}

//------------------------------------------------------
// JSON読み込みボタン
//------------------------------------------------------
window.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".loadJsonBtn").forEach(btn => {
    btn.addEventListener("click", () => {
      loadCharacterFromJson();
    });
  });
});

//------------------------------------------------------
// キャラ登録（reg.html）
//------------------------------------------------------
async function registerCharacter() {
  const id = crypto.randomUUID();

  const fullFile = document.getElementById("regImgFull").files[0];
  const iconFile = document.getElementById("regImgIcon").files[0];

  const images = {};

  if (fullFile) {
    const result = await uploadImage(fullFile, id, "full");
    images.fullUrl = result.url;
  }
  if (iconFile) {
    const result = await uploadImage(iconFile, id, "icon");
    images.iconUrl = result.url;
  }

  // ステータス
  const status = [];
  document.querySelectorAll("#regStatusTable tbody tr").forEach(tr => {
    const label = tr.children[0].textContent;
    const value = Number(tr.querySelector(".status-value").value);
    const max = Number(tr.querySelector(".status-max").value);
    status.push({ label, value, max });
  });

  // 技能
  const skills = [];
  document.querySelectorAll("#regSkillsTable tbody tr").forEach(tr => {
    const label = tr.children[0].textContent;
    const value = Number(tr.querySelector(".skill-value").value);
    skills.push({ label, value });
  });

  const char = {
    id,
    name: document.getElementById("regName").value,
    color: document.getElementById("charColor").value,
    role: document.getElementById("regRoleSelect").value,
    scaleFull: Number(document.getElementById("regScaleFull").value),
    scaleIcon: Number(document.getElementById("regScaleIcon").value),
    posY: Number(document.getElementById("regPosY").value),
    images,
    status,
    skills
  };

  sendEvent("REGISTER_CHARACTER", { character: char });

  alert("キャラクターを登録しました");
  goTo(`charlist.html?room=${window.roomId}&password=${window.roomPassword}`);

}

//------------------------------------------------------
// 編集画面（edit.html）用：キャラ削除
//------------------------------------------------------
window.deleteCharacter = function (id) {
  if (!confirm("本当に削除しますか？")) return;
  sendEvent("DELETE_CHARACTER", { id });
};
// ===============================
// イベント受信処理
// ===============================


window.addEventListener("CHARACTER_LIST", (e) => {
  window.characters = e.detail || [];
  updateCharacterListView();
});


window.addEventListener("CHARACTER_REGISTERED", (e) => {
  window.characters.push(e.detail.character);
  updateCharacterListView();
});

window.addEventListener("CHARACTER_UPDATED", (e) => {
  const updated = e.detail.character;
  window.characters = window.characters.map(c =>
    c.id === updated.id ? updated : c
  );
  updateCharacterListView();
});

window.addEventListener("CHARACTER_DELETED", (e) => {
  const id = e.detail.id;
  window.characters = window.characters.filter(c => c.id !== id);
  updateCharacterListView();
});

// characters.js

window.characters = [
  {
    role: "player",
    name: "Haru",
    color: "#6cf",
    images: { iconUrl: "/images/haru_icon.png" },
    scaleIcon: 1
  },

  // ▼ 追加：NPC の例
  {
    role: "npc_maid",
    name: "メイド",
    color: "#f6a",
    images: { iconUrl: "/images/maid_icon.png" },
    scaleIcon: 1.1
  }
];
