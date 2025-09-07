export interface Wall {
  id: string;
  start: [number, number];
  end: [number, number];
}

export interface Door {
  id: string;
  center: [number, number];
  width: number;
}

export interface Window {
  id: string;
  center: [number, number];
  width: number;
}

export interface Zone {
  id: string;
  theme: string;
  wall_ids: string[];
  area_m2: number;
}

export interface RoomJSON {
  dimensions_m: {
    width: number;
    depth: number;
    height: number;
  };
  walls: Wall[];
  doors: Door[];
  windows: Window[];
  zones: Zone[];
  clearances_m: {
    min_aisle: number;
    wheelchair_turn: number;
  };
  dimensions_estimated?: boolean;
}

export interface Placement {
  type: 'panel' | 'object' | 'case' | 'screen' | 'projection';
  theme: string;
  wall: string;
  x_m: number;
  y_m: number;
  width_m?: number;
  height_m?: number;
  [key: string]: any;
}

export interface PlacementJSON {
  placements: Placement[];
  flow_path: [number, number][];
  accessibility: {
    min_aisle_m: number;
    wheelchair_turn_m: number;
  };
}

export interface DesignCuesJSON {
  style: string;
  color_palette: string[];
  label_tone: "plain" | "scholarly" | "family" | "bilingual-hi-en";
  min_clearance_m: number;
  interactive_pref: ("projection mapping" | "touchscreen" | "AR" | "ambisonic")[];
  materials_palette: ("wood" | "brass" | "linen" | "acrylic")[];
  lighting: {
    overall: "neutral" | "warm" | "dramatic";
    luminance_lux: number;
    uv_control: boolean;
  };
  accessibility: ("audio guide" | "tactile" | "high contrast" | "captions")[];
  hero_object_ids: string[];
}