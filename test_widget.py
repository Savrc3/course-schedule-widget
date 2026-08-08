"""课表备忘录挂件 — 自动化测试"""
from playwright.sync_api import sync_playwright
import sys
from pathlib import Path

import urllib.parse

URL = "file:///" + urllib.parse.quote(str(Path(__file__).parent / "课表备忘录.html"), safe="/:")
passed = 0
failed = 0

def check(cond, name):
    global passed, failed
    if cond:
        passed += 1
        print(f"  [PASS] {name}")
    else:
        failed += 1
        print(f"  [FAIL] {name}")

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 500, "height": 600})
    page.goto(URL)
    page.wait_for_load_state("networkidle")

    # ===== 启动：展开面板 =====
    print("\n[1] 展开面板")
    page.evaluate("document.body.className = 'expanded'")
    page.wait_for_timeout(300)
    panel = page.locator("#panel")
    check(panel.is_visible(), "面板可见")

    # ===== 课表渲染 =====
    print("\n[2] 课表渲染")
    schedule = page.locator("#scheduleGrid")
    check(schedule.is_visible(), "课表格可见")

    # 表头 7 天
    headers = page.locator(".grid-header")
    check(headers.count() >= 7, f"表头数量 ({headers.count()} >= 7)")

    # 检查课程单元格
    course_cells = page.locator(".course-cell.on")
    cnt = course_cells.count()
    check(cnt > 0, f"有课程 ({cnt} 节)")

    # 验证具体课程存在（第1周）
    page_text = schedule.inner_text()
    check("示例课程 A" in page_text, "包含示例课程 A")
    check("示例课程 B" in page_text, "包含示例课程 B")
    check("示例课程 C" in page_text, "包含示例课程 C")

    # ===== 周次切换 =====
    print("\n[3] 周次切换")
    ws = page.locator("#weekSelect")
    ws.select_option("2")
    page.wait_for_timeout(200)
    new_text = schedule.inner_text()
    # 第2周的课和第1周不同，示例课程 A 仍在
    check("示例课程 A" in new_text, "第2周仍有示例课程 A")
    ws.select_option("1")  # 切回第1周
    page.wait_for_timeout(200)

    # ===== 备忘录：添加 =====
    print("\n[4] 备忘录添加")
    inp = page.locator("#memoInput")
    inp.fill("买牛奶")
    page.locator("button:has-text('添加')").click()
    page.wait_for_timeout(200)

    items = page.locator("#memoList li")
    check(items.count() == 1, f"1条备忘 ({items.count()}条)")
    check("买牛奶" in page.locator("#memoList").inner_text(), "内容正确")

    # 再添加一条
    inp.fill("写作业")
    page.locator("button:has-text('添加')").click()
    page.wait_for_timeout(200)
    check(page.locator("#memoList li").count() == 2, "2条备忘")

    # ===== 备忘录：标记完成 =====
    print("\n[5] 标记完成")
    cb = page.locator("#memoList li").first.locator(".memo-cb")
    cb.click()
    page.wait_for_timeout(200)
    first_li = page.locator("#memoList li").first
    check("ok" in (first_li.get_attribute("class") or ""), "标记为完成")

    # ===== 备忘录：删除 =====
    print("\n[6] 备忘录删除")
    # 先记录数量
    before = page.locator("#memoList li").count()
    page.locator("#memoList li").last.locator(".memo-del").click()
    page.wait_for_timeout(200)
    after = page.locator("#memoList li").count()
    check(after == before - 1, f"删除成功 ({before} -> {after})")

    # ===== 拖拽排序 =====
    print("\n[7] 拖拽排序")
    # 清空重建两条
    page.evaluate("localStorage.removeItem('widget_memos_v2')")
    page.reload()
    page.wait_for_load_state("networkidle")
    page.evaluate("document.body.className = 'expanded'")
    page.wait_for_timeout(300)

    inp = page.locator("#memoInput")
    inp.fill("第一项")
    page.locator("button:has-text('添加')").click()
    page.wait_for_timeout(150)
    inp.fill("第二项")
    page.locator("button:has-text('添加')").click()
    page.wait_for_timeout(150)

    # 拖拽第一项到第二项后面
    drag_handle = page.locator("#memoList li").first.locator(".drag-handle")
    target = page.locator("#memoList li").last
    drag_handle.drag_to(target)
    page.wait_for_timeout(500)

    # 验证顺序调换了
    items_text = page.locator("#memoList").inner_text()
    check("第二项" in items_text and "第一项" in items_text, "两条都在")
    # 拖拽结果：第一项拖到第二项后面，应该变成 第二项、第一项
    first_text = page.locator("#memoList li").first.inner_text()
    check("第二项" in first_text, f"拖拽后第一项是'第二项' (实际: {first_text[:10]})")

    # ===== localStorage 持久化 =====
    print("\n[8] localStorage 持久化")
    saved = page.evaluate("localStorage.getItem('widget_memos_v2')")
    check(saved is not None and len(saved) > 0, "数据已保存到 localStorage")

    # 刷新后数据还在
    page.reload()
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(300)
    page.evaluate("document.body.className = 'expanded'")
    page.wait_for_timeout(300)
    restored = page.locator("#memoList li").count()
    check(restored >= 2, f"刷新后数据恢复 ({restored}条)")

    # ===== 小球模式 =====
    print("\n[9] 小球模式")
    page.evaluate("document.body.className = 'ball'")
    page.wait_for_timeout(200)
    ball = page.locator("#ball")
    check(ball.is_visible(), "小球可见")
    # 面板在球模式下隐藏
    panel_hidden = not page.locator("#panel").is_visible()
    check(panel_hidden, "面板在球模式下隐藏")

    # ===== 结果 =====
    print(f"\n{'='*30}")
    print(f"通过: {passed} / {passed + failed}")
    if failed:
        print(f"失败: {failed}")
        sys.exit(1)
    else:
        print("全部通过！")

    browser.close()
