import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getDatabase, ref, set, update, onValue, get, remove
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { firebaseConfig, INSTRUCTOR_PASSWORD } from "./firebase.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const $ = (id) => document.getElementById(id);

let roomCode = localStorage.getItem("ox_admin_room") || "";
let selectedAnswer = "";
let studentsCache = {};
let bulkQuestions = [];
let bulkIndex = 0;
let studentsUnsub = null;

window.addEventListener("load", async () => {
  await signInAnonymously(auth);
  $("studentUrl").textContent = location.origin + "/";
  if (sessionStorage.getItem("ox_admin_ok") === "yes") showAdmin();
  if (roomCode) $("roomCodeInput").value = roomCode;
});

$("adminLoginBtn").addEventListener("click", () => {
  if ($("adminPasswordInput").value === INSTRUCTOR_PASSWORD) {
    sessionStorage.setItem("ox_admin_ok", "yes");
    showAdmin();
  } else {
    alert("비밀번호가 맞지 않습니다.");
  }
});

$("randomRoomBtn").addEventListener("click", () => {
  $("roomCodeInput").value = Math.floor(1000 + Math.random() * 9000).toString();
});

$("createRoomBtn").addEventListener("click", createRoom);
$("answerO").addEventListener("click", () => selectAnswer("O"));
$("answerX").addEventListener("click", () => selectAnswer("X"));
$("openBtn").addEventListener("click", openQuestion);
$("closeBtn").addEventListener("click", closeQuestion);
$("revealBtn").addEventListener("click", revealAnswer);
$("nextBtn").addEventListener("click", nextQuestion);
$("resetScoresBtn").addEventListener("click", resetScores);
$("clearRoomBtn").addEventListener("click", clearRoom);
$("loadBulkBtn").addEventListener("click", loadBulkQuestions);
$("useNextBulkBtn").addEventListener("click", useNextBulkQuestion);

function showAdmin() {
  $("loginBox").classList.add("hidden");
  $("adminBox").classList.remove("hidden");
}

function normalizeRoom(value) {
  return value.trim().replace(/\s+/g, "").toUpperCase();
}

async function createRoom() {
  roomCode = normalizeRoom($("roomCodeInput").value);
  if (!roomCode) {
    alert("방 코드를 입력하세요.");
    return;
  }

  const existing = await get(ref(db, `rooms/${roomCode}`));
  if (!existing.exists()) {
    await set(ref(db, `rooms/${roomCode}`), {
      createdAt: Date.now(),
      currentQuestion: { text: "", answer: "", status: "waiting", id: "" }
    });
  }

  localStorage.setItem("ox_admin_room", roomCode);
  $("currentRoom").textContent = roomCode;
  $("adminStatus").textContent = `${roomCode} 방에 접속했습니다. 학생들이 입장할 수 있습니다.`;
  listenStudents();
}

function selectAnswer(answer) {
  selectedAnswer = answer;
  $("answerO").classList.toggle("selected", answer === "O");
  $("answerX").classList.toggle("selected", answer === "X");
}

async function openQuestion() {
  if (!roomCode) return alert("먼저 방을 만드세요.");
  const text = $("questionInput").value.trim();
  if (!text) return alert("문제를 입력하세요.");
  if (!selectedAnswer) return alert("정답 O 또는 X를 선택하세요.");

  const qid = "q_" + Date.now();
  const updates = {};

  Object.keys(studentsCache).forEach((sid) => {
    updates[`rooms/${roomCode}/students/${sid}/selected`] = "";
    updates[`rooms/${roomCode}/students/${sid}/answeredQuestionId`] = "";
  });

  updates[`rooms/${roomCode}/currentQuestion`] = {
    id: qid,
    text,
    answer: selectedAnswer,
    status: "open",
    openedAt: Date.now()
  };

  await update(ref(db), updates);
  $("adminStatus").textContent = "문제가 출제되었습니다. 학생들이 답변할 수 있습니다.";
}

async function closeQuestion() {
  if (!roomCode) return;
  await update(ref(db, `rooms/${roomCode}/currentQuestion`), {
    status: "closed",
    closedAt: Date.now()
  });
  $("adminStatus").textContent = "답변이 마감되었습니다.";
}

async function revealAnswer() {
  if (!roomCode) return;
  const qSnap = await get(ref(db, `rooms/${roomCode}/currentQuestion`));
  const q = qSnap.val();

  if (!q || !q.answer) return alert("공개할 정답이 없습니다.");
  if (q.status === "revealed") return alert("이미 점수가 반영된 문제입니다.");

  const updates = {};
  Object.entries(studentsCache).forEach(([sid, s]) => {
    const current = s.score || 0;
    const correct = s.selected === q.answer;
    updates[`rooms/${roomCode}/students/${sid}/score`] = correct ? current + 1 : current;
    updates[`rooms/${roomCode}/students/${sid}/lastResult`] = correct ? "correct" : "wrong";
  });

  updates[`rooms/${roomCode}/currentQuestion/status`] = "revealed";
  updates[`rooms/${roomCode}/currentQuestion/revealedAt`] = Date.now();

  await update(ref(db), updates);
  $("adminStatus").textContent = `정답 ${q.answer} 공개 완료. 점수가 반영되었습니다.`;
}

async function nextQuestion() {
  if (!roomCode) return;
  selectedAnswer = "";
  $("questionInput").value = "";
  $("answerO").classList.remove("selected");
  $("answerX").classList.remove("selected");

  const updates = {};
  Object.keys(studentsCache).forEach((sid) => {
    updates[`rooms/${roomCode}/students/${sid}/selected`] = "";
    updates[`rooms/${roomCode}/students/${sid}/lastResult`] = "";
  });
  updates[`rooms/${roomCode}/currentQuestion`] = { text: "", answer: "", status: "waiting", id: "" };
  await update(ref(db), updates);
  $("adminStatus").textContent = "다음 문제를 준비하세요.";
}

async function resetScores() {
  if (!roomCode || !confirm("모든 학생 점수를 0점으로 초기화할까요?")) return;
  const updates = {};
  Object.keys(studentsCache).forEach((sid) => {
    updates[`rooms/${roomCode}/students/${sid}/score`] = 0;
    updates[`rooms/${roomCode}/students/${sid}/selected`] = "";
    updates[`rooms/${roomCode}/students/${sid}/lastResult`] = "";
  });
  await update(ref(db), updates);
}

async function clearRoom() {
  if (!roomCode || !confirm(`${roomCode} 방을 삭제할까요? 학생 데이터도 삭제됩니다.`)) return;
  await remove(ref(db, `rooms/${roomCode}`));
  localStorage.removeItem("ox_admin_room");
  location.reload();
}

function listenStudents() {
  if (studentsUnsub) studentsUnsub();
  studentsUnsub = onValue(ref(db, `rooms/${roomCode}/students`), (snap) => {
    studentsCache = snap.val() || {};
    renderStudents();
    renderRanking();
  });
}

function renderStudents() {
  const list = Object.entries(studentsCache);
  $("studentCount").textContent = `${list.length}명`;

  if (list.length === 0) {
    $("studentList").className = "list empty";
    $("studentList").textContent = "아직 참가한 학생이 없습니다.";
    return;
  }

  $("studentList").className = "list";
  $("studentList").innerHTML = list.map(([sid, s]) => `
    <div class="item">
      <div>
        <strong>${escapeHtml(s.nickname || "이름없음")}</strong>
        <span class="${s.online ? "online" : "offline"}">${s.online ? "온라인" : "오프라인"}</span>
      </div>
      <div>선택: <strong>${s.selected || "-"}</strong></div>
      <div>점수: <strong>${s.score || 0}</strong></div>
    </div>
  `).join("");
}

function renderRanking() {
  const list = Object.values(studentsCache).sort((a, b) => (b.score || 0) - (a.score || 0));

  if (list.length === 0) {
    $("rankingList").className = "list empty";
    $("rankingList").textContent = "순위가 없습니다.";
    return;
  }

  $("rankingList").className = "list";
  $("rankingList").innerHTML = list.map((s, i) => `
    <div class="item rank">
      <strong>${i + 1}위</strong>
      <span>${escapeHtml(s.nickname || "이름없음")}</span>
      <strong>${s.score || 0}점</strong>
    </div>
  `).join("");
}

function loadBulkQuestions() {
  const raw = $("bulkInput").value.trim();
  bulkQuestions = raw.split("\n")
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const parts = line.split(",");
      const answer = (parts.pop() || "").trim().toUpperCase();
      const text = parts.join(",").trim();
      return { text, answer };
    })
    .filter(q => q.text && ["O", "X"].includes(q.answer));

  bulkIndex = 0;
  $("bulkStatus").textContent = `불러온 문제: ${bulkQuestions.length}개`;
}

function useNextBulkQuestion() {
  if (bulkQuestions.length === 0) return alert("먼저 문제 목록을 불러오세요.");
  const q = bulkQuestions[bulkIndex % bulkQuestions.length];
  bulkIndex += 1;
  $("questionInput").value = q.text;
  selectAnswer(q.answer);
  $("bulkStatus").textContent = `현재 ${bulkIndex}/${bulkQuestions.length}번째 문제 사용 중`;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[m]));
}
