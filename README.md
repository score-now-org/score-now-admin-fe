# score-now-admin-fe
스코어나우 어드민페이지 프론트

## Tech Stack
- Vue 3
- Vite
- Pinia (State Management)
- Axios (HTTP Client)

## Project Structure
```text
src/
├── api/         # axios 설정 및 API 모듈
├── router/      # 라우팅 설정
├── stores/      # Pinia 상태관리
├── views/       # 페이지 (Login, Admin)
└── App.vue
```

## Getting Started
```
npm install
npm run dev
```




Access:
http://localhost:5173

## Backend 
score-now-server(springboot) api 서버와 연동

## Event View 스냅샷 재현

경기 목록의 `스냅샷 재현`은 기본 설정에서 숨겨집니다. 로컬 또는 전용 개발 환경에서만 프런트엔드 빌드 설정을 켭니다.

```bash
VITE_ADMIN_SNAPSHOT_REPLAY_ENABLED=true npm run dev
VITE_ADMIN_SNAPSHOT_REPLAY_ENABLED=true npm run build
```

첫 번째 명령은 로컬 Vite 서버용이고 두 번째 명령은 전용 개발 배포용입니다. 서버는 `local` 또는 `dev` 프로필에서 `SCORENOW_OBSERVER_SNAPSHOT_ENABLED=true`로 실행합니다. 관리자 계정으로 로그인한 뒤 수동 등록·수동 관리 축구 또는 야구 경기의 `상세 관리`에서 팝업을 엽니다. 적용하려면 대상 경기 상태를 `IN_PLAY`로 저장합니다.
