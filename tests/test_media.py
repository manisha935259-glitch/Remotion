import asyncio
import copy
import json
import os
import subprocess
import unittest
from unittest.mock import patch

import director


class MediaTests(unittest.TestCase):
    def setUp(self):
        director.MEDIA_FAILURES.clear()
        director.MEDIA_REASONS.clear()

    def test_failed_media_reports_all_without_speech(self):
        beats = [dict(scene='SHOTS', shots=[dict(id='a', t=0, media={'pixabay': 'stars'})]),
                 dict(scene='SHOTS', shots=[dict(id='b', t=0, media={'pick': 'absent#1'})])]
        with patch.object(director, 'SCRIPT', copy.deepcopy(beats)), \
             patch.object(director, 'media', return_value=None), \
             patch.object(director, 'speak') as speak:
            with self.assertRaises(SystemExit) as e:
                asyncio.run(director.main())
        self.assertIn('beat 1 | shot a | query stars | reason', str(e.exception))
        self.assertIn('beat 2 | shot b | query absent#1 | reason', str(e.exception))
        speak.assert_not_called()

    def test_undersized_input_rejected_before_ffmpeg(self):
        with patch.object(director, 'probe_w', return_value=1279), patch.object(director.subprocess, 'run') as run:
            for kind in ('image', 'video'):
                with self.assertRaisesRegex(ValueError, 'below 1280'):
                    director.finish('input', kind, 'test', 1)
            run.assert_not_called()

    def test_locked_words(self):
        old = json.loads(subprocess.check_output(['git', 'show', 'a6d7d8a8e571dc48fb47ac03c953c0d4e9d3f9da:script.json']))
        with open('script.json', encoding='utf-8') as f:
            new = json.load(f)
        self.assertEqual([(x['tts'], x['cap']) for x in old], [(x['tts'], x['cap']) for x in new])

    def test_no_duplicate_pinned_nasa_ids(self):
        with open('script.json', encoding='utf-8') as f:
            script = json.load(f)
        with open('scout_index.json', encoding='utf-8') as f:
            index = json.load(f)
        ids = []
        for beat in script:
            for shot in beat.get('shots', []) + beat.get('layers', []):
                media = shot.get('media', {})
                pick = media.get('pick')
                nid = index[pick.split('#')[0]]['items'][pick.split('#')[1]] if pick else media.get('nasa_id')
                if nid:
                    ids.append(nid)
        self.assertEqual(len(ids), len(set(ids)))

if __name__ == '__main__':
    unittest.main()

class MixTests(unittest.TestCase):
    def test_mix_without_music_has_no_unconnected_sidechain(self):
        import runpy
        import tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as tmp:
            previous = os.getcwd()
            try:
                os.chdir(tmp)
                Path('public/voice').mkdir(parents=True)
                Path('public/voice/b0.mp3').touch()
                Path('input_props.json').write_text(json.dumps({'beats': [{'start': 0, 'end': 5, 'audio': 'voice/b0.mp3'}]}))
                script = os.path.join(previous, 'scripts/mix_audio.py')
                with patch('subprocess.run') as run:
                    runpy.run_path(script, run_name='__main__')
                cmd = run.call_args.args[0]
                graph = cmd[cmd.index('-filter_complex') + 1]
                self.assertNotIn('[sc]', graph)
                self.assertNotIn('asplit', graph)
                self.assertIn('[vo]loudnorm', graph)
            finally:
                os.chdir(previous)
