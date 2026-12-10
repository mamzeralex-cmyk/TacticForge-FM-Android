#!/usr/bin/env python3
"""Apply TacticForge landscape-first Android and WebView layout patches."""
from pathlib import Path
import re, sys

project = Path(sys.argv[1] if len(sys.argv)>1 else "project")
css_path = Path("tf-landscape.css")
css = css_path.read_text(encoding="utf-8")
manifests = sorted(project.glob("**/src/main/AndroidManifest.xml"))
if not manifests:
    raise SystemExit("AndroidManifest.xml not found in prepared project")
for manifest in manifests:
    raw = manifest.read_text(encoding="utf-8")
    if re.search(r'<activity\b[^>]*\bandroid:name=["\']\.?(?:MainActivity|[^"\']*MainActivity)', raw):
        raw = re.sub(r'(<activity\b[^>]*\bandroid:name=["\']\.?(?:MainActivity|[^"\']*MainActivity)[^>]*)(>)',
                     lambda m: re.sub(r'\s+android:screenOrientation=["\'][^"\']*["\']', '', m.group(1)) + ' android:screenOrientation="sensorLandscape"' + m.group(2),
                     raw, count=1)
    else:
        raw = re.sub(r'(<activity\b[^>]*)(>)',
                     lambda m: m.group(1) + ' android:screenOrientation="sensorLandscape"' + m.group(2),
                     raw, count=1)
    manifest.write_text(raw, encoding="utf-8")
html_files = sorted(project.glob("**/src/main/assets/index.html"))
if not html_files:
    raise SystemExit("WebView assets/index.html not found in prepared project")
for html_path in html_files:
    html = html_path.read_text(encoding="utf-8")
    if "id=\"tf-landscape-layer\"" not in html:
        style = '<style id="tf-landscape-layer">\\n' + css + '\\n</style>\\n'
        if re.search(r'</head>', html, re.I):
            html = re.sub(r'</head>', lambda _: style + '</head>', html, count=1, flags=re.I)
        elif re.search(r'</body>', html, re.I):
            html = re.sub(r'</body>', lambda _: style + '</body>', html, count=1, flags=re.I)
        else:
            html += style
        html_path.write_text(html, encoding="utf-8")
        print("Applied landscape UI:", html_path)
print("Applied Android landscape orientation.")
