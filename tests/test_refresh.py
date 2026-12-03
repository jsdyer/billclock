import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import store_data


class RefreshTests(unittest.TestCase):
    def test_same_day_repeat_records_the_new_check_and_publishes_changed_details(self):
        with TemporaryDirectory() as folder, patch.object(store_data, 'ROOT', Path(folder)):
            web = Path(folder) / 'web'
            web.mkdir()
            (web / 'config.json').write_text(json.dumps({'columns': ['id', 'group']}))
            detail = {'days': 2}

            def collect(sources, config, stage):
                store_data.dump(stage / 'details' / 'example.json', detail)
                return [['id', 'Example']], 'published edition'

            store_data.publish(collect)
            index = web / 'data' / 'index.json'
            first = json.loads(index.read_text())
            first['checked_at'] = first['checked_at'][:10] + 'T00:00:00+00:00'
            store_data.dump(index, first)
            store_data.publish(collect)
            repeat = json.loads(index.read_text())
            self.assertGreater(repeat.pop('checked_at'), first.pop('checked_at'))
            self.assertEqual(repeat, first)
            detail['days'] = 3
            store_data.publish(collect)
            self.assertEqual(json.loads((web / 'data/details/example.json').read_text()), detail)
            checked = json.loads(index.read_text())['checked_at']
            with patch.dict('os.environ', {'COOLCODE_SOURCE_CACHE': folder}):
                store_data.publish(collect)
                self.assertEqual(json.loads(index.read_text())['checked_at'], checked)
                detail['days'] = 4
                store_data.publish(collect)
                self.assertIsNone(json.loads(index.read_text())['checked_at'])
