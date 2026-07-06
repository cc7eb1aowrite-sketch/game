window.isRolling = false;
window.multiRollResults = [];


document.getElementById("diceContainer").classList.add("dice-hidden");
document.getElementById("rollResult").classList.add("hidden");

// ===========================
// 初期化
// ===========================
const diceContainer = document.getElementById("diceContainer");
const rollResult = document.getElementById("rollResult");

// 🔥 最初は絶対に見せない
diceContainer.classList.add("dice-hidden");
rollResult.classList.add("hidden");


// ================================
// 🎲 CoC 判定処理（修正版）
// ================================
window.handleCocCheck = function (event) {
  console.log("handleCocCheck 呼び出し:", event);

  const chars = window.characters || [];

  const char = chars.find(c =>
    c.name === event.speaker || c.role === event.speaker
  );

  if (!char) {
    alert("キャラが見つかりません: " + event.speaker);
    return;
  }

  const defaultSkill = event.skill;

  openSkillPopup(
    char,
    defaultSkill,
    event.success,   // ★ ここに blockId が入ってくる必要がある
    event.failure,   // ★ ここも blockId
    (result) => {
      // result = { roll, value, isSuccess }

      const nextBlock = result.isSuccess ? event.success : event.failure;

      if (!nextBlock) {
        console.error("CoC ジャンプ先が undefined:", event);
        alert("CoC のジャンプ先が設定されていません！");
        return;
      }

      sendEvent("SHOW_STORY", { blockId: nextBlock });
    }
  );
};


// ----------------------------------
// 🎯 ポップアップ表示
// ----------------------------------
function openSkillPopup(char, defaultSkill, successId, failureId, onDone) {
  console.log("openSkillPopup 呼び出し:", char, defaultSkill);

  const popup = document.getElementById("skillRollPopup");

  if (!popup.classList.contains("hidden")) return;
  if (window.isRolling || popup.dataset.closedDuringRoll === "true") return;

  popup.classList.remove("hidden");
  popup.style.display = "flex";

  document.getElementById("skillPopupTitle").textContent =
    `${char.name} の技能ロール`;

  document.getElementById("skillPopupChar").textContent =
    `指定: ${defaultSkill}`;

  const select = document.getElementById("skillSelect");
  select.innerHTML = "";

  char.skills.forEach(sk => {
    const opt = document.createElement("option");
    opt.value = sk.label;
    opt.textContent = `${sk.label} (${sk.value})`;
    select.appendChild(opt);
  });

  if (char.skills.some(s => s.label === defaultSkill)) {
    select.value = defaultSkill;
  }

  document.getElementById("rollDiceButton").onclick = () => {
    const skillName = select.value;
    const skill = char.skills.find(s => s.label === skillName);

    popup.dataset.closedDuringRoll = "true";
    popup.classList.add("hidden");
    popup.style.display = "none";

    setTimeout(() => {
      rollDice(
        { ...skill, ownerName: char.name },
        successId,
        failureId,
        (result) => {
          // ★ result = { roll, value, isSuccess }

          sendEvent("COC_RESULT", {
            isSuccess: result.isSuccess,
            success: successId,
            failure: failureId
          });

          if (onDone) onDone(result);
        }
      );

    }, 200);
  };

  document.getElementById("closeSkillPopup").onclick = () => {
    popup.classList.add("hidden");
    popup.style.display = "none";
  };
}


window.addEventListener("DICE_ANIMATION_START", (e) => {
  startDiceAnimation(e.detail);
});

window.addEventListener("DICE_RESULT", (e) => {
  finishDiceAnimation(e.detail);
});

// ----------------------------------
// 🎲 ダイスロール（新仕様・同期ADV対応）
// ----------------------------------
function rollDice(skill, successId, failureId, onDone) {
  if (isRolling) return;
  isRolling = true;

  const diceContainer = document.getElementById("diceContainer");
  const tensEl = document.querySelector(".dice-tens");
  const onesEl = document.querySelector(".dice-ones");

  diceContainer.classList.remove("dice-hidden");
  diceContainer.classList.add("dice-show");

  const roll = Math.floor(Math.random() * 100) + 1;
  let ones = roll % 10;
  let tens = Math.floor(roll / 10);

  if (roll === 100) {
    tens = 0;
    ones = 0;
  }

  let count = 0;
  const interval = setInterval(() => {
    tensEl.textContent = Math.floor(Math.random() * 10) * 10;
    onesEl.textContent = Math.floor(Math.random() * 10);
    count++;

    if (count > 8) {
      clearInterval(interval);

      tensEl.textContent = tens * 10;
      onesEl.textContent = ones;

      setTimeout(() => {
        diceContainer.classList.remove("dice-show");
        diceContainer.classList.add("dice-hidden");

        const isSuccess = roll <= skill.value;
        showRollResult(isSuccess, roll, skill.value);

        setTimeout(() => {
          hideRollResult();
          endRoll();

          // ★ ここで popup の状態をリセットする（最重要）
          const popup = document.getElementById("skillRollPopup");
          popup.dataset.closedDuringRoll = "false";

          // ★ isRolling も解除しないと次のロールが始まらない
          window.isRolling = false;

          // ★★★ ここで result を返す
          if (onDone) {
            onDone({
              roll,
              value: skill.value,
              isSuccess
            });
          }

        }, 1000);


      }, 200);
    }
  }, 80);
}

function spinD10(dice, faceIndex) {
  const angle = faceIndex * -36;
  dice.style.transform = `rotateY(${angle}deg)`;
}


// ================================
// 🎬 同期ダイス演出（開始）
// ================================
function startDiceAnimation({ roll, target, skill }) {
  const diceContainer = document.getElementById("diceContainer");
  const tensEl = document.querySelector(".dice-tens");
  const onesEl = document.querySelector(".dice-ones");

  diceContainer.classList.remove("dice-hidden");
  diceContainer.classList.add("dice-show");

  // 数字がクルクル変わる
  window.diceInterval = setInterval(() => {
    tensEl.textContent = Math.floor(Math.random() * 10) * 10;
    onesEl.textContent = Math.floor(Math.random() * 10);
  }, 60);
}


// ================================
// 🎬 同期ダイス演出（終了）
// ================================
function finishDiceAnimation({ roll, isSuccess }) {
  const diceContainer = document.getElementById("diceContainer");
  const tensEl = document.querySelector(".dice-tens");
  const onesEl = document.querySelector(".dice-ones");

  clearInterval(window.diceInterval);

  // 本当の出目を表示
  let ones = roll % 10;
  let tens = Math.floor(roll / 10);
  if (roll === 100) { tens = 0; ones = 0; }

  tensEl.textContent = tens * 10;
  onesEl.textContent = ones;

  // 成否色
  tensEl.style.color = isSuccess ? "#4caf50" : "#f44336";
  onesEl.style.color = isSuccess ? "#4caf50" : "#f44336";

  // 少し待って閉じる
  setTimeout(() => {
    diceContainer.classList.remove("dice-show");
    diceContainer.classList.add("dice-hidden");

    // 色を戻す
    tensEl.style.color = "";
    onesEl.style.color = "";
  }, 1000);
}


// ----------------------------------
// 🌟 成否演出
// ----------------------------------
function showRollResult(success, roll, target) {
  const box = document.getElementById("rollResult");

  box.textContent = success
    ? `成功！ (${roll} / ${target})`
    : `失敗… (${roll} / ${target})`;

  box.className = "roll-result " +
    (success ? "roll-success" : "roll-failure");

  box.classList.remove("hidden");

  setTimeout(() => {
    box.classList.add("hidden");
  }, 1200);
}

function hideRollResult() {
  const result = document.getElementById("rollResult");
  if (result) result.classList.add("hidden");
}

// ==========================
// 🔍 ポップアップ強制復活の犯人を特定するトラップ
// ==========================
const target = document.getElementById("skillRollPopup");

// MutationObserver（変更監視）を使う
const observer = new MutationObserver((mutations) => {
  mutations.forEach((m) => {
    if (m.attributeName === "class") {
      console.log("📌 ポップアップ class 変化検知！ class=", target.className);
      console.trace("👉 どこから変更が起きたか（犯人スタックトレース）");
    }
  });
});

// class の変更を監視
observer.observe(target, {
  attributes: true,
  attributeFilter: ["class"]
});

window.addEventListener("SKILL_POPUP_CLOSE", () => {
  const popup = document.getElementById("skillRollPopup");
  if (popup) {
    popup.classList.add("hidden");
    popup.style.display = "none";
    popup.dataset.closedDuringRoll = "false";
  }
});


// ================================
// 🎲 全員ロール開始
// ================================
window.startMultiRoll = function (defaultSkill, successId, failureId) {
  // サーバーに「coc-all を実行してくれ」と送る
  sendEvent("COC_ALL_START", {
    skill: defaultSkill,
    success: successId,
    failure: failureId
  });
};


function nextRollInQueue(defaultSkill) {

  // ★★★ これを最初に入れる！ ★★★
  const popup = document.getElementById("skillRollPopup");
  popup.dataset.closedDuringRoll = "false";

  if (window.rollQueue.length === 0) {
    showMultiRollSummary(() => {
      goToStory(window.rollSuccessId);
    });
    return;
  }

  const char = window.rollQueue.shift();
  openSkillPopup(char, defaultSkill, "ROLL_NEXT", "ROLL_NEXT");
}

// まとめ表示用の関数
function showMultiRollSummary(results, nextBlockId) {
  const box = document.getElementById("multiRollSummary");
  const list = document.getElementById("multiRollList");

  list.innerHTML = "";

  results.forEach(r => {
    const div = document.createElement("div");
    div.textContent =
      `${r.name}：${r.isSuccess ? "成功" : "失敗"}（${r.roll} / ${r.skillValue}）`;
    div.style.color = r.isSuccess ? "lime" : "tomato";
    list.appendChild(div);
  });

  box.classList.remove("hidden");

  document.getElementById("multiRollOk").onclick = () => {
    box.classList.add("hidden");
    showStoryById(nextBlockId); // ← これに変更
  };
}


// ================================
// 🎯 全員ロール用：技能選択ポップアップ（辞書対応版）
// ================================
function openSkillSelectPopup(skillMap, successId, failureId) {
  console.log("📌 openSkillSelectPopup:", skillMap);

  const popup = document.getElementById("skillSelectPopup");
  const select = document.getElementById("skillSelectList");
  const okBtn = document.getElementById("skillSelectOk");
  const cancelBtn = document.getElementById("skillSelectCancel");

  if (!popup) {
    console.error("❌ skillSelectPopup が HTML に存在しません！");
    return;
  }

  // 初期化
  select.innerHTML = "";

  // ★ skillMap は { "目星": 75, "聞き耳": 60 } の形
  Object.entries(skillMap).forEach(([skillName, charValues]) => {
    // charValues = { "探偵":75, "助手":40 }

    const list = Object.entries(charValues)
      .map(([charName, val]) => `${charName}：${val}`)
      .join("／");

    const opt = document.createElement("option");
    opt.value = skillName;
    opt.textContent = `${skillName}（${list}）`;
    select.appendChild(opt);
  });

  popup.classList.remove("hidden");
  popup.style.display = "flex";

  okBtn.onclick = () => {
    const chosenSkill = select.value;

    popup.classList.add("hidden");
    popup.style.display = "none";

    // サーバーへ送信
    sendEvent("COC_ALL_START", {
      skill: chosenSkill,
      success: successId,
      failure: failureId
    });
  };

  cancelBtn.onclick = () => {
    popup.classList.add("hidden");
    popup.style.display = "none";
  };
}

window.addEventListener("COC_ALL_REQUEST", (e) => {
  const p = e.detail;
  openSkillSelectPopup(p.skillList, p.success, p.failure);
});

window.addEventListener("COC_ALL_RESULT", (e) => {
  const p = e.detail;
  showMultiRollSummary(p.results, p.nextBlockId);
});


function endRoll(result) {
  console.log("endRoll: ロール終了", result);

  // ★ サーバーへ結果を送る
  sendEvent("COC_ROLL_DONE", { roll: result });

  // ★ ポップアップを閉じる
  //const popup = document.getElementById("skillPopup");
  //if (popup) popup.classList.add("hidden");
}
