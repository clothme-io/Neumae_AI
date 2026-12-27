#!/usr/bin/env python3
"""Download a public verified Foundation model: python3 download-model-artifact.py BASE_URL VERSION_UUID OUTPUT."""
import hashlib
import json
import os
import pathlib
import sys
import urllib.request
import urllib.parse
import uuid

CHUNK = 4 * 1024 * 1024

def main():
    if len(sys.argv) != 4:
        raise ValueError(__doc__)
    base, version, output = sys.argv[1:]
    parsed = urllib.parse.urlsplit(base)
    if (parsed.scheme != "https" and not (parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1"))) or parsed.username or parsed.password or parsed.query or parsed.fragment or parsed.path not in ("", "/"):
        raise ValueError("Use the Foundation HTTPS origin.")
    version = str(uuid.UUID(version))
    base = base.rstrip("/") + "/api/account/models"
    with urllib.request.urlopen(base + "/registry", timeout=30) as response:
        releases = json.load(response)
    item = next((r for r in releases if r["id"] == version and r.get("artifact_available")), None)
    if not item:
        raise ValueError("This version is not publicly downloadable.")
    total = int(item["artifact_bytes"])
    if not 0 < total <= 32 * 1024**3:
        raise ValueError("Invalid artifact size.")
    output = pathlib.Path(output)
    part = output.with_name(output.name + "." + version + ".partial")
    if output.exists():
        raise ValueError("Output file already exists.")
    if part.is_symlink():
        raise ValueError("Refusing to write through a symbolic link.")
    with part.open("a+b") as file:
        size = file.tell()
        if size > total:
            raise ValueError("Partial file is larger than the artifact.")
        if size != total:
            size -= size % CHUNK
            file.truncate(size)
        for index in range(size // CHUNK if size != total else (total + CHUNK - 1) // CHUNK, (total + CHUNK - 1) // CHUNK):
            with urllib.request.urlopen(f"{base}/versions/{version}/artifact/chunks/{index}", timeout=30) as response:
                data = response.read(CHUNK + 1)
                if len(data) != min(CHUNK, total - index * CHUNK) or hashlib.sha256(data).hexdigest() != response.headers.get("x-artifact-sha256"):
                    raise ValueError("Chunk integrity check failed.")
                file.write(data)
                file.flush()
                os.fsync(file.fileno())
                print(f"{file.tell()} / {total} bytes", flush=True)
        file.seek(0)
        digest = hashlib.file_digest(file, "sha256").hexdigest()
        if digest != item["artifact_sha256"]:
            raise ValueError("Full-file checksum failed; delete the partial file before trying again.")
    # No overwrite even if another process created the destination mid-download.
    os.link(part, output)
    part.unlink()
    print(f"Verified SHA-256: {digest}")

if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
