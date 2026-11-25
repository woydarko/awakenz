"""Awakenz titan: right arm (boss right = Blender -X, DCL +X), the left build mirrored. See boss_arm.py."""
import importlib
import sys

import os  # noqa: E402
sys.path.insert(0, os.path.join(os.environ.get("AWK_REPO", os.getcwd()), "assets", "source"))  # AWK_REPO = repo root
import awk_common as A  # noqa: E402
import boss_arm  # noqa: E402

importlib.reload(A)
importlib.reload(boss_arm)
result = boss_arm.build_arm('awk_boss_arm_r', 'boss_arm_r.glb', mirror=True)
