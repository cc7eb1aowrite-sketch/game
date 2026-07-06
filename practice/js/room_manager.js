async function loadRoomList() {
    const res = await fetch("http://localhost:8081/room/list");
    const data = await res.json();

    const list = document.getElementById("roomList");
    list.innerHTML = "";

    data.rooms.forEach(room => {
        const div = document.createElement("div");
        div.className = "room-item";

        div.innerHTML = `
            <div class="room-id">ID: ${room.roomId}</div>
            <div class="room-info">
                キャラ数: ${room.characters}
                / 接続中: ${room.members}
                / PW: ${room.password ? "あり" : "なし"}
            </div>
            <button onclick="enterRoom('${room.roomId}')">入室</button>
            <button onclick="deleteRoom('${room.roomId}')">削除</button>
        `;

        list.appendChild(div);
    });
}

async function deleteRoom(roomId) {
    const adminPassword = prompt("管理者パスワードを入力してください");
    if (!adminPassword) return;

    const res = await fetch(`http://localhost:8081/room/delete/${roomId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminPassword })
    });

    if (!res.ok) {
        alert("管理者パスワードが違います");
        return;
    }

    alert("ルームを削除しました");
    loadRoomList();
}


function enterRoom(roomId) {
    window.location.href = `menu.html?room=${roomId}&mode=continue`;
}

loadRoomList();
