import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import store_data
from refresh import day, elapsed


class RefreshTests(unittest.TestCase):
    def test_offset_dates_match_parliamentary_history(self):
        self.assertEqual(str(day('2018-02-06T19:00:00-05:00')), '2018-02-07')
        self.assertEqual(str(day('2019-06-20T20:00:00-04:00')), '2019-06-21')
        self.assertEqual(str(day('2024-02-29T05:16:57.077-05:00')), '2024-02-29')
        self.assertEqual(str(day('2024-02-29')), '2024-02-29')
        self.assertIsNone(day('0001-01-01T00:00:00'))
        self.assertEqual(elapsed(day('2016-01-27T10:42:34-05:00'), day('2018-02-06T19:00:00-05:00')),742)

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
