import type { BattleUnit } from "../types/battle";
import type { TeamSide } from "../types/common";
import { getEffectiveAttack, getEffectiveSpeed } from "./statChanges";

export const DAMAGE_FORMULA_VARIABLE_NAMES = [
  "actorMaxHp",
  "actorHp",
  "actorAttack",
  "actorSpeed",
  "actorTeamAliveCount",
  "targetMaxHp",
  "targetHp",
  "targetAttack",
  "targetSpeed",
  "targetTeamAliveCount",
  "enemyTeamAliveCount",
] as const;

export type DamageFormulaVariableName =
  (typeof DAMAGE_FORMULA_VARIABLE_NAMES)[number];

export type DamageFormulaVariables = Record<DamageFormulaVariableName, number>;

export type TeamAliveCounts = Record<TeamSide, number>;

type FormulaNode =
  | { type: "number"; value: number }
  | { type: "variable"; name: string }
  | {
      type: "unary";
      operator: "+" | "-";
      operand: FormulaNode;
    }
  | {
      type: "binary";
      operator: "+" | "-" | "*" | "/";
      left: FormulaNode;
      right: FormulaNode;
    }
  | {
      type: "function";
      name: "max" | "min";
      args: FormulaNode[];
    };

type Token =
  | { type: "number"; value: number }
  | { type: "identifier"; value: string }
  | { type: "symbol"; value: "+" | "-" | "*" | "/" | "(" | ")" | "," }
  | { type: "eof" };

class FormulaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FormulaError";
  }
}

const parsedFormulaCache = new Map<string, FormulaNode>();

export function createDamageFormulaVariables(
  actor: BattleUnit,
  target: BattleUnit,
  aliveCounts: TeamAliveCounts,
): DamageFormulaVariables {
  return {
    actorMaxHp: actor.maxHp,
    actorHp: actor.currentHp,
    actorAttack: getEffectiveAttack(actor),
    actorSpeed: getEffectiveSpeed(actor),
    actorTeamAliveCount: aliveCounts[actor.side],
    targetMaxHp: target.maxHp,
    targetHp: target.currentHp,
    targetAttack: getEffectiveAttack(target),
    targetSpeed: getEffectiveSpeed(target),
    targetTeamAliveCount: aliveCounts[target.side],
    enemyTeamAliveCount: aliveCounts[actor.side === "ally" ? "enemy" : "ally"],
  };
}

export function evaluateDamageMultiplier(
  multiplier: number | string,
  variables: DamageFormulaVariables,
): number {
  const value =
    typeof multiplier === "number"
      ? multiplier
      : evaluateFormulaNode(parseFormula(multiplier), variables);

  if (!Number.isFinite(value)) {
    throw new FormulaError("計算結果が有限数ではありません。");
  }

  return value;
}

export function validateDamageMultiplierFormula(
  expression: string,
): string | null {
  try {
    const node = parseFormula(expression);

    for (const variableName of collectVariableNames(node)) {
      if (!isDamageFormulaVariableName(variableName)) {
        return `未定義の変数 "${variableName}" です。`;
      }
    }

    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function isDamageFormulaVariableName(
  name: string,
): name is DamageFormulaVariableName {
  return (DAMAGE_FORMULA_VARIABLE_NAMES as readonly string[]).includes(name);
}

function parseFormula(expression: string): FormulaNode {
  const cached = parsedFormulaCache.get(expression);

  if (cached) {
    return cached;
  }

  const node = parseTokens(tokenize(expression));

  parsedFormulaCache.set(expression, node);

  return node;
}

function tokenize(expression: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;

  while (index < expression.length) {
    const character = expression[index];

    if (/\s/.test(character)) {
      index++;
      continue;
    }

    if (/[0-9.]/.test(character)) {
      const match = expression
        .slice(index)
        .match(/^(?:\d+(?:\.\d*)?|\.\d+)/);

      if (!match) {
        throw new FormulaError(
          `位置${index + 1}の数値リテラルが不正です。`,
        );
      }

      const value = Number(match[0]);

      if (!Number.isFinite(value)) {
        throw new FormulaError(
          `位置${index + 1}の数値リテラルが有限数ではありません。`,
        );
      }

      tokens.push({ type: "number", value });
      index += match[0].length;
      continue;
    }

    if (/[A-Za-z_]/.test(character)) {
      const start = index;
      index++;

      while (
        index < expression.length &&
        /[A-Za-z0-9_]/.test(expression[index])
      ) {
        index++;
      }

      tokens.push({
        type: "identifier",
        value: expression.slice(start, index),
      });
      continue;
    }

    if ("+-*/(),".includes(character)) {
      tokens.push({
        type: "symbol",
        value: character as "+" | "-" | "*" | "/" | "(" | ")" | ",",
      });
      index++;
      continue;
    }

    throw new FormulaError(
      `位置${index + 1}に使用できない文字 "${character}" があります。`,
    );
  }

  tokens.push({ type: "eof" });

  return tokens;
}

function parseTokens(tokens: Token[]): FormulaNode {
  let index = 0;

  function peek(): Token {
    return tokens[index];
  }

  function consume(): Token {
    return tokens[index++];
  }

  function parseExpression(): FormulaNode {
    let left = parseTerm();

    while (true) {
      const token = peek();

      if (
        token.type === "symbol" &&
        (token.value === "+" || token.value === "-")
      ) {
        consume();
        const right = parseTerm();
        left = {
          type: "binary",
          operator: token.value,
          left,
          right,
        };
        continue;
      }

      return left;
    }
  }

  function parseTerm(): FormulaNode {
    let left = parseUnary();

    while (true) {
      const token = peek();

      if (
        token.type === "symbol" &&
        (token.value === "*" || token.value === "/")
      ) {
        consume();
        const right = parseUnary();
        left = {
          type: "binary",
          operator: token.value,
          left,
          right,
        };
        continue;
      }

      return left;
    }
  }

  function parseUnary(): FormulaNode {
    const token = peek();

    if (
      token.type === "symbol" &&
      (token.value === "+" || token.value === "-")
    ) {
      consume();

      return {
        type: "unary",
        operator: token.value,
        operand: parseUnary(),
      };
    }

    return parsePrimary();
  }

  function parsePrimary(): FormulaNode {
    const token = peek();

    if (token.type === "number") {
      consume();

      return {
        type: "number",
        value: token.value,
      };
    }

    if (token.type === "identifier") {
      consume();

      const next = peek();

      if (next.type === "symbol" && next.value === "(") {
        if (token.value !== "max" && token.value !== "min") {
          throw new FormulaError(
            `未対応の関数 "${token.value}" です。使用できる関数は max, min です。`,
          );
        }

        consume();

        const args: FormulaNode[] = [];
        const firstArgumentToken = peek();

        if (
          firstArgumentToken.type === "symbol" &&
          firstArgumentToken.value === ")"
        ) {
          throw new FormulaError(
            `${token.value}() には1個以上の引数が必要です。`,
          );
        }

        while (true) {
          args.push(parseExpression());

          const separator = peek();

          if (separator.type === "symbol" && separator.value === ",") {
            consume();
            continue;
          }

          break;
        }

        const close = peek();

        if (close.type !== "symbol" || close.value !== ")") {
          throw new FormulaError(
            `${token.value}() の引数が ")" で閉じられていません。`,
          );
        }

        consume();

        return {
          type: "function",
          name: token.value,
          args,
        };
      }

      return {
        type: "variable",
        name: token.value,
      };
    }

    if (token.type === "symbol" && token.value === "(") {
      consume();

      const node = parseExpression();
      const close = peek();

      if (close.type !== "symbol" || close.value !== ")") {
        throw new FormulaError('"(" が ")" で閉じられていません。');
      }

      consume();

      return node;
    }

    throw new FormulaError("式の途中に数値・変数・括弧以外の要素があります。");
  }

  const node = parseExpression();

  if (peek().type !== "eof") {
    throw new FormulaError("式の末尾に余分な要素があります。");
  }

  return node;
}

function evaluateFormulaNode(
  node: FormulaNode,
  variables: DamageFormulaVariables,
): number {
  switch (node.type) {
    case "number":
      return node.value;

    case "variable": {
      if (!Object.prototype.hasOwnProperty.call(variables, node.name)) {
        throw new FormulaError(`未定義の変数 "${node.name}" です。`);
      }

      const value = variables[node.name as DamageFormulaVariableName];

      if (!Number.isFinite(value)) {
        throw new FormulaError(
          `変数 "${node.name}" の値が有限数ではありません。`,
        );
      }

      return value;
    }

    case "unary": {
      const value = evaluateFormulaNode(node.operand, variables);

      return node.operator === "-" ? -value : value;
    }

    case "binary": {
      const left = evaluateFormulaNode(node.left, variables);
      const right = evaluateFormulaNode(node.right, variables);

      switch (node.operator) {
        case "+":
          return left + right;

        case "-":
          return left - right;

        case "*":
          return left * right;

        case "/":
          if (right === 0) {
            throw new FormulaError("0で除算されています。");
          }

          return left / right;
      }
    }

    case "function": {
      if (node.args.length === 0) {
        throw new FormulaError(
          `${node.name}() には1個以上の引数が必要です。`,
        );
      }

      const values = node.args.map((arg) => {
        return evaluateFormulaNode(arg, variables);
      });

      return node.name === "max" ? Math.max(...values) : Math.min(...values);
    }
  }
}

function collectVariableNames(node: FormulaNode): string[] {
  switch (node.type) {
    case "number":
      return [];

    case "variable":
      return [node.name];

    case "unary":
      return collectVariableNames(node.operand);

    case "binary":
      return [
        ...collectVariableNames(node.left),
        ...collectVariableNames(node.right),
      ];

    case "function":
      return node.args.flatMap((arg) => {
        return collectVariableNames(arg);
      });
  }
}
