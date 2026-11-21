"""Regenerate the lab-batch KiCad projects from design.py and place.py, then run ERC/DRC.

Run with KiCad's bundled Python (it provides pcbnew):
    "%LOCALAPPDATA%/Programs/KiCad/10.0/bin/python.exe" tools/build.py [main|power]

Warning: this overwrites main/ and power/ schematics and boards. Once you start editing in KiCad,
treat the KiCad files as the source and stop regenerating.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gen_lib  # noqa: E402
import gen_sch  # noqa: E402
import gen_pcb  # noqa: E402
import gen_project  # noqa: E402
import check_netlist  # noqa: E402
import drc  # noqa: E402
import prune  # noqa: E402
import gen_jumper  # noqa: E402

if __name__ == '__main__':
    keys = sys.argv[1:] or ['main', 'power', 'jumper']
    os.makedirs(gen_lib.LIB, exist_ok=True)
    gen_lib.write_symbols()
    gen_lib.write_footprints()
    for k in keys:
        gen_sch.write_board(k)
        check_netlist.netlist(k)  # exports <board>.net; the PCB copies its no-connect net names
        if k == 'jumper':
            gen_jumper.build()
            gen_project.write(k)
        else:
            bld = gen_pcb.Builder(k)
            bld.build()
            gen_project.write(k)  # after the board: saving a board rewrites the project file
            prune.prune(k, keep=getattr(bld, 'stubs', ()))
            gen_project.write(k)
        check_netlist.check(k)
        drc.erc(k)
        drc.drc(k)
