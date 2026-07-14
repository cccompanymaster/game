# 🎱 Neon Pinball & 🎡 Roulette Lab

브라우저에서 바로 즐기는 두 개의 게임입니다. 설치·서버 없이 정적 파일만으로 동작합니다.

| 페이지 | 설명 |
| --- | --- |
| [`index.html`](./index.html) | **Neon Pinball** — Canvas 물리 기반 핀볼 게임 (메인) |
| [`roulette.html`](./roulette.html) | **Roulette Lab** — 이름/얼굴 이미지 룰렛 추첨기 |

라이브: **https://cccompanymaster.github.io/game/**

---

## 🎱 Neon Pinball

순수 HTML5 Canvas + 자체 제작 물리 엔진으로 만든 핀볼 게임입니다.

### 특징
- **1인 / 2인 플레이** — 시작 화면에서 인원을 선택. 2인은 아케이드 방식으로 공이 드레인될 때마다 두 플레이어가 **번갈아** 플레이하고, 각자 점수·볼을 따로 관리해 마지막에 승자를 가립니다.
- **실제 물리** — 중력, 벽/범퍼/플리퍼 충돌, 반발 계수, 속도 상한, 서브스텝 적분으로 터널링 방지.
- **플리퍼** — 회전하는 플리퍼가 접점 속도를 공에 전달해 실제처럼 공을 쳐올립니다.
- **범퍼 & 슬링샷** — 맞으면 점수와 함께 공을 튕겨냅니다.
- **플런저** — 발사 버튼을 길게 눌러 힘을 모아 발사.
- **플레이어당 볼 3개 · 점수 · 최고 기록** — 최고 점수는 브라우저에 저장(localStorage)됩니다.
- **키보드 + 터치** 모두 지원, 효과음 on/off.

### 조작법
| 동작 | 키보드 | 터치 |
| --- | --- | --- |
| 왼쪽 플리퍼 | `←` 또는 `A` | 왼쪽 버튼 |
| 오른쪽 플리퍼 | `→` 또는 `L` | 오른쪽 버튼 |
| 발사(플런저) | `Space` 길게 | 발사 버튼 |

공을 플리퍼로 튕겨 범퍼·슬링샷을 맞히며 점수를 올리세요. 공이 아래 플리퍼 사이로 빠지면 볼을 하나 잃고, 볼 3개를 모두 잃으면 게임 오버입니다.

## 🎡 Roulette Lab

이름과 얼굴 사진으로 만드는 룰렛 추첨기. 자세한 내용은 페이지 안내를 참고하세요.

---

## ▶️ 실행 방법

`index.html`을 브라우저로 열거나, 로컬 서버 사용을 권장합니다.

```bash
python3 -m http.server 8000   # 또는  npx serve .
```

그다음 <http://localhost:8000> 접속.

## 🗂 파일 구조

```
index.html      # 핀볼 (메인)
pinball.css
pinball.js      # 핀볼 물리 + 렌더링
roulette.html   # 룰렛
styles.css      # 룰렛 스타일
app.js          # 룰렛 로직
.github/workflows/pages.yml   # GitHub Pages 자동 배포
```

## 🛠 기술
순수 HTML / CSS / JavaScript. 프레임워크·빌드 도구 없음. Canvas 2D + Web Audio API.
