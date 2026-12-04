"""Build the SAE-01 WebP art from two generated source PNGs using Pillow."""
import argparse
from math import cos, sin, tau
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/sae-01"
SIZE = 768
FONT = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"


def label_font(size):
    return ImageFont.truetype(FONT, size, index=1)


def make_blueprint():
    width, height = 2560, 1440
    im = Image.new("RGB", (width, height), "#08172d")
    d = ImageDraw.Draw(im)
    cyan, violet, pale = "#80e5fb", "#afabff", "#d8e8fb"
    for x in range(32, width, 32):
        d.line((x, 0, x, height), fill="#132741" if x % 128 else "#213954")
    for y in range(32, height, 32):
        d.line((0, y, width, y), fill="#132741" if y % 128 else "#213954")
    d.rounded_rectangle((55, 55, 2505, 1385), 28, outline="#587595", width=3)
    d.rectangle((82, 81, 2478, 260), fill="#0c213a")
    d.text((116, 100), "ASTÉRIA-II    /    ENGINEERING ARCHIVE", font=label_font(31), fill=cyan)
    d.text((112, 145), "SAE-01   아공간 쌍소멸 엔진", font=label_font(70), fill=pale)
    d.text((2440, 169), "SF 세계관 개념 설계도", anchor="ra", font=label_font(42), fill=violet)

    center_x, center_y = 1280, 785
    d.ellipse((854, 359, 1706, 1211), fill="#0b1e37", outline="#2a5579", width=3)
    d.line((1280, 325, 1280, 1240), fill="#365c7d", width=2)
    d.line((826, 785, 1734, 785), fill="#365c7d", width=2)
    for radius in range(15, 179, 2):
        ratio = radius / 180
        tone = tuple(round(a * (1 - ratio) + b * ratio)
                     for a, b in zip((124, 225, 250), (15, 43, 78)))
        d.ellipse((center_x-radius, center_y-radius, center_x+radius, center_y+radius), outline=tone, width=3)
    d.ellipse((1100, 605, 1460, 965), outline=cyan, width=4)
    for radius in (218, 258, 298, 338, 382):
        d.arc((center_x-radius, center_y-radius, center_x+radius, center_y+radius), 12, 166, fill=violet, width=5)
        d.arc((center_x-radius, center_y-radius, center_x+radius, center_y+radius), 184, 348, fill=cyan, width=5)
    for spread in (80, 133, 258):
        d.ellipse((1000, center_y-spread, 1560, center_y+spread), outline="#4079a4", width=3)

    cards = (
        ("반물질 전용 아공간", "ANTIMATTER POCKET SPACE", "거주 구역과 분리된 전용 공간"),
        ("독립 코어 아공간", "INDEPENDENT CORE SPACE", "쌍소멸의 에너지 변환 설정"),
        ("5중 보호 계층", "FIVE PROTECTION LAYERS", "격리 · 차단 · 차폐 · 안정화 · 봉인"),
        ("에너지 변환 및 완충", "ENERGY BUFFER", "생성 에너지를 완충해 함선에 전달"),
        ("함선 서비스", "SHIP SERVICES", "추진 · 보호장 · 생활 전력"),
        ("기존 예비기관", "LEGACY BACKUP", "별도 경로로 항해와 전력 지원"),
    )
    for i, (title, subtitle, info) in enumerate(cards):
        left = i < 3
        col = 112 if left else 1800
        top = 370 + (i % 3) * 285
        edge = col + 648 if left else col
        outer = 824 if left else 1736
        target_x = 990 if left else 1570
        target_y = 565 + (i % 3) * 220
        color = cyan if left else violet
        d.line((edge, top+117, outer, top+117, target_x, target_y), fill=color, width=3)
        d.ellipse((target_x-7, target_y-7, target_x+7, target_y+7), fill=color)
        d.rounded_rectangle((col, top, col+648, top+213), 20, fill="#102844", outline=color, width=2)
        d.text((col+24, top+21), f"{i+1:02d}   {subtitle}", font=label_font(25), fill=color)
        d.text((col+24, top+70), title, font=label_font(43), fill=pale)
        d.text((col+24, top+137), info, font=label_font(32), fill="#b4ceea")

    d.line((112, 1280, 2448, 1280), fill="#587595", width=2)
    d.text((112, 1304), "라라 · 설계     /     스쿨드 · 아공간 기반     /     마리 · 관리", font=label_font(29), fill=pale)
    d.text((2448, 1304), "SUBSPACE ANNIHILATION ENGINE", anchor="ra", font=label_font(29), fill=cyan)
    im.save(OUT / "blueprint.webp", "WEBP", quality=94, method=6)


def sprite_frames(core):
    # Keep the camera and silhouette fixed. Animate only projected light.
    center = SIZE / 2
    for index in range(12):
        angle = index * tau / 12
        light = Image.new("RGBA", core.size)
        d = ImageDraw.Draw(light)
        for band, (rx, ry) in enumerate(((282, 108), (211, 226))):
            rotation = (-0.12, 0.38)[band]
            for j in range(48):
                step = j * tau / 48
                intensity = max(0, cos(step - angle + band * 0.8)) ** 4
                if intensity < 0.02:
                    continue
                dx = cos(step) * rx
                dy = sin(step) * ry
                x = center + dx * cos(rotation) - dy * sin(rotation)
                y = center + dx * sin(rotation) + dy * cos(rotation)
                radius = 4 + intensity * 3
                color = (92, 224, 255) if band == 0 else (163, 123, 255)
                d.ellipse((x-radius, y-radius, x+radius, y+radius), fill=(*color, round(178 * intensity)))
        pulse = 37 + 19 * cos(angle)
        d.ellipse((center-64, center-66, center+64, center+62), fill=(98, 184, 255, round(pulse)))
        bloom = light.filter(ImageFilter.GaussianBlur(15))
        bloom.alpha_composite(core)
        bloom.alpha_composite(light.filter(ImageFilter.GaussianBlur(7)))
        yield bloom


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("room_png", type=Path)
    parser.add_argument("core_png", type=Path)
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    room = ImageOps.fit(Image.open(args.room_png).convert("RGB"), (1920, 1080), Image.Resampling.LANCZOS)
    room.save(OUT / "engine-room.webp", "WEBP", quality=89, method=6)

    source = Image.open(args.core_png).convert("RGBA")
    source.thumbnail((732, 732), Image.Resampling.LANCZOS)
    core = Image.new("RGBA", (SIZE, SIZE))
    core.alpha_composite(source, ((SIZE-source.width)//2, (SIZE-source.height)//2))
    core.save(OUT / "core-standby.webp", "WEBP", quality=90, method=6)
    atlas = Image.new("RGBA", (SIZE * 4, SIZE * 3))
    contact = Image.new("RGB", (160 * 4, 160 * 3), "#0a1831")
    for i, frame in enumerate(sprite_frames(core)):
        col, row = i % 4, i // 4
        atlas.paste(frame, (col * SIZE, row * SIZE))
        thumb = frame.resize((160, 160), Image.Resampling.LANCZOS)
        contact.paste(thumb, (col * 160, row * 160), thumb)
    atlas.save(OUT / "core-loop.webp", "WEBP", quality=87, method=6)
    contact.save(Path(__file__).with_name("contact-sheet.webp"), quality=88, method=6)
    make_blueprint()


if __name__ == "__main__":
    main()
