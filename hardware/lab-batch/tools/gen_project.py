"""Write .kicad_pro (net classes, design rules, DRC severities) and library tables for each board."""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))


def nc(name, track, clr, via=0.4, drill=0.2, prio=0):
    return {'bus_width': 12, 'clearance': clr, 'diff_pair_gap': 0.15, 'diff_pair_via_gap': 0.25, 'diff_pair_width': 0.15,
            'line_style': 0, 'microvia_diameter': 0.3, 'microvia_drill': 0.1, 'name': name, 'pcb_color': 'rgba(0, 0, 0, 0.000)',
            'priority': prio, 'schematic_color': 'rgba(0, 0, 0, 0.000)', 'track_width': track, 'tuning_profile': '',
            'via_diameter': via, 'via_drill': drill, 'wire_width': 6}


# Rules sized for a standard 4-layer 0.8 mm quick-turn process (e.g. JLCPCB/PCBWay 4L standard):
# 0.09 mm track/space minimum, 0.2 mm drilled vias with 0.4 mm pads.
RULES = {'allow_blind_buried_vias': False, 'allow_microvias': False, 'max_error': 0.005, 'min_clearance': 0.09,
         'min_connection': 0.0, 'min_copper_edge_clearance': 0.2, 'min_groove_width': 0.0, 'min_hole_clearance': 0.2,
         'min_hole_to_hole': 0.25, 'min_microvia_diameter': 0.2, 'min_microvia_drill': 0.1, 'min_resolved_spokes': 1,
         'min_silk_clearance': 0.0, 'min_text_height': 0.4, 'min_text_thickness': 0.07, 'min_through_hole_diameter': 0.2,
         'min_track_width': 0.09, 'min_via_annular_width': 0.075, 'min_via_diameter': 0.35, 'solder_mask_to_copper_clearance': 0.0,
         'use_height_for_length_calcs': True}

SEVERITIES = {'courtyards_overlap': 'warning', 'silk_overlap': 'ignore', 'silk_over_copper': 'ignore', 'silk_edge_clearance': 'ignore',
              'text_height': 'ignore', 'text_thickness': 'ignore', 'lib_footprint_issues': 'ignore', 'lib_footprint_mismatch': 'ignore',
              'missing_courtyard': 'ignore', 'unconnected_items': 'error', 'nonmirrored_text_on_back_layer': 'ignore',
              'footprint_symbol_mismatch': 'warning', 'starved_thermal': 'warning', 'isolated_copper': 'warning'}

CLASSES = {
    'main': [nc('Default', 0.12, 0.1, prio=2147483647), nc('RF', 0.2, 0.15, prio=0), nc('EEG', 0.15, 0.15, prio=1),
             nc('Power', 0.25, 0.1, prio=2)],
    'power': [nc('Default', 0.12, 0.1, prio=2147483647), nc('EEG', 0.15, 0.15, prio=1), nc('Power', 0.3, 0.12, prio=2)],
    'jumper': [nc('Default', 0.15, 0.1, prio=2147483647)],
}
PATTERNS = {
    'main': [('RF', 'ANT_PIN'), ('RF', 'RF_*'), ('EEG', 'E_*'), ('EEG', 'AIN_*'), ('EEG', 'EEG_*'), ('EEG', 'RLD_*'),
             ('Power', 'VBAT'), ('Power', 'VDD_*'), ('Power', 'AVDD*'), ('Power', 'DCC*'), ('Power', 'DEC4')],
    'power': [('EEG', 'E_*'), ('EEG', 'EEG_*'), ('EEG', 'CH3_*'), ('Power', 'VBAT'), ('Power', 'VSYS'), ('Power', 'VBUS'),
              ('Power', 'CHG_IN'), ('Power', 'VDD_*'), ('Power', 'PM_SW*'), ('Power', 'PM_VOUT2')],
    'jumper': [],
}


def write(key):
    d = os.path.join(ROOT, key)
    pro = {
        'board': {'design_settings': {'defaults': {'board_outline_line_width': 0.05, 'copper_line_width': 0.2, 'courtyard_line_width': 0.05,
                                                     'fab_line_width': 0.1, 'other_line_width': 0.1, 'silk_line_width': 0.1,
                                                     'silk_text_size_h': 0.6, 'silk_text_size_v': 0.6, 'silk_text_thickness': 0.1},
                                        'rules': RULES, 'rule_severities': SEVERITIES,
                                        'track_widths': [0.0, 0.09, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4],
                                        'via_dimensions': [{'diameter': 0.0, 'drill': 0.0}, {'diameter': 0.4, 'drill': 0.2}, {'diameter': 0.5, 'drill': 0.25}],
                                        'meta': {'version': 2}}},
        'boards': [], 'libraries': {'pinned_footprint_libs': [], 'pinned_symbol_libs': []},
        'meta': {'filename': key + '.kicad_pro', 'version': 3},
        'net_settings': {'classes': CLASSES[key], 'meta': {'version': 5},
                         'netclass_patterns': [{'netclass': c, 'pattern': '/' + p} for c, p in PATTERNS[key]]},
        'pcbnew': {'last_paths': {}, 'page_layout_descr_file': ''},
        'sheets': [], 'text_variables': {},
    }
    open(os.path.join(d, key + '.kicad_pro'), 'w', encoding='utf-8').write(json.dumps(pro, indent=2))
    open(os.path.join(d, 'sym-lib-table'), 'w', encoding='utf-8').write(
        '(sym_lib_table\n  (version 7)\n  (lib (name "eeg_lab")(type "KiCad")(uri "${KIPRJMOD}/../lib/eeg_lab.kicad_sym")(options "")(descr "Lab batch custom symbols"))\n)\n')
    open(os.path.join(d, 'fp-lib-table'), 'w', encoding='utf-8').write(
        '(fp_lib_table\n  (version 7)\n  (lib (name "eeg_lab")(type "KiCad")(uri "${KIPRJMOD}/../lib/eeg_lab.pretty")(options "")(descr "Lab batch custom footprints"))\n)\n')
    print('project files for', key)


if __name__ == '__main__':
    for k in (sys.argv[1:] or ('main', 'power')):
        write(k)
