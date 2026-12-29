"""Build or verify the offline review and Studio download linked from the README."""
import argparse
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
folder = root / "demo"
zip_path = folder / "TraceDocs-Next-portable.zip"
manifest = folder / "SHA256SUMS"
files = [root / "dist/TraceDocs.html", root / "dist/TraceDocs-Next.html", folder / "README.txt"]

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--check", action="store_true")
args = parser.parse_args()
if not args.check:
    with ZipFile(zip_path, "w") as archive:
        for path in files:
            meta = ZipInfo(path.name, date_time=(2026, 12, 29, 0, 0, 0))
            meta.create_system = 3
            meta.external_attr = 0o100644 << 16
            archive.writestr(meta, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)

with ZipFile(zip_path) as archive:
    if archive.namelist() != [p.name for p in files] or archive.testzip() is not None:
        raise SystemExit("Unexpected ZIP contents")
    for path in files:
        if archive.read(path.name) != path.read_bytes():
            raise SystemExit(f"Outdated demo file: {path.name}. Rebuild after npm run portable.")

summary = "".join(f"{sha256(p.read_bytes()).hexdigest()}  {p.name}\n" for p in [zip_path, *files])
if args.check:
    if manifest.read_bytes() != summary.encode():
        raise SystemExit("Demo checksums differ")
else:
    manifest.write_bytes(summary.encode())
print(summary, end="")
