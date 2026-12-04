"""Generate WebP variants for the résumé. Run with Python and Pillow."""

import json
import re
from pathlib import Path

from PIL import Image, ImageOps


ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
PROJECT_IMAGE = re.compile(r'/projects/[^"\s`$]+\.(?:png|jpe?g|webp)', re.IGNORECASE)
VARIANTS = [(320, 79), (640, 83), (1280, 87)]


def source_paths():
    paths = {PUBLIC / "profile" / "renyu-zhang.jpg"}
    for file in ("profile.ts", "shengji.ts", "avalon.ts"):
        content = (ROOT / "src" / file).read_text(encoding="utf-8-sig")
        paths.update(PUBLIC / url.lstrip("/") for url in PROJECT_IMAGE.findall(content))
        if file == "avalon.ts" and "/projects/avalon/${name}.png" in content:
            # The Avalon galleries construct their image URLs from screenshot IDs.
            paths.update(PUBLIC / "projects" / "avalon" / (name + ".png")
                         for name in re.findall(r'\["([a-z-]+)",\s*"', content))
    return sorted(paths)


def generate():
    manifest = {}
    for source in source_paths():
        relative = source.relative_to(PUBLIC)
        url = "/" + relative.as_posix()
        with Image.open(source) as opened:
            image = ImageOps.exif_transpose(opened)
            image = image.convert("RGBA" if "A" in image.getbands() or "transparency" in image.info else "RGB")
            widths = []
            for max_width, quality in VARIANTS:
                width = min(image.width, max_width)
                if width in widths:
                    continue
                widths.append(width)
                height = max(1, round(image.height * width / image.width))
                path = PUBLIC / "media" / relative.parent / f"{relative.name}-{width}.webp"
                path.parent.mkdir(parents=True, exist_ok=True)
                resized = image if width == image.width else image.resize((width, height), Image.Resampling.LANCZOS)
                resized.save(path, "WEBP", quality=quality, method=6)
            manifest[url] = {"width": image.width, "height": image.height, "variants": widths}
    output = ROOT / "src" / "resume-image-manifest.json"
    output.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Generated responsive images for {len(manifest)} sources.")


if __name__ == "__main__":
    generate()
