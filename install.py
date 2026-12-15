#!/usr/bin/env python3
"""Install a separate personal mod and layout; never overwrite an existing one."""
import argparse
import copy
import json
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent


def prepare_layout(base):
    layout = copy.deepcopy(base)
    changed = []
    def walk(node):
        if node.get('id') == 'plan-usage-panel' and node.get('content', {}).get('mod') == 'plan-usage':
            node['id'] = 'usage-pace-panel'
            node['content'] = {'mod': 'usage-pace'}
            node['size'] = {'px': 560}
            node['max'] = 700
            changed.append(node)
        for child in node.get('children', []):
            walk(child)
    walk(layout)
    if len(changed) != 1:
        raise RuntimeError('Expected exactly one plan-usage-panel; no files changed')
    layout.pop('cloned_from', None)
    return layout


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--app-home', type=Path, default=Path.home() / '.config/herdr-app')
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    home = args.app_home
    mod = home / 'mods/usage-pace'
    layout = home / 'layouts/my-main-pace.json'
    if mod.exists() or mod.is_symlink() or layout.exists() or layout.is_symlink():
        raise SystemExit('usage-pace or my-main-pace already exists; refusing to overwrite')
    candidate = prepare_layout(json.loads((home / 'layouts/my-main-usage.json').read_text()))
    if args.dry_run:
        print(json.dumps({'mod': str(mod), 'layout': str(layout), 'panelHeight': 560}))
        return
    # No app switch: validation and activation are separate, explicit steps.
    shutil.copytree(ROOT / 'mods/usage-pace', mod, ignore=shutil.ignore_patterns('__pycache__', '*.pyc'))
    try:
        with layout.open('x') as f:
            json.dump(candidate, f, ensure_ascii=False, indent=2)
            f.write('\n')
    except Exception:
        shutil.rmtree(mod)
        raise
    print(json.dumps({'mod': str(mod), 'layout': str(layout)}))


if __name__ == '__main__':
    main()
