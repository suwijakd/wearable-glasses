"""Finish a lab-batch board with Freerouting (https://github.com/freerouting/freerouting), from KiCad's own data.

  1. Fill the zones and export a Specctra DSN with pcbnew.
  2. Prepare it for routing: the F/B GND pours (and the In4 GND background) are dropped, since KiCad refills them
     around the new tracks; In1 (solid GND) and the In4 supply pours stay as planes, and both inner layers are
     marked as power layers so signals route on F and B and supply/GND pins reach their planes through vias.
  3. Run the Freerouting CLI, import the session (.ses) with pcbnew, refill the zones, save and run DRC.

Not in git (tools/.ext/): freerouting-2.5.0.jar from the GitHub release and a Temurin 25 JRE (the jar needs Java 25),
each checked against its published SHA-256. Analytics are switched off, the GUI is off, and each run has a time limit.
(The native freerouting-cli build crashes on these boards: GraalVM serialization error, then hangs.)

usage: freeroute.py main|power [passes]   (run with KiCad's python; edits <key>/<key>.kicad_pcb in place)
"""
import os
import re
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pcbnew  # noqa: E402
import drc  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..'))
EXT = os.path.join(HERE, '.ext')
JAR = os.path.join(EXT, 'freerouting', 'freerouting-2.5.0.jar')
JAVA = os.path.join(EXT, 'jre', 'jdk-25.0.5+8-jre', 'bin', 'java.exe')
WORK = os.path.join(EXT, 'work')


def prepare(dsn_in, dsn_out):
    s = open(dsn_in, encoding='utf-8').read()
    # pours that KiCad refills: GND on the outer layers and the GND background on In4
    s = re.sub(r'\n\s*\(plane /GND \(polygon (F.Cu|B.Cu|In4.Cu)[^\n]*\)\)', '', s)
    for inner in ('In1.Cu', 'In4.Cu'):
        s = re.sub(r'(\(layer %s\s*\(type )signal\)' % re.escape(inner), r'\1power)', s)
    open(dsn_out, 'w', encoding='utf-8').write(s)


def run(key, passes=200, timeout=2400):
    os.makedirs(WORK, exist_ok=True)
    path = os.path.join(ROOT, key, key + '.kicad_pcb')
    b = pcbnew.LoadBoard(path)
    pcbnew.ZONE_FILLER(b).Fill(b.Zones())
    raw = os.path.join(WORK, key + '.dsn')
    dsn = os.path.join(WORK, key + '-route.dsn')
    ses = os.path.join(WORK, key + '.ses')
    if not pcbnew.ExportSpecctraDSN(b, raw):
        raise SystemExit('DSN export failed')
    prepare(raw, dsn)
    if os.path.exists(ses):
        os.remove(ses)
    t0 = time.time()
    log = open(os.path.join(WORK, key + '-freerouting.log'), 'w', encoding='utf-8')
    env = dict(os.environ, FREEROUTING__USAGE_AND_DIAGNOSTIC_DATA__DISABLE_ANALYTICS='true')
    cmd = [JAVA, '-Xmx8g', '-jar', JAR, '-de', dsn, '-do', ses, '--router.autorouter.max_passes=%d' % passes,
           '--usage_and_diagnostic_data.disable_analytics=true', '--gui.enabled=false']
    try:
        subprocess.run(cmd, stdout=log, stderr=subprocess.STDOUT, env=env, timeout=timeout)
    except subprocess.TimeoutExpired:
        print('%s: Freerouting stopped after %d s' % (key, timeout))
    log.close()
    print('%s: Freerouting %.0f s' % (key, time.time() - t0))
    if not os.path.exists(ses):
        raise SystemExit('no session written; see ' + log.name)
    if not pcbnew.ImportSpecctraSES(b, ses):
        raise SystemExit('SES import failed')
    pcbnew.ZONE_FILLER(b).Fill(b.Zones())
    b.Save(path)
    return drc.drc(key)


if __name__ == '__main__':
    key = sys.argv[1]
    run(key, int(sys.argv[2]) if len(sys.argv) > 2 else 200)
