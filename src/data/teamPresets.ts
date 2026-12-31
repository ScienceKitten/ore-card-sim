import type { TeamPreset } from "../types/teamPreset";

export const teamPresets: TeamPreset[] = [
  {
    id: "winds",
    members: {
      leader: {
        unitId: "hien_sword_master",
      },
      left: {
        unitId: "nagi_gale",
      },
      right: {
        unitId: "twenbee",
      },
    },
  },
  {
    id: "winds_tanatos_tanatos",
    members: {
      leader: {
        unitId: "hien_sword_master",
      },
      left: {
        unitId: "thanatos_reaper_wind",
      },
      right: {
        unitId: "thanatos_apprentice_reaper_wind",
      },
    },
  },
  {
    id: "water_dragon",
    members: {
      leader: {
        unitId: "grand_blue_dragon",
      },
      left: {
        unitId: "frost_dragon",
      },
      right: {
        unitId: "fros_crush_ice",
      },
    },
  },
  {
    id: "vecci_mayori",
    members: {
      leader: {
        unitId: "mayori_heavenly_dragon_knight",
      },
      left: {
        unitId: "artist_vecci",
      },
      right: {
        unitId: "puti_club",
      },
    },
  },
  {
    id: "brainwashers",
    members: {
      leader: {
        unitId: "siren_abyssal_mermaid",
      },
      left: {
        unitId: "aliba_billionaire",
      },
      right: {
        unitId: "puti_club",
      },
    },
  },

  {
    id: "undeads",
    members: {
      leader: {
        unitId: "auslese_demon_king",
      },
      left: {
        unitId: "auslese_evil_emperor",
      },
      right: {
        unitId: "arura",
      },
    },
  },
  {
    id: "dragon_summoners",
    members: {
      leader: {
        unitId: "raicilla_dragon_king_summon",
      },
      left: {
        unitId: "nagi_gale_cover",
      },
      right: {
        unitId: "self_destruct_frog",
      },
    },
  },
];
