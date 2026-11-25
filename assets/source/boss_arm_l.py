"""Awakenz titan: left arm (boss left = Blender +X, DCL -X). Origin = shoulder pivot. See boss_arm.py."""
import importlib
import sys

sys.path.insert(0, r"C:\Users\<user>\orca\workspaces\game-over-2026\awakenz-assets\assets\source")
import awk_common as A  # noqa: E402
import boss_arm  # noqa: E402

importlib.reload(A)
importlib.reload(boss_arm)
result = boss_arm.build_arm('awk_boss_arm_l', 'boss_arm_l.glb', mirror=False)
