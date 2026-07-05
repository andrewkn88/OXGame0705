import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getDatabase, ref, set, update, onValue, get, onDisconnect, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { firebaseConfig } from "./firebase.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

const $ = (id) => document.getElementById(id);

let roomCode = localStorage.getItem("ox_room") || "";
let studentId = localStorage.getItem("ox_student_id") || "";
let nickname = localStorage.getItem("ox_nickname") || "";
let unsubscribeQuestion = null;
let unsubscribeMe = null;

$("joinBtn").addEventListener("click", joinGame);
$("leaveBtn").addEventListener("click", leaveGame);
$("btnO").addEventListener("click", () => submitAnswer("O"));
$("btnX").addEventListener("click", () => submitAnswer("X"));

window.addEventListener("load", async () => {
  await signInAnonymously(auth);
  if (roomCode && studentId && nickname) {
    $("roomCodeInput").value = roomCode;
    $("nicknameInput").value = nickname;
  }
});

function makeStudentId() {
  return "s_" + Date.now() + "_" + Math.random().toString(16).slice(2);
}

function normalizeRoom(value) {
  return value.trim().replace(/\s+/g, "").toUpperCase();
}

async function joinGame() {
  roomCode = normalizeRoom($("roomCodeInput").value);
  nickname = $("nicknameInput").value.trim();

  if (!roomCode || !nickname) {
    alert("방 코드와 닉네임을 입력하세요.");
    return;
  }

  const roomSnap = await get(ref(db, `rooms/${roomCode}`));
  if (!roomSnap.exists()) {
    alert("존재하지 않는 방입니다. 강사가 방을 먼저 만들어야 합니다.");
    return;
  }

  studentId = studentId || makeStudentId();

  await set(ref(db, `rooms/${roomCode}/students/${studentId}`), {
    nickname,
    score: 0,
    selected: "",
    online: true,
    joinedAt: Date.now(),
    lastSeen: Date.now()
  });

  onDisconnect(ref(db, `rooms/${roomCode}/students/${studentId}/online`)).set(false);

  localStorage.setItem("ox_room", roomCode);
  localStorage.setItem("ox_student_id", studentId);
  localStorage.setItem("ox_nickname", nickname);

  $("joinBox").classList.add("hidden");
  $("gameBox").classList.remove("hidden");
  $("studentInfo").textContent = `${nickname} · 방 코드 ${roomCode}`;

  listenQuestion();
  listenMe();
}

function listenQuestion() {
  if (unsubscribeQuestion) unsubscribeQuestion();
  unsubscribeQuestion = onValue(ref(db, `rooms/${roomCode}/currentQuestion`), (snap) => {
    const q = snap.val();

    if (!q || !q.text) {
      $("questionState").textContent = "대기 중";
      $("questionState").className = "status waiting";
      $("questionText").textContent = "문제를 기다리는 중...";
      $("statusText").textContent = "강사가 문제를 출제하면 선택할 수 있습니다.";
      setButtons(false);
      return;
    }

    $("questionText").textContent = q.text;

    if (q.status === "open") {
      $("questionState").textContent = "답변 가능";
      $("questionState").className = "status open";
      $("statusText").textContent = "O 또는 X를 선택하세요.";
      setButtons(true);
    } else if (q.status === "closed") {
      $("questionState").textContent = "마감";
      $("questionState").className = "status closed";
      $("statusText").textContent = "답변이 마감되었습니다.";
      setButtons(false);
    } else if (q.status === "revealed") {
      $("questionState").textContent = "정답 공개";
      $("questionState").className = "status revealed";
      $("statusText").textContent = `정답은 ${q.answer} 입니다.`;
      setButtons(false);
    } else {
      $("questionState").textContent = "대기 중";
      $("questionState").className = "status waiting";
      $("statusText").textContent = "답변 시작 전입니다.";
      setButtons(false);
    }
  });
}

function listenMe() {
  if (unsubscribeMe) unsubscribeMe();
  unsubscribeMe = onValue(ref(db, `rooms/${roomCode}/students/${studentId}`), (snap) => {
    const me = snap.val();
    if (!me) return;
    $("scoreText").textContent = `${me.score || 0}점`;
    if (me.selected) {
      $("statusText").textContent = `내 선택: ${me.selected}`;
      setSelected(me.selected);
    } else {
      setSelected("");
    }
  });
}

async function submitAnswer(choice) {
  const qSnap = await get(ref(db, `rooms/${roomCode}/currentQuestion`));
  const q = qSnap.val();

  if (!q || q.status !== "open") {
    alert("현재 답변할 수 없습니다.");
    return;
  }

  await update(ref(db, `rooms/${roomCode}/students/${studentId}`), {
    selected: choice,
    answeredQuestionId: q.id || "",
    answeredAt: Date.now(),
    lastSeen: Date.now()
  });

  setButtons(false);
  setSelected(choice);
  $("statusText").textContent = `내 선택: ${choice}`;
}

function setButtons(enabled) {
  $("btnO").disabled = !enabled;
  $("btnX").disabled = !enabled;
}

function setSelected(choice) {
  $("btnO").classList.toggle("picked", choice === "O");
  $("btnX").classList.toggle("picked", choice === "X");
}

async function leaveGame() {
  if (roomCode && studentId) {
    await update(ref(db, `rooms/${roomCode}/students/${studentId}`), { online: false, lastSeen: Date.now() });
  }
  localStorage.removeItem("ox_room");
  localStorage.removeItem("ox_student_id");
  localStorage.removeItem("ox_nickname");
  location.reload();
}
