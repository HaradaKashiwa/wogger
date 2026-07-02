import type { StackTrace } from "@wogger/types";

export type StackParser = (stack?: string) => StackTrace;

/** V8 / Node / Workers stack format: `at fn (file:line:col)` */
export const parseV8Stack: StackParser = (stack) => {
  if (!stack) return { frames: [] };

  const lines = stack.split("\n").slice(1);
  const frames = lines
    .map((line) => {
      const match = line.trim().match(/at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/);
      if (!match) return null;
      return {
        function: match[1] ?? "<anonymous>",
        filename: match[2],
        lineno: Number(match[3]),
        colno: Number(match[4]),
        in_app: true,
      };
    })
    .filter((frame): frame is NonNullable<typeof frame> => frame !== null);

  return { frames: frames.reverse() };
};
