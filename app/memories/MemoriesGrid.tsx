"use client";

import { useState, useRef, useEffect } from "react";

export type OrderItem = { pathname: string; day?: string; caption?: string | null };
export type DayInfo = { id: string; label: string; date: string; subtitle?: string };
type BlobItem = { url: string; pathname: string; day?: string; caption?: string };

function isVideo(pathname: string) {
  return pathname.endsWith(".mp4") || pathname.endsWith(".mov") || pathname.endsWith(".MP4") || pathname.endsWith(".MOV");
}

function Lightbox({ url, pathname, caption, index, total, onClose, onPrev, onNext }: {
  url: string; pathname: string; caption?: string; index: number; total: number;
  onClose: () => void; onPrev: () => void; onNext: () => void;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      e.stopImmediatePropagation();
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") onPrev();
      if (e.key === "ArrowRight") onNext();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onPrev, onNext]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.92)" }}
      onClick={onClose}
    >
      {isVideo(pathname) ? (
        <video
          src={url}
          controls
          autoPlay
          playsInline
          className="object-contain"
          style={{ width: "auto", height: "auto", maxWidth: "85vw", maxHeight: caption ? "82vh" : "90vh" }}
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={url}
          alt={caption || ""}
          className="object-contain"
          style={{ width: "auto", height: "auto", maxWidth: "85vw", maxHeight: caption ? "82vh" : "90vh", minWidth: "min(85vw, 600px)", minHeight: "min(70vh, 400px)" }}
          onClick={(e) => e.stopPropagation()}
          draggable={false}
        />
      )}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-white text-lg font-bold"
        style={{ background: "rgba(255,255,255,0.15)" }}
      >✕</button>
      {index > 0 && (
        <button
          onClick={(e) => { e.stopPropagation(); onPrev(); }}
          className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center text-white text-xl"
          style={{ background: "rgba(255,255,255,0.15)" }}
        >‹</button>
      )}
      {index < total - 1 && (
        <button
          onClick={(e) => { e.stopPropagation(); onNext(); }}
          className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center text-white text-xl"
          style={{ background: "rgba(255,255,255,0.15)" }}
        >›</button>
      )}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-center">
        {caption && (
          <p className="text-sm mb-1 px-4" style={{ color: "rgba(255,255,255,0.85)" }}>{caption}</p>
        )}
        <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>{index + 1} / {total}</p>
      </div>
    </div>
  );
}

export function AdminLock({ isAdmin, hidden }: { isAdmin: boolean; hidden?: boolean }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");

  if (hidden) return null;

  if (isAdmin) {
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <button
          onClick={() => {
            const url = new URL(window.location.href);
            url.searchParams.delete("admin");
            window.location.href = url.toString();
          }}
          className="w-9 h-9 rounded-full bg-white shadow-lg border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
          title="Exit admin"
        >🔓</button>
      </div>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (value.trim()) {
      const url = new URL(window.location.href);
      url.searchParams.set("admin", value.trim());
      window.location.href = url.toString();
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {open ? (
        <form onSubmit={submit} className="flex items-center gap-2 bg-white rounded-full shadow-lg px-3 py-2 border border-gray-200">
          <input
            autoFocus type="password" value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Admin secret"
            className="text-sm outline-none w-36 bg-transparent"
          />
          <button type="submit" className="text-xs font-semibold" style={{ color: "var(--color-ocean, #0077b6)" }}>Go</button>
          <button type="button" onClick={() => setOpen(false)} className="text-xs text-gray-400 hover:text-gray-600">✕</button>
        </form>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="w-9 h-9 rounded-full bg-white shadow-lg border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
          title="Admin"
        >🔒</button>
      )}
    </div>
  );
}

function formatDate(dateStr: string) {
  return dateStr.replace(/,\s*\d{4}$/, "");
}

export function MemoriesGrid({
  initialBlobs,
  isAdmin,
  isArchived: initialArchived,
  adminSecret,
  days,
  saveOrder,
  deletePhoto,
}: {
  initialBlobs: BlobItem[];
  isAdmin: boolean;
  isArchived: boolean;
  adminSecret: string;
  days: DayInfo[];
  saveOrder: (items: OrderItem[]) => Promise<void>;
  deletePhoto: (url: string, pathname: string, secret: string) => Promise<void>;
}) {
  const [isArchived, setIsArchived] = useState(initialArchived);
  const [archiving, setArchiving] = useState(false);
  const [blobs, setBlobs] = useState(initialBlobs);
  const [saving, setSaving] = useState(false);
  const [lightboxPathname, setLightboxPathname] = useState<string | null>(null);
  const [editingCaption, setEditingCaption] = useState<string | null>(null);
  const [captionDraft, setCaptionDraft] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [rotating, setRotating] = useState<Set<string>>(new Set());
  const [cacheBusts, setCacheBusts] = useState<Map<string, number>>(new Map());

  // Drag state
  const dragSrc = useRef<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ day: string | null; before: string | null } | null>(null);
  const scrollRaf = useRef<number | null>(null);

  // Auto-scroll while dragging near viewport edges
  useEffect(() => {
    const ZONE = 80;   // px from edge that triggers scroll
    const MAX_SPEED = 14; // px per frame at edge

    function onDragOver(e: DragEvent) {
      if (!dragSrc.current) return;
      const y = e.clientY;
      const h = window.innerHeight;
      let speed = 0;
      if (y < ZONE) speed = -MAX_SPEED * (1 - y / ZONE);
      else if (y > h - ZONE) speed = MAX_SPEED * (1 - (h - y) / ZONE);

      if (scrollRaf.current) cancelAnimationFrame(scrollRaf.current);
      if (speed !== 0) {
        const scroll = () => {
          window.scrollBy(0, speed);
          scrollRaf.current = requestAnimationFrame(scroll);
        };
        scrollRaf.current = requestAnimationFrame(scroll);
      }
    }

    function onDragEnd() {
      if (scrollRaf.current) { cancelAnimationFrame(scrollRaf.current); scrollRaf.current = null; }
    }

    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragend", onDragEnd);
    window.addEventListener("drop", onDragEnd);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragend", onDragEnd);
      window.removeEventListener("drop", onDragEnd);
      if (scrollRaf.current) cancelAnimationFrame(scrollRaf.current);
    };
  }, []);

  const canEdit = isAdmin && !isArchived;
  const isSelecting = selected.size > 0;

  async function toggleArchive() {
    if (!confirm(isArchived ? "Unarchive this trip? Uploads and edits will be re-enabled." : "Archive this trip? A backup will be saved and uploads/edits will be locked.")) return;
    setArchiving(true);
    try {
      const res = await fetch("/api/memories/archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret: adminSecret, trip_id: "portugal2026", archived: !isArchived }),
      });
      const data = await res.json();
      if (data.ok) setIsArchived(!isArchived);
      else alert("Archive failed: " + JSON.stringify(data));
    } finally {
      setArchiving(false);
    }
  }

  async function persist(next: BlobItem[]) {
    setSaving(true);
    try {
      await saveOrder(next.map(b => ({
        pathname: b.pathname,
        day: b.day ?? undefined,
        caption: b.caption ?? null,
      })));
    } finally {
      setSaving(false);
    }
  }

  function toggleSelect(pathname: string) {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(pathname)) next.delete(pathname);
      else next.add(pathname);
      return next;
    });
  }

  async function moveSelectedToDay(dayId: string | null) {
    const next = blobs.map(b =>
      selected.has(b.pathname) ? { ...b, day: dayId ?? undefined } : b
    );
    setBlobs(next);
    setSelected(new Set());
    await persist(next);
  }

  function handleDragStart(pathname: string) {
    dragSrc.current = pathname;
  }

  function handleDragOverPhoto(e: React.DragEvent, pathname: string, day: string | undefined) {
    e.preventDefault();
    e.stopPropagation();
    setDropTarget({ day: day ?? null, before: pathname });
  }

  function handleDragOverSection(e: React.DragEvent, dayId: string | null) {
    e.preventDefault();
    setDropTarget(prev => (prev?.before ? prev : { day: dayId, before: null }));
  }

  async function handleDrop(e: React.DragEvent, targetDay: string | null) {
    e.preventDefault();
    e.stopPropagation();
    const src = dragSrc.current;
    if (!src) return;

    const target = dropTarget;
    dragSrc.current = null;
    setDropTarget(null);

    const srcItem = blobs.find(b => b.pathname === src);
    if (!srcItem) return;

    const updated = { ...srcItem, day: targetDay ?? undefined };
    const without = blobs.filter(b => b.pathname !== src);

    let next: BlobItem[];
    if (target?.before) {
      const idx = without.findIndex(b => b.pathname === target.before);
      next = idx >= 0
        ? [...without.slice(0, idx), updated, ...without.slice(idx)]
        : [...without, updated];
    } else {
      const lastIdx = without.reduce<number>((last, b, i) =>
        (b.day ?? null) === targetDay ? i : last, -1);
      next = lastIdx >= 0
        ? [...without.slice(0, lastIdx + 1), updated, ...without.slice(lastIdx + 1)]
        : [...without, updated];
    }

    setBlobs(next);
    await persist(next);
  }

  async function handleSaveCaption(pathname: string) {
    const next = blobs.map(b =>
      b.pathname === pathname ? { ...b, caption: captionDraft.trim() || undefined } : b
    );
    setBlobs(next);
    setEditingCaption(null);
    await persist(next);
  }

  async function handleDelete(url: string, pathname: string) {
    if (!confirm("Delete this photo?")) return;
    try {
      await deletePhoto(url, pathname, adminSecret);
      setBlobs(prev => prev.filter(b => b.pathname !== pathname));
    } catch (e) {
      alert("Delete failed: " + (e instanceof Error ? e.message : String(e)));
    }
  }

  async function handleRotate(pathname: string, url: string, degrees: 90 | -90) {
    setRotating(prev => new Set(prev).add(pathname));
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = url; });

      const canvas = document.createElement("canvas");
      canvas.width = img.height;
      canvas.height = img.width;
      const ctx = canvas.getContext("2d")!;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((degrees * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);

      const blob = await new Promise<Blob>((res, rej) =>
        canvas.toBlob(b => b ? res(b) : rej(new Error("canvas toBlob failed")), "image/jpeg", 0.92)
      );

      const form = new FormData();
      form.append("secret", adminSecret);
      form.append("url", url);
      form.append("pathname", pathname);
      form.append("image", blob, pathname.split("/").pop() ?? "photo.jpg");

      const resp = await fetch("/api/memories/rotate", { method: "POST", body: form });
      const data = await resp.json();
      if (!data.ok) throw new Error(data.error ?? "rotate failed");

      const bust = Date.now();
      setBlobs(prev => prev.map(b => b.pathname === pathname ? { ...b, url: data.url } : b));
      setCacheBusts(prev => new Map(prev).set(pathname, bust));
    } catch (e) {
      alert("Rotate failed: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setRotating(prev => { const n = new Set(prev); n.delete(pathname); return n; });
    }
  }

  // Build day groups and unassigned
  const validDayIds = new Set(days.map(d => d.id));
  const grouped = days.map(day => ({
    ...day,
    items: blobs.filter(b => b.day === day.id),
  }));
  const unassigned = blobs.filter(b => !b.day || !validDayIds.has(b.day));

  // Flat ordered list for lightbox
  const allBlobs = [...grouped.flatMap(g => g.items), ...unassigned];

  function renderGrid(items: BlobItem[], dayId: string | null) {
    const isDragTarget = dropTarget?.day === dayId && !dropTarget.before;
    return (
      <div
        className="grid gap-3 min-h-[60px] rounded-xl transition-colors"
        style={{
          gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
          ...(isDragTarget && canEdit ? { background: "rgba(0,119,182,0.06)", outline: "2px dashed rgba(0,119,182,0.3)", outlineOffset: "4px" } : {}),
        }}
        onDragOver={(e) => handleDragOverSection(e, dayId)}
        onDrop={(e) => handleDrop(e, dayId)}
      >
        {items.map(blob => {
          const isDropBefore = dropTarget?.before === blob.pathname;
          const isDragging = dragSrc.current === blob.pathname;
          const isSelected = selected.has(blob.pathname);
          return (
            <div key={blob.pathname} className="relative flex flex-col">
              {isDropBefore && canEdit && (
                <div
                  className="absolute -left-1.5 top-0 bottom-0 w-1 rounded-full z-10"
                  style={{ background: "var(--color-ocean, #0077b6)" }}
                />
              )}
              <div
                className="relative group"
                draggable={canEdit && !isSelecting}
                onDragStart={() => handleDragStart(blob.pathname)}
                onDragOver={(e) => handleDragOverPhoto(e, blob.pathname, blob.day)}
                style={canEdit && !isSelecting ? { cursor: "grab", opacity: isDragging ? 0.35 : 1, transition: "opacity 0.15s" } : undefined}
              >
                {isVideo(blob.pathname) ? (
                  <video
                    src={blob.url}
                    muted
                    playsInline
                    preload="metadata"
                    className="w-full rounded-lg shadow-sm object-cover aspect-square"
                    style={{
                      cursor: "pointer",
                      ...(isSelected ? { outline: "3px solid var(--color-ocean, #0077b6)", outlineOffset: "2px" } : {}),
                    }}
                    draggable={false}
                    onClick={() => {
                      if (isSelecting && canEdit) { toggleSelect(blob.pathname); return; }
                      if (!isDragging) setLightboxPathname(blob.pathname);
                    }}
                  />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={blob.url + (cacheBusts.has(blob.pathname) ? "?r=" + cacheBusts.get(blob.pathname) : "")}
                    alt={blob.caption || ""}
                    className="w-full rounded-lg shadow-sm object-cover aspect-square"
                    style={{
                      cursor: "pointer",
                      ...(isSelected ? { outline: "3px solid var(--color-ocean, #0077b6)", outlineOffset: "2px" } : {}),
                    }}
                    loading="lazy"
                    draggable={false}
                    onClick={() => {
                      if (isSelecting && canEdit) { toggleSelect(blob.pathname); return; }
                      if (!isDragging) setLightboxPathname(blob.pathname);
                    }}
                  />
                )}
                {/* Play button overlay for videos */}
                {isVideo(blob.pathname) && (
                  <div
                    className="absolute inset-0 flex items-center justify-center pointer-events-none rounded-lg"
                    style={{ background: "rgba(0,0,0,0.18)" }}
                  >
                    <div
                      className="flex items-center justify-center rounded-full"
                      style={{ width: 44, height: 44, background: "rgba(255,255,255,0.82)" }}
                    >
                      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                        <polygon points="6,3 17,10 6,17" fill="#1a1a1a" />
                      </svg>
                    </div>
                  </div>
                )}
                {/* Selection checkbox in admin mode */}
                {canEdit && (
                  <button
                    onClick={(e) => { e.stopPropagation(); toggleSelect(blob.pathname); }}
                    className={`absolute bottom-2 left-2 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shadow transition-opacity ${isSelected || isSelecting ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
                    style={{
                      background: isSelected ? "var(--color-ocean, #0077b6)" : "rgba(255,255,255,0.85)",
                      color: isSelected ? "white" : "rgba(0,0,0,0.4)",
                    }}
                    title={isSelected ? "Deselect" : "Select"}
                  >{isSelected ? "✓" : "○"}</button>
                )}
                {canEdit && (
                  <>
                    <button
                      onClick={() => handleDelete(blob.url, blob.pathname)}
                      className="absolute top-2 right-2 w-7 h-7 rounded-full text-white text-sm font-bold flex items-center justify-center shadow opacity-0 group-hover:opacity-80 hover:!opacity-100 transition-opacity"
                      style={{ background: "rgba(180,30,30,0.85)" }}
                      title="Delete"
                    >✕</button>
                    <button
                      onClick={() => { setEditingCaption(blob.pathname); setCaptionDraft(blob.caption || ""); }}
                      className="absolute top-2 left-2 w-7 h-7 rounded-full text-white text-xs flex items-center justify-center shadow opacity-0 group-hover:opacity-80 hover:!opacity-100 transition-opacity"
                      style={{ background: "rgba(0,0,0,0.55)" }}
                      title="Edit caption"
                    >✏️</button>
                    {!isVideo(blob.pathname) && (
                      <>
                        <button
                          onClick={() => handleRotate(blob.pathname, blob.url, -90)}
                          disabled={rotating.has(blob.pathname)}
                          className="absolute bottom-2 right-9 w-7 h-7 rounded-full text-white text-sm flex items-center justify-center shadow opacity-0 group-hover:opacity-80 hover:!opacity-100 transition-opacity disabled:opacity-30"
                          style={{ background: "rgba(0,0,0,0.55)" }}
                          title="Rotate left"
                        >↺</button>
                        <button
                          onClick={() => handleRotate(blob.pathname, blob.url, 90)}
                          disabled={rotating.has(blob.pathname)}
                          className="absolute bottom-2 right-2 w-7 h-7 rounded-full text-white text-sm flex items-center justify-center shadow opacity-0 group-hover:opacity-80 hover:!opacity-100 transition-opacity disabled:opacity-30"
                          style={{ background: "rgba(0,0,0,0.55)" }}
                          title="Rotate right"
                        >↻</button>
                        {rotating.has(blob.pathname) && (
                          <div className="absolute inset-0 rounded-lg flex items-center justify-center" style={{ background: "rgba(0,0,0,0.45)" }}>
                            <span className="text-white text-xs">Rotating…</span>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>
              {editingCaption === blob.pathname ? (
                <div className="mt-1.5 px-0.5">
                  <textarea
                    autoFocus
                    value={captionDraft}
                    onChange={e => setCaptionDraft(e.target.value)}
                    className="w-full text-xs rounded-lg p-2 border border-gray-300 resize-none outline-none"
                    rows={2}
                    placeholder="Caption…"
                    onKeyDown={e => {
                      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSaveCaption(blob.pathname); }
                      if (e.key === "Escape") setEditingCaption(null);
                    }}
                  />
                  <div className="flex gap-1.5 mt-1">
                    <button
                      onClick={() => handleSaveCaption(blob.pathname)}
                      className="text-xs px-2.5 py-1 rounded-full font-medium"
                      style={{ background: "var(--color-ocean, #0077b6)", color: "white" }}
                    >Save</button>
                    <button onClick={() => setEditingCaption(null)} className="text-xs px-2.5 py-1 rounded-full text-gray-500 bg-gray-100">Cancel</button>
                  </div>
                </div>
              ) : blob.caption ? (
                <p
                  className="text-xs mt-1.5 text-center px-1 leading-snug"
                  style={{ color: "var(--color-slate, #2c3e50)", opacity: 0.65 }}
                >{blob.caption}</p>
              ) : null}
            </div>
          );
        })}
        {items.length === 0 && canEdit && (
          <div
            className="col-span-full rounded-xl border-2 border-dashed py-8 text-center text-xs"
            style={{ borderColor: isDragTarget ? "var(--color-ocean, #0077b6)" : "rgba(0,0,0,0.1)", color: isDragTarget ? "var(--color-ocean, #0077b6)" : "rgba(0,0,0,0.3)" }}
          >
            {isDragTarget ? "Drop here" : "No photos yet — drag to add"}
          </div>
        )}
      </div>
    );
  }

  const lightboxIndex = lightboxPathname !== null ? allBlobs.findIndex(b => b.pathname === lightboxPathname) : -1;
  const lightboxBlob = lightboxIndex >= 0 ? allBlobs[lightboxIndex] : null;

  return (
    <>
      {lightboxBlob && (
        <Lightbox
          url={lightboxBlob.url}
          pathname={lightboxBlob.pathname}
          caption={lightboxBlob.caption}
          index={lightboxIndex}
          total={allBlobs.length}
          onClose={() => setLightboxPathname(null)}
          onPrev={() => { const i = Math.max(0, lightboxIndex - 1); setLightboxPathname(allBlobs[i].pathname); }}
          onNext={() => { const i = Math.min(allBlobs.length - 1, lightboxIndex + 1); setLightboxPathname(allBlobs[i].pathname); }}
        />
      )}
      <AdminLock isAdmin={isAdmin} hidden={lightboxPathname !== null} />
      {isAdmin && !lightboxPathname && (
        <div className="fixed bottom-4 left-4 z-50">
          <button
            onClick={toggleArchive}
            disabled={archiving}
            className="flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium shadow-lg border transition-colors"
            style={isArchived
              ? { background: "#fff3cd", borderColor: "#e6a817", color: "#7d5200" }
              : { background: "white", borderColor: "#e5e7eb", color: "#6b7280" }
            }
            title={isArchived ? "Unarchive trip" : "Archive trip"}
          >
            {archiving ? "…" : isArchived ? "🔒 Archived" : "📦 Archive"}
          </button>
        </div>
      )}

      {/* Multi-select action bar */}
      {isSelecting && canEdit && (
        <div
          className="sticky top-0 z-40 mb-6 rounded-2xl px-4 py-3 flex flex-wrap items-center gap-2 shadow-lg"
          style={{ background: "var(--color-ocean, #0077b6)" }}
        >
          <span className="text-white text-sm font-medium mr-1">{selected.size} selected — Move to:</span>
          {days.map(d => (
            <button
              key={d.id}
              onClick={() => moveSelectedToDay(d.id)}
              className="text-xs px-3 py-1.5 rounded-full font-medium transition-colors hover:opacity-80"
              style={{ background: "rgba(255,255,255,0.2)", color: "white" }}
            >{d.label}</button>
          ))}
          <button
            onClick={() => moveSelectedToDay(null)}
            className="text-xs px-3 py-1.5 rounded-full font-medium transition-colors hover:opacity-80"
            style={{ background: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.7)" }}
          >Unassign</button>
          <button
            onClick={() => setSelected(new Set())}
            className="ml-auto text-xs px-3 py-1.5 rounded-full font-medium"
            style={{ background: "rgba(0,0,0,0.2)", color: "white" }}
          >Cancel</button>
        </div>
      )}

      {saving && (
        <p className="text-center text-xs mb-4" style={{ color: "var(--color-ocean, #0077b6)", opacity: 0.6 }}>Saving…</p>
      )}

      {/* Day sections */}
      {grouped.filter(group => group.items.length > 0 || canEdit).map(group => (
        <div key={group.id} className="mb-12">
          <div className="mb-4 pb-3 border-b flex items-center justify-between" style={{ borderColor: "rgba(0,119,182,0.15)" }}>
            <div>
              <h2 className="text-xl font-bold" style={{ color: "var(--color-ocean, #0077b6)" }}>
                {group.label} · {formatDate(group.date)}
              </h2>
              {group.subtitle && (
                <p className="text-sm mt-0.5" style={{ color: "var(--color-slate, #2c3e50)", opacity: 0.55 }}>
                  {group.subtitle}
                </p>
              )}
            </div>
            {/* Select all in this day */}
            {canEdit && group.items.length > 0 && (
              <button
                onClick={() => {
                  const allInDay = group.items.map(b => b.pathname);
                  const allSelected = allInDay.every(p => selected.has(p));
                  setSelected(prev => {
                    const next = new Set(prev);
                    if (allSelected) allInDay.forEach(p => next.delete(p));
                    else allInDay.forEach(p => next.add(p));
                    return next;
                  });
                }}
                className="text-xs px-2.5 py-1 rounded-full transition-colors"
                style={{ background: "rgba(0,119,182,0.08)", color: "var(--color-ocean, #0077b6)" }}
              >
                {group.items.every(b => selected.has(b.pathname)) ? "Deselect all" : "Select all"}
              </button>
            )}
          </div>
          {group.items.length === 0 && !canEdit ? (
            <p className="text-sm italic py-4" style={{ color: "var(--color-slate, #2c3e50)", opacity: 0.35 }}>
              No photos yet
            </p>
          ) : (
            renderGrid(group.items, group.id)
          )}
        </div>
      ))}

      {/* Unassigned */}
      {(unassigned.length > 0) && (
        <div className="mb-10">
          <div className="mb-4 pb-3 border-b flex items-center justify-between" style={{ borderColor: "rgba(0,0,0,0.08)" }}>
            <div>
              <h2 className="text-xl font-bold" style={{ color: "var(--color-slate, #2c3e50)", opacity: 0.4 }}>
                Unassigned
              </h2>
              <p className="text-xs mt-0.5" style={{ color: "var(--color-slate, #2c3e50)", opacity: 0.35 }}>
                Drag photos to a day above
              </p>
            </div>
            {canEdit && (
              <button
                onClick={() => {
                  const allInUnassigned = unassigned.map(b => b.pathname);
                  const allSelected = allInUnassigned.every(p => selected.has(p));
                  setSelected(prev => {
                    const next = new Set(prev);
                    if (allSelected) allInUnassigned.forEach(p => next.delete(p));
                    else allInUnassigned.forEach(p => next.add(p));
                    return next;
                  });
                }}
                className="text-xs px-2.5 py-1 rounded-full transition-colors"
                style={{ background: "rgba(0,119,182,0.08)", color: "var(--color-ocean, #0077b6)" }}
              >
                {unassigned.every(b => selected.has(b.pathname)) ? "Deselect all" : "Select all"}
              </button>
            )}
          </div>
          {renderGrid(unassigned, null)}
        </div>
      )}
    </>
  );
}
