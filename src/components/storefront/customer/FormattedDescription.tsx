"use client";

import React from "react";
import {
  parseFormattedDescription,
  type InlineSegment,
} from "@/lib/formatProductDescription";

function renderSegments(segments: InlineSegment[]) {
  return segments.map((seg, idx) => {
    if (seg.type === "bold") {
      return (
        <strong key={idx} className="font-bold text-neutral-950">
          {seg.text}
        </strong>
      );
    }
    if (seg.type === "italic") {
      return (
        <em key={idx} className="italic">
          {seg.text}
        </em>
      );
    }
    if (seg.type === "bold-italic") {
      return (
        <strong key={idx} className="font-bold italic text-neutral-950">
          {seg.text}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
  });
}

export function FormattedDescription({
  text,
  className = "text-sm text-neutral-600 leading-relaxed space-y-2",
}: {
  text: string | null | undefined;
  className?: string;
}) {
  const blocks = parseFormattedDescription(text);
  if (blocks.length === 0) return null;

  return (
    <div className={className}>
      {blocks.map((block, idx) => {
        if (block.type === "list") {
          return (
            <ul key={idx} className="list-disc pl-5 space-y-1">
              {block.items.map((itemSegs, liIdx) => (
                <li key={liIdx}>{renderSegments(itemSegs)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx} className="whitespace-pre-line">
            {renderSegments(block.segments)}
          </p>
        );
      })}
    </div>
  );
}
