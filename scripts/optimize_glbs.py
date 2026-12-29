#!/usr/bin/env python3
import os, json, struct, io, sys
from PIL import Image

RAW_DIR = "/workspace/rainy-camp/raw_models"
OUT_DIR = "/workspace/rainy-camp/public/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)

def optimize_glb_textures(src_path, dst_path, max_tex=1024, jpg_q=84):
    with open(src_path, "rb") as f:
        data = f.read()
    magic, ver, length = struct.unpack_from("<4sII", data, 0)
    jlen, jtype = struct.unpack_from("<II", data, 12)
    gltf = json.loads(data[20:20+jlen])
    bin_off = 20 + jlen
    blen, btype = struct.unpack_from("<II", data, bin_off)
    buf = data[bin_off+8:bin_off+8+blen]

    # Collect bounding box of POSITION accessors
    pos_mins = [1e9, 1e9, 1e9]
    pos_maxs = [-1e9, -1e9, -1e9]
    tri_count = 0
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            pos_idx = prim.get("attributes", {}).get("POSITION")
            if pos_idx is not None:
                acc = gltf["accessors"][pos_idx]
                if "min" in acc and "max" in acc:
                    for k in range(3):
                        pos_mins[k] = min(pos_mins[k], acc["min"][k])
                        pos_maxs[k] = max(pos_maxs[k], acc["max"][k])
            if "indices" in prim:
                tri_count += gltf["accessors"][prim["indices"]]["count"] // 3
            elif pos_idx is not None:
                tri_count += gltf["accessors"][pos_idx]["count"] // 3

    # Map bufferView indices used by images
    img_bv_map = {}
    for idx, img in enumerate(gltf.get("images", [])):
        bv = img.get("bufferView")
        if bv is not None:
            img_bv_map[bv] = idx

    # Identify normal texture image indices so we keep higher quality / RGB
    normal_imgs = set()
    for mat in gltf.get("materials", []):
        nt = mat.get("normalTexture")
        if nt is not None:
            normal_imgs.add(gltf["textures"][nt["index"]]["source"])

    new_chunks = []
    new_bvs = []
    cursor = 0
    for bv_idx, bv in enumerate(gltf.get("bufferViews", [])):
        off = bv.get("byteOffset", 0)
        ln = bv["byteLength"]
        raw_bytes = buf[off:off+ln]
        if bv_idx in img_bv_map:
            img_idx = img_bv_map[bv_idx]
            im = Image.open(io.BytesIO(raw_bytes))
            if im.width > max_tex or im.height > max_tex:
                im.thumbnail((max_tex, max_tex), Image.Resampling.LANCZOS)
            out_bio = io.BytesIO()
            # Save JPEG for RGB/L images (much smaller!) and PNG only if meaningful alpha exists
            has_alpha = im.mode in ("RGBA", "LA") and im.getchannel("A").getextrema()[0] < 250
            if has_alpha:
                im.save(out_bio, format="PNG", optimize=True)
                gltf["images"][img_idx]["mimeType"] = "image/png"
            else:
                q = 88 if img_idx in normal_imgs else jpg_q
                im.convert("RGB").save(out_bio, format="JPEG", quality=q, optimize=True)
                gltf["images"][img_idx]["mimeType"] = "image/jpeg"
            raw_bytes = out_bio.getvalue()
        # Pad to 4-byte boundary
        pad = (4 - (len(raw_bytes) % 4)) % 4
        nbv = dict(bv)
        nbv["byteOffset"] = cursor
        nbv["byteLength"] = len(raw_bytes)
        new_bvs.append(nbv)
        new_chunks.append(raw_bytes + (b"\x00" * pad))
        cursor += len(raw_bytes) + pad

    gltf["bufferViews"] = new_bvs
    gltf["buffers"][0]["byteLength"] = cursor
    new_json = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    jpad = (4 - (len(new_json) % 4)) % 4
    new_json += b" " * jpad
    new_bin = b"".join(new_chunks)
    total_len = 12 + 8 + len(new_json) + 8 + len(new_bin)
    with open(dst_path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total_len))
        f.write(struct.pack("<II", len(new_json), 0x4E4F534A))
        f.write(new_json)
        f.write(struct.pack("<II", len(new_bin), 0x004E4942))
        f.write(new_bin)

    size_mb = os.path.getsize(dst_path) / (1024 * 1024)
    dims = [round(pos_maxs[k] - pos_mins[k], 3) for k in range(3)]
    print(f"{os.path.basename(dst_path):22s} | tris={tri_count:7d} | size={size_mb:5.2f} MB | dims={dims} | minY={pos_mins[1]:.3f}")

tex_map = {
    "rv_nomad09.glb": 1024,
    "campfire_hearth.glb": 1024,
    "canopy_table.glb": 1024,
    "pine_tree.glb": 1024,
    "moss_boulder.glb": 768,
    "camp_chair.glb": 768,
}
for fn, mtex in tex_map.items():
    optimize_glb_textures(os.path.join(RAW_DIR, fn), os.path.join(OUT_DIR, fn), max_tex=mtex)
