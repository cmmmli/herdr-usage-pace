import copy
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('pace_install', Path(__file__).resolve().parents[1] / 'install.py')
installer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(installer)


class InstallTests(unittest.TestCase):
    def test_clone_only_changes_usage_panel(self):
        base = {'cloned_from': {'name': 'main'}, 'children': [
            {'id': 'deck', 'content': {'mod': 'agent-deck'}},
            {'id': 'plan-usage-panel', 'content': {'mod': 'plan-usage'}, 'size': {'px': 310}},
        ]}
        original = copy.deepcopy(base)
        result = installer.prepare_layout(base)
        self.assertEqual(base, original)
        self.assertEqual(result['children'][0], base['children'][0])
        self.assertEqual(result['children'][1]['content'], {'mod': 'usage-pace'})

    def test_missing_or_duplicate_panel_aborts(self):
        for children in [[], [{'id': 'plan-usage-panel', 'content': {'mod': 'plan-usage'}} for _ in range(2)]]:
            with self.assertRaises(RuntimeError):
                installer.prepare_layout({'children': children})
