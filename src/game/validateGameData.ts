import type {
  UnitDefaultAutoBattleTargetSettings,
  UnitDefinition,
} from "../types/unit";
import type { EffectAction, SkillDefinition } from "../types/skill";
import {
  attributeLabels,
  genderLabels,
  speciesLabels,
} from "../types/common";
import {
  autoBattleSpecialPolicyModes,
  autoBattleTargetPolicyModes,
} from "../types/autoBattle";
import { validateDamageMultiplierFormula } from "./damageFormula";

export function validateGameData(
  units: UnitDefinition[],
  skills: Record<string, SkillDefinition>,
): string[] {
  const errors: string[] = [];

  for (const unit of units) {
    for (const [reelIndex, reel] of unit.reels.entries()) {
      if (reel.length !== 6) {
        errors.push(
          `${unit.name} の ${reelIndex + 1} 番目のリールが6枠ではありません。現在 ${reel.length} 枠です。`,
        );
      }

      for (const skillId of reel) {
        if (!skills[skillId]) {
          errors.push(
            `${unit.name} のリールに未定義の技ID "${skillId}" があります。`,
          );
        }
      }
    }

    if (!skills[unit.specialSkillId]) {
      errors.push(
        `${unit.name} の必殺技ID "${unit.specialSkillId}" が未定義です。`,
      );
    }

    if (unit.reels.length > 4) {
      errors.push(
        `${unit.name} のリール数が4を超えています。現在 ${unit.reels.length} 個です。`,
      );
    }

    validateUnitDefaultAutoBattleTactics(unit, skills, errors);
  }

  const unitIds = new Set(
    units.map((unit) => {
      return unit.id;
    }),
  );

  for (const skill of Object.values(skills)) {
    for (const [effectIndex, effect] of skill.effects.entries()) {
      validateEffectActions(
        effect.actions,
        skill,
        effectIndex,
        unitIds,
        errors,
        "actions",
      );
    }
  }

  return errors;
}

function validateUnitDefaultAutoBattleTactics(
  unit: UnitDefinition,
  skills: Record<string, SkillDefinition>,
  errors: string[],
): void {
  const tactics = unit.defaultAutoBattleTactics;

  if (!tactics) {
    return;
  }

  const validateTargetSettings = (
    sideLabel: string,
    settings: UnitDefaultAutoBattleTargetSettings | undefined,
  ): void => {
    if (!settings) {
      return;
    }

    if (!autoBattleTargetPolicyModes.includes(settings.mode)) {
      errors.push(
        `${unit.name} のオート対戦デフォルト戦術（${sideLabel}対象）の対象方針 "${settings.mode}" が不正です。`,
      );
    }

    if (
      settings.exceptions !== undefined &&
      !Array.isArray(settings.exceptions)
    ) {
      errors.push(
        `${unit.name} のオート対戦デフォルト戦術（${sideLabel}対象）の例外が配列ではありません。`,
      );
      return;
    }

    const seenSkillIds = new Set<string>();

    for (const exception of settings.exceptions ?? []) {
      if (!skills[exception.skillId]) {
        errors.push(
          `${unit.name} のオート対戦デフォルト戦術（${sideLabel}対象）の例外に未定義の技ID "${exception.skillId}" があります。`,
        );
      }

      if (!autoBattleTargetPolicyModes.includes(exception.mode)) {
        errors.push(
          `${unit.name} のオート対戦デフォルト戦術（${sideLabel}対象）の例外技 "${exception.skillId}" の対象方針 "${exception.mode}" が不正です。`,
        );
      }

      if (seenSkillIds.has(exception.skillId)) {
        errors.push(
          `${unit.name} のオート対戦デフォルト戦術（${sideLabel}対象）の例外技 "${exception.skillId}" が重複しています。`,
        );
      }

      seenSkillIds.add(exception.skillId);
    }
  };

  validateTargetSettings("敵", tactics.enemy);
  validateTargetSettings("味方", tactics.ally);

  if (
    tactics.special &&
    !autoBattleSpecialPolicyModes.includes(tactics.special.mode)
  ) {
    errors.push(
      `${unit.name} のオート対戦デフォルト戦術の必殺技方針 "${tactics.special.mode}" が不正です。`,
    );
  }
}

function validateEffectActions(
  actions: EffectAction[],
  skill: SkillDefinition,
  effectIndex: number,
  unitIds: Set<string>,
  errors: string[],
  actionPath: string,
  inPursuit = false,
): void {
  for (const [actionIndex, action] of actions.entries()) {
    const currentPath = `${actionPath}[${actionIndex}]`;

    if (
      inPursuit &&
      (action.type === "summon" ||
        action.type === "extra_action" ||
        action.type === "replace_used_skill")
    ) {
      errors.push(
        `${skill.name} のエフェクト${effectIndex + 1}、${currentPath}の${action.type}は追撃で実行できません。`,
      );
    }

    switch (action.type) {
      case "damage": {
        if (typeof action.multiplier === "string") {
          const error = validateDamageMultiplierFormula(action.multiplier);

          if (error) {
            errors.push(
              `${skill.name} のエフェクト${effectIndex + 1}、${currentPath}のmultiplier式が不正です: ${error}`,
            );
          }
        }

        break;
      }

      case "apply_status_effect": {
        const params = action.params;

        if (params?.type === "counter") {
          validateEffectActions(
            params.counterActionsToAttacker,
            skill,
            effectIndex,
            unitIds,
            errors,
            `${currentPath}.params.counterActionsToAttacker`,
          );

          validateEffectActions(
            params.counterActionsToSelf,
            skill,
            effectIndex,
            unitIds,
            errors,
            `${currentPath}.params.counterActionsToSelf`,
          );
        }

        if (params?.type === "pursuit") {
          if (!Array.isArray(params.actions)) {
            errors.push(
              `${skill.name} のエフェクト${effectIndex + 1}、${currentPath}.params.actionsが追撃の実行効果配列ではありません。`,
            );
          } else {
            validateEffectActions(
              params.actions,
              skill,
              effectIndex,
              unitIds,
              errors,
              `${currentPath}.params.actions`,
              true,
            );
          }
        }

        break;
      }

      case "summon": {
        if (action.unitId !== undefined && !unitIds.has(action.unitId)) {
          errors.push(
            `${skill.name} のエフェクト${effectIndex + 1}、${currentPath}に未定義の召喚ユニットID "${action.unitId}" があります。`,
          );
        }

        if (
          action.targetTeam !== "self_team" &&
          action.targetTeam !== "opponent_team"
        ) {
          errors.push(
            `${skill.name} のエフェクト${effectIndex + 1}、${currentPath}のtargetTeamが不正です。`,
          );
        }

        validateSummonConditionArray(
          action.species,
          Object.keys(speciesLabels),
          "species",
          skill,
          effectIndex,
          currentPath,
          errors,
        );

        validateSummonConditionArray(
          action.genders,
          Object.keys(genderLabels),
          "genders",
          skill,
          effectIndex,
          currentPath,
          errors,
        );

        validateSummonConditionArray(
          action.attributes,
          Object.keys(attributeLabels),
          "attributes",
          skill,
          effectIndex,
          currentPath,
          errors,
        );

        if (
          action.rank !== undefined &&
          (typeof action.rank !== "number" ||
            !Number.isInteger(action.rank) ||
            action.rank < 0)
        ) {
          errors.push(
            `${skill.name} のエフェクト${effectIndex + 1}、${currentPath}.rankは0以上の整数で指定してください。`,
          );
        }

        validateEffectActions(
          action.actions ?? [],
          skill,
          effectIndex,
          unitIds,
          errors,
          `${currentPath}.actions`,
          inPursuit,
        );

        break;
      }

      case "change_special_gauge": {
        if (
          action.targetTeam !== "self_team" &&
          action.targetTeam !== "opponent_team"
        ) {
          errors.push(
            `${skill.name} のエフェクト${effectIndex + 1}、${currentPath}のtargetTeamが不正です。`,
          );
        }

        break;
      }

      case "random_action": {
        validateEffectActions(
          action.actions,
          skill,
          effectIndex,
          unitIds,
          errors,
          `${currentPath}.actions`,
          inPursuit,
        );

        break;
      }

      case "conditional_action": {
        validateEffectActions(
          action.matchedActions,
          skill,
          effectIndex,
          unitIds,
          errors,
          `${currentPath}.matchedActions`,
          inPursuit,
        );

        validateEffectActions(
          action.unmatchedActions,
          skill,
          effectIndex,
          unitIds,
          errors,
          `${currentPath}.unmatchedActions`,
          inPursuit,
        );

        break;
      }

      default:
        break;
    }
  }
}

function validateSummonConditionArray(
  value: string[] | undefined,
  allowedValues: string[],
  conditionName: string,
  skill: SkillDefinition,
  effectIndex: number,
  actionPath: string,
  errors: string[],
): void {
  if (value === undefined) {
    return;
  }

  if (!Array.isArray(value)) {
    errors.push(
      `${skill.name} のエフェクト${effectIndex + 1}、${actionPath}.${conditionName}が配列ではありません。`,
    );

    return;
  }

  const seen = new Set<string>();

  for (const entry of value) {
    if (typeof entry !== "string" || !allowedValues.includes(entry)) {
      errors.push(
        `${skill.name} のエフェクト${effectIndex + 1}、${actionPath}.${conditionName}に不正な値 "${String(entry)}" があります。`,
      );
      continue;
    }

    if (seen.has(entry)) {
      errors.push(
        `${skill.name} のエフェクト${effectIndex + 1}、${actionPath}.${conditionName}に重複した値 "${entry}" があります。`,
      );
    }

    seen.add(entry);
  }
}
