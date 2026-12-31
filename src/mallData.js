// Full multi-zone mall layout, guaranteed navigable doorways, 50 hidden keys, scarce supplies, furniture
export const WORLD_BOUNDS = { minX: -38, maxX: 40, minZ: -50, maxZ: 12 };
export const WALL_HEIGHT = 4.6;
export const WALL_THICK = 0.5;

export const ZONES = [
  { id: 'atrium', name: 'ATRIUM', x1: -12, z1: -10, x2: 12, z2: 10, type: 'tile', ceil: 5.8 },
  { id: 'north_corr', name: 'NORTH CORRIDOR', x1: -6, z1: -20, x2: 6, z2: -10, type: 'tile', ceil: 4.6 },
  { id: 'west_corr', name: 'WEST CORRIDOR', x1: -36, z1: -4, x2: -12, z2: 4, type: 'tile', ceil: 4.6 },
  { id: 'east_corr', name: 'EAST CORRIDOR', x1: 12, z1: -4, x2: 38, z2: 4, type: 'tile', ceil: 4.6 },
  { id: 'electronics', name: 'ELECTRONICS SHOP', x1: -36, z1: -18, x2: -14, z2: -4, type: 'tile', ceil: 4.4 },
  { id: 'fashion', name: 'FASHION SHOP', x1: -36, z1: 4, x2: -14, z2: 18, type: 'tile', ceil: 4.4 },
  { id: 'pharmacy', name: 'PHARMACY', x1: 14, z1: -18, x2: 36, z2: -4, type: 'bath', ceil: 4.4 },
  { id: 'toilets', name: 'TOILETS', x1: 14, z1: 4, x2: 26, z2: 16, type: 'bath', ceil: 3.9 },
  { id: 'security', name: 'SECURITY OFFICE', x1: 26, z1: 4, x2: 38, z2: 16, type: 'tile', ceil: 4.0 },
  { id: 'food_court', name: 'FOOD COURT', x1: -16, z1: -38, x2: 16, z2: -20, type: 'tile', ceil: 5.4 },
  { id: 'kitchen', name: 'KITCHEN BACKROOM', x1: -16, z1: -48, x2: -2, z2: -38, type: 'bath', ceil: 4.0 },
  { id: 'storage_a', name: 'STORAGE ROOM A', x1: 2, z1: -48, x2: 16, z2: -38, type: 'tile', ceil: 4.2 },
  { id: 'storage_b', name: 'STORAGE ROOM B', x1: -32, z1: -34, x2: -16, z2: -20, type: 'tile', ceil: 4.2 },
  { id: 'stairs', name: 'STAIRWELL', x1: 16, z1: -34, x2: 30, z2: -20, type: 'tile', ceil: 5.6 },
];

// Helper to build wall segments with optional doorway openings:
// horizontal segment at z from x1..x2, or vertical at x from z1..z2
function hWall(z, x1, x2, openings = [], zone = 'mall') {
  const segs = [];
  let cursor = x1;
  const sorted = [...openings].sort((a, b) => a[0] - b[0]);
  for (const [ox1, ox2] of sorted) {
    if (ox1 > cursor) segs.push({ x1: cursor, z1: z - WALL_THICK / 2, x2: ox1, z2: z + WALL_THICK / 2, zone });
    cursor = Math.max(cursor, ox2);
  }
  if (cursor < x2) segs.push({ x1: cursor, z1: z - WALL_THICK / 2, x2: x2, z2: z + WALL_THICK / 2, zone });
  return segs;
}

function vWall(x, z1, z2, openings = [], zone = 'mall') {
  const segs = [];
  let cursor = z1;
  const sorted = [...openings].sort((a, b) => a[0] - b[0]);
  for (const [oz1, oz2] of sorted) {
    if (oz1 > cursor) segs.push({ x1: x - WALL_THICK / 2, z1: cursor, x2: x + WALL_THICK / 2, z2: oz1, zone });
    cursor = Math.max(cursor, oz2);
  }
  if (cursor < z2) segs.push({ x1: x - WALL_THICK / 2, z1: cursor, x2: x + WALL_THICK / 2, z2: z2, zone });
  return segs;
}

export const WALLS = [
  // Atrium outer walls (doorways N, W, E; Main Gate S)
  ...hWall(10, -12, 12, [], 'atrium'), // South wall behind Main Gate
  ...hWall(-10, -12, 12, [[-3.2, 3.2]], 'atrium'), // To North Corridor
  ...vWall(-12, -10, 10, [[-2.8, 2.8]], 'atrium'), // To West Corridor
  ...vWall(12, -10, 10, [[-2.8, 2.8]], 'atrium'), // To East Corridor

  // North Corridor
  ...vWall(-6, -20, -10, [], 'north_corr'),
  ...vWall(6, -20, -10, [], 'north_corr'),

  // West Corridor
  ...hWall(-4, -36, -12, [[-26, -22]], 'west_corr'), // Door to Electronics
  ...hWall(4, -36, -12, [[-26, -22]], 'west_corr'), // Door to Fashion
  ...vWall(-36, -4, 4, [], 'west_corr'),

  // East Corridor
  ...hWall(-4, 12, 38, [[23, 27]], 'east_corr'), // Door to Pharmacy
  ...hWall(4, 12, 38, [[18, 21.5], [30, 33.5]], 'east_corr'), // Doors to Toilets & Security
  ...vWall(38, -4, 4, [], 'east_corr'),

  // Electronics Shop
  ...hWall(-18, -36, -14, [], 'electronics'),
  ...vWall(-36, -18, -4, [], 'electronics'),
  ...vWall(-14, -18, -4, [], 'electronics'),

  // Fashion Shop
  ...hWall(18, -36, -14, [], 'fashion'),
  ...vWall(-36, 4, 18, [], 'fashion'),
  ...vWall(-14, 4, 18, [], 'fashion'),

  // Pharmacy
  ...hWall(-18, 14, 36, [], 'pharmacy'),
  ...vWall(14, -18, -4, [], 'pharmacy'),
  ...vWall(36, -18, -4, [], 'pharmacy'),

  // Toilets
  ...hWall(16, 14, 26, [], 'toilets'),
  ...vWall(14, 4, 16, [], 'toilets'),
  ...vWall(26, 4, 16, [], 'toilets'),
  // Toilet stalls inside
  ...vWall(18.5, 11.5, 16, [], 'toilets'),
  ...vWall(22, 11.5, 16, [], 'toilets'),

  // Security Office
  ...hWall(16, 26, 38, [], 'security'),
  ...vWall(38, 4, 16, [], 'security'),

  // Food Court
  ...hWall(-20, -16, 16, [[-3.2, 3.2]], 'food_court'),
  ...hWall(-38, -16, 16, [[-11, -7], [7, 11]], 'food_court'), // To Kitchen & Storage A
  ...vWall(-16, -38, -20, [[-29, -25]], 'food_court'), // To Storage B
  ...vWall(16, -38, -20, [[-29, -25]], 'food_court'), // To Stairwell

  // Kitchen Backroom
  ...hWall(-48, -16, -2, [], 'kitchen'),
  ...vWall(-16, -48, -38, [], 'kitchen'),
  ...vWall(-2, -48, -38, [], 'kitchen'),

  // Storage Room A
  ...hWall(-48, 2, 16, [], 'storage_a'),
  ...vWall(2, -48, -38, [], 'storage_a'),
  ...vWall(16, -48, -38, [], 'storage_a'),

  // Storage Room B
  ...hWall(-34, -32, -16, [], 'storage_b'),
  ...hWall(-20, -32, -16, [], 'storage_b'),
  ...vWall(-32, -34, -20, [], 'storage_b'),

  // Stairwell
  ...hWall(-34, 16, 30, [], 'stairs'),
  ...hWall(-20, 16, 30, [], 'stairs'),
  ...vWall(30, -34, -20, [], 'stairs'),
];

// Decorative broken shutters along shop fronts / corridors
export const SHUTTERS = [
  { x: -18, y: 2.0, z: -4.3, w: 4.5, h: 3.1, rotY: 0 },
  { x: -30.5, y: 2.5, z: -4.3, w: 5.0, h: 2.2, rotY: 0 },
  { x: -18, y: 2.2, z: 4.3, w: 4.5, h: 2.7, rotY: 0 },
  { x: 18, y: 2.4, z: -4.3, w: 4.5, h: 2.4, rotY: 0 },
  { x: 31, y: 1.9, z: -4.3, w: 4.5, h: 3.2, rotY: 0 },
];

export const MAIN_GATE = { x: 0, z: 9.55, width: 6.4, height: 3.8 };

// Limited charging sockets (only work while power is ON)
export const CHARGERS = [
  { id: 'c_atrium', label: 'Atrium Pillar Socket', x: -11.4, z: 5.5, rotY: Math.PI / 2, zone: 'atrium' },
  { id: 'c_security', label: 'Security Desk Socket', x: 37.3, z: 10, rotY: -Math.PI / 2, zone: 'security' },
  { id: 'c_food', label: 'Food Court Socket', x: 15.3, z: -34.5, rotY: -Math.PI / 2, zone: 'food_court' },
  { id: 'c_elec', label: 'Electronics Socket', x: -35.3, z: -11, rotY: Math.PI / 2, zone: 'electronics' },
];

// GLB Furniture placements across every zone
export const FURNITURE = [
  // Atrium
  { m: 'column', h: 5.6, x: -7, z: -4, zId: 'atrium' },
  { m: 'column', h: 5.6, x: 7, z: -4, zId: 'atrium' },
  { m: 'column', h: 5.6, x: -7, z: 4.5, zId: 'atrium' },
  { m: 'column', h: 5.6, x: 7, z: 4.5, zId: 'atrium' },
  { m: 'bench', h: 0.65, x: -4.5, z: 1, rotY: 0.1, zId: 'atrium' },
  { m: 'bench', h: 0.65, x: 4.5, z: -1.5, rotY: Math.PI - 0.15, zId: 'atrium' },
  { m: 'plant_dead', h: 1.5, x: -9.5, z: -7.5, zId: 'atrium' },
  { m: 'plant_dead', h: 1.4, x: 9.5, z: -7.5, zId: 'atrium' },
  { m: 'trashcan_large', h: 1.0, x: 9.5, z: 5.5, zId: 'atrium' },
  { m: 'box_closed', h: 0.65, x: -9.5, z: 8, rotY: 0.4, zId: 'atrium' },
  { m: 'box_open', h: 0.6, x: -8.6, z: 8.3, rotY: 1.1, zId: 'atrium' },

  // North Corridor
  { m: 'bench', h: 0.65, x: -4.8, z: -15, rotY: Math.PI / 2, zId: 'north_corr' },
  { m: 'trashcan', h: 0.85, x: 4.8, z: -12, zId: 'north_corr' },

  // West Corridor
  { m: 'bench', h: 0.65, x: -20, z: -2.8, rotY: 0, zId: 'west_corr' },
  { m: 'plant', h: 1.2, x: -34.2, z: -2.5, zId: 'west_corr' },
  { m: 'trashcan_large', h: 1.0, x: -34.2, z: 2.5, zId: 'west_corr' },

  // East Corridor
  { m: 'bench', h: 0.65, x: 20, z: -2.8, rotY: 0, zId: 'east_corr' },
  { m: 'trashcan_large', h: 1.0, x: 36, z: -2.2, zId: 'east_corr' },

  // Electronics Shop
  { m: 'counter', h: 1.0, x: -25, z: -14.5, rotY: 0, zId: 'electronics' },
  { m: 'shelf_metal', h: 2.0, x: -32, z: -10, rotY: Math.PI / 2, zId: 'electronics' },
  { m: 'shelf_metal', h: 2.0, x: -32, z: -15, rotY: Math.PI / 2, zId: 'electronics' },
  { m: 'shelf_metal', h: 2.0, x: -18, z: -10, rotY: Math.PI / 2, zId: 'electronics' },
  { m: 'tv_old', h: 0.7, x: -25, z: -14.5, y: 0.98, rotY: 0.2, zId: 'electronics' },
  { m: 'monitor', h: 0.55, x: -22.8, z: -14.5, y: 0.98, rotY: -0.3, zId: 'electronics' },
  { m: 'box_closed', h: 0.7, x: -17, z: -16, rotY: 0.5, zId: 'electronics' },
  { m: 'box_open', h: 0.65, x: -28, z: -8, rotY: 1.2, zId: 'electronics' },

  // Fashion Shop (with mannequins!)
  { m: 'counter', h: 1.0, x: -24, z: 14.5, rotY: Math.PI, zId: 'fashion' },
  { m: 'sofa', h: 0.9, x: -32, z: 11, rotY: Math.PI / 2, zId: 'fashion' },
  { m: 'shelf_tall', h: 2.1, x: -17, z: 12, rotY: -Math.PI / 2, zId: 'fashion' },
  { m: 'shelf_tall', h: 2.1, x: -33.5, z: 15.5, rotY: 0, zId: 'fashion' },
  { m: 'box_closed', h: 0.65, x: -18, z: 16.5, rotY: 0.2, zId: 'fashion' },
  { m: 'mannequin', h: 1.7, x: -29, z: 8, rotY: 0.6, zId: 'fashion' },
  { m: 'mannequin', h: 1.7, x: -21, z: 8.5, rotY: -0.9, zId: 'fashion' },
  { m: 'mannequin', h: 1.7, x: -28, z: 14, rotY: 2.1, zId: 'fashion' },

  // Pharmacy
  { m: 'counter', h: 1.0, x: 25, z: -14.5, rotY: 0, zId: 'pharmacy' },
  { m: 'shelf_metal', h: 2.0, x: 17.5, z: -10, rotY: Math.PI / 2, zId: 'pharmacy' },
  { m: 'shelf_metal', h: 2.0, x: 17.5, z: -14.5, rotY: Math.PI / 2, zId: 'pharmacy' },
  { m: 'shelf_metal', h: 2.0, x: 32.5, z: -10, rotY: -Math.PI / 2, zId: 'pharmacy' },
  { m: 'shelf_metal', h: 2.0, x: 32.5, z: -14.5, rotY: -Math.PI / 2, zId: 'pharmacy' },
  { m: 'fridge', h: 1.9, x: 29, z: -16.8, rotY: 0, zId: 'pharmacy' },
  { m: 'box_open', h: 0.6, x: 22, z: -10, rotY: 0.7, zId: 'pharmacy' },

  // Toilets
  { m: 'toilet', h: 0.85, x: 16.2, z: 14.5, rotY: Math.PI, zId: 'toilets' },
  { m: 'toilet', h: 0.85, x: 20.2, z: 14.5, rotY: Math.PI, zId: 'toilets' },
  { m: 'toilet', h: 0.85, x: 24.0, z: 14.5, rotY: Math.PI, zId: 'toilets' },
  { m: 'sink', h: 0.9, x: 15.2, z: 8, rotY: Math.PI / 2, zId: 'toilets' },
  { m: 'sink', h: 0.9, x: 15.2, z: 10, rotY: Math.PI / 2, zId: 'toilets' },
  { m: 'mirror', h: 0.8, x: 14.45, z: 9, y: 1.25, rotY: Math.PI / 2, zId: 'toilets' },
  { m: 'tp_stack', h: 0.6, x: 24.8, z: 12.2, zId: 'toilets' },
  { m: 'trashcan', h: 0.7, x: 24.8, z: 7, zId: 'toilets' },

  // Security Office
  { m: 'desk', h: 0.85, x: 32, z: 12.5, rotY: Math.PI, zId: 'security' },
  { m: 'chair', h: 0.95, x: 32, z: 14.1, rotY: Math.PI, zId: 'security' },
  { m: 'monitor', h: 0.55, x: 31.6, z: 12.5, y: 0.83, rotY: 0, zId: 'security' },
  { m: 'tv_old', h: 0.65, x: 32.6, z: 12.5, y: 0.83, rotY: -0.2, zId: 'security' },
  { m: 'shelf_tall', h: 2.1, x: 27.2, z: 12, rotY: Math.PI / 2, zId: 'security' },
  { m: 'box_closed', h: 0.65, x: 36, z: 14.5, zId: 'security' },

  // Food Court
  { m: 'table_round', h: 0.78, x: -9, z: -26, zId: 'food_court' },
  { m: 'chair', h: 0.88, x: -10.2, z: -26, rotY: Math.PI / 2, zId: 'food_court' },
  { m: 'chair', h: 0.88, x: -7.8, z: -26, rotY: -Math.PI / 2 + 0.3, zId: 'food_court' },
  { m: 'table_round', h: 0.78, x: 0, z: -29, zId: 'food_court' },
  { m: 'chair', h: 0.88, x: -1.2, z: -29, rotY: 1.3, zId: 'food_court' },
  { m: 'chair', h: 0.88, x: 1.3, z: -29.2, rotY: -1.9, zId: 'food_court' },
  { m: 'table_round', h: 0.78, x: 9, z: -26, zId: 'food_court' },
  { m: 'chair', h: 0.88, x: 9, z: -24.7, rotY: Math.PI, zId: 'food_court' },
  { m: 'table_rect', h: 0.78, x: -8, z: -33, rotY: 0.15, zId: 'food_court' },
  { m: 'table_rect', h: 0.78, x: 8, z: -33, rotY: -0.2, zId: 'food_court' },
  { m: 'counter', h: 1.0, x: -2, z: -36.2, rotY: 0, zId: 'food_court' },
  { m: 'counter', h: 1.0, x: 2, z: -36.2, rotY: 0, zId: 'food_court' },
  { m: 'trashcan_large', h: 1.0, x: -14.2, z: -22, zId: 'food_court' },
  { m: 'trashcan_large', h: 1.0, x: 14.2, z: -22, zId: 'food_court' },
  { m: 'plant_dead', h: 1.5, x: -14.2, z: -36, zId: 'food_court' },

  // Kitchen Backroom
  { m: 'fridge', h: 2.0, x: -14.2, z: -46.2, rotY: 0, zId: 'kitchen' },
  { m: 'fridge', h: 2.0, x: -12.4, z: -46.2, rotY: 0, zId: 'kitchen' },
  { m: 'counter', h: 1.0, x: -6, z: -46, rotY: 0, zId: 'kitchen' },
  { m: 'sink', h: 0.9, x: -3.5, z: -44, rotY: -Math.PI / 2, zId: 'kitchen' },
  { m: 'box_closed', h: 0.7, x: -14.2, z: -41, zId: 'kitchen' },
  { m: 'box_open', h: 0.6, x: -5, z: -41.5, rotY: 0.8, zId: 'kitchen' },

  // Storage Room A
  { m: 'shelf_metal', h: 2.1, x: 4.5, z: -44, rotY: Math.PI / 2, zId: 'storage_a' },
  { m: 'shelf_metal', h: 2.1, x: 13.5, z: -44, rotY: -Math.PI / 2, zId: 'storage_a' },
  { m: 'box_closed', h: 0.8, x: 8, z: -46, rotY: 0.3, zId: 'storage_a' },
  { m: 'box_closed', h: 0.65, x: 9.2, z: -46.2, rotY: 1.1, zId: 'storage_a' },
  { m: 'box_open', h: 0.6, x: 10, z: -42, rotY: 0.4, zId: 'storage_a' },
  { m: 'box_closed', h: 0.7, x: 6, z: -40.5, rotY: -0.2, zId: 'storage_a' },

  // Storage Room B
  { m: 'shelf_metal', h: 2.1, x: -29.5, z: -27, rotY: Math.PI / 2, zId: 'storage_b' },
  { m: 'shelf_metal', h: 2.1, x: -23, z: -32, rotY: 0, zId: 'storage_b' },
  { m: 'box_closed', h: 0.8, x: -20, z: -22.5, rotY: 0.2, zId: 'storage_b' },
  { m: 'box_open', h: 0.65, x: -25, z: -25, rotY: 1.5, zId: 'storage_b' },
  { m: 'box_closed', h: 0.7, x: -29.5, z: -32, rotY: 0.5, zId: 'storage_b' },

  // Stairwell
  { m: 'stairs', h: 3.4, x: 25.5, z: -27, rotY: -Math.PI / 2, zId: 'stairs' },
  { m: 'box_closed', h: 0.65, x: 18.5, z: -32, rotY: 0.4, zId: 'stairs' },
  { m: 'trashcan', h: 0.8, x: 18.5, z: -22, zId: 'stairs' },
];

// 50 hand-curated hidden key positions spread across ALL zones (accessible & fair)
export const KEY_SPAWNS = [
  // Atrium (4)
  { x: -10.2, z: -8.2 }, { x: 10.2, z: -8.2 }, { x: -10.2, z: 7.2 }, { x: 10.2, z: 6.8 },
  // Corridors (4)
  { x: -4.6, z: -15.2 }, { x: 4.6, z: -18.2 }, { x: -34.2, z: 0 }, { x: 36.2, z: 0.2 },
  // Electronics (5)
  { x: -34, z: -16 }, { x: -28, z: -15.5 }, { x: -20, z: -16.2 }, { x: -16, z: -8.5 }, { x: -29.5, z: -6.2 },
  // Fashion (5)
  { x: -34, z: 16 }, { x: -29.5, z: 15.5 }, { x: -22, z: 16.5 }, { x: -16, z: 10.5 }, { x: -25, z: 6.5 },
  // Pharmacy (5)
  { x: 16, z: -16 }, { x: 21, z: -16.5 }, { x: 27, z: -16.2 }, { x: 34, z: -15.5 }, { x: 33.5, z: -6.5 },
  // Toilets (4)
  { x: 16.2, z: 12.8 }, { x: 20.2, z: 12.8 }, { x: 24.0, z: 12.8 }, { x: 15.5, z: 6.2 },
  // Security (4)
  { x: 28, z: 14.5 }, { x: 32, z: 11.2 }, { x: 36.2, z: 13.5 }, { x: 35.5, z: 6.5 },
  // Food Court (6)
  { x: -14, z: -24 }, { x: -14, z: -34 }, { x: -6, z: -35.2 }, { x: 6, z: -35.2 }, { x: 14, z: -28 }, { x: 12, z: -21.8 },
  // Kitchen (4)
  { x: -14, z: -44.2 }, { x: -9, z: -46.2 }, { x: -4.2, z: -46.2 }, { x: -3.8, z: -39.8 },
  // Storage A (3)
  { x: 4.5, z: -46.5 }, { x: 13.8, z: -46.2 }, { x: 12.5, z: -40.2 },
  // Storage B (3)
  { x: -30, z: -22.5 }, { x: -30, z: -30.5 }, { x: -18.5, z: -32 },
  // Stairwell (3)
  { x: 18.2, z: -31 }, { x: 20.5, z: -27 }, { x: 18.2, z: -23 },
];

// Scarce hidden survival supplies
export const SUPPLY_SPAWNS = [
  // Food (6)
  { type: 'food', x: -10, z: -26.8 },
  { type: 'food', x: 8.5, z: -34.2 },
  { type: 'food', x: -11, z: -45.5 },
  { type: 'food', x: -3.5, z: -42.5 },
  { type: 'food', x: 7.5, z: -44.8 },
  { type: 'food', x: -24, z: -23 },
  // Water (6)
  { type: 'water', x: 2.5, z: -35.2 },
  { type: 'water', x: 26, z: -15.2 },
  { type: 'water', x: 16.5, z: 7.2 },
  { type: 'water', x: -20, z: -11 },
  { type: 'water', x: 34.5, z: 8.5 },
  { type: 'water', x: -29, z: -24 },
  // Spare Batteries (5)
  { type: 'battery', x: -26.5, z: -13.2 },
  { type: 'battery', x: 31, z: 10.5 },
  { type: 'battery', x: 11.5, z: -41.5 },
  { type: 'battery', x: -20, z: 12.5 },
  { type: 'battery', x: 19.5, z: -25.5 },
];
