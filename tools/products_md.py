"""data/products.json → docs/products.md (사람이 읽는 표) 생성."""
import json, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((root / "data/products.json").read_text(encoding="utf-8"))
L = []
L.append("# 상품 구성표 (초안·미검증)\n")
L.append("> 실제 브랜드·회사 수치 없음. 가격·원가·수요는 '그럴듯한 범위'로 잡은 게임용 초안이며, 공개 업계 자료로 다시 맞출 예정입니다.\n")
L.append(f"- 상품 {len(d['products'])}개 · 카테고리 {len(d['categories'])}개")
L.append("- 수요 = 하루 기본 판매 개수(게임 단위). 실제 판매는 시간대·요일·날씨·사건·결품 대체로 다시 계산됩니다.")
L.append("- 대체율 = 이 상품이 없을 때 같은 카테고리 다른 상품을 사는 비율. 나머지는 길 건너로 가거나 그냥 나갑니다.")
L.append("- 분실 위험: 낮음 0.2% · 중간 1% · 높음 3% (하루·개당, 장부와 실물 차이의 씨앗)\n")
L.append("## 카테고리 요약\n")
L.append("| 카테고리 | 상품 수 | 유통기한 | 성격 |")
L.append("|---|---|---|---|")
for c in d["categories"]:
    n = sum(1 for p in d["products"] if p["category"] == c["id"])
    L.append(f"| {c['name']} | {n} | {c['shelf']} | {c['note']} |")
L.append("")
for c in d["categories"]:
    L.append(f"## {c['name']}\n")
    L.append("| 상품 | 판매가 | 원가 | 마진 | 유통기한 | 수요(주거/오피스/대학) | 피크 | 비 | 더위 | 분실 | 구매 | 대체율 |")
    L.append("|---|---:|---:|---:|---|---|---|---:|---:|---|---|---:|")
    for p in d["products"]:
        if p["category"] != c["id"]:
            continue
        m = round((p["price"] - p["cost"]) / p["price"] * 100)
        sl = f"{p['shelf_life_days']}일" if p["shelf_life_days"] < 365 else "1년+"
        dm = p["demand"]
        L.append(f"| {p['name']} | {p['price']:,} | {p['cost']:,} | {m}% | {sl} | {dm['residential']}/{dm['office']}/{dm['university']} | {p['peak']} | ×{p['rain']} | ×{p['heat']} | {p['shrink']} | {p['buy']} | {int(p['sub']*100)}% |")
    L.append("")
(root / "docs/products.md").write_text("\n".join(L), encoding="utf-8")
print("ok", len(d["products"]))
