"""Generates simple box-rig .geo.json models + matching placeholder
textures for the Backrooms creatures. Produces non-overlapping box-UV
layouts automatically so we don't hand-compute UV coordinates."""
import json
import os
from PIL import Image, ImageDraw

RP = "packs/RP"


class Atlas:
    """Packs cubes left-to-right in a single row using standard box-uv sizing."""

    def __init__(self):
        self.cursor = 0
        self.max_h = 0
        self.cubes = []  # (name, origin, size, uv, color)

    def add(self, name, origin, size, color):
        w, h, d = size
        uv = [self.cursor, 0]
        self.cursor += int(2 * (w + d)) + 2
        self.max_h = max(self.max_h, int(h + d))
        self.cubes.append((name, origin, size, uv, color))
        return uv

    def canvas_size(self):
        return (self.cursor, self.max_h + 2)


def bone(name, pivot, cube_origin, size, uv, parent=None):
    b = {"name": name, "pivot": pivot, "cubes": [{"origin": cube_origin, "size": size, "uv": uv}]}
    if parent:
        b["parent"] = parent
    return b


def build_humanoid(identifier, tex_id, leg_h, body_h, head_size, arm_w, body_w, body_d, colors):
    """colors: dict with keys head, body, arm, leg (RGB tuples)"""
    atlas = Atlas()
    bones = []

    # leg (right) - pivot at hip, cube hangs below
    leg_w = 4
    hip_y = leg_h
    r_leg_origin = [-leg_w / 2 + 1.0, 0, -2]
    uv = atlas.add("right_leg", r_leg_origin, [leg_w, leg_h, 4], colors["leg"])
    bones.append(bone("right_leg", [1.0, hip_y, 0], r_leg_origin, [leg_w, leg_h, 4], uv))

    l_leg_origin = [-leg_w / 2 - 1.0, 0, -2]
    uv = atlas.add("left_leg", l_leg_origin, [leg_w, leg_h, 4], colors["leg"])
    bones.append(bone("left_leg", [-1.0, hip_y, 0], l_leg_origin, [leg_w, leg_h, 4], uv))

    # body
    body_origin = [-body_w / 2, hip_y, -body_d / 2]
    uv = atlas.add("body", body_origin, [body_w, body_h, body_d], colors["body"])
    bones.append(bone("body", [0, hip_y, 0], body_origin, [body_w, body_h, body_d], uv))

    shoulder_y = hip_y + body_h

    # arms (hang from shoulders, slightly longer than body for a gaunt look)
    arm_h = body_h + 4
    r_arm_origin = [body_w / 2, shoulder_y - arm_h, -arm_w / 2]
    uv = atlas.add("right_arm", r_arm_origin, [arm_w, arm_h, arm_w], colors["arm"])
    bones.append(bone("right_arm", [body_w / 2 + arm_w / 2, shoulder_y, 0], r_arm_origin, [arm_w, arm_h, arm_w], uv))

    l_arm_origin = [-body_w / 2 - arm_w, shoulder_y - arm_h, -arm_w / 2]
    uv = atlas.add("left_arm", l_arm_origin, [arm_w, arm_h, arm_w], colors["arm"])
    bones.append(bone("left_arm", [-(body_w / 2 + arm_w / 2), shoulder_y, 0], l_arm_origin, [arm_w, arm_h, arm_w], uv))

    # head
    hw, hh, hd = head_size
    head_origin = [-hw / 2, shoulder_y, -hd / 2]
    uv = atlas.add("head", head_origin, [hw, hh, hd], colors["head"])
    bones.append(bone("head", [0, shoulder_y, 0], head_origin, [hw, hh, hd], uv))

    total_h = shoulder_y + hh
    tex_w, tex_h = atlas.canvas_size()

    geo = {
        "format_version": "1.16.0",
        "minecraft:geometry": [
            {
                "description": {
                    "identifier": identifier,
                    "texture_width": tex_w,
                    "texture_height": tex_h,
                    "visible_bounds_width": 3,
                    "visible_bounds_height": int(total_h / 16) + 2,
                    "visible_bounds_offset": [0, total_h / 32, 0],
                },
                "bones": bones,
            }
        ],
    }
    return geo, atlas, (tex_w, tex_h), total_h


def build_quadruped(identifier, body_w, body_h, body_d, leg_h, head_size, colors):
    atlas = Atlas()
    bones = []
    leg_w = 3
    body_origin = [-body_w / 2, leg_h, -body_d / 2]
    uv = atlas.add("body", body_origin, [body_w, body_h, body_d], colors["body"])
    bones.append(bone("body", [0, leg_h + body_h, 0], body_origin, [body_w, body_h, body_d], uv))

    hw, hh, hd = head_size
    head_origin = [-hw / 2, leg_h + body_h - hh / 2, -body_d / 2 - hd + 1]
    uv = atlas.add("head", head_origin, [hw, hh, hd], colors["head"])
    bones.append(bone("head", [0, leg_h + body_h, -body_d / 2], head_origin, [hw, hh, hd], uv))

    tail_origin = [-1.5, leg_h + body_h - 4, body_d / 2 - 1]
    uv = atlas.add("tail", tail_origin, [3, 6, 3], colors["body"])
    bones.append(bone("tail", [0, leg_h + body_h - 2, body_d / 2], tail_origin, [3, 6, 3], uv))

    leg_positions = {
        "leg_front_right": (-body_w / 2 + 0.5, -body_d / 2 + 1),
        "leg_front_left": (body_w / 2 - leg_w - 0.5, -body_d / 2 + 1),
        "leg_back_right": (-body_w / 2 + 0.5, body_d / 2 - leg_w - 1),
        "leg_back_left": (body_w / 2 - leg_w - 0.5, body_d / 2 - leg_w - 1),
    }
    for name, (x, z) in leg_positions.items():
        origin = [x, 0, z]
        uv = atlas.add(name, origin, [leg_w, leg_h, leg_w], colors["leg"])
        bones.append(bone(name, [x + leg_w / 2, leg_h, z + leg_w / 2], origin, [leg_w, leg_h, leg_w], uv))

    total_h = leg_h + body_h + hh / 2
    tex_w, tex_h = atlas.canvas_size()

    geo = {
        "format_version": "1.16.0",
        "minecraft:geometry": [
            {
                "description": {
                    "identifier": identifier,
                    "texture_width": tex_w,
                    "texture_height": tex_h,
                    "visible_bounds_width": 3,
                    "visible_bounds_height": int(total_h / 16) + 2,
                    "visible_bounds_offset": [0, total_h / 32, 0],
                },
                "bones": bones,
            }
        ],
    }
    return geo, atlas, (tex_w, tex_h), total_h


def front_face_box(origin, cube_size, uv):
    """Returns (x0,y0,x1,y1) of the box-uv 'north' (front) face region."""
    w, h, d = cube_size
    u, v = uv
    x0, y0 = u + d, v + d
    return x0, y0, x0 + w, y0 + h


def paint_atlas(atlas, size, path, noise=10, face_details=None):
    import random
    random.seed(hash(path) & 0xFFFF)
    img = Image.new("RGBA", size, (0, 0, 0, 0))
    for name, origin, cube_size, uv, color in atlas.cubes:
        w, h, d = cube_size
        u, v = uv
        full_w, full_h = int(2 * (w + d)), int(h + d)
        for yy in range(full_h):
            for xx in range(full_w):
                px = u + xx
                py = v + yy
                if px >= size[0] or py >= size[1]:
                    continue
                jitter = random.randint(-noise, noise)
                c = tuple(max(0, min(255, ch + jitter)) for ch in color)
                img.putpixel((px, py), (*c, 255))
    if face_details:
        draw = ImageDraw.Draw(img)
        for bone_name, fn in face_details.items():
            for name, origin, cube_size, uv, color in atlas.cubes:
                if name == bone_name:
                    fn(draw, front_face_box(origin, cube_size, uv))
    img.save(path)
    print("wrote", path, size)


def write_geo(geo, path):
    with open(path, "w") as f:
        json.dump(geo, f, indent=2)
    print("wrote", path)


os.makedirs(f"{RP}/models/entity", exist_ok=True)
os.makedirs(f"{RP}/textures/entity", exist_ok=True)

# --- Gaunt: tall, thin, pallid faceless stalker ---
geo, atlas, size, h = build_humanoid(
    "geometry.backrooms_gaunt", "gaunt",
    leg_h=16, body_h=14, head_size=(7, 9, 7), arm_w=3, body_w=7, body_d=4,
    colors={"head": (214, 206, 188), "body": (200, 192, 174), "arm": (214, 206, 188), "leg": (200, 192, 174)},
)
write_geo(geo, f"{RP}/models/entity/gaunt.geo.json")


def gaunt_face(d, box):
    x0, y0, x1, y1 = box
    # faceless - just two faint hollow dents, no real eyes
    cx = (x0 + x1) // 2
    d.line([cx - 2, y0 + 2, cx - 2, y0 + 4], fill=(170, 162, 146, 255))
    d.line([cx + 2, y0 + 2, cx + 2, y0 + 4], fill=(170, 162, 146, 255))


paint_atlas(atlas, size, f"{RP}/textures/entity/gaunt.png", noise=6, face_details={"head": gaunt_face})

# --- Rictus: human-shaped, sickly pale with a too-wide reddish grin band on head ---
geo, atlas, size, h = build_humanoid(
    "geometry.backrooms_rictus", "rictus",
    leg_h=12, body_h=12, head_size=(8, 8, 8), arm_w=4, body_w=8, body_d=4,
    colors={"head": (224, 214, 188), "body": (150, 60, 60), "arm": (224, 214, 188), "leg": (40, 36, 30)},
)
write_geo(geo, f"{RP}/models/entity/rictus.geo.json")


def rictus_face(d, box):
    x0, y0, x1, y1 = box
    d.point((x0 + 2, y0 + 2), fill=(20, 18, 16, 255))
    d.point((x1 - 3, y0 + 2), fill=(20, 18, 16, 255))
    d.line([x0 + 1, y1 - 2, x1 - 2, y1 - 2], fill=(60, 10, 10, 255), width=2)


paint_atlas(atlas, size, f"{RP}/textures/entity/rictus.png", noise=8, face_details={"head": rictus_face})

# --- Hub Warden: bulky, dark boss ---
geo, atlas, size, h = build_humanoid(
    "geometry.backrooms_hub_warden", "hub_warden",
    leg_h=20, body_h=22, head_size=(12, 12, 12), arm_w=6, body_w=16, body_d=9,
    colors={"head": (60, 24, 24), "body": (40, 36, 34), "arm": (40, 36, 34), "leg": (30, 28, 26)},
)
write_geo(geo, f"{RP}/models/entity/hub_warden.geo.json")


def warden_face(d, box):
    x0, y0, x1, y1 = box
    d.rectangle([x0 + 2, y0 + 4, x0 + 4, y0 + 6], fill=(255, 40, 30, 255))
    d.rectangle([x1 - 5, y0 + 4, x1 - 3, y0 + 6], fill=(255, 40, 30, 255))


paint_atlas(atlas, size, f"{RP}/textures/entity/hub_warden.png", noise=10, face_details={"head": warden_face})

# --- Howler: blind quadruped hound ---
geo, atlas, size, h = build_quadruped(
    "geometry.backrooms_howler", body_w=8, body_h=7, body_d=14, leg_h=8, head_size=(7, 7, 7),
    colors={"head": (70, 64, 56), "body": (58, 52, 46), "leg": (50, 46, 40)},
)
write_geo(geo, f"{RP}/models/entity/howler.geo.json")


def howler_face(d, box):
    x0, y0, x1, y1 = box
    d.point((x0 + 2, y0 + 2), fill=(230, 230, 220, 255))
    d.point((x1 - 3, y0 + 2), fill=(230, 230, 220, 255))


paint_atlas(atlas, size, f"{RP}/textures/entity/howler.png", noise=8, face_details={"head": howler_face})

print("All models + textures generated.")
