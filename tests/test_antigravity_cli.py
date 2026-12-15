import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "mods" / "usage-pace"))
import collector


class AntigravityCliTests(unittest.TestCase):
    def fetch(self, groups, status='SUCCESS'):
        body = {'status': status, 'command': {'name': 'usage', 'data': {'groups': groups}}}
        with tempfile.TemporaryDirectory() as folder:
            executable = Path(folder) / 'agy'
            executable.write_text('#!' + sys.executable + '\nimport json, sys\n'
                                  'assert sys.argv[1:] == ["usage", "--output-format", "stream-json"]\n'
                                  'print(' + repr(json.dumps({'event': 'result', 'result': body})) + ')\n')
            executable.chmod(0o700)
            with patch.object(collector, 'binary', return_value=str(executable)), \
                    patch('google_api.fetch_antigravity', side_effect=RuntimeError('legacy app credentials absent')):
                return collector.fetch('Antigravity', Path(folder))

    def test_cli_only_login_preserves_groups_and_reset_times(self):
        try:
            result = self.fetch([
                {'name': 'Gemini Models', 'buckets': [
                    {'window': '5h', 'remaining_fraction': .96, 'reset_time': '2026-12-14T08:50:45Z'},
                    {'window': 'weekly', 'remaining_fraction': 0}]},
                {'name': 'Claude and GPT models', 'buckets': [
                    {'window': 'weekly', 'remaining_fraction': 1}]},
            ])
        except RuntimeError as exc:
            self.fail('A working CLI-only login must not require IDE credentials: ' + str(exc))
        rows = result['windows']
        self.assertEqual([r['label'] for r in rows], ['Gemini · 5h', 'Gemini · 7d', 'Claude/GPT · 7d'])
        self.assertAlmostEqual(rows[0]['used'], 4)
        self.assertEqual(rows[1]['used'], 100)
        self.assertEqual(rows[2]['used'], 0)
        self.assertEqual(rows[0]['resets_at'], collector.timestamp('2026-12-14T08:50:45Z'))
        self.assertIsNone(rows[2]['resets_at'])
        self.assertIsNone(result['error'])

    def test_unknown_and_disabled_quotas_are_not_reported_as_full(self):
        groups = [{'name': 'Gemini Models', 'buckets': [
            {'window': '5h', 'remaining_fraction': .8},
            {'window': 'weekly'},
            {'window': 'disabled', 'remaining_fraction': 1, 'disabled': True},
        ]}]
        try:
            rows = self.fetch(groups)['windows']
        except RuntimeError as exc:
            self.fail(str(exc))
        self.assertEqual(len(rows), 1)
        self.assertAlmostEqual(rows[0]['used'], 20)

    def test_failed_command_is_unavailable(self):
        with self.assertRaisesRegex(RuntimeError, 'Antigravity CLI usage unavailable'):
            self.fetch([], status='ERROR')

    def test_empty_quota_is_unavailable(self):
        with self.assertRaisesRegex(RuntimeError, 'no measured quota'):
            self.fetch([])

    def test_missing_cli_keeps_existing_app_support(self):
        data = {'name': 'Antigravity', 'windows': [{'label': '5h', 'used': 20, 'resets_at': None}]}
        with patch.object(collector, 'binary', side_effect=RuntimeError('agy is not installed')), \
                patch('google_api.fetch_antigravity', return_value=data) as fallback:
            self.assertEqual(collector.fetch('Antigravity', Path('.'))['windows'], data['windows'])
            fallback.assert_called_once_with()

    def test_timeout_closes_only_the_started_helper(self):
        with patch.object(collector, 'binary', return_value='/fake/agy'), \
                patch.object(collector, 'JsonProcess') as process, \
                patch('google_api.fetch_antigravity', side_effect=RuntimeError('legacy app credentials absent')):
            process.return_value.receive.side_effect = RuntimeError('Usage request timed out')
            with self.assertRaisesRegex(RuntimeError, 'timed out'):
                collector.fetch('Antigravity', Path('.'))
            process.return_value.close.assert_called_once_with()


if __name__ == '__main__':
    unittest.main()
