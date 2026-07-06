// ===============================
// HTTP + Express の準備
// ===============================
const express = require("express");
const app = express();
const http = require("http");
const server = http.createServer(app);
const cors = require("cors");
const ADMIN_PASSWORD = "ao3spring"; // ← あなた専用

// ★ CORS を許可
app.use(cors());

// JSON パース（1回だけ）
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));


// ===============================
// WebSocket サーバ
// ===============================
const { WebSocketServer } = require("ws");
const wss = new WebSocketServer({ server });

const multer = require("multer");
const path = require("path");
const fs = require("fs");


// ===============================
// story.json をサーバー起動時に一度だけ読み込む
// ===============================
const storyRaw = JSON.parse(fs.readFileSync(path.join(__dirname, "story", "story.json"), "utf8"));
const storyList = storyRaw.story;

// id → block の辞書を作る（高速アクセス）
const storyMap = {};
storyList.forEach(b => storyMap[b.id] = b);

// ===============================
// JSON 永続化ユーティリティ
// ===============================
function loadJSON(filename, defaultValue) {
  try {
    return JSON.parse(fs.readFileSync(`./data/${filename}`, "utf8"));
  } catch (e) {
    return defaultValue;
  }
}

function saveJSON(filename, data) {
  fs.writeFileSync(`./data/${filename}`, JSON.stringify(data, null, 2));
}

// ===============================
// 画像アップロード設定
// ===============================
const storage = multer.diskStorage({
  destination: "./uploads",
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, "temp_" + Date.now() + ext);
  }
});

const upload = multer({ storage });

//ここがオートセーブのやつ
function saveRoomState(roomId) {
  const room = rooms[roomId];
  if (!room) return;
  const block = storyMap[room.currentBlock] || {};
  const saveData = {
    password: room.password,
    characterRefs: room.characters.map(c => ({
      id: c.id,
      role: c.role
    })),
    currentBlock: room.currentBlock,
    currentBG: room.currentBG,
    currentLeft: room.currentLeft,
    currentCenter: room.currentCenter,
    currentRight: room.currentRight,
    currentBlockType: block.type,
    currentChoices: block.choices !== undefined ? block.choices : room.currentChoices,

    currentHotspots: block.hotspots !== undefined ? block.hotspots : room.currentHotspots,


    flags: room.flags,
    items: Object.values(room.items || {}),   // ★辞書 → 配列

    log: room.log || [] //
  };

  fs.writeFileSync(`./saves/${roomId}.json`, JSON.stringify(saveData, null, 2));
  console.log("💾 Saved:", saveData);
}



function loadRoomState(roomId) {
  const file = `./saves/${roomId}.json`;
  if (!fs.existsSync(file)) return;

  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const room = rooms[roomId];
  if (!room) return;

  room.currentBlock = data.currentBlock || "start";
  room.currentBG = data.currentBG || "";
  room.currentLeft = data.currentLeft || "";
  room.currentCenter = data.currentCenter || "";
  room.currentRight = data.currentRight || "";
  room.currentBlockType = data.currentBlockType || null;   // ★追加
  room.currentChoices = data.currentChoices || null;       // ★追加
  room.currentHotspots = data.currentHotspots || null;     // ★追加
  room.flags = data.flags || {};
  const itemsArray = data.items || [];
  const map = {};
  itemsArray.forEach(it => {
    if (it && it.id) map[it.id] = it;
  });
  room.items = map;   // ★辞書形式に変換

  room.log = data.log || [];
  // ★ キャラのロールだけ復元（クライアントが GET_CHARACTER_LIST で補完）
  if (Array.isArray(data.characterRefs)) {
    room.characterRefs = data.characterRefs;
  } else {
    room.characterRefs = [];
  }
}




app.post("/upload", upload.single("file"), (req, res) => {
  const id = req.body.id;
  const type = req.body.type;
  const ext = path.extname(req.file.originalname);

  const oldPath = `uploads/${req.file.filename}`;
  const newName = `${id}_${type}${ext}`;
  const newPath = `uploads/${newName}`;

  fs.renameSync(oldPath, newPath);

  res.json({ url: `http://localhost:8081/uploads/${newName}` });
});

// アップロードされた画像を公開
app.use("/uploads", express.static("uploads"));

// ===============================
// 永続化された rooms を読み込む
// ===============================
let roomsRaw = loadJSON("rooms.json", {});
let rooms = {};

for (const roomId in roomsRaw) {
  rooms[roomId] = {
    clients: new Set(),
    password: roomsRaw[roomId].password || "",
    characters: roomsRaw[roomId].characters || [],
    currentBlock: "start",
    currentBG: "",
    currentLeft: "",
    currentCenter: "",
    currentRight: "",
    flags: {},
    items: {},     // ★辞書形式に統一
    log: []        // ★必要なら
  };
}


function saveRooms() {
  const saveData = {};

  for (const roomId in rooms) {
    saveData[roomId] = {
      password: rooms[roomId].password,
      characters: rooms[roomId].characters
      // 必要なら storyIndex や logs もここに追加できる
    };
  }

  saveJSON("rooms.json", saveData);
}


// ===============================
// ★ ここに追加する
// ===============================
function checkFlags(flags, cond) {
  if (!flags) return false;
  for (const key in cond) {
    if (flags[key] !== cond[key]) return false;
  }
  return true;
}

function addItemToRoom(roomId, item) {
  const dir = path.join(__dirname, "saves", roomId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const file = `${dir}/items.json`;

  // ★ 既存の items.json を辞書として読み込む
  let items = {};
  if (fs.existsSync(file)) {
    const arr = JSON.parse(fs.readFileSync(file, "utf8"));
    arr.forEach(it => items[it.id] = it);
  }

  // ★ 新しいアイテムを追加
  items[item.id] = item;

  // ★ 辞書 → 配列で保存
  fs.writeFileSync(file, JSON.stringify(Object.values(items), null, 2));

  // ★ メモリ上も辞書形式に統一
  if (rooms[roomId]) {
    rooms[roomId].items = items;

    // ★ 追加：クライアントに通知
    broadcast(rooms[roomId], {
      type: "ITEM_ADDED",
      roomId,
      item
    });
  }

}


// ===============================
// WebSocket イベント
// ===============================
wss.on("connection", ws => {
  ws.roomId = null;

  ws.on("message", msg => {
    const data = JSON.parse(msg);


    if (data.type === "JOIN_ROOM") {
      const roomId = data.roomId;
      const password = data.password;
      loadRoomState(roomId);
      // ルームが存在しない
      if (!rooms[roomId]) {
        ws.send(JSON.stringify({
          type: "ERROR",
          message: "Room does not exist"
        }));
        return;
      }

      // パスワード不一致
      if (rooms[roomId].password !== password) {
        ws.send(JSON.stringify({
          type: "ERROR",
          message: "Wrong password"
        }));
        return;
      }

      // 入室許可
      ws.roomId = roomId;
      rooms[roomId].clients.add(ws);


      if (!rooms[roomId].currentBlock) {
        rooms[roomId].currentBlock = "start"; // 最初のブロックID 
      }


      ws.send(JSON.stringify({
        type: "ROOM_JOINED",
        roomId,
        members: rooms[roomId].clients.size
      }));

      ws.send(JSON.stringify({
        type: "CHARACTER_LIST",
        roomId,
        characters: rooms[roomId].characters
      }));

      return;

    }


    if (!ws.roomId || !rooms[ws.roomId]) return;
    const room = rooms[ws.roomId];

    // REGISTER_CHARACTER
    if (data.type === "REGISTER_CHARACTER") {
      const char = data.payload.character;
      room.characters.push(char);
      saveRooms();   // ← 修正

      broadcast(room, {
        type: "CHARACTER_REGISTERED",
        roomId: ws.roomId,
        payload: { character: char }
      });
      return;
    }

    // UPDATE_CHARACTER
    if (data.type === "UPDATE_CHARACTER") {
      const updated = data.payload.character;
      room.characters = room.characters.map(c =>
        c.id === updated.id ? updated : c
      );
      saveRooms();   // ← 修正

      broadcast(room, {
        type: "CHARACTER_UPDATED",
        roomId: ws.roomId,
        payload: { character: updated }
      });
      return;
    }

    // DELETE_CHARACTER
    if (data.type === "DELETE_CHARACTER") {
      const id = data.payload.id;
      const target = room.characters.find(c => c.id === id);

      if (target) {
        if (target.images?.fullUrl) {
          const fullFile = path.basename(target.images.fullUrl);
          const fullPath = path.join(__dirname, "uploads", fullFile);
          if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
        }

        if (target.images?.iconUrl) {
          const iconFile = path.basename(target.images.iconUrl);
          const iconPath = path.join(__dirname, "uploads", iconFile);
          if (fs.existsSync(iconPath)) fs.unlinkSync(iconPath);
        }
      }

      room.characters = room.characters.filter(c => c.id !== id);
      saveRooms();   // ← 修正

      broadcast(room, {
        type: "CHARACTER_DELETED",
        roomId: ws.roomId,
        payload: { id }
      });
      return;
    }

    if (data.type === "LOAD_SYNC") {
      const room = rooms[ws.roomId];
      if (!room) return;

      room.currentBlock = data.payload.blockId;

      console.log("=== LOAD_SYNC ===");
      console.log("room.currentBlock updated to:", room.currentBlock);

      return;
    }
    if (data.type === "REQUEST_ROOM_STATE") {
      const roomId = ws.roomId;
      const room = rooms[roomId];
      if (!room) return;
      // 部屋の状態を送信
      ws.send(JSON.stringify({
        type: "ROOM_STATE",
        payload: {
          currentBlock: room.currentBlock,
          currentBG: room.currentBG,
          currentLeft: room.currentLeft,
          currentCenter: room.currentCenter,
          currentRight: room.currentRight,

          currentBlockType: room.currentBlockType || null,     // ★追加
          currentChoices: room.currentChoices || null,         // ★追加
          currentHotspots: room.currentHotspots || null,       // ★追加
          flags: room.flags || {},
          items: room.items || [],
          log: room.log || [],
          characterRefs: room.characterRefs || []
        }
      }));

      // アイテム一覧も送信
      ws.send(JSON.stringify({
        type: "ITEM_LIST",
        roomId,
        items: Object.values(room.items || {})
      }));


      return;
    }

    //item
    if (data.type === "ADD_ITEM") {
      const room = rooms[ws.roomId];
      if (!room) return;

      const item = data.payload.item;

      // ★ 辞書形式で重複チェック
      if (room.items[item.id]) {
        console.log(`⚠️ 重複アイテム: ${item.id}`);
        return;
      }

      // ★ 辞書形式で保存
      room.items[item.id] = item;
      saveRoomState(ws.roomId);

      // ★ 全員に通知
      broadcast(room, {
        type: "ITEM_ADDED",
        roomId: ws.roomId,
        item
      });

      console.log("📤 ITEM_ADDED を送信:", item);
      return;
    }




    // STORY_NEXT（Next ボタン同期）
    if (data.type === "STORY_NEXT") {
      const room = rooms[ws.roomId];
      if (!room) return;

      console.log("=== STORY_NEXT ===");
      console.log("currentBlock:", room.currentBlock);

      let current = room.currentBlock;
      let block = storyMap[current];

      console.log("block:", block);


      if (!block) {
        console.error("Invalid block:", current);
        return;
      }

      // ===============================
      // 1. CoC 単体
      // ===============================
      if (block.type === "coc_check") {

        // ★ ここで currentBlock を保存しておく
        room.currentBlock = block.id;

        broadcast(room, {
          type: "START_COC_CHECK",
          payload: block
        });
        return;
      }

      // ===============================
      // 2. CoC 全員（技能選択 → 全員ロール）
      // ===============================
      if (block.type === "coc-all") {

        // ★ 全キャラの技能をまとめて辞書にする
        const skillMap = {};
        // skillMap = { "目星": { "探偵":75, "助手":40 }, ... }

        room.characters.forEach(ch => {
          if (Array.isArray(ch.skills)) {
            ch.skills.forEach(sk => {
              if (!skillMap[sk.label]) {
                skillMap[sk.label] = {};
              }
              skillMap[sk.label][ch.name] = sk.value;
            });
          }
        });


        broadcast(room, {
          type: "COC_ALL_REQUEST",
          roomId: ws.roomId,
          payload: {
            skillList: skillMap,
            success: block.success,
            failure: block.failure
          }
        });


        return;
      }



      // ===============================
      // 3. choices（選択肢）
      // ===============================
      if (block.choices) {
        broadcast(room, {
          type: "SHOW_CHOICES",
          choices: block.choices
        });
        return;
      }

      // ===============================
      // 4. hotspots（探索）
      // ===============================
      if (block.hotspots && block.hotspots.length > 0) {
        broadcast(room, {
          type: "SHOW_HOTSPOTS",
          hotspots: block.hotspots
        });
        return;
      }

      // ===============================
      // 5. branch（フラグ分岐）
      // ===============================
      if (block.branch) {
        for (const b of block.branch) {
          if (!b.if || checkFlags(room.flags, b.if)) {

            // ★ 1. ジャンプ先を決定
            room.currentBlock = b.jump;

            // ★ 2. ジャンプ先の block を取得
            const nextBlock = storyMap[b.jump];

            // ★ 3. ジャンプ先のテキストをログとして送る
            if (nextBlock && nextBlock.text) {
              broadcast(room, {
                type: "LOG",
                roomId: ws.roomId,
                payload: {
                  name: nextBlock.speaker || "Narrator",
                  text: nextBlock.text,
                  color: "#8ea9dd"
                }
              });
            }

            // ★ 4. SHOW_STORY を送る
            broadcast(room, {
              type: "SHOW_STORY",
              payload: { blockId: b.jump }
            });

            return;
          }
        }
      }


      // ===============================
      // 6. items（アイテム取得）
      // ===============================
      if (block.item) {
        addItemToRoom(ws.roomId, block.item);
      }
      if (block.items) {
        block.items.forEach(it => addItemToRoom(ws.roomId, it));
      }

      // ===============================
      // 7. flags（フラグセット）
      // ===============================
      if (block.setFlag) {
        room.flags = room.flags || {};
        Object.assign(room.flags, block.setFlag);
      }


      // ===============================
      // 8. next（通常進行）
      // ===============================
      if (block.next) {

        // ★ 1. ジャンプ先を決定
        room.currentBlock = block.next;

        // ★ 2. ジャンプ先の block を取得
        const nextBlock = storyMap[block.next];

        // ★ 3. ジャンプ先のテキストをログとして送る
        if (nextBlock && nextBlock.text) {
          broadcast(room, {
            type: "LOG",
            roomId: ws.roomId,
            payload: {
              name: nextBlock.speaker || "Narrator",
              text: nextBlock.text,
              color: "#8ea9dd"
            }
          });
        }

        // ★ 4. SHOW_STORY を送る
        saveRoomState(ws.roomId);
        broadcast(room, {
          type: "SHOW_STORY",
          payload: { blockId: block.next }
        });

        return;
      }

      console.log("End of story:", current);


      broadcast(room, {
        type: "SHOW_STORY",
        payload: { blockId: room.currentBlock }
      });
      return;

    }

    // =======================================
    // COC_ALL_START（全員ロール開始）
    // ★ STORY_NEXT の外に置くことが重要！
    // =======================================
    if (data.type === "COC_ALL_START") {
      const room = rooms[ws.roomId];
      if (!room) return;

      const skillName = data.payload.skill;
      const blockSuccess = data.payload.success;
      const blockFailure = data.payload.failure;

      const results = [];
      let anySuccess = false;

      for (const ch of room.characters) {
        let skillValue = 0;

        if (Array.isArray(ch.skills)) {
          const s = ch.skills.find(sk => sk.label === skillName);
          if (s) skillValue = s.value;
        }

        const roll = Math.floor(Math.random() * 100) + 1;
        const isSuccess = roll <= skillValue;

        if (isSuccess) anySuccess = true;

        results.push({
          name: ch.name,
          roll,
          skillValue,
          isSuccess,
          role: ch.role
        });
      }

      const next = anySuccess ? blockSuccess : blockFailure;

      broadcast(room, {
        type: "COC_ALL_RESULT",
        roomId: ws.roomId,
        payload: {
          results,
          nextBlockId: next
        }
      });

      room.currentBlock = next;
      saveRoomState(ws.roomId);
      return;
    }

    if (data.type === "CHOICE_SELECTED") {
      const room = rooms[ws.roomId];
      if (!room) return;

      const jump = data.payload.jump;

      // ★ 1. ジャンプ先を決定
      room.currentBlock = jump;

      // ★ 2. ジャンプ先の block を取得
      const nextBlock = storyMap[jump];

      // ★ 3. 選択肢ログを送る（サーバーが1回だけ送る）
      broadcast(room, {
        type: "LOG",
        roomId: ws.roomId,
        payload: {
          name: "選択肢",
          text: `▶ ${nextBlock?.choiceText || nextBlock?.text || "選択"}`,
          color: "#8cf"
        }
      });

      // ★ 4. SHOW_STORY を送る
      saveRoomState(ws.roomId);
      broadcast(room, {
        type: "SHOW_STORY",
        payload: { blockId: jump }
      });

      return;
    }
    if (data.type === "HOTSPOT_USED") {
      const room = rooms[ws.roomId];
      if (!room) return;

      const jump = data.payload?.jump;
      if (!jump) {
        console.error("HOTSPOT_USED: jump が undefined", data);
        return;
      }

      // 探索済みフラグ
      room.flags = room.flags || {};
      room.flags["hotspot_" + jump] = true;

      // ジャンプ先へ移動
      const block = storyMap[jump];

      // ★★★ jump を表示しない（ここが重要）
      // room.currentBlock = jump; ← これも不要

      // ★★★ next があれば next へ進む
      if (block.next) {
        room.currentBlock = block.next;

        broadcast(room, {
          type: "SHOW_STORY",
          payload: { blockId: block.next }
        });

        return;
      }

      // next が無い場合だけ jump を表示
      room.currentBlock = jump;
      broadcast(room, {
        type: "SHOW_STORY",
        payload: { blockId: jump }
      });

      return;
    }


    //ダイス結果を共有するのに編集　20260510
    if (data.type === "COC_RESULT") {
      const room = rooms[ws.roomId];
      if (!room) return;

      const roll = data.payload.roll;
      const isSuccess = data.payload.isSuccess;
      const next = isSuccess ? data.payload.success : data.payload.failure;

      // 1. 全員にダイス演出開始を送る
      broadcast(room, {
        type: "DICE_ANIMATION_START",
        payload: {
          roll,
          target: data.payload.target,   // 技能値
          skill: data.payload.skill      // 技能名
        }
      });

      // 2. 演出が終わるまで待つ（1.2秒など）
      setTimeout(() => {

        // 3. 結果を全員に送る
        broadcast(room, {
          type: "DICE_RESULT",
          payload: {
            roll,
            isSuccess
          }
        });

        // 4. next に進む
        room.currentBlock = next;
        broadcast(room, {
          type: "SHOW_STORY",
          payload: { blockId: next }
        });

      }, 1200); // ← 演出時間に合わせる
    }



    if (data.type === "UPDATE_BG") {
      const room = rooms[ws.roomId];
      if (!room) return;

      room.currentBG = data.payload.bg;
      console.log("SERVER UPDATE_BG:", data.payload.bg);
      saveRoomState(ws.roomId);  // ★ オートセーブ

      return;
    }

    if (data.type === "UPDATE_CHARA") {
      const room = rooms[ws.roomId];
      if (!room) return;
      console.log("SERVER UPDATE_CHARA:", data.payload);
      room.currentLeft = data.payload.left;
      room.currentCenter = data.payload.center;
      room.currentRight = data.payload.right;

      saveRoomState(ws.roomId);  // ★ オートセーブ
      return;
    }
    // ===============================
    // LOG（ログ保存）
    // ===============================
    if (data.type === "LOG") {
      const room = rooms[ws.roomId];
      if (!room) return;

      const { name, text, color } = data.payload;

      if (!room.log) room.log = [];

      room.log.push({
        name,
        text,
        color,
        time: Date.now()
      });

      // オートセーブ
      saveRoomState(ws.roomId);

      // 他のクライアントにもログを送る
      broadcast(room, {
        type: "LOG",
        roomId: ws.roomId,
        payload: { name, text, color }
      });

      return;
    }
    if (data.type === "PLAYER_CHAT") {
      const room = rooms[ws.roomId];
      if (!room) return;

      const { name, text, color } = data.payload;

      // ★ ログ保存
      room.log.push({
        name,
        text,
        color,
        time: Date.now()
      });

      saveRoomState(ws.roomId);

      // ★ 全員にログを送る（1回だけ）
      broadcast(room, {
        type: "LOG",
        roomId: ws.roomId,
        payload: { name, text, color }
      });

      return;
    }


    // ★ STORY_NEXT 以外のイベントだけ broadcast
    broadcast(room, data);

  });

  ws.on("close", () => {
    if (ws.roomId && rooms[ws.roomId]) {
      rooms[ws.roomId].clients.delete(ws);
    }
  });
});


// ===============================
// LOG SAVE / LOAD
// ===============================

// 保存
app.post("/log/save/:roomId", (req, res) => {
  const roomId = req.params.roomId;
  const log = req.body.log;

  const dir = `./logs`;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir);

  fs.writeFileSync(`./logs/${roomId}.json`, JSON.stringify(log, null, 2));
  res.json({ status: "saved" });
});

// 読み込み
app.get("/log/load/:roomId", (req, res) => {
  const roomId = req.params.roomId;
  const file = `./logs/${roomId}.json`;

  if (!fs.existsSync(file)) {
    return res.status(404).json({ error: "No log data" });
  }

  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  res.json(data);
});


function broadcast(room, data) {
  room.clients.forEach(client => {
    if (client.readyState === 1) {
      client.send(JSON.stringify(data));
    }
  });
}

// ===============================
// Save / Load (roomId + slot)
// ===============================
app.post("/save/:roomId/:slot", (req, res) => {
  const roomId = req.params.roomId;
  const slot = req.params.slot;
  const data = req.body;

  const dir = `./saves/${roomId}`;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  fs.writeFileSync(`${dir}/slot${slot}.json`, JSON.stringify(data, null, 2));
  res.json({ status: "saved" });
});

app.get("/load/:roomId/:slot", (req, res) => {
  const roomId = req.params.roomId;
  const slot = req.params.slot;

  const file = `./saves/${roomId}/slot${slot}.json`;

  if (!fs.existsSync(file)) {
    return res.status(404).json({ error: "No save data" });
  }

  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  res.json(data);
});

// ===============================
// Room Log Save / Load
// ===============================
app.post("/log/save/:roomId", (req, res) => {
  const roomId = req.params.roomId;
  const logData = req.body.log || [];

  const dir = `./logs/${roomId}`;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  fs.writeFileSync(`${dir}/log.json`, JSON.stringify(logData, null, 2));
  res.json({ status: "log saved" });
});

app.get("/log/load/:roomId", (req, res) => {
  const roomId = req.params.roomId;
  const file = `./logs/${roomId}/log.json`;

  if (!fs.existsSync(file)) {
    return res.status(404).json({ log: [] });
  }

  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  res.json({ log: data });
});


// ===============================
// Room Items Save / Load
// ===============================

// アイテム保存
app.post("/items/save/:roomId", (req, res) => {
  const roomId = req.params.roomId;
  const items = req.body.items || [];

  // ★ ID 重複を排除（後勝ち）
  const unique = [];
  const seen = new Set();

  for (const item of items) {
    if (!seen.has(item.id)) {
      unique.push(item);
      seen.add(item.id);
    }
  }

  const dir = path.join(__dirname, "saves", roomId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const file = path.join(dir, "items.json");
  fs.writeFileSync(file, JSON.stringify(unique, null, 2));

  res.json({ status: "items saved", count: unique.length });
});


// アイテム読み込み
app.get("/items/load/:roomId", (req, res) => {
  const roomId = req.params.roomId;
  const file = path.join(__dirname, "saves", roomId, "items.json");
  console.log("📂 読み込みパス:", file);

  if (!fs.existsSync(file)) {
    // ファイルがなくても空配列を返す（200 OK）
    return res.json({ items: [] });
  }

  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    res.json({ items: data });
  } catch (err) {
    console.error("アイテム読み込みエラー:", err);
    res.status(500).json({ error: "読み込み失敗" });
  }
});


// ===============================
// Room Flags Save / Load
// ===============================

// フラグ保存
app.post("/flags/save/:roomId", (req, res) => {
  const roomId = req.params.roomId;
  const flags = req.body.flags || {};

  const dir = `./flags/${roomId}`;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  fs.writeFileSync(`${dir}/flags.json`, JSON.stringify(flags, null, 2));
  res.json({ status: "flags saved" });
});

// フラグ読み込み
app.get("/flags/load/:roomId", (req, res) => {
  const roomId = req.params.roomId;
  const file = `./flags/${roomId}/flags.json`;

  if (!fs.existsSync(file)) {
    return res.status(404).json({ flags: {} });
  }

  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  res.json({ flags: data });
});

// ===============================
// Room ID 重複チェック
// ===============================
app.get("/room/exists/:roomId", (req, res) => {
  const roomId = req.params.roomId;

  const exists = !!rooms[roomId]; // すでに rooms に存在するか

  res.json({ exists });
});

// ===============================
// Create Room (with password)
// ===============================
app.post("/room/create", (req, res) => {
  const { roomId, password } = req.body;

  if (!roomId || !password) {
    return res.status(400).json({ error: "roomId and password required" });
  }

  if (rooms[roomId]) {
    return res.status(409).json({ error: "Room already exists" });
  }

  rooms[roomId] = {
    clients: new Set(),
    password,                 // ★追加
    characters: [],

  };

  saveRooms(); // ← 修正


  res.json({ status: "room created" });
});

// ===============================
// Check Room Password
// ===============================
app.post("/room/check", (req, res) => {
  const { roomId, password } = req.body;

  if (!rooms[roomId]) {
    return res.status(404).json({ error: "Room not found" });
  }

  if (rooms[roomId].password !== password) {
    return res.status(403).json({ error: "Wrong password" });
  }

  res.json({ ok: true });
});

// ===============================
// Room List
// ===============================
app.get("/room/list", (req, res) => {
  const list = Object.keys(rooms).map(roomId => {
    return {
      roomId,
      password: !!rooms[roomId].password, // パスワードの有無だけ
      characters: rooms[roomId].characters.length,
      members: rooms[roomId].clients.size
    };
  });

  res.json({ rooms: list });
});
// ===============================
// Delete Room
// ===============================
app.delete("/room/delete/:roomId", (req, res) => {
  const roomId = req.params.roomId;

  if (!rooms[roomId]) {
    return res.status(404).json({ error: "Room not found" });
  }

  // rooms.json から削除
  delete rooms[roomId];
  saveRooms(); // ← これに変更

  // ディレクトリ削除
  const dirs = ["logs", "items", "flags", "saves"];
  dirs.forEach(dir => {
    const path = `./${dir}/${roomId}`;
    if (fs.existsSync(path)) {
      fs.rmSync(path, { recursive: true, force: true });
    }
  });

  res.json({ status: "room deleted" });
});


// ===============================
// Check adimn Password
// ===============================
app.post("/admin/check", (req, res) => {
  const { adminPassword } = req.body;

  if (adminPassword === ADMIN_PASSWORD) {
    return res.json({ ok: true });
  }

  res.status(403).json({ ok: false });
});


// ===============================
// サーバ起動
// ===============================
server.listen(8081, () => {
  console.log("Server running on http://localhost:8081");
  console.log("WebSocket running on ws://localhost:8081");
});
