import type {
  Attribute,
  Gender,
  ItemId,
  SkillId,
  Species,
  UnitId,
} from "./common";
import type {
  AutoBattleSpecialPolicyMode,
  AutoBattleTargetPolicyMode,
} from "./autoBattle";

export interface UnitDefaultAutoBattleTargetException {
  skillId: SkillId;
  mode: AutoBattleTargetPolicyMode;
}

export interface UnitDefaultAutoBattleTargetSettings {
  mode: AutoBattleTargetPolicyMode;
  exceptions?: UnitDefaultAutoBattleTargetException[];
}

export interface UnitDefaultAutoBattleTactics {
  enemy?: UnitDefaultAutoBattleTargetSettings;
  ally?: UnitDefaultAutoBattleTargetSettings;
  special?: {
    mode: AutoBattleSpecialPolicyMode;
  };
}

export interface UnitDefinition {
  id: UnitId;
  name: string;

  maxHp: number;
  attack: number;
  speed: number;

  species: Species;
  attribute: Attribute;
  gender: Gender;

  reels: SkillId[][];

  specialSkillId: SkillId;

  specialGaugeConsumption?: number;

  /**
   * ユニット選択時に自動選択するアイテム。
   *
   * 未指定の場合:
   * ・初回表示ではitems.tsの先頭アイテム
   * ・選択画面上でユニットを変更した場合は、
   *   現在選択中のアイテムを維持する
   */
  defaultItemId?: ItemId;

  /**
   * オート対戦であらかじめ選択される戦術。
   *
   * 優先順位の中身と必殺技方針の条件対象位置は登録しない。
   * 優先順位は leader → left → right、条件対象位置はその枠の
   * 自分以外の先頭位置を初期値とし、戦術選択画面で手動変更できる。
   */
  defaultAutoBattleTactics?: UnitDefaultAutoBattleTactics;
}
