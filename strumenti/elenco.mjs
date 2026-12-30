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

// MOBILI: modelli della seconda raccolta (mobili.mjs), che contiene anche gli oggetti calcolati da forme.mjs.
export const MOBILI = [
  // case, uffici, scuole, ospedale, negozi, fabbriche
  'dining_table', 'dining_chair_02', 'painted_wooden_cabinet_02', 'painted_wooden_nightstand', 'painted_wooden_shelves', 'coffee_table_round_01',
  'steel_frame_shelves_03', 'worn_metal_rack', 'potted_plant_04', 'standing_chalkboard_01', 'classic_laptop',
  'desk_lamp_arm_01', 'CashRegister_01', 'WetFloorSign_01', 'fancy_picture_frame_01',
  'ceramic_vase_01', 'pot_enamel_01', 'brass_pan_01', 'vintage_electric_kettle', 'vintage_microwave', 'russian_food_cans_01',
  'can_rusted', 'all_purpose_cleaner', 'bleach_bottle', 'plunger', 'plastic_broom', 'wooden_bucket_01', 'plastic_crate_02', 'industrial_pastic_container',
  'metal_stool_01', 'plastic_monobloc_chair_01', 'bar_chair_round_01', 'vintage_microscope', 'vintage_crutches_01', 'vintage_suitcase', 'boombox',
  'ceiling_fan', 'modern_ceiling_lamp_01', 'metal_tool_chest', 'metal_toolbox', 'bench_vice_01', 'drill_press_01',
  'portable_welding_cart', 'wooden_ladder', 'BarberShopChair_01', 'throw_pillows_01',
  // spazi aperti
  'modular_fire_escape', 'water_manhole_cover', 'utility_box_02', 'planter_box_02', 'wooden_picnic_table', 'painted_wooden_bench',
  'outdoor_table_chair_set_01', 'gothic_statue', 'wooden_military_crate', 'old_military_compressor', 'tree_stump_01', 'fern_02', 'dry_branches_medium_01', 'football',
];

// ESTERNI: superfici e piante della raccolta degli spazi aperti (verde.py, esterni.py ed esterni.mjs): alberi, siepi, erba, macerie, torrette.
export const ESTERNI = {
  superfici: ['japanese_sycamore', 'bark_willow_02', 'pine_bark', 'rough_wood', 'hessian_230', 'rough_linen', 'rough_concrete', 'granular_concrete', 'wood_planks_grey', 'rusty_metal_04', 'worn_corrugated_iron', 'dry_mud_field_001', 'gravel_concrete_03'],
  oggetti: ['searsia_lucida', 'fern_02', 'nettle_plant', 'grass_medium_02', 'dandelion_01', 'periwinkle_plant', 'celandine_01'],
};
