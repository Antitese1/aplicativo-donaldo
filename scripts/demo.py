"""Serve an isolated copy with fake students and no connection to the live database."""

import argparse
import re
import shutil
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
CLIENT = re.compile(r"https://cdn\.jsdelivr\.net/npm/@supabase/supabase-js@[^'\"]+")


def build_demo(site):
    for folder in ("demos", "modelos", "treinos/videos"):
        shutil.copytree(ROOT / folder, site / folder, ignore=shutil.ignore_patterns("* 2.*", ".*"))
    shutil.copytree(ROOT / "tests/demo", site / "_demo")
    for folder in (ROOT, ROOT / "treinos", ROOT / "modules", ROOT / "shared"):
        sources = folder.rglob("*") if folder.name in {"modules", "shared"} else folder.iterdir()
        for source in sources:
            if not source.is_file() or " " in source.name or source.name.startswith("."):
                continue
            if source.suffix not in {".html", ".js", ".png", ".json", ".css", ".svg"}:
                continue
            if source.name in {"config.js", "app-config.js", "vercel.json", "package.json", "package-lock.json", "eslint.config.js"}:
                continue
            target = site / source.relative_to(ROOT)
            target.parent.mkdir(exist_ok=True, parents=True)
            if source.suffix in {".js", ".html"}:
                target = target.with_name(target.name.replace(".example.js", ".js"))
                content = CLIENT.sub("/_demo/mock-supabase.js", source.read_text(encoding="utf-8"))
                if "supabase-js@" in content or ".supabase.co" in content:
                    raise ValueError(f"Referência externa ao Supabase em {source.name}")
                target.write_text(content, encoding="utf-8")
            else:
                shutil.copyfile(source, target)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8091)
    args = parser.parse_args()
    with TemporaryDirectory() as temp:
        build_demo(Path(temp))

        def handler(*args, **kwargs):
            return SimpleHTTPRequestHandler(*args, directory=temp, **kwargs)

        with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
            print(f"http://127.0.0.1:{server.server_port}/_demo/", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == "__main__":
    main()
