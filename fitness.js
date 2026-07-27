/* ═══════════════════════════════════════════════════════════
   FitGuide — 헬스 기구 사진 인식 · 운동 가이드 · 기록/통계
   순수 JS + localStorage, AI 인식은 TensorFlow.js MobileNet(CDN)
   ═══════════════════════════════════════════════════════════ */
"use strict";

/* ───────────────────────── 데이터 ───────────────────────── */

const MUSCLES = ["가슴", "등", "어깨", "팔", "하체", "코어", "유산소"];

// SMIL 공통 타이밍 (부드러운 ease-in-out 왕복)
const SM = 'calcMode="spline" keyTimes="0;0.5;1" keySplines=".42 0 .58 1;.42 0 .58 1" repeatCount="indefinite"';

/* 스틱 피겨 애니메이션 템플릿 — 각 함수가 SVG 문자열을 반환 */
const ANIM = {
  run(spd = 0.6) {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="달리기 동작 애니메이션" style="--spd:${spd}s">
      <line class="eq-line" x1="30" y1="132" x2="186" y2="132"/>
      <line class="eq-line belt" x1="38" y1="125" x2="158" y2="125"/>
      <path class="eq-line" d="M166 129 L180 58"/>
      <rect class="eq-fill" x="168" y="44" width="26" height="15" rx="4" transform="rotate(8 181 51)"/>
      <g class="anim-run-body">
        <circle class="fg-head" cx="95" cy="36" r="9"/>
        <line class="fg-line" x1="95" y1="45" x2="97" y2="83"/>
        <g class="anim-run-armL" style="transform-origin:96px 54px"><path class="fg-line" d="M96 54 L107 69 L101 80"/></g>
        <g class="anim-run-armR" style="transform-origin:96px 54px"><path class="fg-line" d="M96 54 L85 69 L93 80"/></g>
        <g class="anim-run-legL" style="transform-origin:97px 83px"><path class="hl-line" d="M97 83 L104 103 L100 122"/></g>
        <g class="anim-run-legR" style="transform-origin:97px 83px"><path class="fg-line" d="M97 83 L90 103 L96 122"/></g>
      </g>
    </svg>`;
  },
  cycle(spd = 1) {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="자전거 타기 애니메이션" style="--spd:${spd}s">
      <line class="eq-line" x1="60" y1="136" x2="164" y2="136"/>
      <path class="eq-line" d="M88 68 L96 112 M141 60 L133 112 M96 112 L133 112 M96 130 L96 112 M133 112 L133 130"/>
      <path class="eq-line" d="M78 68 L96 68 M135 58 L152 54"/>
      <g class="anim-crank" style="transform-origin:114px 108px">
        <line class="hl-line" x1="114" y1="93" x2="114" y2="123"/>
        <circle class="hl-fill" cx="114" cy="93" r="4"/><circle class="hl-fill" cx="114" cy="123" r="4"/>
      </g>
      <circle class="fg-head" cx="134" cy="36" r="8"/>
      <line class="fg-line" x1="89" y1="65" x2="127" y2="43"/>
      <line class="fg-line" x1="122" y1="46" x2="148" y2="55"/>
      <g class="anim-pedal-legA" style="transform-origin:89px 65px"><path class="fg-line" d="M89 65 L103 92 L114 95"/></g>
      <g class="anim-pedal-legB" style="transform-origin:89px 65px"><path class="fg-line" d="M89 65 L100 88 L113 119"/></g>
    </svg>`;
  },
  press() {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="벤치 프레스 애니메이션">
      <rect class="eq-fill" x="50" y="98" width="114" height="9" rx="4"/>
      <line class="eq-line" x1="64" y1="107" x2="64" y2="132"/>
      <line class="eq-line" x1="150" y1="107" x2="150" y2="132"/>
      <line class="eq-line" x1="168" y1="36" x2="168" y2="132"/>
      <circle class="fg-head" cx="64" cy="91" r="8"/>
      <line class="fg-line" x1="74" y1="93" x2="122" y2="93"/>
      <path class="fg-line" d="M122 93 L137 112 L137 132"/>
      <polyline class="hl-line" points="84,91 100,75 86,54">
        <animate attributeName="points" dur="1.8s" ${SM}
          values="84,91 100,75 86,54; 84,91 104,85 86,76; 84,91 100,75 86,54"/>
      </polyline>
      <g>
        <circle class="eq-line" cx="86" cy="47" r="10"/>
        <circle class="hl-fill" cx="86" cy="47" r="3.5"/>
        <animateTransform attributeName="transform" type="translate" dur="1.8s" ${SM} values="0 0; 0 22; 0 0"/>
      </g>
    </svg>`;
  },
  ohp() {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="오버헤드 프레스 애니메이션">
      <path class="fg-line" d="M92 96 L88 131 M108 96 L112 131"/>
      <line class="fg-line" x1="100" y1="62" x2="100" y2="96"/>
      <circle class="fg-head" cx="100" cy="51" r="9"/>
      <polyline class="hl-line" points="92,66 76,60 80,50">
        <animate attributeName="points" dur="2s" ${SM}
          values="92,66 76,60 80,50; 92,66 84,40 82,27; 92,66 76,60 80,50"/>
      </polyline>
      <polyline class="hl-line" points="108,66 124,60 120,50">
        <animate attributeName="points" dur="2s" ${SM}
          values="108,66 124,60 120,50; 108,66 116,40 118,27; 108,66 124,60 120,50"/>
      </polyline>
      <g>
        <line class="hl-line" x1="66" y1="48" x2="134" y2="48"/>
        <circle class="eq-line" cx="64" cy="48" r="7"/><circle class="eq-line" cx="136" cy="48" r="7"/>
        <animateTransform attributeName="transform" type="translate" dur="2s" ${SM} values="0 0; 0 -23; 0 0"/>
      </g>
    </svg>`;
  },
  squat() {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="스쿼트 애니메이션">
      <g>
        <line class="hl-line" x1="58" y1="60" x2="142" y2="60"/>
        <circle class="eq-line" cx="56" cy="60" r="7"/><circle class="eq-line" cx="144" cy="60" r="7"/>
        <circle class="fg-head" cx="100" cy="45" r="9"/>
        <line class="fg-line" x1="100" y1="54" x2="100" y2="92"/>
        <path class="fg-line" d="M100 64 L82 60 M100 64 L118 60"/>
        <animateTransform attributeName="transform" type="translate" dur="2.2s" ${SM} values="0 0; 0 18; 0 0"/>
      </g>
      <polyline class="fg-line" points="97,92 90,111 90,132">
        <animate attributeName="points" dur="2.2s" ${SM}
          values="97,92 90,111 90,132; 97,110 78,114 90,132; 97,92 90,111 90,132"/>
      </polyline>
      <polyline class="fg-line" points="103,92 110,111 110,132">
        <animate attributeName="points" dur="2.2s" ${SM}
          values="103,92 110,111 110,132; 103,110 122,114 110,132; 103,92 110,111 110,132"/>
      </polyline>
    </svg>`;
  },
  hinge(kind = "kb") {
    const weight = kind === "bar"
      ? '<circle class="eq-line" cx="100" cy="104" r="10"/><circle class="hl-fill" cx="100" cy="104" r="3.5"/>'
      : '<circle class="hl-line" cx="100" cy="105" r="7"/><path class="hl-line" d="M95 100 Q100 92 105 100"/>';
    return `<svg viewBox="0 0 220 150" role="img" aria-label="힙 힌지(숙였다 펴기) 애니메이션">
      <line class="eq-line" x1="46" y1="132" x2="174" y2="132"/>
      <path class="fg-line" d="M100 92 L97 132 M100 92 L109 131"/>
      <g class="anim-hinge-torso" style="transform-origin:100px 92px">
        <line class="fg-line" x1="100" y1="92" x2="100" y2="56"/>
        <circle class="fg-head" cx="100" cy="46" r="9"/>
        <line class="fg-line" x1="100" y1="62" x2="100" y2="94"/>
        ${weight}
      </g>
    </svg>`;
  },
  curl() {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="컬 동작 애니메이션">
      <line class="eq-line" x1="56" y1="132" x2="164" y2="132"/>
      <path class="fg-line" d="M98 94 L95 132 M98 94 L105 131"/>
      <line class="fg-line" x1="98" y1="60" x2="98" y2="94"/>
      <circle class="fg-head" cx="98" cy="50" r="9"/>
      <line class="fg-line" x1="98" y1="66" x2="100" y2="90"/>
      <g class="anim-curl-fore" style="transform-origin:100px 90px">
        <line class="hl-line" x1="100" y1="90" x2="102" y2="112"/>
        <rect class="hl-fill" x="95" y="110" width="14" height="8" rx="3"/>
      </g>
    </svg>`;
  },
  pushdown() {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="푸시다운 애니메이션">
      <line class="eq-line" x1="150" y1="16" x2="150" y2="132"/>
      <circle class="eq-fill" cx="146" cy="23" r="4"/>
      <line class="eq-line" x1="146" y1="26" x2="112" y2="68">
        <animate attributeName="x2" dur="1.8s" ${SM} values="112;121;112"/>
        <animate attributeName="y2" dur="1.8s" ${SM} values="68;95;68"/>
      </line>
      <path class="fg-line" d="M96 94 L92 132 M96 94 L102 131"/>
      <line class="fg-line" x1="97" y1="60" x2="96" y2="94"/>
      <circle class="fg-head" cx="97" cy="50" r="9"/>
      <line class="fg-line" x1="97" y1="66" x2="96" y2="88"/>
      <g>
        <line class="hl-line" x1="96" y1="88" x2="122" y2="84"/>
        <line class="hl-line" x1="119" y1="76" x2="125" y2="92"/>
        <animateTransform attributeName="transform" type="rotate" dur="1.8s" ${SM} values="-42 96 88; 24 96 88; -42 96 88"/>
      </g>
    </svg>`;
  },
  row(spd = 1.7) {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="로잉(당기기) 애니메이션" style="--spd:${spd}s">
      <line class="eq-line" x1="28" y1="128" x2="192" y2="128"/>
      <rect class="eq-fill" x="168" y="62" width="17" height="62" rx="4"/>
      <line class="eq-line" x1="168" y1="78" x2="98" y2="78"/>
      <rect class="eq-fill" x="76" y="112" width="28" height="8" rx="3"/>
      <path class="fg-line" d="M92 110 L118 96 L132 116"/>
      <g class="anim-row-torso" style="transform-origin:92px 110px">
        <line class="fg-line" x1="92" y1="110" x2="86" y2="68"/>
        <circle class="fg-head" cx="84" cy="58" r="8"/>
      </g>
      <g class="anim-row-arms">
        <path class="hl-line" d="M88 74 L121 78"/>
        <line class="hl-line" x1="121" y1="70" x2="121" y2="86"/>
      </g>
    </svg>`;
  },
  bentrow() {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="벤트오버 로우 애니메이션">
      <line class="eq-line" x1="46" y1="132" x2="174" y2="132"/>
      <path class="fg-line" d="M118 88 L117 132 M118 88 L127 130"/>
      <line class="fg-line" x1="118" y1="88" x2="76" y2="66"/>
      <circle class="fg-head" cx="66" cy="61" r="8"/>
      <polyline class="hl-line" points="84,70 82,92 86,113">
        <animate attributeName="points" dur="1.7s" ${SM}
          values="84,70 82,92 86,113; 84,70 97,87 88,89; 84,70 82,92 86,113"/>
      </polyline>
      <g>
        <circle class="eq-line" cx="88" cy="117" r="9"/>
        <circle class="hl-fill" cx="88" cy="117" r="3"/>
        <animateTransform attributeName="transform" type="translate" dur="1.7s" ${SM} values="0 0; 0 -26; 0 0"/>
      </g>
    </svg>`;
  },
  pulldown() {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="랫풀다운 애니메이션">
      <line class="eq-line" x1="58" y1="15" x2="142" y2="15"/>
      <line class="eq-line" x1="100" y1="15" x2="100" y2="34">
        <animate attributeName="y2" dur="2s" ${SM} values="34;60;34"/>
      </line>
      <g>
        <path class="hl-line" d="M62 36 Q100 47 138 36"/>
        <animateTransform attributeName="transform" type="translate" dur="2s" ${SM} values="0 0; 0 26; 0 0"/>
      </g>
      <polyline class="hl-line" points="86,72 76,54 66,38">
        <animate attributeName="points" dur="2s" ${SM}
          values="86,72 76,54 66,38; 86,72 72,62 64,63; 86,72 76,54 66,38"/>
      </polyline>
      <polyline class="hl-line" points="114,72 124,54 134,38">
        <animate attributeName="points" dur="2s" ${SM}
          values="114,72 124,54 134,38; 114,72 128,62 136,63; 114,72 124,54 134,38"/>
      </polyline>
      <circle class="fg-head" cx="100" cy="58" r="8"/>
      <line class="fg-line" x1="100" y1="66" x2="100" y2="101"/>
      <rect class="eq-fill" x="80" y="103" width="40" height="8" rx="3"/>
      <path class="fg-line" d="M100 101 L122 106 L122 130"/>
    </svg>`;
  },
  legpress() {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="레그 프레스 애니메이션">
      <line class="eq-line" x1="40" y1="132" x2="182" y2="132"/>
      <line class="eq-line" x1="56" y1="74" x2="96" y2="116"/>
      <line class="eq-line" x1="118" y1="114" x2="174" y2="50"/>
      <circle class="fg-head" cx="64" cy="78" r="8"/>
      <line class="fg-line" x1="72" y1="86" x2="98" y2="108"/>
      <g>
        <line class="hl-line" x1="146" y1="56" x2="172" y2="86"/>
        <animateTransform attributeName="transform" type="translate" dur="2s" ${SM} values="0 0; -16 18; 0 0"/>
      </g>
      <polyline class="fg-line" points="98,108 124,86 150,70">
        <animate attributeName="points" dur="2s" ${SM}
          values="98,108 124,86 150,70; 98,108 116,98 134,88; 98,108 124,86 150,70"/>
      </polyline>
    </svg>`;
  },
  pullup() {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="풀업 애니메이션">
      <line class="eq-line" x1="40" y1="14" x2="160" y2="14"/>
      <path class="eq-line" d="M60 14 L60 26 M140 14 L140 26"/>
      <line class="hl-line" x1="60" y1="26" x2="140" y2="26"/>
      <polyline class="fg-line" points="78,26 72,44 88,60">
        <animate attributeName="points" dur="2s" ${SM}
          values="78,26 72,44 88,60; 78,26 66,34 88,40; 78,26 72,44 88,60"/>
      </polyline>
      <polyline class="fg-line" points="122,26 128,44 112,60">
        <animate attributeName="points" dur="2s" ${SM}
          values="122,26 128,44 112,60; 122,26 134,34 112,40; 122,26 128,44 112,60"/>
      </polyline>
      <g>
        <circle class="fg-head" cx="100" cy="50" r="8"/>
        <line class="fg-line" x1="100" y1="58" x2="100" y2="92"/>
        <path class="fg-line" d="M100 92 L92 108 L98 122"/>
        <path class="fg-line" d="M100 92 L106 109 L100 123"/>
        <animateTransform attributeName="transform" type="translate" dur="2s" ${SM} values="0 0; 0 -20; 0 0"/>
      </g>
    </svg>`;
  },
  hang() {
    return `<svg viewBox="0 0 220 150" role="img" aria-label="행잉 레그 레이즈 애니메이션">
      <line class="eq-line" x1="40" y1="14" x2="160" y2="14"/>
      <path class="eq-line" d="M60 14 L60 26 M140 14 L140 26"/>
      <line class="hl-line" x1="60" y1="26" x2="140" y2="26"/>
      <line class="fg-line" x1="78" y1="26" x2="92" y2="56"/>
      <line class="fg-line" x1="122" y1="26" x2="108" y2="56"/>
      <circle class="fg-head" cx="100" cy="48" r="8"/>
      <line class="fg-line" x1="100" y1="56" x2="100" y2="94"/>
      <g class="anim-hang-legs" style="transform-origin:100px 94px">
        <path class="hl-line" d="M100 94 L99 114 L100 132"/>
      </g>
    </svg>`;
  },
};

/* 기구 도감 — 기구별 대표 운동 3가지 */
const EQUIPMENT = [
  {
    id: "treadmill", name: "러닝머신", icon: "🏃",
    desc: "유산소 운동의 기본. 걷기부터 스프린트까지.",
    exercises: [
      { id: "tm_walk", name: "경사 걷기 (인클라인 워킹)", type: "cardio", met: 5.3, target: ["유산소", "하체"], anim: ["run", 0.9],
        steps: ["경사 5~10%, 속도 4.5~5.5km/h로 설정합니다.", "상체를 세우고 팔을 자연스럽게 흔들며 걷습니다.", "20~30분간 심박이 가볍게 오르는 강도를 유지합니다."],
        tip: "손잡이를 잡으면 칼로리 소모가 크게 줄어요. 균형이 익숙해지면 손을 떼세요.", yt: "러닝머신 경사 걷기 인클라인 워킹 방법" },
      { id: "tm_jog", name: "조깅 · 러닝", type: "cardio", met: 8.3, target: ["유산소", "하체"], anim: ["run", 0.55],
        steps: ["가볍게 5분 걷기로 몸을 데웁니다.", "대화가 살짝 힘든 정도(시속 7~10km)로 달립니다.", "시선은 정면, 착지는 발 중앙으로 가볍게."],
        tip: "쿵쿵 소리가 크게 난다면 보폭을 줄이고 발걸음 수를 늘려보세요.", yt: "러닝머신 올바른 달리기 자세" },
      { id: "tm_hiit", name: "인터벌 스프린트", type: "cardio", met: 11.5, target: ["유산소", "하체"], anim: ["run", 0.38],
        steps: ["전력의 80~90%로 30초~1분 질주합니다.", "1~2분 천천히 걸으며 회복합니다.", "질주+회복을 1세트로 6~10회 반복합니다."],
        tip: "초보자는 <b>질주 대신 빠르게 걷기</b>로 시작해도 충분한 인터벌 효과가 있어요.", yt: "러닝머신 인터벌 트레이닝 HIIT" },
    ],
  },
  {
    id: "dumbbell", name: "덤벨", icon: "🏋️‍♀️",
    desc: "가장 자유도 높은 도구. 전신 어디든 단련.",
    exercises: [
      { id: "db_curl", name: "덤벨 컬", type: "strength", met: 3.8, target: ["팔"], anim: ["curl"],
        steps: ["팔꿈치를 몸통 옆에 고정하고 덤벨을 듭니다.", "팔꿈치 아래는 고정한 채 전완만 들어 올립니다.", "천천히 2~3초에 걸쳐 내리며 이두에 힘을 유지합니다."],
        tip: "반동을 쓰면 이두 자극이 절반으로 줄어요. <b>내리는 동작</b>이 근성장의 핵심!", yt: "덤벨 컬 정확한 자세" },
      { id: "db_press", name: "덤벨 숄더 프레스", type: "strength", met: 5, target: ["어깨", "팔"], anim: ["ohp"],
        steps: ["덤벨을 귀 높이, 손바닥이 정면을 보게 듭니다.", "숨을 내쉬며 머리 위로 곧게 밀어 올립니다.", "팔꿈치가 90도가 될 때까지 천천히 내립니다."],
        tip: "허리가 꺾인다면 무게를 낮추세요. 코어에 힘을 주면 어깨에 집중됩니다.", yt: "덤벨 숄더프레스 자세" },
      { id: "db_goblet", name: "고블릿 스쿼트", type: "strength", met: 5.5, target: ["하체", "코어"], anim: ["squat"],
        steps: ["덤벨 한쪽을 세워 가슴 앞에 양손으로 안습니다.", "가슴을 편 채 엉덩이를 뒤로 빼며 앉습니다.", "발뒤꿈치로 바닥을 밀며 일어섭니다."],
        tip: "무릎이 안쪽으로 모이지 않게, 발끝과 같은 방향을 유지하세요.", yt: "고블릿 스쿼트 하는법" },
    ],
  },
  {
    id: "barbell", name: "바벨", icon: "🏋️",
    desc: "3대 운동의 중심. 고중량 전신 트레이닝.",
    exercises: [
      { id: "bb_squat", name: "백 스쿼트", type: "strength", met: 6, target: ["하체", "코어"], anim: ["squat"],
        steps: ["바를 승모근 위에 얹고 랙에서 걸어 나옵니다.", "가슴을 편 채 허벅지가 수평이 될 때까지 앉습니다.", "발 전체로 바닥을 밀며 일어섭니다."],
        tip: "시선은 정면~약간 아래. 허리가 둥글게 말리면 즉시 무게를 낮추세요.", yt: "바벨 백스쿼트 자세 배우기" },
      { id: "bb_dead", name: "데드리프트", type: "strength", met: 6, target: ["등", "하체"], anim: ["hinge", "bar"],
        steps: ["바를 정강이에 붙이고 어깨너비로 잡습니다.", "허리를 편 채 엉덩이와 무릎을 동시에 펴며 들어 올립니다.", "엉덩이를 뒤로 빼며 같은 궤적으로 내립니다."],
        tip: "바는 항상 몸에 <b>붙여서</b> 움직입니다. 몸에서 멀어지면 허리 부상 위험!", yt: "데드리프트 기본 자세" },
      { id: "bb_row", name: "바벨 로우", type: "strength", met: 5.5, target: ["등", "팔"], anim: ["bentrow"],
        steps: ["무릎을 살짝 굽히고 상체를 45도 정도 숙입니다.", "배꼽 방향으로 바를 당기며 어깨뼈를 모읍니다.", "등의 긴장을 유지한 채 천천히 내립니다."],
        tip: "팔이 아니라 <b>팔꿈치로 당긴다</b>는 느낌이면 등에 제대로 자극이 옵니다.", yt: "바벨로우 등운동 자세" },
    ],
  },
  {
    id: "benchpress", name: "벤치프레스 랙", icon: "🛏️",
    desc: "상체 근력의 상징. 가슴·삼두·어깨 복합 운동.",
    exercises: [
      { id: "bp_flat", name: "벤치 프레스", type: "strength", met: 5.5, target: ["가슴", "팔"], anim: ["press"],
        steps: ["어깨뼈를 모아 벤치에 고정하고 발을 단단히 딛습니다.", "바를 가슴 중앙(명치 위)까지 천천히 내립니다.", "가슴으로 밀어낸다는 느낌으로 힘차게 올립니다."],
        tip: "혼자 고중량을 칠 땐 <b>안전바 또는 보조자</b>는 필수입니다.", yt: "벤치프레스 자세 배우기" },
      { id: "bp_incline", name: "인클라인 프레스", type: "strength", met: 5.5, target: ["가슴", "어깨"], anim: ["press"],
        steps: ["벤치 각도를 30~45도로 세웁니다.", "바(또는 덤벨)를 쇄골 방향으로 내립니다.", "윗가슴으로 밀어 올리며 팔을 폅니다."],
        tip: "각도가 높을수록 어깨 개입이 커져요. 윗가슴 타깃은 30도 전후가 적당.", yt: "인클라인 벤치프레스 윗가슴" },
      { id: "bp_close", name: "클로즈그립 프레스", type: "strength", met: 5, target: ["팔", "가슴"], anim: ["press"],
        steps: ["어깨너비보다 살짝 좁게 바를 잡습니다.", "팔꿈치를 몸통에 가깝게 유지하며 내립니다.", "삼두의 힘으로 밀어 올립니다."],
        tip: "그립이 너무 좁으면 손목에 무리가 가요. 어깨너비에서 주먹 하나만 좁게!", yt: "클로즈그립 벤치프레스 삼두" },
    ],
  },
  {
    id: "latpulldown", name: "랫풀다운 머신", icon: "⤵️",
    desc: "넓은 등을 만드는 대표 머신.",
    exercises: [
      { id: "lat_wide", name: "와이드그립 랫풀다운", type: "strength", met: 5, target: ["등"], anim: ["pulldown"],
        steps: ["어깨너비 1.5배로 바를 잡고 허벅지 패드를 조입니다.", "가슴을 살짝 내밀며 바를 쇄골 방향으로 당깁니다.", "광배의 늘어남을 느끼며 천천히 올립니다."],
        tip: "몸을 뒤로 크게 눕히며 당기면 등이 아니라 반동 운동이 됩니다.", yt: "랫풀다운 등 자극 자세" },
      { id: "lat_close", name: "클로즈그립 풀다운", type: "strength", met: 5, target: ["등", "팔"], anim: ["pulldown"],
        steps: ["V바(패러렐 그립)를 좁게 잡습니다.", "팔꿈치를 몸 옆으로 스치듯 가슴까지 당깁니다.", "정점에서 1초 조인 뒤 천천히 올립니다."],
        tip: "등 하부·두께를 만들기 좋아요. 손목은 곧게 유지!", yt: "클로즈그립 랫풀다운" },
      { id: "lat_straight", name: "스트레이트암 풀다운", type: "strength", met: 4.5, target: ["등"], anim: ["pulldown"],
        steps: ["팔을 편 채 바를 어깨 높이에서 잡습니다.", "팔꿈치를 편 상태로 바를 허벅지까지 내립니다.", "광배가 늘어나는 지점까지만 천천히 올립니다."],
        tip: "팔이 굽으면 삼두 운동이 돼요. <b>겨드랑이로 당기는 느낌</b>을 찾으세요.", yt: "스트레이트암 풀다운 광배" },
    ],
  },
  {
    id: "legpress", name: "레그프레스", icon: "🦵",
    desc: "허리 부담 없이 하체를 고중량으로.",
    exercises: [
      { id: "lp_std", name: "레그 프레스", type: "strength", met: 5.5, target: ["하체"], anim: ["legpress"],
        steps: ["발판 중앙에 어깨너비로 발을 둡니다.", "무릎이 90도가 될 때까지 천천히 내립니다.", "발뒤꿈치로 밀어 올리되 무릎을 완전히 펴지 않습니다."],
        tip: "무릎을 끝까지 펴서 '잠그면' 관절에 부담이 갑니다. 살짝 굽힌 채 마무리!", yt: "레그프레스 자세와 발위치" },
      { id: "lp_wide", name: "와이드 스탠스 프레스", type: "strength", met: 5.5, target: ["하체"], anim: ["legpress"],
        steps: ["발을 넓게, 발끝을 30~45도 바깥으로 둡니다.", "무릎이 발끝 방향으로 가도록 내립니다.", "내전근(허벅지 안쪽)의 자극을 느끼며 밀어 올립니다."],
        tip: "발 위치가 높을수록 엉덩이·햄스트링, 낮을수록 앞벅지 자극이 커집니다.", yt: "레그프레스 와이드 스탠스 내전근" },
      { id: "lp_calf", name: "카프 레이즈", type: "strength", met: 4, target: ["하체"], anim: ["legpress"],
        steps: ["발판 아래쪽에 발 앞부분만 걸칩니다.", "발목만 사용해 발판을 끝까지 밀어냅니다.", "종아리가 늘어나도록 천천히 발끝을 당깁니다."],
        tip: "종아리는 반복에 강한 근육이라 15~20회 고반복이 효과적입니다.", yt: "레그프레스 카프레이즈 종아리" },
    ],
  },
  {
    id: "cable", name: "케이블 머신", icon: "🔗",
    desc: "각도 자유자재. 등·팔·코어까지 만능 머신.",
    exercises: [
      { id: "cb_pushdown", name: "케이블 푸시다운", type: "strength", met: 4, target: ["팔"], anim: ["pushdown"],
        steps: ["케이블을 가슴 높이 이상으로 설정하고 바를 잡습니다.", "팔꿈치를 몸통 옆에 고정합니다.", "전완만 움직여 바를 끝까지 내렸다 천천히 올립니다."],
        tip: "팔꿈치가 앞뒤로 움직이면 어깨·등이 개입돼요. <b>팔꿈치 고정</b>이 전부!", yt: "케이블 푸시다운 삼두 자세" },
      { id: "cb_row", name: "시티드 케이블 로우", type: "strength", met: 5, target: ["등", "팔"], anim: ["row"],
        steps: ["무릎을 살짝 굽히고 가슴을 편 채 앉습니다.", "배꼽 쪽으로 핸들을 당기며 어깨뼈를 모읍니다.", "등의 긴장을 유지하며 천천히 팔을 폅니다."],
        tip: "상체를 크게 젖히지 마세요. 반동 없이 등으로만 당겨야 자극이 옵니다.", yt: "시티드 케이블로우 등운동" },
      { id: "cb_crunch", name: "케이블 크런치", type: "strength", met: 4, target: ["코어"], anim: ["hinge", "kb"],
        steps: ["케이블 아래 무릎을 꿇고 로프를 머리 옆에 고정합니다.", "복근을 수축하며 팔꿈치를 무릎 쪽으로 말아 내립니다.", "복근이 늘어나는 지점까지 천천히 올라옵니다."],
        tip: "팔로 당기지 말고 <b>갈비뼈를 골반에 붙인다</b>는 느낌으로 말아 내리세요.", yt: "케이블 크런치 복근" },
    ],
  },
  {
    id: "smith", name: "스미스 머신", icon: "🏗️",
    desc: "궤도가 고정되어 초보자도 안전하게 고중량.",
    exercises: [
      { id: "sm_squat", name: "스미스 스쿼트", type: "strength", met: 6, target: ["하체", "코어"], anim: ["squat"],
        steps: ["바 아래에 어깨를 대고 발을 반 보 앞에 둡니다.", "바를 돌려 안전걸이를 풀고 천천히 앉습니다.", "발뒤꿈치로 밀며 일어섭니다."],
        tip: "궤도가 고정돼 있어 발 위치가 자세를 결정해요. 여러 위치를 시험해보세요.", yt: "스미스머신 스쿼트 발위치" },
      { id: "sm_bench", name: "스미스 벤치 프레스", type: "strength", met: 5.5, target: ["가슴", "팔"], anim: ["press"],
        steps: ["바 바로 아래에 가슴이 오도록 벤치를 배치합니다.", "바를 가슴까지 내렸다가 힘차게 밀어 올립니다.", "세트 종료 시 바를 돌려 안전걸이에 겁니다."],
        tip: "보조자 없이도 안전하게 가슴을 조질 수 있는 최고의 선택지!", yt: "스미스머신 벤치프레스" },
      { id: "sm_ohp", name: "스미스 숄더 프레스", type: "strength", met: 5, target: ["어깨"], anim: ["ohp"],
        steps: ["바가 턱 높이에 오도록 의자를 조절합니다.", "쇄골 위에서 시작해 머리 위로 밀어 올립니다.", "천천히 귀 높이까지 내립니다."],
        tip: "고개를 살짝 뒤로 빼며 바 궤적을 비켜주면 어깨에 정확히 실립니다.", yt: "스미스머신 숄더프레스" },
    ],
  },
  {
    id: "bike", name: "실내 자전거", icon: "🚴",
    desc: "무릎에 부담 적은 유산소. 하체 지구력까지.",
    exercises: [
      { id: "bk_steady", name: "스테디 라이딩", type: "cardio", met: 6.8, target: ["유산소", "하체"], anim: ["cycle", 1.1],
        steps: ["안장을 골반 높이로, 무릎이 살짝 굽는 위치로 조절합니다.", "분당 80~90회 페달링을 유지합니다.", "20~40분간 대화 가능한 강도로 탑니다."],
        tip: "안장이 낮으면 무릎이 아파요. 페달 최저점에서 무릎이 25~35도 굽는 높이로!", yt: "실내 자전거 안장 높이 자세" },
      { id: "bk_interval", name: "인터벌 라이딩", type: "cardio", met: 8.8, target: ["유산소", "하체"], anim: ["cycle", 0.7],
        steps: ["30초~1분 고강도로 빠르게 페달링합니다.", "1~2분 저강도로 회복합니다.", "6~10라운드 반복합니다."],
        tip: "짧고 굵게! 같은 시간 대비 지방 연소 효율이 높은 방식입니다.", yt: "실내 자전거 인터벌 타바타" },
      { id: "bk_hill", name: "힐 클라임 (고저항)", type: "cardio", met: 8.5, target: ["유산소", "하체"], anim: ["cycle", 1.4],
        steps: ["저항을 언덕을 오르는 느낌까지 올립니다.", "분당 60~70회로 묵직하게 페달을 밟습니다.", "5분 클라임 + 3분 회복을 반복합니다."],
        tip: "엉덩이를 들고 타는 스탠딩 자세를 섞으면 하체 자극이 배가됩니다.", yt: "실내 자전거 힐클라임 저항 훈련" },
    ],
  },
  {
    id: "rower", name: "로잉 머신", icon: "🚣",
    desc: "전신의 86% 근육을 쓰는 유산소 + 등 운동.",
    exercises: [
      { id: "rw_steady", name: "스테디 로잉", type: "cardio", met: 7, target: ["유산소", "등", "하체"], anim: ["row", 1.7],
        steps: ["다리 → 몸통 → 팔 순서로 당깁니다.", "팔 → 몸통 → 다리 순서로 되돌아갑니다.", "분당 20~24스트로크로 15~30분 유지합니다."],
        tip: "힘의 60%는 다리에서 나옵니다. 팔로만 당기면 금방 지쳐요.", yt: "로잉머신 자세 기초" },
      { id: "rw_interval", name: "인터벌 로잉", type: "cardio", met: 8.5, target: ["유산소", "등", "하체"], anim: ["row", 1.1],
        steps: ["500m 전력 로잉 후 1~2분 휴식합니다.", "4~8라운드 반복합니다.", "라운드마다 500m 기록을 확인하며 페이스를 조절합니다."],
        tip: "화면의 500m 페이스(/500m)를 기준으로 삼으면 강도 조절이 쉬워요.", yt: "로잉머신 인터벌 500m" },
      { id: "rw_power", name: "파워 스트로크", type: "cardio", met: 8, target: ["등", "하체", "유산소"], anim: ["row", 1.4],
        steps: ["저항(damper)을 6~8로 올립니다.", "10회 전력 스트로크 + 10회 가볍게를 반복합니다.", "총 10~15분간 진행합니다."],
        tip: "당길 때 숨을 내쉬면 힘이 더 실립니다.", yt: "로잉머신 파워 스트로크 훈련" },
    ],
  },
  {
    id: "kettlebell", name: "케틀벨", icon: "🫖",
    desc: "폭발적인 전신 운동과 체지방 연소의 강자.",
    exercises: [
      { id: "kb_swing", name: "케틀벨 스윙", type: "strength", met: 9.8, target: ["하체", "등", "코어"], anim: ["hinge", "kb"],
        steps: ["케틀벨을 양손으로 잡고 다리 사이로 보냅니다.", "엉덩이를 강하게 펴며 가슴 높이까지 띄웁니다.", "팔이 아닌 엉덩이 힘으로 리듬을 유지합니다."],
        tip: "스쿼트가 아니라 <b>힙 힌지</b>! 무릎보다 엉덩이가 뒤로 움직여야 해요.", yt: "케틀벨 스윙 기초 자세" },
      { id: "kb_goblet", name: "고블릿 스쿼트", type: "strength", met: 5.5, target: ["하체", "코어"], anim: ["squat"],
        steps: ["케틀벨을 뿔 부분으로 가슴 앞에 안습니다.", "팔꿈치가 무릎 안쪽을 스칠 만큼 깊게 앉습니다.", "발뒤꿈치로 밀어 일어섭니다."],
        tip: "케틀벨 무게가 균형추 역할을 해 초보자 스쿼트 교정에 최고입니다.", yt: "케틀벨 고블릿스쿼트" },
      { id: "kb_dead", name: "케틀벨 데드리프트", type: "strength", met: 6, target: ["하체", "등"], anim: ["hinge", "kb"],
        steps: ["케틀벨을 발 사이에 두고 엉덩이를 뒤로 뺍니다.", "허리를 편 채 손잡이를 잡고 일어섭니다.", "엉덩이를 뒤로 빼며 천천히 내려놓습니다."],
        tip: "데드리프트 입문에 가장 안전한 도구입니다. 허리는 항상 평평하게!", yt: "케틀벨 데드리프트 기초" },
    ],
  },
  {
    id: "pullupbar", name: "철봉 (풀업바)", icon: "🤸",
    desc: "맨몸 상체 운동의 왕. 등 넓히기 필수 코스.",
    exercises: [
      { id: "pu_pullup", name: "풀업 (턱걸이)", type: "strength", met: 8, target: ["등", "팔"], anim: ["pullup"],
        steps: ["어깨너비보다 넓게, 손등이 보이게 잡습니다.", "어깨를 아래로 눌러 고정한 뒤 가슴을 바에 가깝게 당깁니다.", "팔꿈치가 다 펴질 때까지 천천히 내려옵니다."],
        tip: "한 개도 어렵다면 <b>밴드 보조</b>나 <b>내려오기만 천천히(네거티브)</b>부터!", yt: "풀업 개수 늘리는 법 초보" },
      { id: "pu_chinup", name: "친업", type: "strength", met: 8, target: ["팔", "등"], anim: ["pullup"],
        steps: ["손바닥이 보이게(언더그립) 어깨너비로 잡습니다.", "이두와 등의 힘으로 턱이 바를 넘도록 당깁니다.", "천천히 내려와 팔을 완전히 폅니다."],
        tip: "풀업보다 이두 개입이 커서 상대적으로 쉬워요. 풀업 전 단계로 추천!", yt: "친업 턱걸이 자세" },
      { id: "pu_legraise", name: "행잉 레그 레이즈", type: "strength", met: 6, target: ["코어"], anim: ["hang"],
        steps: ["바에 매달려 몸의 흔들림을 멈춥니다.", "골반을 말아 올리며 다리를 90도 이상 들어 올립니다.", "흔들리지 않게 천천히 내립니다."],
        tip: "다리를 편 채 어렵다면 <b>무릎을 굽혀 올리는 니 레이즈</b>부터 시작하세요.", yt: "행잉 레그레이즈 복근" },
    ],
  },
];

/* AI(ImageNet) 라벨 → 기구 매핑 */
const LABEL_MAP = [
  [/treadmill/i, "treadmill"],
  [/dumbbell/i, "dumbbell"],
  [/barbell/i, "barbell"],
  [/horizontal bar|high bar/i, "pullupbar"],
  [/parallel bars/i, "pullupbar"],
  [/bicycle|tricycle|unicycle|mountain bike|moped|scooter/i, "bike"],
  [/bench/i, "benchpress"],
  [/kettle/i, "kettlebell"],
];

/* ───────────────────────── 상태/저장 ───────────────────────── */

const LS_LOGS = "fitguide.logs.v1";
const LS_PROFILE = "fitguide.profile.v1";

const store = {
  load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  save(key, val) { localStorage.setItem(key, JSON.stringify(val)); },
};

let logs = store.load(LS_LOGS, []);
let profile = store.load(LS_PROFILE, { weight: 70 });

const eqById = (id) => EQUIPMENT.find((e) => e.id === id);
const exById = (eqId, exId) => eqById(eqId)?.exercises.find((x) => x.id === exId);

/* ───────────────────────── 유틸 ───────────────────────── */

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function dateStr(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function weekStart(d = new Date()) { // 월요일 시작
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
const DAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"];
function fmtDateLabel(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const today = dateStr();
  if (iso === today) return "오늘";
  if (iso === dateStr(addDays(new Date(), -1))) return "어제";
  return `${m}월 ${d}일 (${DAY_NAMES[dt.getDay()]})`;
}

/* 칼로리: MET × 3.5 × 체중(kg) ÷ 200 × 시간(분) */
function kcalOf(met, minutes, weight = profile.weight) {
  return Math.round((met * 3.5 * weight * minutes) / 200);
}
/* 근력 볼륨(kg): 세트×횟수×중량 (맨몸이면 체중의 65%로 환산) */
function volumeOf(log) {
  if (log.type !== "strength") return 0;
  const w = log.weight > 0 ? log.weight : profile.weight * 0.65;
  return Math.round(log.sets * log.reps * w);
}

/* ───────────────────────── 탭 전환 ───────────────────────── */

function switchTab(tab) {
  document.querySelectorAll(".fg-view").forEach((v) => (v.hidden = v.dataset.view !== tab));
  document.querySelectorAll(".fg-tabbar .tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  if (tab === "log") renderLogs();
  if (tab === "stats") renderStats();
  window.scrollTo({ top: 0 });
}
document.querySelectorAll(".fg-tabbar .tab").forEach((b) =>
  b.addEventListener("click", () => switchTab(b.dataset.tab)));

/* ───────────────────────── 시트(모달) ───────────────────────── */

function openSheet(id) { $(id).hidden = false; document.body.style.overflow = "hidden"; }
function closeSheet(id) { $(id).hidden = true;
  if (document.querySelectorAll(".sheet-backdrop:not([hidden])").length === 0) document.body.style.overflow = "";
}
document.querySelectorAll(".sheet-backdrop").forEach((bd) => {
  bd.addEventListener("click", (e) => { if (e.target === bd || e.target.closest("[data-close]")) closeSheet("#" + bd.id); });
});

/* ───────────────────────── 기구 도감 ───────────────────────── */

function equipCardHTML(eq, matched = false) {
  return `<button class="equip-card${matched ? " matched" : ""}" data-eq="${eq.id}" type="button">
    <span class="eq-icon">${eq.icon}</span>
    <span class="eq-name">${esc(eq.name)}</span>
    <span class="eq-desc">${esc(eq.desc)}</span>
  </button>`;
}

function renderLibrary() {
  $("#equipGrid").innerHTML = EQUIPMENT.map((eq) => equipCardHTML(eq)).join("");
}

function openEquip(eqId) {
  const eq = eqById(eqId);
  if (!eq) return;
  $("#equipSheetBody").innerHTML = `
    <div class="sheet-head">
      <p class="sheet-eyebrow">${eq.icon} 이 기구로 할 수 있는 운동 3가지</p>
      <h2 class="sheet-title" id="equipSheetTitle">${esc(eq.name)}</h2>
      <p class="sheet-desc">${esc(eq.desc)} 아래 운동을 눌러 영상 가이드를 확인하세요.</p>
    </div>
    <div class="ex-list">
      ${eq.exercises.map((ex, i) => `
        <button class="ex-row" data-eq="${eq.id}" data-ex="${ex.id}" type="button">
          <span class="ex-no">${i + 1}</span>
          <span class="ex-meta">
            <span class="ex-name">${esc(ex.name)}</span>
            <span class="ex-tags">${ex.target.join(" · ")} | ${ex.met} MET</span>
          </span>
          <span class="ex-go">▶</span>
        </button>`).join("")}
    </div>`;
  openSheet("#equipSheet");
}

function openExercise(eqId, exId) {
  const eq = eqById(eqId), ex = exById(eqId, exId);
  if (!ex) return;
  const [tpl, opt] = ex.anim;
  const svg = ANIM[tpl] ? ANIM[tpl](opt) : "";
  const ytUrl = "https://www.youtube.com/results?search_query=" + encodeURIComponent(ex.yt);
  $("#exSheetBody").innerHTML = `
    <div class="sheet-head">
      <p class="sheet-eyebrow">${eq.icon} ${esc(eq.name)}</p>
      <h2 class="sheet-title" id="exSheetTitle">${esc(ex.name)}</h2>
    </div>
    <div class="anim-stage">${svg}<p class="anim-caption">동작 미리보기 — 주황색이 움직임의 핵심 부위입니다</p></div>
    <div class="pill-row">
      ${ex.target.map((t) => `<span class="pill accent">${t}</span>`).join("")}
      <span class="pill">${ex.met} MET</span>
      <span class="pill">${ex.type === "cardio" ? "유산소" : "근력"}</span>
    </div>
    <ol class="step-list">
      ${ex.steps.map((s, i) => `<li><span class="step-n">${i + 1}</span><span>${esc(s)}</span></li>`).join("")}
    </ol>
    <div class="tip-box">💡 <b>코치 팁</b> — ${ex.tip}</div>
    <div class="ex-actions">
      <a class="yt-btn" href="${ytUrl}" target="_blank" rel="noopener">▶ YouTube 영상 보기</a>
      <button class="accent-btn" id="btnLogThis" type="button">📝 이 운동 기록하기</button>
    </div>`;
  $("#btnLogThis").addEventListener("click", () => {
    closeSheet("#exSheet"); closeSheet("#equipSheet");
    openLogForm(eqId, exId);
  });
  openSheet("#exSheet");
}

document.addEventListener("click", (e) => {
  const eqCard = e.target.closest(".equip-card");
  if (eqCard) { openEquip(eqCard.dataset.eq); return; }
  const exRow = e.target.closest(".ex-row");
  if (exRow) { openExercise(exRow.dataset.eq, exRow.dataset.ex); }
});

/* ───────────────────────── 사진 인식 ───────────────────────── */

const photoInput = $("#photoInput");
let mobilenetModel = null;
let modelLoading = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src; s.onload = resolve; s.onerror = () => reject(new Error("script load failed: " + src));
    document.head.appendChild(s);
  });
}

async function ensureModel() {
  if (mobilenetModel) return mobilenetModel;
  if (!modelLoading) {
    modelLoading = (async () => {
      if (!window.tf) await loadScript("https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js");
      if (!window.mobilenet) await loadScript("https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js");
      mobilenetModel = await window.mobilenet.load({ version: 2, alpha: 0.5 });
      return mobilenetModel;
    })().catch((err) => { modelLoading = null; throw err; });
  }
  return modelLoading;
}

function matchEquipment(predictions) {
  for (const p of predictions) {
    for (const [re, eqId] of LABEL_MAP) {
      if (re.test(p.className)) return { eqId, label: p.className, prob: p.probability };
    }
  }
  return null;
}

function showManualPick(container, message) {
  container.innerHTML = `
    <p class="match-label">${esc(message)}</p>
    <div class="equip-grid">${EQUIPMENT.map((eq) => equipCardHTML(eq)).join("")}</div>`;
}

async function handlePhoto(file) {
  $("#scanHero").hidden = true;
  const result = $("#scanResult");
  result.hidden = false;
  const img = $("#scanPhoto");
  const status = $("#scanStatus");
  const guess = $("#scanGuess");
  const match = $("#scanMatch");
  guess.hidden = true; guess.innerHTML = ""; match.innerHTML = "";

  const url = URL.createObjectURL(file);
  img.src = url;
  await new Promise((res) => { img.onload = res; img.onerror = res; });

  status.textContent = "🔍 AI 모델을 불러오는 중… (첫 실행은 몇 초 걸려요)";
  let model;
  try {
    model = await ensureModel();
  } catch {
    status.textContent = "⚠️ AI 모델을 불러올 수 없어요 (네트워크 확인)";
    showManualPick(match, "아래에서 기구를 직접 선택해주세요.");
    return;
  }

  status.textContent = "🔍 기구를 분석하는 중…";
  let preds = [];
  try { preds = await model.classify(img, 5); } catch { /* 분석 실패 → 수동 선택 */ }

  if (preds.length) {
    guess.hidden = false;
    guess.innerHTML = `<span class="guess-chip">AI 추측</span>` +
      preds.slice(0, 3).map((p) =>
        `<span class="guess-chip">${esc(p.className.split(",")[0])} ${(p.probability * 100).toFixed(0)}%</span>`).join("");
  }

  const found = matchEquipment(preds);
  if (found) {
    const eq = eqById(found.eqId);
    status.textContent = `✅ "${eq.name}" 같아요! (${(found.prob * 100).toFixed(0)}% 확신)`;
    match.innerHTML = `
      <p class="match-label">이 기구가 맞다면 카드를 눌러 운동을 확인하세요.</p>
      ${equipCardHTML(eq, true)}`;
  } else {
    status.textContent = "🤔 기구를 정확히 알아보지 못했어요";
    showManualPick(match, "괜찮아요! 아래에서 기구를 직접 선택해주세요.");
  }
}

$("#btnShoot").addEventListener("click", () => photoInput.click());
$("#btnRetake").addEventListener("click", () => photoInput.click());
photoInput.addEventListener("change", () => {
  if (photoInput.files && photoInput.files[0]) handlePhoto(photoInput.files[0]);
  photoInput.value = "";
});
$("#btnManual").addEventListener("click", () => switchTab("library"));
$("#btnPickOther").addEventListener("click", () => switchTab("library"));

/* ───────────────────────── 운동 기록 ───────────────────────── */

function renderLogs() {
  const list = $("#logList");
  if (!logs.length) {
    list.innerHTML = `<div class="log-empty">아직 기록이 없어요.<br />운동 가이드에서 <b>“이 운동 기록하기”</b>를 눌러보세요! 💪</div>`;
    return;
  }
  const byDate = {};
  for (const log of logs) (byDate[log.date] ??= []).push(log);
  const dates = Object.keys(byDate).sort().reverse();

  list.innerHTML = dates.map((date) => {
    const items = byDate[date];
    const dayKcal = items.reduce((s, l) => s + l.kcal, 0);
    return `<div class="log-day">
      <h2 class="log-day-title">${fmtDateLabel(date)} · <span class="log-day-kcal">${dayKcal} kcal</span></h2>
      <div class="log-items">
        ${items.map((l) => {
          const eq = eqById(l.equipId), ex = exById(l.equipId, l.exId);
          const detail = l.type === "cardio"
            ? `${l.minutes}분`
            : `${l.sets}세트 × ${l.reps}회${l.weight > 0 ? ` × ${l.weight}kg` : " (맨몸)"} · ${l.minutes}분`;
          return `<div class="log-item">
            <span class="li-icon">${eq?.icon ?? "🏋️"}</span>
            <span class="li-meta">
              <span class="li-name">${esc(ex?.name ?? "운동")}</span>
              <span class="li-detail">${detail}</span>
            </span>
            <span class="li-kcal">${l.kcal} kcal</span>
            <button class="li-del" data-del="${l.id}" type="button" aria-label="기록 삭제">🗑</button>
          </div>`;
        }).join("")}
      </div>
    </div>`;
  }).join("");
}

$("#logList").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-del]");
  if (!btn) return;
  if (!confirm("이 기록을 삭제할까요?")) return;
  logs = logs.filter((l) => l.id !== btn.dataset.del);
  store.save(LS_LOGS, logs);
  renderLogs();
});

/* 기록 폼 */
function openLogForm(preEqId, preExId) {
  const eqId = preEqId ?? EQUIPMENT[0].id;
  const body = $("#logSheetBody");
  body.innerHTML = `
    <div class="sheet-head">
      <p class="sheet-eyebrow">📝 운동 기록</p>
      <h2 class="sheet-title" id="logSheetTitle">기록 추가</h2>
    </div>
    <div class="form-grid">
      <label class="form-field">기구
        <select id="fEquip">${EQUIPMENT.map((e) => `<option value="${e.id}"${e.id === eqId ? " selected" : ""}>${e.icon} ${esc(e.name)}</option>`).join("")}</select>
      </label>
      <label class="form-field">운동
        <select id="fEx"></select>
      </label>
      <label class="form-field wide">날짜
        <input type="date" id="fDate" value="${dateStr()}" max="${dateStr()}" />
      </label>
      <label class="form-field" data-strength>세트
        <input type="number" id="fSets" min="1" max="30" value="3" inputmode="numeric" />
      </label>
      <label class="form-field" data-strength>횟수 (회/세트)
        <input type="number" id="fReps" min="1" max="100" value="10" inputmode="numeric" />
      </label>
      <label class="form-field" data-strength>중량 (kg, 맨몸은 0)
        <input type="number" id="fWeight" min="0" max="500" step="0.5" value="20" inputmode="decimal" />
      </label>
      <label class="form-field">운동 시간 (분)
        <input type="number" id="fMin" min="1" max="300" value="15" inputmode="numeric" />
      </label>
    </div>
    <div class="kcal-preview"><span>예상 소모 칼로리 (체중 ${profile.weight}kg 기준)</span><b id="fKcal">0 kcal</b></div>
    <button class="accent-btn form-submit" id="fSubmit" type="button">저장하기</button>`;

  const selEquip = $("#fEquip"), selEx = $("#fEx");

  function fillExercises() {
    const eq = eqById(selEquip.value);
    selEx.innerHTML = eq.exercises.map((x) =>
      `<option value="${x.id}"${x.id === preExId ? " selected" : ""}>${esc(x.name)}</option>`).join("");
    syncType();
  }
  function currentEx() { return exById(selEquip.value, selEx.value); }
  function syncType() {
    const ex = currentEx();
    const isStrength = ex.type === "strength";
    body.querySelectorAll("[data-strength]").forEach((el) => (el.style.display = isStrength ? "" : "none"));
    if (isStrength) autoMinutes();
    syncKcal();
  }
  function autoMinutes() {
    $("#fMin").value = Math.max(3, Number($("#fSets").value || 3) * 2);
  }
  function syncKcal() {
    const ex = currentEx();
    const min = Number($("#fMin").value) || 0;
    $("#fKcal").textContent = `${kcalOf(ex.met, min)} kcal`;
  }

  selEquip.addEventListener("change", () => { preExId = null; fillExercises(); });
  selEx.addEventListener("change", syncType);
  $("#fSets").addEventListener("input", () => { autoMinutes(); syncKcal(); });
  $("#fMin").addEventListener("input", syncKcal);
  fillExercises();

  $("#fSubmit").addEventListener("click", () => {
    const ex = currentEx();
    const minutes = Math.max(1, Number($("#fMin").value) || 1);
    const entry = {
      id: "log_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      date: $("#fDate").value || dateStr(),
      equipId: selEquip.value,
      exId: ex.id,
      type: ex.type,
      sets: ex.type === "strength" ? Math.max(1, Number($("#fSets").value) || 1) : 0,
      reps: ex.type === "strength" ? Math.max(1, Number($("#fReps").value) || 1) : 0,
      weight: ex.type === "strength" ? Math.max(0, Number($("#fWeight").value) || 0) : 0,
      minutes,
      kcal: kcalOf(ex.met, minutes),
    };
    logs.push(entry);
    store.save(LS_LOGS, logs);
    closeSheet("#logSheet");
    switchTab("log");
  });

  openSheet("#logSheet");
}
$("#btnAddLog").addEventListener("click", () => openLogForm());

/* ───────────────────────── 통계 ───────────────────────── */

function logsBetween(from, to) { // from ≤ date < to (Date 객체)
  const a = dateStr(from), b = dateStr(to);
  return logs.filter((l) => l.date >= a && l.date < b);
}

function renderStats() {
  $("#bodyWeight").value = profile.weight;

  const now = new Date();
  const ws = weekStart(now);
  const thisWeek = logsBetween(ws, addDays(ws, 7));
  const lastWeek = logsBetween(addDays(ws, -7), ws);

  const cnt = thisWeek.length, cntPrev = lastWeek.length;
  const vol = thisWeek.reduce((s, l) => s + volumeOf(l), 0);
  const volPrev = lastWeek.reduce((s, l) => s + volumeOf(l), 0);
  const kcal = thisWeek.reduce((s, l) => s + l.kcal, 0);
  const kcalPrev = lastWeek.reduce((s, l) => s + l.kcal, 0);

  const delta = (cur, prev, unit) => {
    if (!prev) return cur ? `지난주 기록 없음` : `이번 주도 화이팅!`;
    const d = cur - prev;
    return `${d >= 0 ? "▲" : "▼"} ${Math.abs(d)}${unit} vs 지난주`;
  };
  $("#statTiles").innerHTML = `
    <div class="stat-tile"><div class="st-label">이번 주 운동</div><div class="st-value">${cnt}<small>회</small></div>
      <div class="st-delta${cnt - cntPrev > 0 ? " up" : ""}">${delta(cnt, cntPrev, "회")}</div></div>
    <div class="stat-tile"><div class="st-label">이번 주 볼륨</div><div class="st-value">${vol.toLocaleString()}<small>kg</small></div>
      <div class="st-delta${vol - volPrev > 0 ? " up" : ""}">${delta(vol, volPrev, "kg")}</div></div>
    <div class="stat-tile"><div class="st-label">이번 주 칼로리</div><div class="st-value">${kcal.toLocaleString()}<small>kcal</small></div>
      <div class="st-delta${kcal - kcalPrev > 0 ? " up" : ""}">${delta(kcal, kcalPrev, "kcal")}</div></div>`;

  renderCalChart();
  renderMuscleBars(thisWeek);
  renderLevels();
}

/* 최근 7일 칼로리 바 차트 (SVG, 단일 시리즈) */
function renderCalChart() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(new Date(), -i);
    const iso = dateStr(d);
    days.push({
      iso,
      label: i === 0 ? "오늘" : DAY_NAMES[d.getDay()],
      kcal: logs.filter((l) => l.date === iso).reduce((s, l) => s + l.kcal, 0),
    });
  }
  const W = 560, H = 190, padL = 40, padR = 8, padT = 18, padB = 26;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const maxVal = Math.max(100, ...days.map((d) => d.kcal));
  const niceMax = Math.ceil(maxVal / 100) * 100;
  const y = (v) => padT + plotH - (v / niceMax) * plotH;
  const slot = plotW / 7, barW = Math.min(34, slot - 10);

  const gridVals = [niceMax / 2, niceMax];
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 7일 소모 칼로리 차트">`;
  svg += `<line x1="${padL}" y1="${y(0)}" x2="${W - padR}" y2="${y(0)}" stroke="var(--hairline)" stroke-width="1"/>`;
  for (const gv of gridVals) {
    svg += `<line x1="${padL}" y1="${y(gv)}" x2="${W - padR}" y2="${y(gv)}" stroke="var(--grid)" stroke-width="1"/>`;
    svg += `<text x="${padL - 6}" y="${y(gv) + 3.5}" text-anchor="end" font-size="10.5" fill="var(--muted)" font-family="'DM Mono',monospace">${gv}</text>`;
  }
  const maxDay = days.reduce((a, b) => (b.kcal > a.kcal ? b : a), days[0]);
  days.forEach((d, i) => {
    const cx = padL + slot * i + slot / 2;
    const bh = Math.max(d.kcal > 0 ? 3 : 0, (d.kcal / niceMax) * plotH);
    if (bh > 0) {
      svg += `<path d="M${cx - barW / 2} ${y(0)} V${y(0) - bh + 4} Q${cx - barW / 2} ${y(0) - bh} ${cx - barW / 2 + 4} ${y(0) - bh} H${cx + barW / 2 - 4} Q${cx + barW / 2} ${y(0) - bh} ${cx + barW / 2} ${y(0) - bh + 4} V${y(0)} Z" fill="var(--accent)" data-bar="${i}"/>`;
    }
    if (d === maxDay && d.kcal > 0) {
      svg += `<text x="${cx}" y="${y(0) - bh - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${d.kcal}</text>`;
    }
    svg += `<rect x="${cx - slot / 2}" y="${padT}" width="${slot}" height="${plotH + padB}" fill="transparent" data-hit="${i}"/>`;
    svg += `<text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${d.label === "오늘" ? "var(--accent)" : "var(--muted)"}" font-weight="${d.label === "오늘" ? 800 : 500}">${d.label}</text>`;
  });
  svg += `</svg>`;

  const wrap = $("#calChart");
  wrap.innerHTML = svg + `<div class="chart-tip" id="calTip"></div>`;

  const tip = $("#calTip");
  const svgEl = wrap.querySelector("svg");
  wrap.querySelectorAll("[data-hit]").forEach((hit) => {
    const i = Number(hit.dataset.hit);
    const d = days[i];
    const show = () => {
      const rect = wrap.getBoundingClientRect();
      const hb = hit.getBoundingClientRect();
      tip.style.left = hb.left - rect.left + hb.width / 2 + "px";
      const sb = svgEl.getBoundingClientRect();
      const scale = sb.height / H;
      tip.style.top = (y(d.kcal) - 4) * scale + "px";
      tip.innerHTML = `${d.kcal} kcal <span class="tt-sub">· ${d.iso.slice(5).replace("-", "/")}</span>`;
      tip.classList.add("show");
    };
    hit.addEventListener("mouseenter", show);
    hit.addEventListener("touchstart", show, { passive: true });
    hit.addEventListener("mouseleave", () => tip.classList.remove("show"));
  });
}

/* 이번 주 부위별 볼륨 */
function renderMuscleBars(weekLogs) {
  const byMuscle = {};
  for (const l of weekLogs) {
    const ex = exById(l.equipId, l.exId);
    if (!ex || l.type !== "strength") continue;
    const primary = ex.target[0];
    byMuscle[primary] = (byMuscle[primary] ?? 0) + volumeOf(l);
  }
  const entries = MUSCLES.filter((m) => m !== "유산소" && byMuscle[m])
    .map((m) => [m, byMuscle[m]])
    .sort((a, b) => b[1] - a[1]);
  const wrap = $("#muscleBars");
  if (!entries.length) {
    wrap.innerHTML = `<p class="mb-empty">이번 주 근력 운동 기록이 아직 없어요.</p>`;
    return;
  }
  const max = entries[0][1];
  wrap.innerHTML = entries.map(([m, v]) => `
    <div class="mb-row">
      <span class="mb-label">${m}</span>
      <div class="mb-track"><div class="mb-fill" style="width:${Math.max(3, (v / max) * 100)}%"></div></div>
      <span class="mb-value">${v.toLocaleString()}</span>
    </div>`).join("");
}

/* 부위별 근성장 레벨 (누적 XP) */
function xpByMuscle() {
  const xp = Object.fromEntries(MUSCLES.map((m) => [m, 0]));
  for (const l of logs) {
    const ex = exById(l.equipId, l.exId);
    if (!ex) continue;
    if (l.type === "cardio") {
      xp["유산소"] += l.minutes * 10;
    } else {
      const v = volumeOf(l);
      xp[ex.target[0]] += v;
    }
  }
  return xp;
}
function levelOf(xp) {
  const level = Math.floor(Math.sqrt(xp / 600)) + 1;
  const base = 600 * (level - 1) ** 2;
  const next = 600 * level ** 2;
  const progress = Math.min(1, (xp - base) / (next - base));
  return { level, progress, next };
}
const LEVEL_TITLES = ["", "입문", "초급", "성장 중", "중급", "탄탄", "상급", "강철", "야수", "괴물", "전설"];

function renderLevels() {
  const xp = xpByMuscle();
  $("#levelGrid").innerHTML = MUSCLES.map((m) => {
    const { level, progress } = levelOf(xp[m]);
    const title = LEVEL_TITLES[Math.min(level, LEVEL_TITLES.length - 1)];
    return `<div class="level-card">
      <div class="lv-head"><span class="lv-muscle">${m}</span><span class="lv-badge">Lv.${level}</span></div>
      <div class="lv-track"><div class="lv-fill" style="width:${Math.round(progress * 100)}%"></div></div>
      <span class="lv-note">${xp[m] > 0 ? `${title} · 다음 레벨까지 ${Math.round((1 - progress) * 100)}%` : "아직 기록이 없어요"}</span>
    </div>`;
  }).join("");
}

$("#bodyWeight").addEventListener("change", () => {
  const w = Number($("#bodyWeight").value);
  if (w >= 20 && w <= 250) {
    profile.weight = w;
    store.save(LS_PROFILE, profile);
    renderStats();
  }
});

/* ───────────────────────── 초기화 ───────────────────────── */
renderLibrary();
