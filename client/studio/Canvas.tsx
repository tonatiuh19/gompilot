import { useEffect, useRef, useState } from "react";
import type Konva from "konva";
import { Ellipse, Image as KImage, Layer, Rect, Stage, Text, Transformer } from "react-konva";
import { DESIGN_SIZES, type DesignDoc, type DesignLayer } from "@shared/api";
import { SAFE } from "./doc";

function useImage(src: string) {
  const [img, setImg] = useState<HTMLImageElement>();
  useEffect(() => {
    const el = new window.Image();
    el.crossOrigin = "anonymous"; // without it the canvas is tainted and can't be exported
    el.onload = () => setImg(el);
    el.src = src;
    return () => {
      el.onload = null;
    };
  }, [src]);
  return img;
}
function Picture({ src, ...p }: { src: string } & Record<string, unknown>) {
  return <KImage image={useImage(src)} {...(p as any)} />;
}

export default function Canvas({ doc, selected, onSelect, onChange, guides, stageRef }: { doc: DesignDoc; selected: string | null; onSelect: (id: string | null) => void; onChange: (id: string, patch: Partial<DesignLayer>) => void; guides: boolean; stageRef: React.RefObject<Konva.Stage> }) {
  const box = useRef<HTMLDivElement>(null);
  const tr = useRef<Konva.Transformer>(null);
  const { w, h } = DESIGN_SIZES[doc.format];
  const [avail, setAvail] = useState(420);
  const [fonts, setFonts] = useState(0);
  useEffect(() => {
    const measure = () => setAvail(box.current?.clientWidth || 420);
    measure();
    // The box, not the window: columns also change width when the layout stacks.
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    if (box.current) ro?.observe(box.current);
    return () => ro?.disconnect();
  }, []);
  // Canvas text doesn't redraw by itself when a web font arrives.
  const families = [...new Set(doc.layers.flatMap((l) => (l.type === "text" ? [l.fontFamily] : [])))].join("|");
  useEffect(() => {
    void Promise.all(families.split("|").filter(Boolean).map((f) => document.fonts?.load(`700 40px "${f}"`))).then(() => setFonts((n) => n + 1), () => undefined);
  }, [families]);
  const scale = Math.min(avail / w, 640 / h);
  useEffect(() => {
    const node = selected ? stageRef.current?.findOne(`#${selected}`) : null;
    tr.current?.nodes(node ? [node] : []);
    tr.current?.getLayer()?.batchDraw();
  }, [selected, doc, stageRef]);

  return (
    <div ref={box} className="w-full min-w-0 overflow-hidden">
      <Stage ref={stageRef} width={w * scale} height={h * scale} scaleX={scale} scaleY={scale} className="mx-auto w-fit shadow-xl" onMouseDown={(e) => e.target.name() === "bg" && onSelect(null)} onTouchStart={(e) => e.target.name() === "bg" && onSelect(null)}>
        <Layer key={fonts}>
          <Rect name="bg" width={w} height={h} fill={doc.background} />
          {doc.layers.map((l) => {
            const common = {
              id: l.id, x: l.x, y: l.y, rotation: l.rotation, draggable: true,
              onMouseDown: () => onSelect(l.id), onTouchStart: () => onSelect(l.id),
              onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => onChange(l.id, l.type === "ellipse" ? { x: Math.round(e.target.x() - l.width / 2), y: Math.round(e.target.y() - l.height / 2) } : { x: Math.round(e.target.x()), y: Math.round(e.target.y()) }),
              onTransformEnd: (e: Konva.KonvaEventObject<Event>) => {
                const n = e.target;
                const [sx, sy] = [n.scaleX(), n.scaleY()];
                n.scale({ x: 1, y: 1 });
                const rotation = Math.round(n.rotation());
                if (l.type === "text") {
                  // Corners scale the letters; the side handles only change where lines break.
                  const corner = Math.abs(sy - 1) > 0.001;
                  onChange(l.id, { x: n.x(), y: n.y(), rotation, width: Math.max(80, Math.round(l.width * sx)), ...(corner ? { fontSize: Math.max(12, Math.round(l.fontSize * sy)) } : {}) });
                } else {
                  const width = Math.max(10, Math.round(l.width * sx));
                  const height = Math.max(10, Math.round(l.height * sy));
                  onChange(l.id, { rotation, width, height, ...(l.type === "ellipse" ? { x: n.x() - width / 2, y: n.y() - height / 2 } : { x: n.x(), y: n.y() }) });
                }
              },
            };
            if (l.type === "text") return <Text key={l.id} {...common} text={l.text} width={l.width} fontSize={l.fontSize} fontFamily={l.fontFamily} fontStyle={l.bold ? "bold" : "normal"} align={l.align} fill={l.fill} lineHeight={1.08} />;
            if (l.type === "image") return <Picture key={l.id} {...common} src={l.src} width={l.width} height={l.height} opacity={l.opacity} />;
            if (l.type === "ellipse") return <Ellipse key={l.id} {...common} x={l.x + l.width / 2} y={l.y + l.height / 2} radiusX={l.width / 2} radiusY={l.height / 2} fill={l.fill} opacity={l.opacity} />;
            return <Rect key={l.id} {...common} width={l.width} height={l.height} cornerRadius={l.radius} fill={l.fill} opacity={l.opacity} />;
          })}
        </Layer>
        <Layer name="chrome">
          {guides ? <Rect listening={false} x={SAFE.side} y={doc.format === "story" ? SAFE.top : SAFE.side} width={w - SAFE.side * 2} height={doc.format === "story" ? h - SAFE.top - SAFE.bottom : h - SAFE.side * 2} stroke="#f5269b" strokeWidth={3} dash={[18, 14]} /> : null}
          <Transformer ref={tr} rotateEnabled anchorSize={14} anchorCornerRadius={7} borderStroke="#0c8097" anchorStroke="#0c8097" />
        </Layer>
      </Stage>
    </div>
  );
}

/** Full-resolution JPEG of the design, without guides or handles. */
export async function exportJpeg(stage: Konva.Stage, doc: DesignDoc, name: string): Promise<File> {
  const chrome = stage.findOne(".chrome");
  chrome?.hide();
  try {
    const url = stage.toDataURL({ mimeType: "image/jpeg", quality: 0.93, pixelRatio: DESIGN_SIZES[doc.format].w / stage.width() });
    const bytes = Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0));
    return new File([bytes], `${name.replace(/[^\p{L}\p{N}]+/gu, "-") || "design"}.jpg`, { type: "image/jpeg" });
  } finally {
    chrome?.show();
  }
}
