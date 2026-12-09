# -*- coding: utf-8 -*-
"""
Build assets/manifest.json and art/generation-log.md from shipped files.

Art-only helper; reads files under assets/, writes:
  - assets/manifest.json   (Phaser BootScene registry; valid JSON)
  - art/generation-log.md  (prompt <-> generated image relationship)
"""
import glob
import hashlib
import json
import os
from datetime import datetime, timezone

from PIL import Image

from build_art_assets import AI, MODEL

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ASSETS = os.path.join(ROOT, "assets")
ART = os.path.join(ROOT, "art")


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def meta(path):
    size = os.path.getsize(path)
    with Image.open(path) as im:
        w, h = im.size
    return {
        "url": os.path.relpath(path, ASSETS).replace(os.sep, "/"),
        "width": w,
        "height": h,
        "sizeBytes": size,
        "hash": hashlib.sha256(open(path, "rb").read()).hexdigest(),
    }


# --- license provenance -----------------------------------------------------

CC0_0X72 = {
    "pack": "0x72 DungeonTileset II v1.7",
    "author": "0x72 (Robert)",
    "officialUrl": "https://0x72.itch.io/dungeontileset-ii",
    "license": "CC0-1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
}

CC0_KENNEY_TD = {
    "pack": "Kenney Tiny Dungeon 1.0",
    "author": "Kenney (www.kenney.nl)",
    "officialUrl": "https://kenney.nl/assets/tiny-dungeon",
    "license": "CC0-1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
}

CC0_KENNEY_UI = {
    "pack": "Kenney UI Pack 2.0",
    "author": "Kenney (www.kenney.nl)",
    "officialUrl": "https://kenney.nl/assets/ui-pack",
    "license": "CC0-1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
}

CCBY_VFX = {
    "pack": "Particle FX 1.2 Free (RagnaPixel Studio)",
    "author": "Raphael Hatencia (@RaphaelHatencia), RagnaPixel Studio",
    "officialUrl": "https://ragnapixel.itch.io/",
    "license": "CC-BY-4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
    "credit": "Raphael Hatencia / RagnaPixel Studio — Particle FX 1.2 Free (CC BY 4.0)",
}

GEN = {
    "pack": "Custom generated art",
    "author": f"image_gen {MODEL}",
    "license": "Project-internal generated asset (no third-party license)",
}


def ai_entry(item):
    dst = os.path.join(ROOT, item["runtimeRel"].replace("/", os.sep))
    m = meta(dst)
    return {
        "key": item["key"],
        "id": item["id"],
        "category": item["category"],
        "type": item["type"],
        **m,
        "source": {
            "kind": "ai-generated",
            "model": MODEL,
            "cdnUrl": item["cdnUrl"],
            "sourceFile": item["sourceRel"].replace("assets/", ""),
        },
        "license": GEN["license"],
        "purpose": item["purpose"],
        "status": "unused" if item["key"] == "commander_vicar" else "final",
    }


# --- CC0: tiles -------------------------------------------------------------

def tiles_entries():
    entries = []
    base = "tiles/0x72_dungeontileset-ii"
    for fname, fw, fh, label in [
        ("atlas_floor-16x16.png", 16, 16, "0x72 地面图集 16x16"),
        ("atlas_walls_low-16x16.png", 16, 16, "0x72 低墙图集 16x16"),
        ("atlas_walls_high-16x32.png", 16, 32, "0x72 高墙图集 16x32"),
    ]:
        p = os.path.join(ASSETS, base, fname)
        m = meta(p)
        entries.append({
            "key": "tiles_0x72_" + fname.split(".")[0],
            "id": "tileset_0x72_" + fname.split(".")[0],
            "category": "tiles",
            "type": "tileset",
            **m,
            "frameWidth": fw,
            "frameHeight": fh,
            "source": CC0_0X72,
            "license": "CC0-1.0",
            "purpose": label,
            "status": "final",
        })

    packed = os.path.join(ASSETS, "tiles/kenney_tiny-dungeon/tilemap_packed.png")
    if os.path.exists(packed):
        m = meta(packed)
        entries.append({
            "key": "tiles_kenney_td_packed",
            "id": "tileset_kenney_tiny_dungeon",
            "category": "tiles",
            "type": "tileset",
            **m,
            "frameWidth": 16,
            "frameHeight": 16,
            "source": CC0_KENNEY_TD,
            "license": "CC0-1.0",
            "purpose": "Kenney Tiny Dungeon 打包图集（16x16）",
            "status": "final",
        })

    tiles_dir = os.path.join(ASSETS, "tiles/kenney_tiny-dungeon/tiles")
    files = sorted(glob.glob(os.path.join(tiles_dir, "*.png")))
    entries.append({
        "key": "tiles_kenney_td_individual",
        "id": "tileset_kenney_tiny_dungeon_tiles",
        "category": "tiles",
        "type": "tileset-folder",
        "url": "tiles/kenney_tiny-dungeon/tiles/",
        "frameWidth": 16,
        "frameHeight": 16,
        "frames": [os.path.basename(f) for f in files],
        "frameCount": len(files),
        "source": CC0_KENNEY_TD,
        "license": "CC0-1.0",
        "purpose": "Kenney Tiny Dungeon 单块 16x16 瓦片（可逐块选用/调色）",
        "status": "final",
    })
    return entries


# --- CC0: sprites + enemy placeholders --------------------------------------

FRAME_ROOT = os.path.join(ASSETS, "sprites/0x72_dungeontileset-ii/frames")

ANIM_SUFFIX = {
    "idle": "idle_anim_f{}",
    "run": "run_anim_f{}",
    "hit": "hit_anim_f{}",
    "anim": "anim_f{}",
}


def frames_for(prefix, anims):
    out = {}
    for anim, count in anims.items():
        suffix = ANIM_SUFFIX[anim]
        names = []
        for i in range(count):
            cand = prefix + "_" + suffix.format(i) + ".png"
            if os.path.exists(os.path.join(FRAME_ROOT, cand)):
                names.append("frames/" + cand)
        if names:
            out[anim] = names
    return out


ENEMY_MAP = [
    ("enemy_skeleton_swordsman", "skelet", {"idle": 4, "run": 4}, "骷髅刀兵（0x72 骷髅占位，待定制）"),
    ("enemy_putrid_archer", "elf_m", {"idle": 4, "run": 4, "hit": 1}, "腐骨弓手（0x72 精灵男占位）"),
    ("enemy_bone_shieldguard", "knight_m", {"idle": 4, "run": 4, "hit": 1}, "骨盾盾卫（0x72 骑士占位）"),
    ("enemy_charger_brute", "ogre", {"idle": 4, "run": 4}, "冲锋獠兽（0x72 食人魔占位）"),
    ("enemy_burst_spore_bug", "tiny_slug", {"anim": 4}, "裂爆孢子虫（0x72 小蛞蝓占位）"),
    ("enemy_proliferate_slime", "muddy", {"anim": 4}, "增殖泥（0x72 泥怪占位）"),
    ("enemy_priest_healer", "necromancer", {"anim": 4}, "祷愈祭司（0x72 死灵法师占位）"),
    ("enemy_summon_weaver", "wizzard_m", {"idle": 4, "run": 4, "hit": 1}, "召影巫师（0x72 男法师占位）"),
    ("enemy_sniping_wraith", "angel", {"idle": 4, "run": 4}, "索命幽灵（0x72 天使占位）"),
    ("enemy_berserk_wolf", "wogol", {"idle": 4, "run": 4}, "鬃毛狂狼（0x72 wogol 占位，包内无狼型）"),
    ("enemy_molten_forgeling", "masked_orc", {"idle": 4, "run": 4}, "熔骨锻徒（0x72 面具兽人占位）"),
    ("enemy_sting_jelly", "swampy", {"anim": 4}, "潮鸣蛰水母（0x72 沼泽怪占位，包内无水母型）"),
    ("enemy_briar_maiden", "elf_f", {"idle": 4, "run": 4, "hit": 1}, "荆棘侍女（0x72 精灵女占位）"),
    ("enemy_shadow_lurker", "imp", {"idle": 4, "run": 4}, "影蚀潜伏者（0x72 小恶魔占位）"),
]


def sprites_entries():
    entries = []
    master = os.path.join(ASSETS, "sprites/0x72_dungeontileset-ii/0x72_DungeonTilesetII_v1.7.png")
    if os.path.exists(master):
        m = meta(master)
        entries.append({
            "key": "sprites_0x72_master",
            "id": "spritesheet_0x72_master",
            "category": "sprites",
            "type": "spritesheet",
            **m,
            "source": CC0_0X72,
            "license": "CC0-1.0",
            "purpose": "0x72 原始整表（含角色/武器/道具，便于二次切图）",
            "status": "final",
        })

    all_frames = sorted(glob.glob(os.path.join(FRAME_ROOT, "*.png")))
    entries.append({
        "key": "sprites_0x72_frames",
        "id": "spritesheet_0x72_frames",
        "category": "sprites",
        "type": "sprite-folder",
        "url": "sprites/0x72_dungeontileset-ii/frames/",
        "frameCount": len(all_frames),
        "source": CC0_0X72,
        "license": "CC0-1.0",
        "purpose": "0x72 已拆分单帧（角色待机动画/跑动/受击、武器、道具、门、宝箱）",
        "status": "final",
    })

    for eid, prefix, anims, purpose in ENEMY_MAP:
        frames = frames_for(prefix, anims)
        entries.append({
            "key": "enemy_" + eid,
            "id": eid,
            "category": "enemies",
            "type": "sprite",
            "url": "sprites/0x72_dungeontileset-ii/frames/",
            "frames": frames,
            "frameWidth": 16,
            "frameHeight": 28,
            "source": CC0_0X72,
            "license": "CC0-1.0",
            "purpose": purpose,
            "status": "cc0-placeholder",
        })
    return entries


# --- CC0: UI ----------------------------------------------------------------

def ui_entries():
    entries = []
    png_dir = os.path.join(ASSETS, "ui/kenney_ui-pack/png")
    pngs = sorted(glob.glob(os.path.join(png_dir, "**", "*.png"), recursive=True))
    entries.append({
        "key": "ui_kenney_png",
        "id": "ui_kenney_ui_pack",
        "category": "ui",
        "type": "ui-folder",
        "url": "ui/kenney_ui-pack/png/",
        "frameCount": len(pngs),
        "source": CC0_KENNEY_UI,
        "license": "CC0-1.0",
        "purpose": "Kenney UI Pack 按钮/箭头/面板/图标（Blue/Grey/Red/Green/Yellow/Extra，Default/Double 两套）",
        "status": "final",
    })
    font_dir = os.path.join(ASSETS, "ui/kenney_ui-pack/font")
    for f in sorted(glob.glob(os.path.join(font_dir, "*.ttf"))):
        m = {"url": os.path.relpath(f, ASSETS).replace(os.sep, "/"), "sizeBytes": os.path.getsize(f)}
        entries.append({
            "key": "ui_font_" + os.path.splitext(os.path.basename(f))[0].lower().replace(" ", "_"),
            "id": "font_" + os.path.splitext(os.path.basename(f))[0].lower().replace(" ", "_"),
            "category": "ui",
            "type": "font",
            **m,
            "source": CC0_KENNEY_UI,
            "license": "CC0-1.0",
            "purpose": "UI 像素字体备用（标题/数字）；游戏主字体以 art-bible 字体规范为准",
            "status": "final",
        })
    for heart in ["ui_heart_empty", "ui_heart_full", "ui_heart_half"]:
        p = os.path.join(FRAME_ROOT, heart + ".png")
        if os.path.exists(p):
            m = meta(p)
            entries.append({
                "key": "ui_0x72_" + heart,
                "id": heart,
                "category": "ui",
                "type": "ui-icon",
                **m,
                "source": CC0_0X72,
                "license": "CC0-1.0",
                "purpose": "生命条心形图标占位",
                "status": "final",
            })
    return entries


# --- CC-BY: VFX sheets -------------------------------------------------------

def vfx_entries():
    entries = []
    vfx_dir = os.path.join(ASSETS, "vfx/ragnapixel_particle_fx/spritesheets")
    label = {
        "Smoke-Sheet.png": "烟雾序列帧",
        "Smoke2-Sheet.png": "浓烟序列帧",
        "Sparks-Sheet.png": "火花序列帧",
        "Spark1-Sheet.png": "单点火花序列帧",
        "Fire+Sparks-Sheet.png": "火焰+火花序列帧",
        "Poison Cloud-Sheet.png": "毒云序列帧",
        "Eletric A-Sheet.png": "电弧序列帧",
        "Gravity-Sheet.png": "聚能/法阵引力序列帧",
        "Rocket Fire 2-Sheet.png": "尾焰序列帧",
        "Flamethrower-Sheet.png": "喷射火焰序列帧",
        "Leaves-Sheet.png": "叶片序列帧",
        "Splatter-Sheet.png": "溅射序列帧",
        "Water Vortex Splash-Sheet.png": "水涡飞溅序列帧",
    }
    for f in sorted(glob.glob(os.path.join(vfx_dir, "*.png"))):
        m = meta(f)
        entries.append({
            "key": "vfx_" + os.path.splitext(os.path.basename(f))[0].lower().replace(" ", "_").replace("+", "_"),
            "id": "vfx_" + os.path.splitext(os.path.basename(f))[0].lower().replace(" ", "_").replace("+", "_"),
            "category": "vfx",
            "type": "spritesheet",
            **m,
            "source": CCBY_VFX,
            "license": "CC-BY-4.0",
            "credit": CCBY_VFX["credit"],
            "purpose": label.get(os.path.basename(f), "粒子序列帧（Phaser 粒子池取用）"),
            "status": "final",
        })
    return entries


def main():
    assets = []
    assets += [ai_entry(i) for i in AI]
    assets += tiles_entries()
    assets += sprites_entries()
    assets += ui_entries()
    assets += vfx_entries()

    manifest = {
        "version": "1.0.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "engine": "Phaser 3.90.0",
        "canvas": {"width": 1280, "height": 720},
        "conventions": {
            "pathBase": "assets/",
            "format": "PNG (runtime) / source PNG retained under assets/art/",
            "pixelGrid": "16x16 gameplay grid; characters 16x28/32x36 per 0x72 frames",
            "note": "All runtime URLs are local relative paths; no remote URL is loaded at runtime.",
        },
        "categoryCounts": {},
        "assets": assets,
    }
    counts = {}
    for a in assets:
        counts[a["category"]] = counts.get(a["category"], 0) + 1
    manifest["categoryCounts"] = counts

    out = os.path.join(ASSETS, "manifest.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    write_log(assets)
    print("manifest entries:", len(assets))
    print("counts:", counts)


def write_log(assets):
    by_key = {a["key"]: a for a in assets}
    lines = [
        "# 生成日志 — 定制美术（seedream_5.0_pro）",
        "",
        "> 本文件记录每张定制图的提示词、生成返回 URL、本地源文件与运行时文件的对应关系。",
        "> CC0 / CC-BY 基底素材的来源与许可见 `assets/licenses.md`，不在本日志内重复。",
        "",
        f"- 模型：`{MODEL}`",
        f"- 生成时间（批）：{datetime.now(timezone.utc).isoformat(timespec='seconds')}",
        "- 运行时派生图：`assets/art/runtime/`（1280x720 背景 / 512x512 肖像，LANCZOS 缩放）；源图保留在 `assets/art/` 原目录。",
        "",
        "| Key | ID | 类别 | 源文件 | 运行时文件 | 生成 URL |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for item in AI:
        a = by_key[item["key"]]
        lines.append(
            f"| `{item['key']}` | `{item['id']}` | {item['category']} | "
            f"`{item['sourceRel']}` | `{item['runtimeRel']}` | {item['cdnUrl']} |"
        )
    lines.append("")
    lines.append("## 提示词留档")
    lines.append("")
    for item in AI:
        lines.append(f"### `{item['id']}` — {item['name_zh']}")
        lines.append("")
        lines.append(f"- 类别：{item['category']}；类型：{item['type']}；用途：{item['purpose']}")
        lines.append(f"- 源图：`{item['sourceRel']}`；运行时：`{item['runtimeRel']}`")
        lines.append(f"- 生成 URL：{item['cdnUrl']}")
        lines.append("")
        lines.append("```text")
        lines.append(item["prompt"])
        lines.append("```")
        lines.append("")
    out = os.path.join(ART, "generation-log.md")
    with open(out, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("log:", out)


if __name__ == "__main__":
    main()
