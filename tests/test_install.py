import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('pace_install', Path(__file__).resolve().parents[1] / 'install.py')
installer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(installer)


class InstallTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.source = Path(tmp.name) / 'source'
        self.dest = Path(tmp.name) / 'dest'
        self.source.mkdir()
        for name in ['main.js', 'mod.json', 'collector.py', 'x.pyc', '.DS_Store']:
            (self.source / name).write_text('')
        (self.source / '__pycache__').mkdir()

    def test_fresh_install_copies_mod_files_only(self):
        copy, remove = installer.plan(self.source, self.dest)
        self.assertEqual(copy, ['collector.py', 'main.js', 'mod.json'])
        self.assertEqual(remove, [])

    def test_update_removes_stale_files_but_keeps_generated_ones(self):
        self.dest.mkdir()
        for name in ['main.js', 'old.js', 'gpui-kit.d.ts', 'jsconfig.json']:
            (self.dest / name).write_text('')
        _, remove = installer.plan(self.source, self.dest)
        self.assertEqual(remove, ['old.js'])

    def test_generated_files_in_the_source_are_not_copied(self):
        (self.source / 'gpui-kit.d.ts').write_text('')
        copy, _ = installer.plan(self.source, self.dest)
        self.assertNotIn('gpui-kit.d.ts', copy)
