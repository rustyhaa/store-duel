# store-duel — 길 건너 AI 점장

편의점 점장인 내가 길 건너 편의점의 AI 점장과 5일 동안 붙는 캐주얼 웹 게임입니다. HTML 한 장으로 돌아가고, 한 판은 5분 남짓입니다.

## 지금 상태
- 기획 뼈대 v0: [docs/design.md](docs/design.md)
- 상품 구성표 초안(52개·10개 카테고리, 미검증): [docs/products.md](docs/products.md) · 원본 [data/products.json](data/products.json)
- 화면 시안(껍데기, 로직 없음): [mockup/](mockup/) — `mockup/index.html`을 브라우저로 열면 지금 기준인 v2(매장은 도트, 표·그래프는 정돈된 화면)와 지난 시안 두 벌을 볼 수 있습니다. 글꼴은 assets/fonts/의 Pretendard(SIL OFL)
- **게임 시제품 v0.1**: [game/index.html](game/index.html) — 웹에서 바로: https://rustyhaa.github.io/store-duel/game/ (PC 브라우저, 휴대폰은 가로로). 내려받아 열어도 됩니다. 설명·밸런스는 [game/README.md](game/README.md), 화면은 [docs/shots/](docs/shots/)
- **새 판 v2 (3D)**: [v2/index.html](v2/index.html) — 규칙과 화면을 처음부터 다시 만든 판입니다. 웹에서 바로: https://rustyhaa.github.io/store-duel/ (내려받아 열어도 됩니다). 설명은 [v2/README.md](v2/README.md). v0.1~v1.1(`game/`)은 그대로 둡니다.

## 원칙
- 재미가 1원칙. 현실감은 규칙 속에 숨깁니다.
- 실제 브랜드·회사명·내부 수치는 쓰지 않습니다.
