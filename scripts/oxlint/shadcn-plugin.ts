// Oxlint JS plugin: keep apps/web on the shadcn/ui design tokens (ADR 0042).
// Registered in .oxlintrc.json as `shadcn`.

// Tailwind utilities that take a color.
const colorUtilities =
  "bg|text|border(?:-[xytrblse])?|ring|ring-offset|outline|fill|stroke|from|via|to|decoration|divide|placeholder|caret|accent|shadow|inset-shadow|inset-ring|drop-shadow";

// Tailwind's built-in palette. shadcn/ui colors come from CSS variables in index.css instead.
const palette =
  "slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

// A literal color written in brackets, e.g. bg-[#fff] or text-[oklch(0.5_0_0)].
const literalColor = String.raw`\[(?:#|rgba?\(|hsla?\(|oklch\(|oklab\(|lab\(|lch\(|color:)[^\]]*\]`;

const rawColorClass = new RegExp(
  String.raw`^(?:${colorUtilities})-(?:(?:${palette})-\d{2,3}|black|white|${literalColor})(?:\/\S+)?$`,
);

/** Returns the class names in `value` that use a raw color instead of a design token. */
export function findRawColorClasses(value: string): string[] {
  return value.split(/\s+/).filter((className) => {
    // Drop variants (hover:, md:, [&_svg]:), the important mark, and a negative sign.
    const utility = className
      .replace(/^(?:\[[^\]]*\]:|[^:[\]]+:)*/, "")
      .replace(/^!|!$/g, "")
      .replace(/^-/, "");
    return rawColorClass.test(utility);
  });
}

type Node = { type: string; value?: unknown };
type Context = { report(descriptor: { node: Node; message: string }): void };

function check(context: Context, node: Node, value: string) {
  for (const className of findRawColorClasses(value)) {
    context.report({
      node,
      message: `"${className}" uses a raw color. Use a shadcn/ui token from src/index.css instead (e.g. text-muted-foreground, border-border, text-destructive).`,
    });
  }
}

const plugin = {
  meta: { name: "shadcn" },
  rules: {
    "no-raw-color": {
      meta: {
        type: "problem",
        docs: { description: "Disallow Tailwind palette colors; use shadcn/ui design tokens." },
      },
      create(context: Context) {
        return {
          Literal(node: Node) {
            if (typeof node.value === "string") check(context, node, node.value);
          },
          TemplateElement(node: Node & { value: { raw: string } }) {
            check(context, node, node.value.raw);
          },
        };
      },
    },
  },
};

export default plugin;
