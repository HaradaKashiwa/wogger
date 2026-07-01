import { useState } from "react";
import { Copy } from "@phosphor-icons/react";
import { Button } from "@cloudflare/kumo/components/button";
import { cn } from "@/lib/cn";

export function CopyableId({
  value,
  label,
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (copied) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {label ? (
        <span className="text-kumo-subtle text-xs uppercase tracking-wide">
          {label}
        </span>
      ) : null}
      <code className="font-mono text-xs text-kumo-subtle">{value}</code>
      <Button variant="ghost" size="sm" onClick={copy} aria-label="复制">
        <Copy size={16} />
      </Button>
      {copied ? (
        <span className="text-kumo-success text-xs">已复制</span>
      ) : null}
    </div>
  );
}
