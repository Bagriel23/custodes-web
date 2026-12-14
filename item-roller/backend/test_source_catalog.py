"""Source discovery and explicit roll filters must respect the picker's contract."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import app as core


class SourceCatalogTest(unittest.TestCase):
    def test_explicit_source_filter_also_applies_to_custom_items_feats_and_styles(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'config.json').write_text(json.dumps({'allowed_sources': ['XDMG'], 'include_custom': True}))
            (root / 'custom.json').write_text(json.dumps({
                'items': [{'name': 'Custom item', 'rarity': 'rare'}],
                'feats': [{'name': 'Custom feat', 'category': 'G'}],
                'fighting_styles': [{'name': 'Custom style'}],
            }))
            with patch.object(core, 'CACHE', root), patch.object(core, 'CONFIG_FILE', root / 'config.json'), \
                    patch.object(core, 'CUSTOM_FILE', root / 'custom.json'):
                self.assertEqual(core.all_items(['XDMG']), [])
                self.assertEqual(core.all_feats(['XDMG']), [])
                self.assertEqual(len(core.all_items(['CUSTOM'])), 1)
                self.assertEqual(len(core.all_feats(['CUSTOM'])), 2)
                self.assertEqual(len(core.all_items()), 1)
                self.assertEqual(len(core.all_feats()), 2)

    def test_available_sources_ignore_saved_selection_and_cross_source_deduplication(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'config.json').write_text(json.dumps({
                'allowed_sources': ['XDMG'], 'include_partnered': True,
                'include_custom': False, 'avoid_duplicate_name_across_editions': True,
                'preferred_sources': ['XDMG'],
            }))
            (root / 'core_items.json').write_text(json.dumps({'item': [
                {'name': 'Shared item', 'source': 'DMG', 'rarity': 'rare'},
                {'name': 'Shared item', 'source': 'XDMG', 'rarity': 'rare'},
            ]}))
            (root / 'partnered.json').write_text(json.dumps({'item': [
                {'name': 'Partner item', 'source': 'Pugilist2024', 'rarity': 'rare'},
            ]}))
            with patch.object(core, 'CACHE', root), patch.object(core, 'CONFIG_FILE', root / 'config.json'):
                self.assertEqual(core.sources(), [{'source': 'XDMG', 'count': 1, 'items': 1, 'feats': 0}])
                self.assertEqual(core.sources(available=True), [
                    {'source': 'DMG', 'count': 1, 'items': 1, 'feats': 0},
                    {'source': 'Pugilist2024', 'count': 1, 'items': 1, 'feats': 0},
                    {'source': 'XDMG', 'count': 1, 'items': 1, 'feats': 0},
                ])


if __name__ == '__main__':
    unittest.main()
