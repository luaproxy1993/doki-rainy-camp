#!/usr/bin/env python3
import os, sys, json
import numpy as np
from PIL import Image
from collections import deque

def remove_chroma_bg(img_path, out_path, mode="green", target_h=768, foot_pad=8):
    im = Image.open(img_path).convert("RGBA")
    arr = np.array(im, dtype=np.float32)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Sample border pixels to know exact background color
    border = np.concatenate([
        arr[0, :, :3], arr[-1, :, :3], arr[:, 0, :3], arr[:, -1, :3]
    ], axis=0)
    bg_med = np.median(border, axis=0)

    # Compute chroma-key score based on mode
    if mode == "green":
        # Green dominance over max(R, B)
        dom = g - np.maximum(r, b)
        # Distance from median bg
        dist = np.sqrt(np.sum((arr[:, :, :3] - bg_med) ** 2, axis=2))
        is_bg_seed = (dom > 35) | (dist < 42)
        is_bg_soft = (dom > 18) & (g > 90)
    else:
        # Magenta dominance: min(R, B) over G
        dom = np.minimum(r, b) - g
        dist = np.sqrt(np.sum((arr[:, :, :3] - bg_med) ** 2, axis=2))
        is_bg_seed = (dom > 32) | (dist < 42)
        is_bg_soft = (dom > 16) & (r > 90) & (b > 90)

    # Flood fill from all 4 edges so we NEVER punch holes inside the character
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_bg_seed[0, x]:
            visited[0, x] = True; q.append((0, x))
        if is_bg_seed[h - 1, x]:
            visited[h - 1, x] = True; q.append((h - 1, x))
    for y in range(h):
        if is_bg_seed[y, 0]:
            visited[y, 0] = True; q.append((y, 0))
        if is_bg_seed[y, w - 1]:
            visited[y, w - 1] = True; q.append((y, w - 1))

    can_flood = is_bg_seed | is_bg_soft
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and can_flood[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    # Also remove enclosed chroma pockets (like gap between legs or arm and torso) that are strongly chroma-colored
    if mode == "green":
        strong_pocket = (dom > 60) & (g > 130) & (dist < 75)
    else:
        strong_pocket = (dom > 55) & (r > 130) & (b > 130) & (dist < 75)
    bg_mask = visited | strong_pocket

    fg = ~bg_mask

    # Keep only the largest connected foreground component (removes tiny stray specks)
    fg_visited = np.zeros((h, w), dtype=bool)
    best_comp = []
    for y in range(h):
        for x in range(w):
            if fg[y, x] and not fg_visited[y, x]:
                comp = []
                cq = deque([(y, x)])
                fg_visited[y, x] = True
                while cq:
                    py, px = cq.popleft()
                    comp.append((py, px))
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = py + dy, px + dx
                        if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and not fg_visited[ny, nx]:
                            fg_visited[ny, nx] = True
                            cq.append((ny, nx))
                if len(comp) > len(best_comp):
                    best_comp = comp

    clean_fg = np.zeros((h, w), dtype=bool)
    for py, px in best_comp:
        clean_fg[py, px] = True

    # Erode 1px on edges that still have noticeable chroma spill
    # Find boundary pixels (fg pixels adjacent to bg)
    pad = np.pad(clean_fg, 1, mode='constant', constant_values=False)
    eroded = pad[0:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, 0:-2] & pad[1:-1, 2:]
    edge1 = clean_fg & (~eroded)
    # Remove edge1 pixels that have chroma dominance > 8
    clean_fg[edge1 & (dom > 8)] = False

    # Second pass edge check for any residual fringe
    pad2 = np.pad(clean_fg, 1, mode='constant', constant_values=False)
    eroded2 = pad2[0:-2, 1:-1] & pad2[2:, 1:-1] & pad2[1:-1, 0:-2] & pad2[1:-1, 2:]
    edge2 = clean_fg & (~eroded2)
    # Despill edge2 and 2px inner halo
    pad3 = np.pad(eroded2, 1, mode='constant', constant_values=False)
    eroded3 = pad3[0:-2, 1:-1] & pad3[2:, 1:-1] & pad3[1:-1, 0:-2] & pad3[1:-1, 2:]
    halo = clean_fg & (~eroded3)

    out_rgb = arr[:, :, :3].copy()
    if mode == "green":
        # Despill green on halo and anywhere g > max(r, b) slightly on boundary
        max_rb = np.maximum(out_rgb[:, :, 0], out_rgb[:, :, 2])
        spill = np.maximum(0.0, out_rgb[:, :, 1] - max_rb)
        out_rgb[:, :, 1] = np.where(halo, out_rgb[:, :, 1] - spill * 0.92, out_rgb[:, :, 1])
        # Slight warm darkening on 1px outer rim to blend into dark campfire night
        out_rgb[edge2] = out_rgb[edge2] * 0.92
    else:
        # Despill magenta on halo: pull R and B toward G where both exceed G
        min_rb = np.minimum(out_rgb[:, :, 0], out_rgb[:, :, 2])
        spill = np.maximum(0.0, min_rb - out_rgb[:, :, 1])
        out_rgb[:, :, 0] = np.where(halo, out_rgb[:, :, 0] - spill * 0.78, out_rgb[:, :, 0])
        out_rgb[:, :, 2] = np.where(halo, out_rgb[:, :, 2] - spill * 0.88, out_rgb[:, :, 2])
        out_rgb[edge2] = out_rgb[edge2] * 0.92

    # Hard binary alpha for crisp alphaTest: 0.5 billboards (no ghostly fringe!)
    alpha = np.where(clean_fg, 255, 0).astype(np.uint8)
    out_rgba = np.dstack([np.clip(out_rgb, 0, 255).astype(np.uint8), alpha])

    # Crop tight around fg
    ys, xs = np.where(clean_fg)
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    crop = Image.fromarray(out_rgba[y0:y1+1, x0:x1+1], "RGBA")

    # Resize to target height with exact foot alignment at bottom - foot_pad
    cw, ch = crop.size
    usable_h = target_h - foot_pad - 24  # 24px top margin
    scale = usable_h / float(ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)

    # Re-binarize alpha after Lanczos resize so alphaTest: 0.5 edge is razor clean
    r_arr = np.array(resized)
    r_arr[:, :, 3] = np.where(r_arr[:, :, 3] >= 128, 255, 0).astype(np.uint8)
    # Zero RGB on transparent pixels to prevent mipmap color bleed!
    r_arr[r_arr[:, :, 3] == 0, :3] = 0
    resized = Image.fromarray(r_arr, "RGBA")

    # Canvas width: power-of-2 friendly or aspect-preserving square/3:4
    canvas_w = max(512, int(round(nw + 80)))
    if canvas_w % 2 == 1:
        canvas_w += 1
    canvas = Image.new("RGBA", (canvas_w, target_h), (0, 0, 0, 0))
    px = (canvas_w - nw) // 2
    py = target_h - foot_pad - nh
    canvas.paste(resized, (px, py))
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    canvas.save(out_path, "PNG", optimize=True)
    return {"out": out_path, "size": [canvas_w, target_h], "fg_bbox": [nw, nh], "bg_med": [round(float(c), 1) for c in bg_med]}

if __name__ == "__main__":
    spec = json.loads(sys.argv[1])
    results = []
    for item in spec["items"]:
        results.append(remove_chroma_bg(item["in"], item["out"], item["mode"], item.get("target_h", 768), item.get("foot_pad", 8)))
    # Build a dark-warm-night + mid-gray dual contact sheet for visual inspection
    imgs = [Image.open(r["out"]) for r in results]
    cell_h = 380
    tiles = []
    for im in imgs:
        sc = cell_h / im.height
        tiles.append(im.resize((int(im.width * sc), cell_h), Image.Resampling.LANCZOS))
    total_w = sum(t.width + 16 for t in tiles) + 16
    sheet = Image.new("RGB", (total_w, cell_h * 2 + 48), (110, 110, 115))
    # Bottom half: dark campfire night bg (#181310)
    dark_strip = Image.new("RGB", (total_w, cell_h + 24), (24, 19, 16))
    sheet.paste(dark_strip, (0, cell_h + 24))
    cx = 16
    for t in tiles:
        sheet.paste(t, (cx, 12), t)
        sheet.paste(t, (cx, cell_h + 36), t)
        cx += t.width + 16
    sheet.save(spec["sheet"])
    print(json.dumps({"results": results, "sheet": spec["sheet"]}, ensure_ascii=False))
