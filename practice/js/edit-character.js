//------------------------------------------------------
// ステータス・技能回収（編集モード用）
//------------------------------------------------------
function collectStatusRows(tableSelector) {
  const rows = document.querySelectorAll(`${tableSelector} tbody tr`);
  return Array.from(rows).map(row => {
    const inputs = row.querySelectorAll("input");
    const obj = {};
    inputs.forEach(inp => {
      if (inp.dataset.key === "label") obj.label = inp.value.trim();
      else if (inp.dataset.key === "max") obj.max = inp.value === "" ? null : parseInt(inp.value) || 0;
      else obj[inp.dataset.key] = parseInt(inp.value) || 0;
    });
    return obj;
  });
}

function collectSkillRows(tableSelector) {
  const rows = document.querySelectorAll(`${tableSelector} tbody tr`);
  return Array.from(rows)
    .map(row => {
      const label = row.querySelector('input[data-key="label"]')?.value.trim();
      const value = parseInt(row.querySelector('input[data-key="value"]')?.value, 10);
      if (!label) return null;
      return { label, value: isNaN(value) ? 0 : value };
    })
    .filter(Boolean);
}

//------------------------------------------------------
// 画像読込（新しい画像があれば上書き、なければ旧IDを維持）
//------------------------------------------------------
async function loadUpdatedImages(fullInputId, iconInputId, oldImages) {
  const fullInput = document.getElementById(fullInputId);
  const iconInput = document.getElementById(iconInputId);

  const newFullFile = fullInput?.files?.[0] || null;
  const newIconFile = iconInput?.files?.[0] || null;

  const images = { ...oldImages };

  if (newFullFile) {
    const baseId = oldImages.fullId?.split("_")[0] || oldImages.iconId?.split("_")[0] || crypto.randomUUID();
    const newFullId = `${baseId}_full`;
    await saveImageBlob(newFullId, newFullFile);
    images.fullId = newFullId;
  }

  if (newIconFile) {
    const baseId = oldImages.iconId?.split("_")[0] || oldImages.fullId?.split("_")[0] || crypto.randomUUID();
    const newIconId = `${baseId}_icon`;
    await saveImageBlob(newIconId, newIconFile);
    images.iconId = newIconId;
  }

  return images;
}

//------------------------------------------------------
// キャラデータ構築（編集用）
//------------------------------------------------------
async function buildCharacterData(oldChar, mode) {
  const prefix = mode === "reg" ? "reg" : "edit";

  const name = document.getElementById(`${prefix}Name`)?.value.trim() || oldChar.name;
  const role = document.getElementById(`${prefix}RoleSelect`)?.value || oldChar.role;
  const color = document.getElementById(`${prefix}Color`)?.value || oldChar.color || "#ffffff";

  const status =
    mode === "edit"
      ? collectStatusRows(`#${prefix}StatusTable`)
      : oldChar.status || [];

  const skills =
    mode === "edit"
      ? collectSkillRows(`#${prefix}SkillTable`)
      : oldChar.skills || [];

  const scaleFull =
    Number(document.getElementById(`${prefix}ScaleFull`)?.value) ||
    oldChar.scaleFull ||
    1;

  const scaleIcon =
    Number(document.getElementById(`${prefix}ScaleIcon`)?.value) ||
    oldChar.scaleIcon ||
    1;

  const posYRaw = document.getElementById(`${prefix}PosY`)?.value;
  const posY = posYRaw === "" || posYRaw === undefined || posYRaw === null
    ? oldChar.posY ?? 0
    : Number(posYRaw);

  const images = await loadUpdatedImages(
    `${prefix}ImgFull`,
    `${prefix}ImgIcon`,
    oldChar.images || {}
  );

  return {
    ...oldChar,
    name,
    role,
    color,
    status,
    skills,
    images,
    scaleFull,
    scaleIcon,
    posY
  };
}

//------------------------------------------------------
// 編集保存処理（同期版）
//------------------------------------------------------
async function saveEditedCharacter(editingCharId) {
  const index = characters.findIndex(c => c.id === editingCharId);
  if (index === -1) return;

  const updated = await buildCharacterData(characters[index], "edit");

  if (updated.role && isRoleUsed(updated.role, editingCharId)) {
    alert("この役職はすでに他のキャラが使用しています。");
    return;
  }

  characters[index] = updated;

  sendEvent("UPDATE_CHARACTER", { character: updated });
}

//------------------------------------------------------
// 編集モーダル：ステータス表示（編集可）
//------------------------------------------------------
function showCharacterStatusEditable(char) {
  const statusDiv = document.getElementById("editStatusTable");
  statusDiv.innerHTML = "";

  const table = document.createElement("table");
  table.style.width = "100%";
  table.style.borderCollapse = "collapse";

  const thead = document.createElement("thead");
  const trHead = document.createElement("tr");
  ["名前", "値", "最大値"].forEach(h => {
    const th = document.createElement("th");
    th.textContent = h;
    th.style.border = "1px solid #444";
    th.style.padding = "4px 8px";
    trHead.appendChild(th);
  });
  thead.appendChild(trHead);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  (char.status || []).forEach(stat => {
    const tr = document.createElement("tr");

    const tdLabel = document.createElement("td");
    const inputLabel = document.createElement("input");
    inputLabel.value = stat.label || "";
    inputLabel.dataset.key = "label";
    tdLabel.appendChild(inputLabel);
    tdLabel.style.border = "1px solid #444";

    const tdValue = document.createElement("td");
    const inputValue = document.createElement("input");
    inputValue.type = "number";
    inputValue.value = stat.value ?? 0;
    inputValue.dataset.key = "value";
    tdValue.appendChild(inputValue);
    tdValue.style.border = "1px solid #444";

    const tdMax = document.createElement("td");
    const inputMax = document.createElement("input");
    inputMax.type = "number";
    inputMax.value = stat.max ?? "";
    inputMax.dataset.key = "max";
    tdMax.appendChild(inputMax);
    tdMax.style.border = "1px solid #444";

    tr.appendChild(tdLabel);
    tr.appendChild(tdValue);
    tr.appendChild(tdMax);

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  statusDiv.appendChild(table);
}
