// firebase.js
// 1) Firebase Console > Project settings > Web app 설정값을 아래에 붙여넣으세요.
// 2) Authentication > Sign-in method > Anonymous 사용 설정이 필요합니다.
// 3) Realtime Database를 만들고 databaseURL을 반드시 넣으세요.

export const firebaseConfig = {
  apiKey: "AIzaSyBT3eZCsyhvk1qp0b5lyEdxQJp31idys5A",
  authDomain: "oxgame0705.firebaseapp.com",
  databaseURL: "https://oxgame0705-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "oxgame0705",
  storageBucket: "oxgame0705.firebasestorage.app",
  messagingSenderId: "559400716320",
  appId: "1:559400716320:web:2e115d658e7f4d09399445"
};

// 강사 화면 진입용 비밀번호입니다.
// 주의: 정적 웹앱 구조에서는 이 값이 완전히 숨겨지지 않습니다.
// 실제 보안이 필요하면 Vercel 서버 함수 또는 Firebase Custom Auth를 사용해야 합니다.
export const INSTRUCTOR_PASSWORD = "admin1234";
