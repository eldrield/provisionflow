"use client";

interface AssetTagProps {
  tag: string;
}

export function AssetTag({ tag }: AssetTagProps) {
  return (
    <span className="font-mono bg-slate-700 text-slate-200 px-2 py-0.5 rounded text-xs">
      {tag}
    </span>
  );
}
