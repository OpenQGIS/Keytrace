"""Generate all Keytrace icon assets from icon/icon.svg and icon/keyboard.svg.

Requires:
  - Inkscape CLI (`inkscape` on PATH)
  - Pillow (`PIL`)

Outputs:
  - src-tauri/icons/icon.ico      (16..256 multi-size ICO for Windows exe & taskbar)
  - src-tauri/icons/icon.png      (512x512 PNG for Tauri bundle / macOS)
  - src-tauri/icons/128x128.png   (128x128 PNG)
  - src-tauri/icons/32x32.png     (32x32 PNG)
  - src-tauri/icons/tray_masks.bin (64x64x5 raw alpha weights: top, light, dark1, dark2, logo)
  - src-tauri/icons/mac_tray_template.png (36x36 @2x monochrome layered-alpha macOS template icon)
  - src-tauri/icons/mac_tray_alpha.bin    (36x36 raw alpha bytes for zero-decode Rust embedding)
  - ui/icon.png                   (128x128 PNG favicon)
  - assets/icon.ico               (legacy/convenience copy of icon.ico)
"""
from __future__ import annotations

import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image

INKSCAPE_NS = "http://www.inkscape.org/namespaces/inkscape"
SVG_NS = "http://www.w3.org/2000/svg"

TRAY_SIZE = 64
MAC_TRAY_SIZE = 36

# Layered opacity for macOS monochrome template keyboard icon (top -> dark2)
MAC_LAYER_OPACITY = {
    "top": 1.00,
    "light": 0.70,
    "dark1": 0.45,
    "dark2": 0.25,
}


def find_inkscape() -> str:
    exe = shutil.which("inkscape") or shutil.which("inkscape.com")
    if exe:
        return exe
    for candidate in (
        r"D:\Inkscape\inkscape_1.4.4\Inkscape\bin\inkscape.com",
        r"C:\Program Files\Inkscape\bin\inkscape.exe",
    ):
        if Path(candidate).exists():
            return candidate
    raise RuntimeError("Inkscape CLI not found on PATH.")


def render_svg_to_png(inkscape: str, svg_path: Path, png_path: Path, size: int) -> Image.Image:
    subprocess.run(
        [
            inkscape,
            str(svg_path),
            "--export-type=png",
            f"--export-filename={png_path}",
            f"--export-width={size}",
            f"--export-height={size}",
            "--export-background-opacity=0",
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    return Image.open(png_path).convert("RGBA")


def build_filtered_svg(src_svg: Path, dst_svg: Path, keep_mode: str) -> None:
    """Create a temporary SVG keeping only a specific semantic layer or silhouette.

    keep_mode:
      - 'dark2', 'dark1', 'light', 'top': only keyboard paths with that inkscape:label
      - 'logo': only the key-sword-logo layer
      - 'keyboard_all': all keyboard paths filled solid black (for clean total silhouette)
    """
    tree = ET.parse(src_svg)
    root = tree.getroot()

    layer_tag = f"{{{SVG_NS}}}g"
    label_attr = f"{{{INKSCAPE_NS}}}label"

    for child in list(root):
        if child.tag != layer_tag:
            continue
        layer_label = child.attrib.get(label_attr, "")
        if keep_mode == "logo":
            if layer_label != "key-sword-logo":
                root.remove(child)
        else:
            if layer_label != "keyboard":
                root.remove(child)
                continue
            for elem in list(child):
                el_label = elem.attrib.get(label_attr, "")
                if keep_mode == "keyboard_all":
                    elem.set("style", "fill:#000000;fill-opacity:1;stroke:none")
                elif el_label != keep_mode:
                    child.remove(elem)
                else:
                    elem.set("style", "fill:#000000;fill-opacity:1;stroke:none")

    tree.write(dst_svg, encoding="utf-8", xml_declaration=True)


def compute_layer_weights(
    inkscape: str,
    src_svg: Path,
    tmp_dir: Path,
    size: int,
    include_logo: bool,
) -> list[list[float]]:
    """Render semantic layers and compute seam-free Porter-Duff visibility weights.

    Returns a list of per-pixel weight tuples:
      - if include_logo: [w_top, w_light, w_dark1, w_dark2, w_logo] per pixel
      - else:            [w_top, w_light, w_dark1, w_dark2] per pixel
    """
    # Render at 2x supersampling then LANCZOS-downsample for ultra-crisp edges
    ss = size * 2
    layer_names = ["dark2", "dark1", "light", "top"]
    if include_logo:
        layer_names.append("logo")

    alphas: dict[str, list[float]] = {}
    for name in layer_names + ["keyboard_all"]:
        svg_tmp = tmp_dir / f"{name}_{size}.svg"
        png_tmp = tmp_dir / f"{name}_{size}.png"
        build_filtered_svg(src_svg, svg_tmp, name)
        img = render_svg_to_png(inkscape, svg_tmp, png_tmp, ss)
        if ss != size:
            img = img.resize((size, size), Image.Resampling.LANCZOS)
        alphas[name] = [px / 255.0 for px in img.getchannel("A").getdata()]

    n_px = size * size
    out: list[list[float]] = []

    # Paint order (bottom to top): dark2 -> dark1 -> light -> top (-> logo)
    # Visibility computed top-to-bottom via Porter-Duff source-over
    for i in range(n_px):
        rem = 1.0
        w_logo = 0.0
        if include_logo:
            a_logo = alphas["logo"][i]
            w_logo = a_logo
            rem *= 1.0 - a_logo

        w_kb = {}
        for name in ("top", "light", "dark1", "dark2"):
            a = alphas[name][i]
            w = a * rem
            w_kb[name] = w
            rem *= 1.0 - a

        # Eliminate tiny anti-aliased seams between adjacent keyboard polygons
        # by normalizing keyboard layer weights to match the solid keyboard silhouette
        kb_sum = w_kb["top"] + w_kb["light"] + w_kb["dark1"] + w_kb["dark2"]
        kb_target = alphas["keyboard_all"][i] * (1.0 - w_logo)
        if kb_sum > 1e-6 and kb_target > kb_sum:
            scale = kb_target / kb_sum
            for name in ("top", "light", "dark1", "dark2"):
                w_kb[name] = min(1.0, w_kb[name] * scale)

        row = [w_kb["top"], w_kb["light"], w_kb["dark1"], w_kb["dark2"]]
        if include_logo:
            row.append(w_logo)
        out.append(row)

    return out


def main() -> None:
    root = Path(__file__).resolve().parent
    icon_svg = root / "icon" / "icon.svg"
    keyboard_svg = root / "icon" / "keyboard.svg"
    tauri_icons = root / "src-tauri" / "icons"
    tauri_icons.mkdir(parents=True, exist_ok=True)
    (root / "assets").mkdir(exist_ok=True)

    inkscape = find_inkscape()

    with tempfile.TemporaryDirectory(prefix="kt_icons_") as tmp:
        tmp_dir = Path(tmp)

        # 1. Full-color app icons from icon/icon.svg
        master = render_svg_to_png(inkscape, icon_svg, tmp_dir / "master_1024.png", 1024)

        ico_sizes = [(n, n) for n in (16, 24, 32, 48, 64, 128, 256)]
        master.save(tauri_icons / "icon.ico", sizes=ico_sizes)
        master.save(root / "assets" / "icon.ico", sizes=ico_sizes)

        master.resize((512, 512), Image.Resampling.LANCZOS).save(tauri_icons / "icon.png")
        master.resize((128, 128), Image.Resampling.LANCZOS).save(tauri_icons / "128x128.png")
        master.resize((32, 32), Image.Resampling.LANCZOS).save(tauri_icons / "32x32.png")
        master.resize((128, 128), Image.Resampling.LANCZOS).save(root / "ui" / "icon.png")
        shutil.copyfile(icon_svg, root / "docs" / "favicon.svg")

        # 2. Windows dynamic themed tray icon 5-layer masks (64x64x5 bytes)
        tray_weights = compute_layer_weights(inkscape, icon_svg, tmp_dir, TRAY_SIZE, include_logo=True)
        tray_bytes = bytearray(TRAY_SIZE * TRAY_SIZE * 5)
        for idx, row in enumerate(tray_weights):
            base = idx * 5
            for c in range(5):
                tray_bytes[base + c] = max(0, min(255, int(round(row[c] * 255.0))))
        (tauri_icons / "tray_masks.bin").write_bytes(tray_bytes)

        # 3. macOS monochrome layered-opacity template icon from icon/icon.svg with hollowed K logo (36x36 @2x)
        mac_weights = compute_layer_weights(inkscape, icon_svg, tmp_dir, MAC_TRAY_SIZE, include_logo=True)
        mac_alpha = bytearray(MAC_TRAY_SIZE * MAC_TRAY_SIZE)
        mac_rgba = bytearray(MAC_TRAY_SIZE * MAC_TRAY_SIZE * 4)
        op_list = (
            MAC_LAYER_OPACITY["top"],
            MAC_LAYER_OPACITY["light"],
            MAC_LAYER_OPACITY["dark1"],
            MAC_LAYER_OPACITY["dark2"],
        )
        for idx, row in enumerate(mac_weights):
            a = sum(row[c] * op_list[c] for c in range(4))
            a_byte = max(0, min(255, int(round(a * 255.0))))
            mac_alpha[idx] = a_byte
            mac_rgba[idx * 4 + 3] = a_byte

        (tauri_icons / "mac_tray_alpha.bin").write_bytes(mac_alpha)
        Image.frombytes("RGBA", (MAC_TRAY_SIZE, MAC_TRAY_SIZE), bytes(mac_rgba)).save(
            tauri_icons / "mac_tray_template.png"
        )

    print("Generated all icon assets from icon/icon.svg and icon/keyboard.svg")


if __name__ == "__main__":
    main()
