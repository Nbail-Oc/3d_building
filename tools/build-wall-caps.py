"""Generate the floor overview's wider cutaway edges from the canonical walls."""
import json
from pathlib import Path
import sys

shell = Path(__file__).resolve().parents[2] / 'floor-shell'
sys.path.insert(0, str(shell))
from build_shell import prism
from validate import active_walls, resolve

plan = json.loads((shell / 'plan.json').read_text(encoding='utf-8-sig'))
height = plan['meta']['clear_height']['value']
footprint = active_walls(resolve(plan), height - .001)
cap = prism('overview-wall-caps', footprint.buffer(.022, join_style='mitre'),
            height - .012, height + .018, 'wall_top')
vertices = [round(value, 5) for x, y, z in cap.points for value in (x, z, -y)]
indices = [vertex for a, *rest in cap.faces for b, c in zip(rest, rest[1:]) for vertex in (a, b, c)]
target = Path(__file__).resolve().parents[1] / 'src' / 'wall-caps.json'
target.write_text(json.dumps({'vertices': vertices, 'indices': indices}, separators=(',', ':')) + '\n')
