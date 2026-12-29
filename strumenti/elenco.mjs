// Materiali gratuiti (licenza CC0) usati dal gioco. Fonte: polyhaven.com
// SUPERFICI: l'ordine è lo stesso di js/strati.js. tinta/scuro correggono il colore.
export const SUPERFICI = [
  { nome: 'asfalto',      id: 'asphalt_02',               scuro: 0.80 },
  { nome: 'marciapiede',  id: 'concrete_tiles_02',        scuro: 0.95 },
  { nome: 'macerie',      id: 'rubble',                   scuro: 0.80 },
  { nome: 'detriti',      id: 'concrete_debris',          scuro: 0.80 },
  { nome: 'mattoniRossi', id: 'red_brick_03',             scuro: 0.90 },
  { nome: 'mattoniScuri', id: 'brick_wall_10',            scuro: 1.00 },
  { nome: 'mattoniRotti', id: 'red_brick_plaster_patch_02', scuro: 0.85 },
  { nome: 'intonacoRotto', id: 'damaged_plaster',         scuro: 0.85 },
  { nome: 'intonaco',     id: 'worn_plaster_wall',        scuro: 0.90 },
  { nome: 'pannelli',     id: 'concrete_slab_wall',       scuro: 0.80 },
  { nome: 'cemento',      id: 'dirty_concrete',           scuro: 0.78 },
  { nome: 'facciata',     id: 'concrete_tile_facade',     scuro: 1.10 },
  { nome: 'internoBlu',   id: 'blue_plaster_weathered',   scuro: 0.72 },
  { nome: 'internoGrezzo', id: 'rough_plaster_broken',    scuro: 0.80 },
  { nome: 'internoCrepe', id: 'cracked_concrete_wall',    scuro: 0.82 },
  { nome: 'piastrelle',   id: 'long_white_tiles',         scuro: 0.75 },
  { nome: 'pavPiastrelle', id: 'worn_tile_floor',         scuro: 1.05 },
  { nome: 'pavScacchi',   id: 'checkered_pavement_tiles', scuro: 0.80 },
  { nome: 'pavLegno',     id: 'old_wood_floor',           scuro: 0.95 },
  { nome: 'pavCemento',   id: 'damaged_concrete_floor_02', scuro: 1.00 },
  { nome: 'assi',         id: 'weathered_brown_planks',   scuro: 0.85 },
  { nome: 'ruggine',      id: 'rusty_metal_02',           scuro: 0.70, metallo: 0.4 },
  { nome: 'lamiera',      id: 'corrugated_iron_02',       scuro: 0.95, metallo: 0.6 },
  { nome: 'saracinesca',  id: 'rusty_metal_shutter',      scuro: 0.70, metallo: 0.4 },
  { nome: 'terra',        id: 'dry_mud_field_001',        scuro: 0.72 },
  { nome: 'ghiaia',       id: 'gravel_concrete_03',       scuro: 0.85 },
  { nome: 'moquette',     id: 'dirty_carpet',             scuro: 1.00 },
];

// OGGETTI: quota = parte dei triangoli da tenere; tex = lato delle superfici in pixel.
export const OGGETTI = [
  // strada
  'barrel_03', 'Barrel_01', 'barrel_stove', 'concrete_road_barrier', 'metal_trash_can', 'trashbag', 'fire_hydrant',
  'street_lamp_01', 'modular_street_seating', 'old_tyre', 'cardboard_box_01', 'wooden_crate_02', 'old_military_crate',
  'ammo_box', 'medical_box', 'covered_car', 'utility_box_01', 'power_box_01', 'exterior_aircon_unit', 'cement_bag',
  'dead_tree_trunk', 'boulder_01', 'shrub_01', 'grass_medium_01', 'weed_plant_02', 'WetFloorSign_01', 'hand_truck',
  // interni
  'metal_office_desk', 'SchoolDesk_01', 'SchoolChair_01', 'painted_wooden_chair_01', 'Sofa_01', 'sofa_02', 'ArmChair_01',
  'wooden_bookshelf_worn', 'Shelf_01', 'Television_01', 'old_bed_frame', 'wheelchair_01', 'drawer_cabinet', 'electric_stove',
  'painted_wooden_cabinet', 'WoodenTable_01', 'hanging_industrial_lamp', 'industrial_wall_lamp', 'tool_cart', 'portable_generator',
  // armi e attrezzi
  'service_pistol', 'bolt_action_rifle_7_62', 'antique_katana_01', 'machete', 'crowbar_01', 'stick_grenade', 'wine_bottles_01',
  'propane_tank', 'propane_torch', 'old_gas_mask', 'metal_jerrycan',
];
