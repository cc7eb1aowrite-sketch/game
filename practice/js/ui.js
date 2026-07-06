console.log("ui.js loaded");

/* ============================================================
   共通：画像プレビュー関数
============================================================ */
function setupImagePreview(fileInputId, stageSelector, targetAttr) {
  const input = document.getElementById(fileInputId);
  if (!input) return;

  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = e => {
      const base64 = e.target.result;

      const stage = document.querySelector(stageSelector);
      if (!stage) return;

      const img = stage.querySelector(`[${targetAttr}]`);
      if (img) {

        // ★ 画像読み込み後に反映
        img.onload = () => {
          applyRegFullTransform();
          applyRegIconTransform();
        };

        img.src = base64;
        img.style.opacity = 1;

        // ★ キャッシュ対策（onload が発火しない場合）
        applyRegFullTransform();
        applyRegIconTransform();
      }
    };
    reader.readAsDataURL(file);
  });
}


/* ============================================================
   登録モーダル：画像プレビュー
============================================================ */
setupImagePreview("regImgFull", '[data-stage="reg"]', "data-char-center");
setupImagePreview("regImgIcon", '[data-stage="reg"]', "data-icon");

/* ============================================================
   編集モーダル：画像プレビュー
============================================================ */
setupImagePreview("editImgFull", '[data-stage="edit"]', "data-char-center");
setupImagePreview("editImgIcon", '[data-stage="edit"]', "data-icon");

/* ============================================================
   登録モーダル：スケール・位置反映
============================================================ */
function applyRegFullTransform() {
  const scale = Number(document.getElementById("regScaleFull")?.value) || 1;
  const pos = Number(document.getElementById("regPosY")?.value) || 0;

  const stage = document.querySelector('[data-stage="reg"]');
  if (!stage) return;

  const target = stage.querySelector("[data-char-center]");
  if (!target) return;

  target.style.setProperty("--scale", scale);
  target.style.setProperty("--posY", pos + "%");
}

document.getElementById("regScaleFull")?.addEventListener("input", () => {
  const v = Number(regScaleFull.value) || 1;
  document.getElementById("regScaleFullValue").textContent = v.toFixed(2);
  applyRegFullTransform();
});

document.getElementById("regPosY")?.addEventListener("input", () => {
  const v = Number(regPosY.value) || 0;
  document.getElementById("regPosYValue").textContent = v + "%";
  applyRegFullTransform();
});

/* ============================================================
   登録モーダル：アイコンスケール反映
============================================================ */
function applyRegIconTransform() {
  const scale = Number(document.getElementById("regScaleIcon")?.value) || 1;

  const stage = document.querySelector('[data-stage="reg"]');
  if (!stage) return;

  const icon = stage.querySelector("[data-icon]");
  if (icon) {
    icon.style.transform = `scale(${scale})`;
  }
}

document.getElementById("regScaleIcon")?.addEventListener("input", () => {
  const v = Number(regScaleIcon.value) || 1;
  document.getElementById("regScaleIconValue").textContent = v.toFixed(2);
  applyRegIconTransform();
});

/* ============================================================
   編集モーダル：スケール・位置反映
============================================================ */
function applyEditFullTransform() {
  const scale = Number(document.getElementById("editScaleFull")?.value) || 1;
  const pos = Number(document.getElementById("editPosY")?.value) || 0;

  const stage = document.querySelector('[data-stage="edit"]');
  if (!stage) return;

  const target = stage.querySelector("[data-char-center]");
  if (!target) return;

  target.style.setProperty("--scale", scale);
  target.style.setProperty("--posY", pos + "%");
}

document.getElementById("editScaleFull")?.addEventListener("input", () => {
  const v = Number(editScaleFull.value) || 1;
  document.getElementById("editScaleFullValue").textContent = v.toFixed(2);
  applyEditFullTransform();
});

document.getElementById("editPosY")?.addEventListener("input", () => {
  const v = Number(editPosY.value) || 0;
  document.getElementById("editPosYValue").textContent = v + "%";
  applyEditFullTransform();
});

/* ============================================================
   編集モーダル：アイコンスケール反映
============================================================ */
function applyEditIconTransform() {
  const scale = Number(document.getElementById("editScaleIcon")?.value) || 1;

  const stage = document.querySelector('[data-stage="edit"]');
  if (!stage) return;

  const icon = stage.querySelector("[data-icon]");
  if (icon) {
    icon.style.transform = `scale(${scale})`;
  }
}

document.getElementById("editScaleIcon")?.addEventListener("input", () => {
  const v = Number(editScaleIcon.value) || 1;
  document.getElementById("editScaleIconValue").textContent = v.toFixed(2);
  applyEditIconTransform();
});



document.getElementById("editScaleFull")?.addEventListener("input", () => {
  const v = Number(editScaleFull.value) || 1;
  document.getElementById("editScaleFullValue").textContent = v.toFixed(2);

  const img = document.querySelector('[data-stage="edit"] [data-char-center]');
  img.style.setProperty("--scale", v);
});

document.getElementById("editPosY")?.addEventListener("input", () => {
  const v = Number(editPosY.value) || 0;
  document.getElementById("editPosYValue").textContent = v + "%";

  const img = document.querySelector('[data-stage="edit"] [data-char-center]');
  img.style.setProperty("--posY", v + "%");
});

//役割管理
function updateRoleSelect(selectElement, exceptId = null) {
  const usedRoles = getUsedRoles(exceptId);

  Array.from(selectElement.options).forEach(opt => {
    if (!opt.value) return;

    if (usedRoles.includes(opt.value)) {
      opt.disabled = true;
      opt.textContent = `${opt.value}（使用中）`;
    } else {
      opt.disabled = false;
      opt.textContent = opt.value;
    }
  });
}

// タブ切り替え処理
document.querySelectorAll(".edit-tabs button").forEach(btn => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;

    document.querySelectorAll(".edit-tabs button")
      .forEach(b => b.classList.remove("active"));
    btn.classList.add("active");

    document.querySelectorAll(".edit-tab-content")
      .forEach(c => c.style.display = "none");

    document.querySelector(`.edit-tab-content[data-content="${tab}"]`)
      .style.display = "block";
  });
});
