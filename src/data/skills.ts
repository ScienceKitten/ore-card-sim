import type { SkillDefinition } from "../types/skill";

export const skills: Record<string, SkillDefinition> = {
  test_counter: {
    id: "test_counter",
    name: "テストカウンター",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "counter",
            duration: 3,
            params: {
              type: "counter",
              requireDamage: true,
              canCounterOnDeath: false,
              nullifyCategories: ["breath", "physical", "magic"],
              counterCategories: ["breath"],
              maxCounterCount: 1,
              counterActionsToAttacker: [
                {
                  type: "damage",
                  multiplier: 1,
                },
              ],
              counterActionsToSelf: [],
            },
          },
        ],
      },
    ],
  },

  test_combo_attack: {
    id: "test_combo_attack",
    name: "テスト連撃",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "random_enemies", count: 15, allowDuplicate: true },
        actions: [
          {
            type: "damage",
            multiplier: 0.1,
          },
        ],
      },
    ],
  },
  test_ex_gauge: {
    id: "test_ex_gauge",
    name: "テストEXゲージ",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: { type: "none" },
        actions: [
          {
            type: "change_special_gauge",
            targetTeam: "self_team",
            amount: 10,
          },
          {
            type: "change_special_gauge",
            targetTeam: "opponent_team",
            amount: 10,
          },
        ],
      },
    ],
  },
  test_poison: {
    id: "test_poison",
    name: "テスト毒付与",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "poison",
          },
        ],
      },
    ],
  },

  test_paralysis: {
    id: "test_paralysis",
    name: "テスト麻痺付与",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
          },
        ],
      },
    ],
  },
  test_confusion: {
    id: "test_confusion",
    name: "テスト混乱付与",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "confusion",
          },
        ],
      },
    ],
  },

  test_ally_attack: {
    id: "test_ally_attack",
    name: "テスト味方攻撃",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: {
          type: "random_allies",
          count: 5,
          allowDuplicate: true,
        },
        actions: [
          {
            type: "damage",
            multiplier: 0.5,
            chance: 1,
          },
        ],
      },
    ],
  },

  cleanse: {
    id: "cleanse",
    name: "浄化",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_ally" },
        actions: [
          {
            type: "remove_status_effect",
            categories: ["harmful"],
            chance: 1,
          },
        ],
      },
    ],
  },

  test_charge_attack: {
    id: "test_charge_attack",
    name: "テストチャージ攻撃",
    attributes: ["none"],
    category: "change_reel",
    effects: [
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "charged_attack",
            duration: 3,
            chance: 1,
            params: {
              type: "charged_attack",
              skillId: "attack_lethal",
              canMoveWhileCharge: false,
              cancelDamage: 50,
            },
          },
        ],
      },
    ],
  },

  attack: {
    id: "attack",
    name: "こうげき",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 0.5,
          },
        ],
      },
    ],
  },

  attack_power1: {
    id: "attack_power1",
    name: "こうげき！",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1,
          },
        ],
      },
    ],
  },

  attack_critical: {
    id: "attack_critical",
    name: "会心の一撃",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 2,
          },
        ],
      },
    ],
  },

  attack_lethal: {
    id: "attack_lethal",
    name: "必殺の一撃",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 2.5,
          },
        ],
      },
    ],
  },
  tackle: {
    id: "tackle",
    name: "たいあたり",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 0.9,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
            duration: 1,
            chance: 0.15,
          },
        ],
      },
    ],
  },
  heavy_tackle: {
    id: "heavy_tackle",
    name: "重体当たり",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.1,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
            duration: 1,
            chance: 0.2,
          },
        ],
      },
    ],
  },
  dragon_tail: {
    id: "dragon_tail",
    name: "竜のしっぽ",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 0.9,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "poison",
            chance: 0.2,
          },
        ],
      },
    ],
  },
  thunder: {
    id: "thunder",
    name: "サンダー",
    attributes: ["thunder"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1.2,
            chance: 1,
            variance: 0.05,
          },
        ],
      },
    ],
  },
  thunder_power4: {
    id: "thunder_power4",
    name: "サンダー!!!!",
    attributes: ["thunder"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 2.5,
            chance: 1,
            variance: 0.05,
          },
        ],
      },
    ],
  },
  aqua_power1: {
    id: "aqua_power1",
    name: "アクア!",
    attributes: ["water"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1,
            chance: 1,
          },
        ],
      },
    ],
  },
  aqua_power3: {
    id: "aqua_power3",
    name: "アクア!!!",
    attributes: ["water"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 2,
            chance: 1,
          },
        ],
      },
    ],
  },
  shine: {
    id: "shine",
    name: "シャイン",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 0.42,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_physical",
            chance: 0.15,
          },
        ],
      },
    ],
  },
  shine_power1: {
    id: "shine_power1",
    name: "シャイン!",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 0.945,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_physical",
            chance: 0.3,
          },
        ],
      },
    ],
  },
  shine_power2: {
    id: "shine_power2",
    name: "シャイン!!",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1.26,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_physical",
            chance: 0.4,
          },
        ],
      },
    ],
  },
  shine_power3: {
    id: "shine_power3",
    name: "シャイン!!!",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1.575,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_physical",
            chance: 0.5,
          },
        ],
      },
    ],
  },
  dark: {
    id: "dark",
    name: "ダーク",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 0.42,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_magic",
            chance: 0.15,
          },
        ],
      },
    ],
  },
  dark_power1: {
    id: "dark_power1",
    name: "ダーク!",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 0.945,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_magic",
            chance: 0.3,
          },
        ],
      },
    ],
  },

  heal: {
    id: "heal",
    name: "ヒール",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "self" },
        actions: [
          {
            type: "heal",
            amount: 30,
            chance: 1,
          },
        ],
      },
    ],
  },

  charge: {
    id: "charge",
    name: "ためる",
    attributes: ["none"],
    category: "change_reel",
    effects: [
      {
        target: { type: "none" },
        actions: [
          {
            type: "change_reel",
            amount: 1,
            chance: 1,
          },
        ],
      },
    ],
  },
  reel_up: {
    id: "reel_up",
    name: "コマンドアップ",
    attributes: ["none"],
    category: "change_reel",
    effects: [
      {
        target: { type: "none" },
        actions: [
          {
            type: "change_reel",
            amount: 1,
          },
          {
            type: "extra_action",
          },
        ],
      },
    ],
  },
  reel_down: {
    id: "reel_down",
    name: "コマンドダウン",
    attributes: ["none"],
    category: "change_reel",
    effects: [
      {
        target: { type: "none" },
        actions: [
          {
            type: "change_reel",
            amount: -4,
          },
          {
            type: "extra_action",
          },
        ],
      },
    ],
  },
  miss: {
    id: "miss",
    name: "ミス",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: { type: "none" },
        actions: [
          {
            type: "do_nothing",
          },
        ],
      },
    ],
  },

  cover: {
    id: "cover",
    name: "かばう",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: {
          type: "self",
        },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "cover",
          },
        ],
      },
    ],
  },

  ex_plus_1: {
    id: "ex_plus_1",
    name: "EXゲージ+1",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: { type: "none" },
        actions: [
          {
            type: "change_special_gauge",
            targetTeam: "self_team",
            amount: 1,
          },
        ],
      },
    ],
  },
  ex_plus_2: {
    id: "ex_plus_2",
    name: "EXゲージ+2",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: { type: "none" },
        actions: [
          {
            type: "change_special_gauge",
            targetTeam: "self_team",
            amount: 2,
          },
        ],
      },
    ],
  },
  ex_plus_3: {
    id: "ex_plus_3",
    name: "EXゲージ+3",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: { type: "none" },
        actions: [
          {
            type: "change_special_gauge",
            targetTeam: "self_team",
            amount: 3,
          },
        ],
      },
    ],
  },
  attack_demon_king: {
    id: "attack_demon_king",
    name: "魔王の一撃",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.26,
          },
        ],
      },
    ],
  },
  attack_evil_emperor: {
    id: "attack_evil_emperor",
    name: "邪帝の一撃",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.47,
          },
        ],
      },
    ],
  },

  craw: {
    id: "craw",
    name: "ひっかき",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1.2,
          },
        ],
      },
    ],
  },

  inherit_charge: {
    id: "inherit_charge",
    name: "インヘリチャージ",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1.5,
            drainMultiplier: 0.8,
          },
        ],
      },
    ],
  },
  vivid_blue_breath: {
    id: "vivid_blue_breath",
    name: "ビビッドブルーブレス",
    attributes: ["water"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.3,
          },
        ],
      },
    ],
  },
  xeno_impact: {
    id: "xeno_impact",
    name: "X.E.N.O.インパクト",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 2,
          },
        ],
      },
    ],
  },
  shiny_sardonyx_breath: {
    id: "shiny_sardonyx_breath",
    name: "シャイニー サードニクスブレス",
    attributes: ["fire"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.6,
          },
        ],
      },
    ],
  },
  shiny_crocidolite_breath: {
    id: "shiny_crocidolite_breath",
    name: "シャイニークロシドライトブレス",
    attributes: ["water"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.6,
          },
        ],
      },
    ],
  },
  shiny_prasiolite_breath: {
    id: "shiny_prasiolite_breath",
    name: "シャイニープラシオライトブレス",
    attributes: ["wind"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.6,
          },
        ],
      },
    ],
  },
  shiny_citrine_breath: {
    id: "shiny_citrine_breath",
    name: "シャイニーシトリンブレス",
    attributes: ["earth"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.6,
          },
        ],
      },
    ],
  },
  shining_impact: {
    id: "shining_impact",
    name: "シャイニング・インパクト",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.89,
          },
          {
            type: "remove_status_effect",
            categories: ["benefit"],
          },
        ],
      },
    ],
  },
  self_destruct: {
    id: "self_destruct",
    name: "自爆",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 2,
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "reduce_hp_rate",
            rate: 1,
          },
        ],
      },
    ],
  },
  self_destruct_power3: {
    id: "self_destruct_power3",
    name: "自爆!!!",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 4,
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "reduce_hp_rate",
            rate: 1,
          },
        ],
      },
    ],
  },
  fire_breath: {
    id: "fire_breath",
    name: "ファイヤーブレス",
    attributes: ["fire"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.2,
          },
        ],
      },
    ],
  },

  fire_breath_ultra: {
    id: "fire_breath_ultra",
    name: "極炎のいき",
    attributes: ["fire"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.7,
          },
        ],
      },
    ],
  },

  true_crimson_flare: {
    id: "true_crimson_flare",
    name: "真・クリムゾン・フレア",
    attributes: ["fire"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 2.5,
          },
        ],
      },
    ],
  },

  dragon_rage: {
    id: "dragon_rage",
    name: "逆鱗",
    attributes: ["none"],
    category: "change_reel",
    effects: [
      {
        target: { type: "single_ally" },
        actions: [
          {
            type: "conditional_action",

            conditions: {
              species: ["dragon"],
            },
            matchedActions: [
              {
                type: "change_reel",
                amount: 2,
              },
            ],
            unmatchedActions: [
              {
                type: "do_nothing",
              },
            ],
          },
        ],
      },
    ],
  },

  fire_and_ice_breath: {
    id: "fire_and_ice_breath",
    name: "炎と氷の息",
    attributes: ["none"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.65,
          },
        ],
      },
    ],
  },
  fire_and_ice_breath_power5: {
    id: "fire_and_ice_breath_power5",
    name: "炎と氷の息!!!!!",
    attributes: ["none"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 5.5,
          },
        ],
      },
    ],
  },
  big_fire_attack: {
    id: "big_fire_attack",
    name: "Bigファイヤー攻撃",
    attributes: ["fire"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 3,
          },
        ],
      },
    ],
  },
  big_star_attack: {
    id: "big_star_attack",
    name: "Bigスター攻撃",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "random_enemies", count: 8, allowDuplicate: true },
        actions: [
          {
            type: "damage",
            multiplier: 0.735,
          },
        ],
      },
    ],
  },
  three_way: {
    id: "three_way",
    name: "3way",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 2,
          },
        ],
      },
    ],
  },
  all_range_attack: {
    id: "all_range_attack",
    name: "全画面攻撃",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 2.1,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_physical",
            chance: 0.5,
          },
        ],
      },

      {
        target: { type: "none" },
        actions: [
          {
            type: "replace_used_skill",
            toSkillId: "miss",
            chance: 1,
          },
        ],
      },
    ],
  },
  wave_combo_attack: {
    id: "wave_combo_attack",
    name: "漣の連撃",
    attributes: ["water"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1.3,
          },
          {
            type: "damage",
            multiplier: 0.5,
          },
          {
            type: "damage",
            multiplier: 0.5,
          },
        ],
      },
    ],
  },
  trident_of_abyssal: {
    id: "trident_of_abyssal",
    name: "トライデントオブアビサル",
    attributes: ["water"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.8,
          },
        ],
      },
    ],
  },

  flash_flood_gun: {
    id: "flash_flood_gun",
    name: "鉄砲水鉄砲",
    attributes: ["water"],
    category: "breath",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 3.5,
            variance: 0.42,
          },
        ],
      },
    ],
  },

  big_bite: {
    id: "big_bite",
    name: "おおきなひとくち",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
            duration: 2,
            chance: 0.1,
          },
        ],
      },
    ],
  },
  jalligator_attack: {
    id: "jalligator_attack",
    name: "じゃりげたあたっく",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
            chance: 0.6,
          },
        ],
      },
    ],
  },

  junk_breath: {
    id: "junk_breath",
    name: "ジャンクブレス",
    attributes: ["earth"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.2,
          },
        ],
      },
    ],
  },
  tail_excavator: {
    id: "tail_excavator",
    name: "テールエクスカベーター",
    attributes: ["earth"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.6,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_physical",
            chance: 0.2,
          },
        ],
      },
    ],
  },
  devastator_zeta_flare: {
    id: "devastator_zeta_flare",
    name: "デヴァステイター・ゼタフレア",
    attributes: ["heat"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 2.7,
          },
        ],
      },
    ],
  },
  gold_stripes_slash: {
    id: "gold_stripes_slash",
    name: "金筋斬り",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 2.1,
          },
        ],
      },
      {
        target: { type: "none" },
        actions: [
          {
            type: "replace_used_skill",
            toSkillId: "reforge_gold_stripes_slash",
          },
        ],
      },
    ],
  },
  reforge_gold_stripes_slash: {
    id: "reforge_gold_stripes_slash",
    name: "鍛え直し・金筋斬り",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "attack_change",
            params: {
              type: "attack_change",
              change: {
                kind: "flat",
                value: 10,
              },
            },
          },
        ],
      },
      {
        target: { type: "none" },
        actions: [
          {
            type: "replace_used_skill",
            toSkillId: "gold_stripes_slash",
          },
        ],
      },
    ],
  },
  lightning_slash: {
    id: "lightning_slash",
    name: "稲妻斬り",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 2,
          },
        ],
      },
      {
        target: { type: "none" },
        actions: [
          {
            type: "replace_used_skill",
            toSkillId: "reforge_lightning_slash",
          },
        ],
      },
    ],
  },
  reforge_lightning_slash: {
    id: "reforge_lightning_slash",
    name: "鍛え直し・稲妻斬り",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "attack_change",
            params: {
              type: "attack_change",
              change: {
                kind: "flat",
                value: 10,
              },
            },
          },
        ],
      },
      {
        target: { type: "none" },
        actions: [
          {
            type: "replace_used_skill",
            toSkillId: "lightning_slash",
          },
        ],
      },
    ],
  },
  haganegitae_ichimonji: {
    id: "haganegitae_ichimonji",
    name: "鋼鍛一文字",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: {
          type: "single_enemy",
        },
        actions: [
          {
            type: "damage",
            multiplier: 4,
          },
        ],
      },
      {
        target: {
          type: "self",
        },
        actions: [
          {
            type: "replace_skill_on_target",
            fromSkillId: "gold_stripes_slash",
            toSkillId: "reforge_gold_stripes_slash",
          },
          {
            type: "replace_skill_on_target",
            fromSkillId: "lightning_slash",
            toSkillId: "reforge_lightning_slash",
          },
        ],
      },
    ],
  },
  tail_needle: {
    id: "tail_needle",
    name: "テイルニードル",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 0.9,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
            duration: 1,
            chance: 0.25,
          },
        ],
      },
    ],
  },
  armor_blade: {
    id: "armor_blade",
    name: "アーマーブレード",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "random_enemies", count: 5, allowDuplicate: true },
        actions: [
          {
            type: "damage",
            multiplier: 0.75,
          },
        ],
      },
    ],
  },
  shining_wind: {
    id: "shining_wind",
    name: "輝く風",
    attributes: ["wind"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.35,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
            duration: 1,
            chance: 0.2,
          },
        ],
      },
    ],
  },
  dragon_god_wind: {
    id: "dragon_god_wind",
    name: "竜神の風",
    attributes: ["wind"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.3,
          },
        ],
      },
      {
        target: { type: "all_allies", includeSelf: true },
        actions: [
          {
            type: "heal",
            amount: 150,
          },
        ],
      },
    ],
  },
  anko_shot: {
    id: "anko_shot",
    name: "あんこ弾",
    attributes: ["wind"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 0.5,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_physical",
            chance: 0.4,
          },
        ],
      },
    ],
  },
  dragon_slayer_attack: {
    id: "dragon_slayer_attack",
    name: "竜伐の一撃",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "conditional_action",

            conditions: {
              species: ["dragon"],
            },
            matchedActions: [
              {
                type: "damage",
                multiplier: 4,
              },
            ],
            unmatchedActions: [
              {
                type: "damage",
                multiplier: 2.2,
              },
            ],
          },
        ],
      },
    ],
  },
  kusanagi_sword: {
    id: "kusanagi_sword",
    name: "草薙剣",
    attributes: ["wind"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.8,
          },
        ],
      },
    ],
  },

  double_edged_sword: {
    id: "double_edged_sword",
    name: "諸刃の剣",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 3.21,
          },
        ],
      },

      {
        target: { type: "none" },
        actions: [
          {
            type: "replace_used_skill",
            toSkillId: "miss",
            chance: 1,
          },
        ],
      },
    ],
  },
  yungubi_dance: {
    id: "yungubi_dance",
    name: "ユングビの乱舞",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: {
          type: "random_all_units",
          count: 5,
          allowDuplicate: true,
        },
        actions: [
          {
            type: "damage",
            multiplier: 1.605,
          },
        ],
      },
    ],
  },
  fan_of_tengu: {
    id: "fan_of_tengu",
    name: "天狗のうちわ",
    attributes: ["wind"],
    category: "physical",
    effects: [
      {
        target: { type: "random_enemies", count: 1, allowDuplicate: true },
        actions: [
          {
            type: "damage",
            multiplier: 2,
          },
        ],
      },
    ],
  },
  storm_of_hosshobo: {
    id: "storm_of_hosshobo",
    name: "ホッショウボウの大嵐",
    attributes: ["wind"],
    category: "magic",
    effects: [
      {
        target: { type: "all_allies" },
        actions: [
          {
            type: "heal",
            amount: 150,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "immunity",
            duration: 3,
          },
        ],
      },
    ],
  },
  destroy_everyone: {
    id: "destroy_everyone",
    name: "俺が全員ぶっ倒す！！",
    attributes: ["wind"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: "1+max(actorSpeed-targetSpeed,0)*0.03",
          },
        ],
      },
    ],
  },
  hey_come_here: {
    id: "hey_come_here",
    name: "おーい!こっちだぞー!!",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "cover",
          },
          {
            type: "apply_status_effect",
            statusEffectId: "white_mist",
            params: {
              type: "white_mist",
              evasionRate: 0.3,
            },
          },
        ],
      },
    ],
  },
  ultra_gale_edge: {
    id: "ultra_gale_edge",
    name: "究極烈風刃",
    attributes: ["wind"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 4.5,
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "remove_status_effect",
            categories: ["harmful"],
          },
          {
            type: "apply_status_effect",
            statusEffectId: "immunity",
            duration: 3,
          },
        ],
      },
    ],
  },
  stone_cut_sheathed: {
    id: "stone_cut_sheathed",
    name: "石切・納刀",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: {
          type: "single_enemy",
        },
        actions: [
          {
            type: "damage",
            multiplier: 1,
          },
        ],
      },
    ],
  },
  stone_cut_unsheathed: {
    id: "stone_cut_unsheathed",
    name: "石切・抜刀",
    attributes: ["thunder"],
    category: "physical",
    effects: [
      {
        target: {
          type: "single_enemy",
        },
        actions: [
          {
            type: "damage",
            multiplier: 4.5,
          },
        ],
      },
      {
        target: {
          type: "self",
        },
        actions: [
          {
            type: "replace_skill_on_target",
            fromSkillId: "stone_cut_unsheathed",
            toSkillId: "stone_cut_sheathed",
          },
          {
            type: "replace_skill_on_target",
            fromSkillId: "engulf_unsheathed",
            toSkillId: "engulf_sheathed",
          },
          {
            type: "replace_skill_on_target",
            fromSkillId: "venus_unsheathed",
            toSkillId: "venus_sheathed",
          },
          {
            type: "apply_status_effect",
            statusEffectId: "counter",
            duration: 99,
            params: {
              type: "counter",
              requireDamage: true,
              canCounterOnDeath: false,
              nullifyCategories: ["physical"],
              counterCategories: ["physical"],
              attributes: ["none"],
              maxCounterCount: 1,
              successRate: 0.5,
              counterActionsToAttacker: [
                {
                  type: "damage",
                  multiplier: 1,
                },
              ],
              counterActionsToSelf: [
                {
                  type: "replace_skill_on_target",
                  fromSkillId: "stone_cut_sheathed",
                  toSkillId: "stone_cut_unsheathed",
                },
                {
                  type: "replace_skill_on_target",
                  fromSkillId: "engulf_sheathed",
                  toSkillId: "engulf_unsheathed",
                },
                {
                  type: "replace_skill_on_target",
                  fromSkillId: "venus_sheathed",
                  toSkillId: "venus_unsheathed",
                },
              ],
            },
          },
        ],
      },
    ],
  },
  engulf_sheathed: {
    id: "engulf_sheathed",
    name: "草薙ぎ・納刀",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: {
          type: "single_enemy",
        },
        actions: [
          {
            type: "damage",
            multiplier: 1,
          },
        ],
      },
    ],
  },
  engulf_unsheathed: {
    id: "engulf_unsheathed",
    name: "草薙ぎ・抜刀",
    attributes: ["wind"],
    category: "physical",
    effects: [
      {
        target: {
          type: "all_enemies",
        },
        actions: [
          {
            type: "damage",
            multiplier: 2.2,
          },
        ],
      },
      {
        target: {
          type: "self",
        },
        actions: [
          {
            type: "replace_skill_on_target",
            fromSkillId: "stone_cut_unsheathed",
            toSkillId: "stone_cut_sheathed",
          },
          {
            type: "replace_skill_on_target",
            fromSkillId: "engulf_unsheathed",
            toSkillId: "engulf_sheathed",
          },
          {
            type: "replace_skill_on_target",
            fromSkillId: "venus_unsheathed",
            toSkillId: "venus_sheathed",
          },
          {
            type: "apply_status_effect",
            statusEffectId: "counter",
            duration: 99,
            params: {
              type: "counter",
              requireDamage: true,
              canCounterOnDeath: false,
              nullifyCategories: ["physical"],
              counterCategories: ["physical"],
              maxCounterCount: 1,
              successRate: 0.5,
              attributes: ["none"],
              counterActionsToAttacker: [
                {
                  type: "damage",
                  multiplier: 1,
                },
              ],
              counterActionsToSelf: [
                {
                  type: "replace_skill_on_target",
                  fromSkillId: "stone_cut_sheathed",
                  toSkillId: "stone_cut_unsheathed",
                },
                {
                  type: "replace_skill_on_target",
                  fromSkillId: "engulf_sheathed",
                  toSkillId: "engulf_unsheathed",
                },
                {
                  type: "replace_skill_on_target",
                  fromSkillId: "venus_sheathed",
                  toSkillId: "venus_unsheathed",
                },
              ],
            },
          },
        ],
      },
    ],
  },
  venus_sheathed: {
    id: "venus_sheathed",
    name: "明星・納刀",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: {
          type: "single_enemy",
        },
        actions: [
          {
            type: "damage",
            multiplier: 2.5,
          },
        ],
      },
      {
        target: {
          type: "self",
        },
        actions: [
          { type: "change_reel", amount: 1 },
          {
            type: "replace_skill_on_target",
            fromSkillId: "stone_cut_sheathed",
            toSkillId: "stone_cut_unsheathed",
          },
          {
            type: "replace_skill_on_target",
            fromSkillId: "engulf_sheathed",
            toSkillId: "engulf_unsheathed",
          },
          {
            type: "replace_skill_on_target",
            fromSkillId: "venus_sheathed",
            toSkillId: "venus_unsheathed",
          },
        ],
      },
    ],
  },
  venus_unsheathed: {
    id: "venus_unsheathed",
    name: "明星・抜刀",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: {
          type: "single_enemy",
        },
        actions: [
          {
            type: "damage",
            multiplier: 1.2,
          },
        ],
      },
    ],
  },
  futsumitamanotachi: {
    id: "futsumitamanotachi",
    name: "飛燕流奥義 布都御魂太刀",
    attributes: ["thunder"],
    category: "physical",
    effects: [
      {
        target: {
          type: "single_enemy",
        },
        actions: [
          {
            type: "damage",
            multiplier: 4.5,
          },
        ],
      },
      {
        target: {
          type: "self",
        },
        actions: [
          {
            type: "replace_skill_on_target",
            fromSkillId: "stone_cut_unsheathed",
            toSkillId: "stone_cut_sheathed",
          },
          {
            type: "replace_skill_on_target",
            fromSkillId: "engulf_unsheathed",
            toSkillId: "engulf_sheathed",
          },
          {
            type: "replace_skill_on_target",
            fromSkillId: "venus_unsheathed",
            toSkillId: "venus_sheathed",
          },
          {
            type: "apply_status_effect",
            statusEffectId: "counter",
            duration: 99,
            params: {
              type: "counter",
              requireDamage: true,
              canCounterOnDeath: false,
              nullifyCategories: ["physical"],
              counterCategories: ["physical"],
              maxCounterCount: 1,
              successRate: 0.5,
              attributes: ["none"],
              counterActionsToAttacker: [
                {
                  type: "damage",
                  multiplier: 1,
                },
              ],
              counterActionsToSelf: [
                {
                  type: "replace_skill_on_target",
                  fromSkillId: "stone_cut_sheathed",
                  toSkillId: "stone_cut_unsheathed",
                },
                {
                  type: "replace_skill_on_target",
                  fromSkillId: "engulf_sheathed",
                  toSkillId: "engulf_unsheathed",
                },
                {
                  type: "replace_skill_on_target",
                  fromSkillId: "venus_sheathed",
                  toSkillId: "venus_unsheathed",
                },
              ],
            },
          },
        ],
      },
    ],
  },
  drilling_raid: {
    id: "drilling_raid",
    name: "穿孔急襲",
    attributes: ["earth"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.95,
            variance: 0.23,
          },
        ],
      },
    ],
  },
  revenge_horn: {
    id: "revenge_horn",
    name: "復讐の角葬",
    attributes: ["earth"],
    category: "physical",
    effects: [
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "counter",
            duration: 2,
            params: {
              type: "counter",
              requireDamage: true,
              canCounterOnDeath: false,
              nullifyCategories: ["breath", "physical", "magic"],
              counterCategories: ["physical"],
              maxCounterCount: 1,
              counterActionsToAttacker: [
                {
                  type: "damage",
                  multiplier: 4.5,
                },
              ],
              counterActionsToSelf: [
                {
                  type: "remove_status_effect",
                  statusEffectIds: ["charged_attack"],
                  sourceSkillIds: ["revenge_horn"],
                  chance: 1,
                },
              ],
            },
          },

          {
            type: "apply_status_effect",
            statusEffectId: "charged_attack",
            duration: 2,
            chance: 1,
            params: {
              type: "charged_attack",
              skillId: "revenge_horn_failure",
              canMoveWhileCharge: false,
            },
          },
        ],
      },
    ],
  },
  revenge_horn_failure: {
    id: "revenge_horn_failure",
    name: "復讐の角葬・拡散",
    attributes: ["earth"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 0.5,
          },
        ],
      },
    ],
  },
  ice_breath: {
    id: "ice_breath",
    name: "アイスブレス",
    attributes: ["ice"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.2,
          },
        ],
      },
    ],
  },
  diamonddust_breath: {
    id: "diamonddust_breath",
    name: "ダイヤモンドダストの息",
    attributes: ["ice"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.7,
          },
        ],
      },
    ],
  },
  true_absolute_zero_scream: {
    id: "true_absolute_zero_scream",
    name: "真・アブソリュート・ゼロ・スクリーム",
    attributes: ["ice"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 2.5,
          },
        ],
      },
    ],
  },
  freezing_breath: {
    id: "freezing_breath",
    name: "凍てつく息",
    attributes: ["ice"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
            duration: 1,
            chance: 0.3,
          },
        ],
      },
    ],
  },
  frozen_breath: {
    id: "frozen_breath",
    name: "フローズンブレス",
    attributes: ["ice"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 0.85,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
            duration: 1,
            chance: 0.3,
          },
        ],
      },
    ],
  },
  crush_ice: {
    id: "crush_ice",
    name: "カチワリゴオリ",
    attributes: ["ice"],
    category: "physical",
    effects: [
      {
        target: { type: "random_enemies", count: 1, allowDuplicate: true },
        actions: [
          {
            type: "damage",
            multiplier: 2.3,
          },
        ],
      },
    ],
  },
  cold_frozen_ray: {
    id: "cold_frozen_ray",
    name: "コールドフローズンレイ",
    attributes: ["ice"],
    category: "breath",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 3,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
            duration: 1,
            chance: 0.5,
          },
        ],
      },
    ],
  },
  mermaid_rhapsody: {
    id: "mermaid_rhapsody",
    name: "マーメイドラプソディ",
    attributes: ["water"],
    category: "magic",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1,
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "speed_change",
            params: {
              type: "speed_change",
              change: {
                kind: "multiplier",
                value: 1.3,
              },
            },
          },
        ],
      },
    ],
  },
  photon_breath: {
    id: "photon_breath",
    name: "フォトンブレス",
    attributes: ["none"],
    category: "breath",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 2.2,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "confusion",
            duration: 1,
            chance: 0.3,
          },
        ],
      },
    ],
  },
  optical_laser: {
    id: "optical_laser",
    name: "オプティカルレーザー",
    attributes: ["heat"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 4,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_physical",
            chance: 0.3,
          },
        ],
      },
    ],
  },
  octopus_ink: {
    id: "octopus_ink",
    name: "タコスミ",
    attributes: ["none"],
    category: "breath",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "seal_physical",
            chance: 0.6,
          },
        ],
      },
    ],
  },
  octopus_trap: {
    id: "octopus_trap",
    name: "オクトパストラップ!",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "counter",
            duration: 5,
            params: {
              type: "counter",
              requireDamage: true,
              canCounterOnDeath: false,
              nullifyCategories: ["breath", "physical", "magic"],
              counterCategories: ["breath", "physical", "magic"],
              maxCounterCount: 3,
              counterActionsToAttacker: [],
              counterActionsToSelf: [],
            },
          },
        ],
      },
    ],
  },
  death: {
    id: "death",
    name: "デス",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "instant_death",
            chance: 0.6,
          },
        ],
      },
    ],
  },
  gentle_preach: {
    id: "gentle_preach",
    name: "やさしい説教",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
            chance: 0.9,
          },
        ],
      },
    ],
  },
  big_swing: {
    id: "big_swing",
    name: "ビッグスウィング",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.4,
          },
        ],
      },
    ],
  },
  very_super_rounding_punch: {
    id: "very_super_rounding_punch",
    name: "とてもすごいグルグルパンチ",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          { type: "damage", multiplier: 3.5 },
          {
            type: "apply_status_effect",
            statusEffectId: "confusion",
            chance: 1,
          },
        ],
      },
    ],
  },
  surprise_box: {
    id: "surprise_box",
    name: "びっくりばこ",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: { type: "random_enemies", count: 1, allowDuplicate: false },
        actions: [
          {
            type: "random_action",
            chance: 0.9,
            actions: [
              {
                type: "apply_status_effect",
                statusEffectId: "poison",
              },
              {
                type: "apply_status_effect",
                statusEffectId: "paralysis",
              },
              {
                type: "apply_status_effect",
                statusEffectId: "confusion",
              },
              {
                type: "apply_status_effect",
                statusEffectId: "seal_physical",
              },
              {
                type: "apply_status_effect",
                statusEffectId: "seal_magic",
              },
              {
                type: "apply_status_effect",
                statusEffectId: "seal_breath",
              },
            ],
          },
        ],
      },
    ],
  },
  song_samsara: {
    id: "song_samsara",
    name: "輪音転唱",
    attributes: ["ice"],
    category: "magic",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "heal_block",
            duration: 3,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "frostbite",
            duration: 3,
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "charged_attack",
            duration: 2,
            chance: 1,
            params: {
              type: "charged_attack",
              skillId: "song_samsara_2",
              canMoveWhileCharge: false,
            },
          },
        ],
      },
    ],
  },
  song_samsara_2: {
    id: "song_samsara_2",
    name: "輪音転唱・2番",
    attributes: ["ice"],
    category: "magic",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "frostbite",
            duration: 3,
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "charged_attack",
            duration: 2,
            chance: 1,
            params: {
              type: "charged_attack",
              skillId: "song_samsara_3",
              canMoveWhileCharge: false,
            },
          },
        ],
      },
    ],
  },
  song_samsara_3: {
    id: "song_samsara_3",
    name: "輪音転唱・3番",
    attributes: ["ice"],
    category: "magic",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 2,
          },
        ],
      },
    ],
  },
  voltex_combo_sword: {
    id: "voltex_combo_sword",
    name: "澄渦連撃剣",
    attributes: ["water"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1.5,
          },
          {
            type: "damage",
            multiplier: 1.1,
          },
          {
            type: "damage",
            multiplier: 1,
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "speed_change",
            params: {
              type: "speed_change",
              change: {
                kind: "flat",
                value: 20,
              },
            },
          },
        ],
      },
    ],
  },
  divine_punishment_azure_fang_dragon_sword: {
    id: "divine_punishment_azure_fang_dragon_sword",
    name: "神罰・蒼牙竜剣陣",
    attributes: ["water"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.5,
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "attack_change",
            params: {
              type: "attack_change",
              change: {
                kind: "flat",
                value: 20,
              },
            },
          },
        ],
      },
    ],
  },
  dark_breath: {
    id: "dark_breath",
    name: "闇のいき",
    attributes: ["none"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.365,
          },
        ],
      },
    ],
  },
  demise_breath: {
    id: "demise_breath",
    name: "終焉のいき",
    attributes: ["none"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 2,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_magic",
            chance: 0.15,
          },
        ],
      },
    ],
  },
  ragnarok_sequentia: {
    id: "ragnarok_sequentia",
    name: "ラグナロク・セクエンツィア",
    attributes: ["none"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.89,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "curse",
            duration: 3,
            chance: 0.3,
          },
        ],
      },
    ],
  },
  white_breath: {
    id: "white_breath",
    name: "ホワイトブレス",
    attributes: ["none"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.284,
          },
        ],
      },
    ],
  },
  holy_breath: {
    id: "holy_breath",
    name: "ホーリーブレス",
    attributes: ["none"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "conditional_action",

            conditions: {
              species: ["undead"],
            },
            matchedActions: [
              {
                type: "damage",
                multiplier: 2.0865,
              },
            ],
            unmatchedActions: [
              {
                type: "damage",
                multiplier: 1.391,
              },
            ],
          },
        ],
      },
    ],
  },
  flash: {
    id: "flash",
    name: "フラッシュ",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 0.42,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_physical",
            chance: 0.2,
          },
        ],
      },
    ],
  },
  mystical_white_cocoon: {
    id: "mystical_white_cocoon",
    name: "輝く神秘の繭",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: {
          type: "all_allies",
          includeSelf: true,
        },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "blessing",
            params: {
              type: "blessing",
              attackMultiplier: 0.6,
            },
          },
          {
            type: "apply_status_effect",
            statusEffectId: "defense_change",
            category: "benefit",
            duration: 99,
            params: {
              type: "defense_change",
              multiplier: 0.5,
            },
          },
          {
            type: "apply_status_effect",
            statusEffectId: "instant_death_immunity",
          },
        ],
      },
    ],
  },
  pop_noise: {
    id: "pop_noise",
    name: "ポップ・ノイズ",
    attributes: ["ice"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 2.5,
          },
        ],
      },
    ],
  },
  vecci_world_tour: {
    id: "vecci_world_tour",
    name: "ヴェッチ・ワールドツアー",
    attributes: ["ice"],
    category: "magic",
    effects: [
      {
        target: { type: "all_allies", includeSelf: true },
        actions: [
          {
            type: "heal",
            increaseMaxHp: true,
            amount: 120,
          },
        ],
      },
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "command_change",
            duration: 1,
            params: {
              type: "command_change",
              skillId: "miss",
              count: 3,
            },
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "charged_attack",
            duration: 2,
            chance: 1,
            params: {
              type: "charged_attack",
              skillId: "vecci_world_tour_2",
              canMoveWhileCharge: false,
            },
          },
        ],
      },
    ],
  },
  vecci_world_tour_2: {
    id: "vecci_world_tour_2",
    name: "ヴェッチ・ワールドツアー・2番",
    attributes: ["ice"],
    category: "magic",
    effects: [
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "attack_change",
            duration: 2,
            params: {
              type: "attack_change",
              change: {
                kind: "multiplier",
                value: 1.8,
              },
            },
          },

          {
            type: "apply_status_effect",
            statusEffectId: "speed_change",
            duration: 2,
            params: {
              type: "speed_change",
              change: {
                kind: "multiplier",
                value: 1.8,
              },
            },
          },
        ],
      },
      {
        target: { type: "all_allies", includeSelf: false },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "attack_change",
            duration: 1,
            params: {
              type: "attack_change",
              change: {
                kind: "multiplier",
                value: 1.8,
              },
            },
          },

          {
            type: "apply_status_effect",
            statusEffectId: "speed_change",
            duration: 1,
            params: {
              type: "speed_change",
              change: {
                kind: "multiplier",
                value: 1.8,
              },
            },
          },
        ],
      },

      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "command_change",
            duration: 1,
            params: {
              type: "command_change",
              skillId: "miss",
              count: 3,
            },
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "charged_attack",
            duration: 2,
            chance: 1,
            params: {
              type: "charged_attack",
              skillId: "vecci_world_tour_3",
              canMoveWhileCharge: false,
            },
          },
        ],
      },
    ],
  },
  vecci_world_tour_3: {
    id: "vecci_world_tour_3",
    name: "ヴェッチ・ワールドツアー・3番",
    attributes: ["ice"],
    category: "magic",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: "2.1+(actorTeamAliveCount-1)*0.5",
          },
          {
            type: "remove_status_effect",
            statusEffectIds: ["command_change"],
            sourceSkillIds: ["vecci_world_tour", "vecci_world_tour_2"],
          },
        ],
      },
    ],
  },
  senrinbou: {
    id: "senrinbou",
    name: "千隣亡",
    attributes: ["poison"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 2.2,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "petrification",
            chance: 0.1,
          },
        ],
      },
    ],
  },

  wakugouku: {
    id: "wakugouku",
    name: "惑業苦",
    attributes: ["earth"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1.5,
          },
        ],
      },
    ],
  },
  zigokudou: {
    id: "zigokudou",
    name: "地獄道",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: {
          type: "single_enemy",
        },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "damage_chain",
            params: {
              type: "damage_chain",
              multiplier: 1,
            },
          },
        ],
      },
      {
        target: { type: "none" },
        actions: [
          {
            type: "extra_action",
          },
        ],
      },
    ],
  },
  issai_kaiku: {
    id: "issai_kaiku",
    name: "一切皆苦",
    attributes: ["earth"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1.9,
          },
          {
            type: "change_reel",
            amount: -1,
          },
        ],
      },
    ],
  },
  mugen_zigoku: {
    id: "mugen_zigoku",
    name: "無間地獄",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "all_units", includeSelf: false },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "damage_chain",
            params: {
              type: "damage_chain",
              multiplier: 1,
            },
          },
        ],
      },
      {
        target: {
          type: "self",
        },
        actions: [
          {
            type: "heal",
            amount: 300,
            increaseMaxHp: true,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "damage_chain",
            duration: 3,
            params: {
              type: "damage_chain",
              multiplier: 1,
            },
          },
        ],
      },
      {
        target: { type: "none" },
        actions: [
          {
            type: "extra_action",
          },
        ],
      },
    ],
  },
  holy_sword: {
    id: "holy_sword",
    name: "ホーリーソード",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "conditional_action",

            conditions: {
              species: ["undead", "demon"],
            },
            matchedActions: [
              {
                type: "damage",
                multiplier: 3.638,
              },
            ],
            unmatchedActions: [
              {
                type: "damage",
                multiplier: 2.033,
              },
            ],
          },
        ],
      },
    ],
  },
  exorcism_sword: {
    id: "exorcism_sword",
    name: "エクソシズムソード",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "conditional_action",

            conditions: {
              species: ["undead", "demon"],
            },
            matchedActions: [
              {
                type: "damage",
                multiplier: 4.173,
              },
            ],
            unmatchedActions: [
              {
                type: "damage",
                multiplier: 2.568,
              },
            ],
          },
        ],
      },
    ],
  },
  heavens_sword: {
    id: "heavens_sword",
    name: "ヘブンズソード",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "conditional_action",

            conditions: {
              species: ["undead", "demon"],
            },
            matchedActions: [
              {
                type: "damage",
                multiplier: 5.243,
              },
            ],
            unmatchedActions: [
              {
                type: "damage",
                multiplier: 3.103,
              },
            ],
          },
        ],
      },
    ],
  },
  sanctuary_sword: {
    id: "sanctuary_sword",
    name: "サンクチュアリソード",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "conditional_action",

            conditions: {
              species: ["undead", "demon"],
            },
            matchedActions: [
              {
                type: "damage",
                multiplier: 6.313,
              },
            ],
            unmatchedActions: [
              {
                type: "damage",
                multiplier: 3.745,
              },
            ],
          },
        ],
      },
    ],
  },
  holy_rite: {
    id: "holy_rite",
    name: "神聖なる祭儀",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: { type: "all_allies", includeSelf: true },
        actions: [
          {
            type: "conditional_action",

            conditions: {
              species: ["knight", "angel", "mage"],
            },
            matchedActions: [
              {
                type: "apply_status_effect",
                statusEffectId: "attack_change",
                params: {
                  type: "attack_change",
                  stackingMode: "always_stack",
                  change: {
                    kind: "flat",
                    value: 30,
                  },
                },
              },
            ],
            unmatchedActions: [],
          },
          {
            type: "replace_skill_on_target",
            fromSkillId: "attack_power1",
            toSkillId: "holy_sword",
          },
          {
            type: "replace_skill_on_target",
            fromSkillId: "attack_critical",
            toSkillId: "exorcism_sword",
          },
          {
            type: "replace_skill_on_target",
            fromSkillId: "attack_lethal",
            toSkillId: "heavens_sword",
          },
        ],
      },
    ],
  },
  grand_parade: {
    id: "grand_parade",
    name: "大行侵",
    attributes: ["earth"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 2.5,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "confusion",
            chance: 0.1,
          },
        ],
      },
    ],
  },
  dua_rhythm: {
    id: "dua_rhythm",
    name: "DUA・RHYTHM",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: {
          type: "none",
        },
        actions: [
          {
            type: "summon",
            targetTeam: "self_team",
            unitId: "girime_summon",
          },
          {
            type: "summon",
            targetTeam: "self_team",
            unitId: "girime_summon",
          },
        ],
      },
      {
        target: { type: "all_allies", includeSelf: true },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "attack_change",
            params: {
              type: "attack_change",
              change: {
                kind: "flat",
                value: 70,
              },
            },
          },
          {
            type: "apply_status_effect",
            statusEffectId: "trance",
          },
        ],
      },
    ],
  },
  run_around: {
    id: "run_around",
    name: "はしりまわり",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "random_enemies", count: 3, allowDuplicate: true },
        actions: [
          {
            type: "damage",
            multiplier: 0.55,
            variance: 0.18,
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "speed_change",
            params: {
              type: "speed_change",
              change: {
                kind: "flat",
                value: 12,
              },
            },
          },
        ],
      },
    ],
  },
  rampage: {
    id: "rampage",
    name: "あばれまわり",
    attributes: ["earth"],
    category: "physical",
    effects: [
      {
        target: { type: "random_enemies", count: 4, allowDuplicate: true },
        actions: [
          {
            type: "damage",
            multiplier: 0.7,
            variance: 0.35,
          },
        ],
      },
    ],
  },
  roaring_thunder_sprint: {
    id: "roaring_thunder_sprint",
    name: "轟雷激走",
    attributes: ["thunder"],
    category: "physical",
    effects: [
      {
        target: { type: "random_enemies", count: 6, allowDuplicate: true },
        actions: [
          {
            type: "damage",
            multiplier: 0.5,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
            chance: 0.3,
          },
        ],
      },
    ],
  },
  death_roulette_II: {
    id: "death_roulette_II",
    name: "デスルーレットII",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: {
          type: "random_all_units",
          count: 2,
          allowDuplicate: true,
          includeSelf: true,
        },
        actions: [
          {
            type: "instant_death",
          },
        ],
      },
    ],
  },
  poison_gus: {
    id: "poison_gus",
    name: "毒ガス",
    attributes: ["poison"],
    category: "magic",
    effects: [
      {
        target: { type: "all_units" },
        actions: [
          {
            type: "conditional_action",
            conditions: {
              statusEffectIds: ["poison"],
            },
            matchedActions: [
              {
                type: "apply_status_effect",
                statusEffectId: "strong_poison",
                chance: 0.6,
              },
            ],
            unmatchedActions: [
              {
                type: "apply_status_effect",
                statusEffectId: "poison",
                chance: 0.6,
              },
            ],
          },
        ],
      },
    ],
  },
  suicide_attack: {
    id: "suicide_attack",
    name: "玉砕攻撃",
    attributes: ["poison"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 4,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "poison",
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "reduce_hp_rate",
            rate: 1,
          },
        ],
      },
    ],
  },
  soul_scythe_thunder: {
    id: "soul_scythe_thunder",
    name: "ソウルサイズ・雷",
    attributes: ["thunder"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 1,
          },
          {
            type: "damage",
            multiplier: 1,
          },
        ],
      },
    ],
  },
  fetter_of_causality: {
    id: "fetter_of_causality",
    name: "因果の枷",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.47,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "heal_block",
          },
        ],
      },
    ],
  },
  urge_of_the_underworld: {
    id: "urge_of_the_underworld",
    name: "黄泉の衝動",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "conditional_action",

            conditions: {
              statusEffectIds: ["curse"],
            },
            matchedActions: [
              {
                type: "instant_death",
              },
            ],
            unmatchedActions: [
              {
                type: "reduce_hp_rate",
                rate: 0.66,
              },
              {
                type: "apply_status_effect",
                statusEffectId: "heal_block",
                duration: 99,
              },
            ],
          },
        ],
      },
    ],
  },
  trieb_of_the_underworld: {
    id: "trieb_of_the_underworld",
    name: "黄泉の欲動",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "conditional_action",

            conditions: {
              statusEffectIds: ["curse"],
            },
            matchedActions: [
              {
                type: "instant_death",
              },
            ],
            unmatchedActions: [
              {
                type: "reduce_hp_rate",
                rate: 0.75,
              },
              {
                type: "apply_status_effect",
                statusEffectId: "heal_block",
                duration: 99,
              },
            ],
          },
        ],
      },
    ],
  },
  beating_thrashing: {
    id: "beating_thrashing",
    name: "打打擲",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 2.4,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "confusion",
            duration: 1,
            chance: 0.5,
          },
        ],
      },
    ],
  },
  torture_chamber_of_love_and_hate: {
    id: "torture_chamber_of_love_and_hate",
    name: "愛憎の拷問部屋",
    attributes: ["none"],
    category: "physical",
    effects: [
      {
        target: { type: "random_enemies", count: 1, allowDuplicate: true },
        actions: [
          {
            type: "damage",
            multiplier: 3,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "poison",
            chance: 0.6,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "paralysis",
            chance: 0.6,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_physical",
            chance: 0.6,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_magic",
            chance: 0.6,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "blessing",
            params: {
              type: "blessing",
              attackMultiplier: 0.5,
            },
            chance: 0.6,
          },
        ],
      },
    ],
  },
  void_sword: {
    id: "void_sword",
    name: "虚空剣",
    attributes: ["wind"],
    category: "physical",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "damage",
            multiplier: 4,
          },
        ],
      },
      {
        target: { type: "self" },
        actions: [
          {
            type: "reduce_hp_rate",
            rate: 0.4,
          },
        ],
      },
    ],
  },
  dragon_summon: {
    id: "dragon_summon",
    name: "ドラゴン召喚★★★★",
    attributes: ["none"],
    category: "magic",
    effects: [
      {
        target: {
          type: "none",
        },
        actions: [
          {
            type: "summon",
            targetTeam: "self_team",
            species: ["dragon"],
          },
        ],
      },
    ],
  },
  star_collapsion: {
    id: "star_collapsion",
    name: "崩壊星",
    attributes: ["wind"],
    category: "magic",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "random_action",
            actions: [
              {
                type: "damage",
                multiplier: 4,
              },
              {
                type: "apply_status_effect",
                statusEffectId: "curse",
                duration: 1,
              },
              {
                type: "instant_death",
              },
            ],
          },
        ],
      },
    ],
  },
  clay_burst: {
    id: "clay_burst",
    name: "クレイバースト",
    attributes: ["earth"],
    category: "magic",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.4,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "attack_change",
            category: "harmful",
            params: {
              type: "attack_change",
              change: {
                kind: "multiplier",
                value: 0.9,
              },
            },
          },
          {
            type: "apply_status_effect",
            statusEffectId: "pursuit",
            params: {
              type: "pursuit",
              actions: [
                {
                  type: "apply_status_effect",
                  statusEffectId: "attack_change",
                  category: "harmful",
                  params: {
                    type: "attack_change",
                    stackingMode: "always_stack",
                    change: {
                      kind: "multiplier",
                      value: 0.9,
                    },
                  },
                },
              ],
            },
          },
        ],
      },
    ],
  },
  vastila_tempest: {
    id: "vastila_tempest",
    name: "ヴァスティラ・テンペスト",
    attributes: ["earth", "thunder"],
    category: "magic",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.5,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "seal_physical",
            chance: 0.5,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "pursuit",
            params: {
              type: "pursuit",
              actions: [
                {
                  type: "apply_status_effect",
                  statusEffectId: "defense_change",
                  duration: 99,
                  params: {
                    type: "defense_change",
                    stackingMode: "always_stack",
                    multiplier: 1.15,
                  },
                },
              ],
            },
          },
        ],
      },
    ],
  },
  breath_of_decadal_petrifaction: {
    id: "breath_of_decadal_petrifaction",
    name: "十年石化の息",
    attributes: ["earth"],
    category: "breath",
    effects: [
      {
        target: { type: "all_enemies" },
        actions: [
          {
            type: "damage",
            multiplier: 1.3,
          },
          {
            type: "apply_status_effect",
            statusEffectId: "petrification",
            chance: 0.25,
          },
        ],
      },
    ],
  },

  acquisition: {
    id: "acquisition",
    name: "買収",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: { type: "single_enemy" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "brainwash",
          },
        ],
      },
    ],
  },
  maneuvering_of_billionaire: {
    id: "maneuvering_of_billionaire",
    name: "大富豪の根回し",
    attributes: ["none"],
    category: "none",
    effects: [
      {
        target: { type: "follower_enemies" },
        actions: [
          {
            type: "apply_status_effect",
            statusEffectId: "confusion",
            duration: 2,
          },
        ],
      },
    ],
  },
};
