"use client";
import { useState } from "react";

/** Bearbeitbare Variante mit Live-Zeichenzähler (Emojis zählen als ein Zeichen; YouTube zählt Bytes). */
export function VariantFields({ title, caption, hashtags, titleMax, captionMax, unit, hashtagsMax, showTitle }: { title: string; caption: string; hashtags: string[]; titleMax?: number; captionMax: number; unit: "chars" | "bytes"; hashtagsMax?: number; showTitle: boolean }) {
  const [t, setT] = useState(title);
  const [c, setC] = useState(caption);
  const [h, setH] = useState(hashtags.join(" "));
  const tags = h.split(/[\s,#]+/).filter(Boolean);
  const full = [c.trim(), tags.map((x) => `#${x}`).join(" ")].filter(Boolean).join("\n\n");
  const count = (s: string) => (unit === "bytes" ? new TextEncoder().encode(s).length : [...new Intl.Segmenter("de", { granularity: "grapheme" }).segment(s)].length);
  const used = count(full);
  const over = captionMax > 0 && used > captionMax;
  return (
    <div className="space-y-3">
      {showTitle && (
        <div>
          <label className="label">Titel</label>
          <input name="title" className="input" value={t} onChange={(e) => setT(e.target.value)} />
          {titleMax && <p className={`hint ${count(t) > titleMax ? "font-semibold text-bad" : ""}`}>{count(t)} / {titleMax} Zeichen</p>}
        </div>
      )}
      {!showTitle && <input type="hidden" name="title" value={t} />}
      <div>
        <label className="label">Text</label>
        <textarea name="caption" className="input min-h-40" value={c} onChange={(e) => setC(e.target.value)} />
      </div>
      <div>
        <label className="label">Hashtags</label>
        <input name="hashtags" className="input" value={h} onChange={(e) => setH(e.target.value)} placeholder="ohne #, mit Leerzeichen getrennt" />
        <p className={`hint ${over || (hashtagsMax && tags.length > hashtagsMax) ? "font-semibold text-bad" : ""}`}>
          {captionMax > 0 ? `${used} / ${captionMax} ${unit === "bytes" ? "Bytes" : "Zeichen"} inkl. Hashtags` : "Dieses Format hat kein Textfeld."}
          {hashtagsMax ? ` · ${tags.length} / ${hashtagsMax} Hashtags` : ""}
        </p>
      </div>
    </div>
  );
}
