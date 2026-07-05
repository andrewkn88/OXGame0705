# OX Game Classroom

강의용 실시간 OX 게임 웹앱입니다.

## 화면 주소

- 학생 화면: `/`
- 강사 화면: `/admin`

## 주요 기능

- 강사/학생 화면 분리
- 방 코드 기반 입장
- 학생 닉네임 입력
- 실시간 문제 출제
- O/X 실시간 답변
- 답변 마감
- 정답 공개
- 자동 점수 계산
- 실시간 참가자 목록
- 실시간 순위표
- 문제 일괄 입력
- 모바일 최적화
- Vercel 배포용 `vercel.json` 포함
- Firebase Realtime Database 규칙 포함

## Firebase 설정

### 1. Firebase 프로젝트 생성

Firebase Console에서 새 프로젝트를 만듭니다.

### 2. Realtime Database 생성

Realtime Database를 생성합니다.

권장 위치:
- asia-southeast1

### 3. Authentication 설정

Authentication > Sign-in method에서 **Anonymous**를 활성화합니다.

이 앱은 학생이 별도 회원가입 없이 들어오지만, 내부적으로는 Firebase Anonymous Auth를 사용합니다.

### 4. Web App 설정값 복사

Project settings > General > Your apps > Web app 설정값을 복사하여 `firebase.js`에 붙여넣습니다.

```js
export const firebaseConfig = {
  apiKey: "...",
  authDomain: "...",
  databaseURL: "...",
  projectId: "...",
  storageBucket: "...",
  messagingSenderId: "...",
  appId: "..."
};
```

`databaseURL`이 반드시 있어야 합니다.

### 5. 강사 비밀번호 변경

`firebase.js`에서 아래 값을 바꾸세요.

```js
export const INSTRUCTOR_PASSWORD = "admin1234";
```

주의: 이 방식은 정적 웹앱에서 강사 화면 진입을 막는 용도입니다. 완전한 보안 인증은 아닙니다.

### 6. Database Rules 적용

Firebase Realtime Database > Rules에 `database.rules.json` 내용을 붙여넣고 Publish 합니다.

## GitHub 업로드 파일

아래 파일 전체를 GitHub 저장소에 올립니다.

```text
index.html
admin.html
style.css
firebase.js
app.js
admin.js
vercel.json
database.rules.json
README.md
```

## Vercel 배포

1. GitHub 저장소 생성
2. 위 파일 업로드
3. Vercel에서 New Project
4. GitHub 저장소 연결
5. Deploy
6. 학생: `https://프로젝트명.vercel.app/`
7. 강사: `https://프로젝트명.vercel.app/admin`

## 문제 일괄 입력 형식

강사 화면 아래쪽에 다음 형식으로 붙여넣습니다.

```text
지구는 둥글다,O
태양은 서쪽에서 뜬다,X
대한민국의 수도는 서울이다,O
```

쉼표 뒤 마지막 값은 반드시 `O` 또는 `X`여야 합니다.

## 수업 운영 순서

1. 강사가 `/admin` 접속
2. 비밀번호 입력
3. 방 코드 생성
4. 학생에게 기본 링크와 방 코드 안내
5. 학생은 `/` 접속 후 방 코드와 닉네임 입력
6. 강사가 문제 입력
7. 정답 O/X 선택
8. 문제 출제 / 답변 시작
9. 답변 마감
10. 정답 공개
11. 다음 문제 진행
