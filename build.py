#!/usr/bin/env python3
"""把《教材小大题_最终版》里的笔记 PDF 截成样张，并写出静态站目录。"""

from __future__ import annotations

import hashlib
import json
import random
import re
import sys
from pathlib import Path

import pymupdf

SRC = Path("/Users/gravitymeow/Desktop/小大题_2nd")
SITE = Path("/Users/gravitymeow/Desktop/小大题杂物/小大题样张站")
PREVIEW = SITE / "preview"
ZOOM = 1.45
JPEG_Q = 62
THUMB_ZOOM = 0.5
THUMB_Q = 55
SKIP = {
    "彭聃龄_普通心理学_第六版.pdf",
    # 广西809补充是发给买家的更新文件，暂不单独上架。
    "小大题_广西大学809综合笔记*补充.pdf",
    # 2026-10-22 升级版下站，站里放回原第二版（带星）。
    "小大题_陈振明 公共管理学 第二版(升级版)*.pdf",
}

SUBJECT_ORDER = [
    "公共管理(管理)学与公共政策",
    "社会学与社会工作",
    "社会与公共管理研究方法",
    "新闻与传播学",
    "经济学",
    "政治学与国际关系",
    "农学(农业管理等)",
    "教育学",
]

RULES = [
    ("社会与公共管理研究方法", ["研究方法", "质的研究", "实证方法", "统计学", "社会统计", "定量", "计算社会科学", "量表", "SPSS", "Stata", "统计分析"]),
    ("新闻与传播学", ["新闻", "传播", "媒介"]),
    ("社会学与社会工作", ["社会工作", "社会学", "社会心理", "社会政策", "社会保障", "人类行为与社会环境", "人类学"]),
    ("农学(农业管理等)", ["植物", "生态", "农业", "农学"]),
    ("教育学", ["教育学", "教育管理"]),
    ("政治学与国际关系", ["政治学", "外交", "国际关系", "治理", "政府与政治"]),
    ("经济学", ["经济", "金融"]),
    ("公共管理(管理)学与公共政策", ["公共政策", "政策科学", "政策分析", "公共管理", "公共行政", "行政管理", "行政学", "管理学", "管理原理"]),
]


def kind_of(name: str) -> str:
    if name.startswith("小大题TD_"):
        return "TD"
    if name.startswith("小大题专栏_"):
        return "专栏"
    if name.startswith("公式专题_"):
        return "公式专题"
    if name.startswith("计算题_"):
        return "计算题"
    if name.startswith("量表_"):
        return "量表"
    if name.startswith("832补记_"):
        return "补记"
    return "小大题"


def clean_filename(name: str) -> str:
    stem = name[:-4] if name.lower().endswith(".pdf") else name
    stem = re.sub(
        r"^(小大题TD_|小大题专栏_|小大题_|公式专题_|计算题_|量表_|832补记_)",
        "",
        stem,
    )
    return re.sub(r"\s+", "", stem).strip()


def filename_title(filename: str) -> str:
    stem = filename[:-4] if filename.lower().endswith(".pdf") else filename
    for prefix in ("小大题TD_", "小大题专栏_", "小大题_", "公式专题_", "计算题_", "量表_", "832补记_"):
        if stem.startswith(prefix):
            return stem[len(prefix):].replace("*", "").strip()
    return stem.replace("*", "").strip()


def cover_title(doc: pymupdf.Document, filename: str) -> str:
    lines = [ln.strip() for ln in doc[0].get_text("text").splitlines() if ln.strip()]
    title = ""
    if any("宝藏笔记" in ln for ln in lines):
        out = []
        seen = False
        for ln in lines:
            if "宝藏笔记" in ln:
                seen = True
                continue
            if not seen:
                continue
            if ln in {"小大题"} or ln.startswith("——") or "小红书" in ln or "下午茶" in ln:
                continue
            if ln.startswith("【") or "笔记整理" in ln:
                break
            out.append(ln)
            if len("".join(out)) >= 36 or len(out) >= 2:
                break
        title = re.sub(r"\s+", " ", " ".join(out)).strip(" -—")
    if not (4 <= len(title) <= 80):
        title = clean_filename(filename)
    mark = re.search(r"[①②③④⑤]", filename)
    if mark and mark.group() not in title:
        title = f"{title}{mark.group()}"
    return title.replace("*", "")


def subject_of(text: str) -> str:
    if "传播研究方法" in text:
        return "新闻与传播学"
    for subject, keys in RULES:
        if any(k in text for k in keys):
            return subject
    return "其他"


FRONT_N = 5
TOC_N = 3
BODY_N = 10
Q_DONE = re.compile(r"以上是对[“\"].+[”\"]的")
FORMULA = re.compile(
    r"[∑∫∏√≤≥≠≈∞∂αβγδεθλμσφωΔΣΩ₀₁₂₃₄₅₆₇₈₉⁰¹²³⁺⁻×÷]|公式"
)


def toc_pages_of(doc: pymupdf.Document) -> list[int]:
    pages = []
    for i in range(doc.page_count):
        text = doc[i].get_text("text")
        dots = text.count("…") + text.count("··") + text.count("...")
        if dots >= 80:
            pages.append(i + 1)
    if not pages:
        return []
    block = [pages[0]]
    for page in pages[1:]:
        if page <= block[-1] + 2:
            block.append(page)
        else:
            break
    return block


def pick_spaced(pages: list[int], count: int, rng: random.Random) -> list[int]:
    if len(pages) <= count:
        return list(pages)
    chosen = []
    used = set()
    n = len(pages)
    for i in range(count):
        start = (i * n) // count
        end = ((i + 1) * n) // count - 1
        if end < start:
            end = start
        span = end - start
        if span >= 4:
            start += span // 5
            end -= span // 5
        pick = pages[rng.randint(start, end)]
        if pick in used:
            for page in pages[start : end + 1]:
                if page not in used:
                    pick = page
                    break
        chosen.append(pick)
        used.add(pick)
    if len(chosen) < count:
        for page in pages:
            if page not in used:
                chosen.append(page)
                used.add(page)
            if len(chosen) == count:
                break
    return sorted(chosen)


def page_tags(text: str) -> tuple[float, set[str]]:
    compact = re.sub(r"\s+", "", text)
    if len(compact) < 350:
        return -1.0, set()
    tags = set()
    score = min(len(compact), 1600) / 500
    if "所谓" in text and Q_DONE.search(text):
        score += 8
        tags.add("q")
    if "总之" in text and re.search(r"简述|论述|分析|辨析|比较|试述", text):
        score += 7
        tags.add("essay")
    equals = text.count("=") + text.count("＝")
    if FORMULA.search(text) or equals >= 2:
        score += 6
        tags.add("formula")
    if re.search(r"图\s*\d|表\s*\d|如下图|见图|下图", text):
        score += 5
        tags.add("fig")
    if text.count("①") >= 3:
        score += 1
        tags.add("points")
    return score, tags


def too_close(page: int, chosen: list[int], gap: int) -> bool:
    return any(abs(page - other) < gap for other in chosen)


def choose_body(doc: pymupdf.Document, banned: set[int], rng: random.Random) -> list[int]:
    scored: dict[int, tuple[float, set[str]]] = {}
    for i in range(doc.page_count):
        page = i + 1
        if page in banned:
            continue
        text = doc[i].get_text("text")
        score, tags = page_tags(text)
        images = len(doc[i].get_images())
        drawings = len(doc[i].get_drawings())
        if images >= 3 or drawings >= 25:
            score += 4
            tags.add("fig")
        if score < 0:
            continue
        scored[page] = (score, tags)
    pages = sorted(scored)
    if len(pages) <= BODY_N:
        return pages
    gap = 3 if len(pages) >= 40 else 2
    chosen: list[int] = []
    n = len(pages)
    for i in range(BODY_N):
        start = (i * n) // BODY_N
        end = ((i + 1) * n) // BODY_N
        window = pages[start:end] or [pages[min(start, n - 1)]]
        ranked = sorted(window, key=lambda page: scored[page][0], reverse=True)
        best = scored[ranked[0]][0]
        pool = [page for page in ranked if scored[page][0] >= best - 3 and not too_close(page, chosen, gap)]
        if not pool:
            pool = [page for page in pages if page not in chosen and not too_close(page, chosen, gap)]
        if not pool:
            pool = [page for page in ranked if page not in chosen] or ranked[:1]
        pick = rng.choice(pool[: min(4, len(pool))])
        chosen.append(pick)

    def count(tag: str) -> int:
        return sum(1 for page in chosen if tag in scored[page][1])

    def borrow(tag: str) -> int | None:
        pool = [
            page
            for page in pages
            if tag in scored[page][1] and page not in chosen and not too_close(page, chosen, gap)
        ]
        if not pool:
            pool = [page for page in pages if tag in scored[page][1] and page not in chosen]
        if not pool:
            return None
        pool.sort(key=lambda page: scored[page][0], reverse=True)
        return rng.choice(pool[: min(5, len(pool))])

    for tag, minimum in (("formula", 2), ("fig", 1), ("q", 4), ("essay", 2)):
        guard = 0
        while count(tag) < minimum and guard < 6:
            guard += 1
            incoming = borrow(tag)
            if incoming is None:
                break
            victims = []
            for page in chosen:
                if tag in scored[page][1]:
                    continue
                held = scored[page][1]
                if "formula" in held and count("formula") <= 2 and tag != "formula":
                    continue
                if "fig" in held and count("fig") <= 1 and tag != "fig":
                    continue
                victims.append(page)
            if not victims:
                break
            victims.sort(key=lambda page: (scored[page][0], -sum(1 for item in ("q", "essay", "formula", "fig") if item in scored[page][1])))
            chosen.remove(victims[0])
            chosen.append(incoming)
    return sorted(chosen)


def sample_pages(doc: pymupdf.Document, filename: str) -> tuple[list[int], list[int], list[int]]:
    n = doc.page_count
    front = list(range(1, min(FRONT_N, n) + 1))
    rng = random.Random(hashlib.sha1(filename.encode("utf-8")).hexdigest())
    toc_block = toc_pages_of(doc)
    toc = [page for page in toc_block if page not in front]
    toc_pick = pick_spaced(toc, TOC_N, rng)
    banned = set(front) | set(toc_block)
    if toc_block:
        banned.update(range(1, toc_block[-1] + 1))
    body = choose_body(doc, banned, rng)
    return front, toc_pick, body


def book_id(filename: str) -> str:
    return hashlib.sha1(filename.encode("utf-8")).hexdigest()[:10]


def selected_pdfs() -> list[Path]:
    files = []
    for path in sorted(SRC.glob("*.pdf")):
        if path.name in SKIP:
            continue
        # 只收「小大题_」开头。TD、专栏、公式专题、计算题、量表、补记不收。
        if path.name.startswith("小大题_"):
            files.append(path)
    return files


def collect() -> list[dict]:
    books = []
    for path in selected_pdfs():
        doc = pymupdf.open(path)
        try:
            n = doc.page_count
            # 华理综合封面往往写到科目代码就停，方向写在文件名里。
            # 综合笔记和华理考试向笔记的目录名用文件名，不用封面抽出来的标题。
            title = filename_title(path.name)
            front, toc, body = sample_pages(doc, path.name)
            books.append(
                {
                    "id": book_id(path.name),
                    "title": title,
                    "file": path.name,
                    "subject": subject_of(title + path.name),
                    "kind": kind_of(path.name),
                    "pages": n,
                    "front": front,
                    "toc": toc,
                    "body": body,
                    "_path": str(path),
                }
            )
        finally:
            doc.close()
    order = {name: i for i, name in enumerate(SUBJECT_ORDER)}
    books.sort(key=lambda b: (order.get(b["subject"], 99), b["title"]))
    return books


def render_book(book: dict) -> str | None:
    src = Path(book["_path"])
    out = PREVIEW / book["id"]
    out.mkdir(parents=True, exist_ok=True)
    needed = []
    for key in ("front", "toc", "body"):
        for page in book[key]:
            if page not in needed:
                needed.append(page)
    try:
        doc = pymupdf.open(src)
    except Exception as exc:
        return f"{src.name}: {exc}"
    try:
        thumb = out / "thumb.jpg"
        if not (thumb.exists() and thumb.stat().st_size > 1500):
            pix = doc[0].get_pixmap(matrix=pymupdf.Matrix(THUMB_ZOOM, THUMB_ZOOM), alpha=False)
            pix.save(str(thumb), jpg_quality=THUMB_Q)
        for page in needed:
            dest = out / f"p{page:03d}.jpg"
            if dest.exists() and dest.stat().st_size > 1500:
                continue
            pix = doc[page - 1].get_pixmap(matrix=pymupdf.Matrix(ZOOM, ZOOM), alpha=False)
            pix.save(str(dest), jpg_quality=JPEG_Q)
        keep = {f"p{page:03d}.jpg" for page in needed} | {"thumb.jpg"}
        for child in out.iterdir():
            if child.is_file() and child.name not in keep:
                child.unlink()
    except Exception as exc:
        return f"{src.name}: {exc}"
    finally:
        doc.close()
    return None


def drop_unlisted(books: list[dict]) -> int:
    keep = {book["id"] for book in books}
    removed = 0
    if not PREVIEW.exists():
        return 0
    for folder in PREVIEW.iterdir():
        if folder.is_dir() and folder.name not in keep:
            for child in folder.iterdir():
                child.unlink()
            folder.rmdir()
            removed += 1
    return removed


def load_catalog() -> list[dict]:
    text = (SITE / "catalog.js").read_text(encoding="utf-8")
    raw = text.split("window.BOOKS = ", 1)[1].strip()
    if raw.endswith(";"):
        raw = raw[:-1]
    return json.loads(raw)


def write_catalog(books: list[dict]) -> None:
    public = []
    for book in books:
        item = {k: v for k, v in book.items() if k != "_path"}
        public.append(item)
    payload = {
        "generated": "2026-12-22",
        "source": "小大题_2nd",
        "note": "",
    }
    text = (
        "window.SITE = "
        + json.dumps(payload, ensure_ascii=False)
        + ";\nwindow.BOOKS = "
        + json.dumps(public, ensure_ascii=False)
        + ";\n"
    )
    (SITE / "catalog.js").write_text(text, encoding="utf-8")


def add_missing() -> int:
    existing = load_catalog()
    known = {book["file"] for book in existing}
    added = [book for book in collect() if book["file"] not in known]
    print(f"add {len(added)}", flush=True)
    errors = []
    for book in added:
        err = render_book(book)
        if err:
            errors.append(err)
            print(f"FAIL {book['file']}: {err}", flush=True)
            continue
        print(f"ok {book['subject']} {book['pages']} {book['title']}", flush=True)
        existing.append({k: v for k, v in book.items() if k != "_path"})
    write_catalog(existing)
    if errors:
        print(f"ERRORS {len(errors)}", flush=True)
        return 1
    print(f"books {len(existing)}", flush=True)
    print("DONE", flush=True)
    return 0


def merge_with_catalog(fresh: list[dict]) -> list[dict]:
    """整库重建以现有目录为主：老条目原样保留（标题和 id 常有手改），
    只补新书、下架文件已消失（含被 SKIP）的旧书。"""
    existing = load_catalog()
    fresh_files = {b["file"] for b in fresh}
    path_by_file = {b["file"]: b["_path"] for b in fresh}
    merged = []
    for book in existing:
        if book["file"] in fresh_files:
            merged.append({**book, "_path": path_by_file[book["file"]]})
    seen = {book["file"] for book in merged}
    merged.extend(book for book in fresh if book["file"] not in seen)
    return merged


def main() -> int:
    if "--add-missing" in sys.argv:
        return add_missing()
    meta_only = "--meta-only" in sys.argv
    fresh = collect()
    books = fresh if "--replace" in sys.argv else merge_with_catalog(fresh)
    counts: dict[str, int] = {}
    for book in books:
        counts[book["subject"]] = counts.get(book["subject"], 0) + 1
    print(f"books {len(books)}", flush=True)
    for subject in SUBJECT_ORDER:
        if counts.get(subject):
            print(f"  {subject} {counts[subject]}", flush=True)
    others = [b for b in books if b["subject"] == "其他"]
    for book in others:
        print(f"  OTHER {book['file']} :: {book['title']}", flush=True)
    if meta_only:
        for book in books:
            print(f"{book['subject']}\t{book['kind']}\t{book['pages']}\t{book['title']}", flush=True)
        return 0
    PREVIEW.mkdir(parents=True, exist_ok=True)
    print(f"removed {drop_unlisted(books)}", flush=True)
    errors = []
    for i, book in enumerate(books, 1):
        err = render_book(book)
        if err:
            errors.append(err)
            print(f"FAIL {i}/{len(books)} {err}", flush=True)
        elif i % 5 == 0 or i == len(books):
            print(f"ok {i}/{len(books)} {book['title']}", flush=True)
    write_catalog(books)
    if errors:
        print(f"ERRORS {len(errors)}", flush=True)
        return 1
    print("DONE", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
