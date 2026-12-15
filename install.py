#!/usr/bin/env python3
"""Install or update the usage-pace mod in the Herdr app home. Safe to run again after a pull."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'mods/usage-pace'
# Herdr writes these into every mod folder; keep them across updates.
GENERATED = {'gpui-kit.d.ts', 'jsconfig.json'}
SKIPPED = {'__pycache__', '.DS_Store'}


def plan(source, dest):
    """Return (copy, remove): file names to copy into dest and stale names to delete from it."""
    wanted = sorted(p.name for p in source.iterdir() if p.is_file() and p.name not in SKIPPED | GENERATED and p.suffix != '.pyc')
    present = {p.name for p in dest.iterdir()} if dest.is_dir() else set()
    stale = sorted(present - set(wanted) - GENERATED)
    return wanted, stale


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--app-home', type=Path, default=Path(os.environ.get('HERDR_APP_HOME', Path.home() / '.config/herdr-app')))
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    if not (args.app_home / 'mods').is_dir():
        raise SystemExit(f'no Herdr app home at {args.app_home}')
    dest = args.app_home / 'mods/usage-pace'
    if dest.is_symlink():
        raise SystemExit(f'{dest} is a symlink; Herdr hot reload does not follow it. Remove it first')
    copy, remove = plan(SOURCE, dest)
    if args.dry_run:
        print(json.dumps({'dest': str(dest), 'copy': copy, 'remove': remove}))
        return
    dest.mkdir(parents=True, exist_ok=True)
    for name in remove:
        target = dest / name
        shutil.rmtree(target) if target.is_dir() and not target.is_symlink() else target.unlink()
    for name in copy:
        shutil.copy2(SOURCE / name, dest / name)
    if shutil.which('herdr-app'):
        subprocess.run(['herdr-app', 'check', str(dest)], check=True)
    print(json.dumps({'installed': str(dest), 'removed': remove}))


if __name__ == '__main__':
    main()
