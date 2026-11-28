"""Regenerate src/scene/rig.ts from assets/models/boss_rig.json. Run from the repo root: python assets/source/gen_rig_ts.py"""
import json

r = json.load(open('assets/models/boss_rig.json'))
out = [
    "// Generated from assets/models/boss_rig.json by assets/source/gen_rig_ts.py. Boss-local DCL axes, boss faces +Z.",
    "// Regenerate when the rig changes; do not hand-edit numbers.",
    "export type RigPose = { pos: [number, number, number]; quat: [number, number, number, number] }",
    "export const RIG_PARTS: Record<string, { file: string; seated: RigPose; kneel: RigPose }> = {",
]
f = lambda q: "{ pos: [%s], quat: [%s] }" % (", ".join(str(x) for x in q['pos']), ", ".join(str(x) for x in q['quat']))
for k, p in r['parts'].items():
    out.append(f"  {k}: {{ file: '{p['file']}', seated: {f(p['seated'])}, kneel: {f(p['kneel'])} }},")
out.append("}")
s = r['sweep']
out.append(f"export const RIG_SWEEP = {{ parts: {json.dumps(s['parts'])}, pivot: {s['pivot']} as [number, number, number], axis: {s['axis']} as [number, number, number], fromDeg: {s['fromDeg']}, toDeg: {s['toDeg']} }}")
a = r['anchors']
c, h = a['chestCore'], a['headCore']
out.append(f"export const RIG_CORES = {{ chest: {{ part: '{c['part']}', local: {c['local']} as [number, number, number], radius: {c['radius']} }}, head: {{ part: '{h['part']}', local: {h['local']} as [number, number, number], radius: {h['radius']} }} }}")
open('src/scene/rig.ts', 'w', newline='\n').write("\n".join(out) + "\n")
