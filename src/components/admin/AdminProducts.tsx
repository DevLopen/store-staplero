import { adminBanks, adminLearningCourses } from "@/learning/api";
import { dateKey } from "@/pages/admin/productDates";
import ProductTermine from "@/pages/admin/ProductTermine";
import { useEffect, useState, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { ADM_NEW } from "@/pages/admin/AdminShell";
import "@/pages/admin/admin-products.css";
import {
  DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, rectSortingStrategy, useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus, Trash2, Loader2, ImagePlus, Image as ImageIcon, Star, MonitorPlay, Forklift, RefreshCw, Send, GripVertical, ChevronLeft, ChevronRight,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiUpload } from "@/api/http";
import { adminGetCourses } from "@/api/course.api";
import {
  adminGetProducts, adminCreateProduct, adminUpdateProduct, adminDeleteProduct, adminReorderProducts,
  adminGetNotifyRequests, adminMarkNotifyRequestDone, adminDeleteNotifyRequest, adminSendNotifyRequest, NotifyRequestItem,
} from "@/api/product.api";
import {
  Product, ProductType, emptyLocalizedText, emptyLocalizedList, LocalizedText, LocalizedList,
} from "@/types/product.types";
import { useConfirm, confirmDelete } from "@/components/ConfirmDialog";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

/** Kwota po niemiecku: „349 €”, „279,99 €” (grosze tylko wtedy, gdy są) */
const eur = (v: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }).format(v);
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
const overlayOpen = () => !!document.querySelector('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]');

const LANGS: { code: keyof LocalizedText; label: string }[] = [
  { code: "de", label: "Deutsch" },
  { code: "en", label: "English" },
  { code: "pl", label: "Polski" },
  { code: "uk", label: "Українська" },
];

interface LocationOption {
  _id: string;
  city: string;
  address: string;
  dates?: { id: string; startDate: string; endDate: string; time: string; availableSpots: number; languages?: string[]; productIds?: string[] }[];
}

interface CourseOption {
  _id: string;
  title: string;
}

type ProductForm = {
  type: ProductType;
  slug: string;
  title: LocalizedText;
  shortDescription: LocalizedText;
  description: LocalizedText;
  benefits: LocalizedList;
  thumbnailUrl: string;
  price: string;
  promoPrice: string;
  isPromoActive: boolean;
  priceUnit: "person" | "monthly";
  status: "draft" | "active";
  featured: boolean;
  courseId: string;
  locationIds: string[];
  includesOnlineAccess: boolean;
  linkedCourseId: string;
  onlineAccessDays: string;
  emailTemplate: string;
  durationDays: string;
};

const emptyForm = (): ProductForm => ({
  type: "normal",
  slug: "",
  title: emptyLocalizedText(),
  shortDescription: emptyLocalizedText(),
  description: emptyLocalizedText(),
  benefits: emptyLocalizedList(),
  thumbnailUrl: "",
  price: "",
  promoPrice: "",
  isPromoActive: false,
  priceUnit: "person",
  status: "draft",
  featured: false,
  courseId: "",
  locationIds: [],
  includesOnlineAccess: false,
  linkedCourseId: "",
  onlineAccessDays: "14",
  emailTemplate: "",
  durationDays: "",
});

const productToForm = (p: Product): ProductForm => ({
  type: p.type,
  slug: p.slug,
  title: { ...emptyLocalizedText(), ...p.title },
  shortDescription: { ...emptyLocalizedText(), ...p.shortDescription },
  description: { ...emptyLocalizedText(), ...p.description },
  benefits: { ...emptyLocalizedList(), ...p.benefits },
  thumbnailUrl: p.thumbnailUrl || "",
  price: String(p.price ?? ""),
  promoPrice: p.promoPrice != null ? String(p.promoPrice) : "",
  isPromoActive: p.isPromoActive,
  priceUnit: p.priceUnit,
  status: p.status,
  featured: p.featured,
  courseId: p.courseId || "",
  locationIds: p.locationIds || [],
  includesOnlineAccess: p.includesOnlineAccess,
  linkedCourseId: p.linkedCourseId || "",
  onlineAccessDays: p.onlineAccessDays ? String(p.onlineAccessDays) : "",
  emailTemplate: p.emailTemplate || "",
  durationDays: p.durationDays ? String(p.durationDays) : "",
});

/** Kafelek produktu, który można przeciągać za uchwyt, żeby zmienić kolejność w sklepie */
function SortableProduct({ id, children }: { id: string; children: (handle: React.ReactNode) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const handle = (
    <button
      type="button"
      {...attributes}
      {...listeners}
      className="pr-tool pr-grip"
      title="Ziehen, um die Reihenfolge im Shop zu ändern"
      aria-label="Reihenfolge ändern"
    >
      <GripVertical />
    </button>
  );
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "pr-slot is-drag" : "pr-slot"}
    >
      {children(handle)}
    </div>
  );
}

const AdminProducts = () => {
  const { toast } = useToast();
  const confirm = useConfirm();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [mailTemplates, setMailTemplates] = useState<Array<{ key: string; name: string }>>([]);
  const [notifyRequests, setNotifyRequests] = useState<NotifyRequestItem[]>([]);
  const [notifyLoading, setNotifyLoading] = useState(true);
  const [notifyTab, setNotifyTab] = useState<"waiting" | "notified">("waiting");
  const [sendingNotifyId, setSendingNotifyId] = useState<string | null>(null);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm());
  const [activeLang, setActiveLang] = useState<keyof LocalizedText>("de");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  // edycja = pełny widok w sekcji (isDialogOpen zostaje jako nazwa stanu, logika zapisu bez zmian)
  const [tried, setTried] = useState(false);
  const [imgOk, setImgOk] = useState("");   // adres obrazka, który się nie wczytał (podgląd pokazuje wtedy symbol)
  const snapshot = useRef("");
  const listScroll = useRef(0);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [crumb, setCrumb] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById("adm-actions")); setCrumb(document.getElementById("adm-crumb")); }, []);
  const dirty = isDialogOpen && JSON.stringify(form) !== snapshot.current;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const previous = products;
    const reordered = arrayMove(
      products,
      products.findIndex((p) => p._id === active.id),
      products.findIndex((p) => p._id === over.id)
    );
    setProducts(reordered);
    try {
      await adminReorderProducts(reordered.map((p) => p._id));
      toast({ title: "Reihenfolge gespeichert", description: "So erscheinen die Kurse jetzt im Shop." });
    } catch (err: any) {
      setProducts(previous);
      toast({ title: "Fehler", description: err.message || "Reihenfolge konnte nicht gespeichert werden", variant: "destructive" });
    }
  };

  const authH = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminGetProducts();
      setProducts(data.products);
    } catch (err: any) {
      toast({ title: "Fehler", description: err.message || "Produkte konnten nicht geladen werden", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const loadLocations = useCallback(() => {
    fetch(`${API_URL}/locations`)
      .then((res) => res.json())
      .then((data) => setLocations(Array.isArray(data) ? data : []))
      .catch(() => setLocations([]));
  }, []);

  useEffect(() => {
    loadLocations();

    // Online-Kurse (alt und neu) und Fragenkataloge: alle geben nach Zahlung Zugang über UserCourse (courseId)
    Promise.all([
      adminGetCourses().then((data) => data.courses.map((c: any) => ({ _id: c._id, title: c.title }))).catch(() => []),
      adminBanks().then((list) => list.map((b) => ({ _id: b.id, title: `Fragenkatalog: ${b.title.de ?? b.slug}` }))).catch(() => []),
      adminLearningCourses().then((list) => list.map((c) => ({ _id: c.id, title: `Online-Kurs (neu): ${c.title?.de ?? c.id}${c.status === "draft" ? " (nicht veröffentlicht)" : ""}` }))).catch(() => []),
    ]).then(([a, b, c]) => setCourses([...c, ...a, ...b]));

    // Szablony maili z potwierdzeniem rezerwacji (Admin → E-Mail-Vorlagen)
    fetch(`${API_URL}/admin/email-templates`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then((r) => r.json())
      .then((d) => setMailTemplates((d.templates || []).filter((t: any) => t.kind === "booking").map((t: any) => ({ key: t.key, name: t.name }))))
      .catch(() => setMailTemplates([]));
  }, []);

  const loadNotifyRequests = useCallback(async () => {
    setNotifyLoading(true);
    try {
      const data = await adminGetNotifyRequests();
      setNotifyRequests(data.requests);
    } catch {
      // cichy fallback — sekcja nie jest krytyczna dla reszty panelu
    } finally {
      setNotifyLoading(false);
    }
  }, []);

  useEffect(() => { loadNotifyRequests(); }, [loadNotifyRequests]);

  const handleMarkNotified = async (id: string) => {
    try {
      await adminMarkNotifyRequestDone(id);
      loadNotifyRequests();
    } catch (err: any) {
      toast({ title: "Fehler", description: err.message, variant: "destructive" });
    }
  };

  const handleSendNotifyRequest = async (id: string) => {
    setSendingNotifyId(id);
    try {
      await adminSendNotifyRequest(id);
      toast({ title: "E-Mail gesendet", description: "Die Person wurde über die aktuellen Termine informiert." });
      loadNotifyRequests();
    } catch (err: any) {
      toast({ title: "Nicht gesendet", description: err.message, variant: "destructive" });
    } finally {
      setSendingNotifyId(null);
    }
  };

  const handleDeleteNotifyRequest = async (id: string) => {
    const request = notifyRequests.find((r) => r._id === id);
    if (!(await confirmDelete(confirm, "Anfrage", `Die Anfrage von ${request?.email || "dieser Person"} wird gelöscht. Sie bekommt dann keine Benachrichtigung über neue Termine.`))) return;
    try {
      await adminDeleteNotifyRequest(id);
      loadNotifyRequests();
    } catch (err: any) {
      toast({ title: "Fehler", description: err.message, variant: "destructive" });
    }
  };

  const openEditor = (id: string | null, f: ProductForm) => {
    listScroll.current = window.scrollY;
    snapshot.current = JSON.stringify(f);
    setEditingId(id);
    setForm(f);
    setActiveLang("de");
    setTried(false);
    setIsDialogOpen(true);
    window.scrollTo({ top: 0 });
  };
  const openCreateDialog = () => openEditor(null, emptyForm());
  const openEditDialog = (product: Product) => openEditor(product._id, productToForm(product));
  const leaveEditor = () => {
    setIsDialogOpen(false);
    requestAnimationFrame(() => window.scrollTo({ top: listScroll.current }));
  };
  const closeEditor = async () => {
    if (dirty && !(await confirm({ title: "Änderungen verwerfen?", description: "Die Änderungen an diesem Produkt wurden noch nicht gespeichert.", confirmLabel: "Verwerfen", cancelLabel: "Weiter bearbeiten" }))) return;
    leaveEditor();
  };

  const updateLocalized = (
    field: "title" | "shortDescription" | "description",
    lang: keyof LocalizedText,
    value: string
  ) => {
    setForm((prev) => ({ ...prev, [field]: { ...prev[field], [lang]: value } }));
  };

  const updateBenefits = (lang: keyof LocalizedText, value: string) => {
    const lines = value.split("\n");
    setForm((prev) => ({ ...prev, benefits: { ...prev.benefits, [lang]: lines } }));
  };

  const toggleLocation = (locationId: string) => {
    setForm((prev) => ({
      ...prev,
      locationIds: prev.locationIds.includes(locationId)
        ? prev.locationIds.filter((id) => id !== locationId)
        : [...prev.locationIds, locationId],
    }));
  };

  const handleImageUpload = async (file: File) => {
    setIsUploadingImage(true);
    try {
      const result = await apiUpload(file);
      setForm((prev) => ({ ...prev, thumbnailUrl: result.url }));
    } catch (err: any) {
      toast({ title: "Fehler", description: err.message || "Bild-Upload fehlgeschlagen", variant: "destructive" });
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSave = async () => {
    setTried(true);
    if (!form.title.de && !form.title.en && !form.title.pl && !form.title.uk) {
      toast({ title: "Fehler", description: "Bitte geben Sie mindestens einen Titel ein", variant: "destructive" });
      return;
    }
    if (!form.price) {
      toast({ title: "Fehler", description: "Bitte geben Sie einen Preis ein", variant: "destructive" });
      return;
    }
    if (form.type === "online" && !form.courseId) {
      toast({ title: "Fehler", description: "Bitte wählen Sie den verknüpften Online-Kurs", variant: "destructive" });
      return;
    }
    if (form.isPromoActive && (!form.promoPrice || Number(form.promoPrice) >= Number(form.price))) {
      toast({ title: "Fehler", description: "Der Aktionspreis muss niedriger sein als der reguläre Preis", variant: "destructive" });
      return;
    }

    setIsSaving(true);
    try {
      const payload: Partial<Product> = {
        type: form.type,
        slug: form.slug || undefined,
        title: form.title,
        shortDescription: form.shortDescription,
        description: form.description,
        benefits: form.benefits,
        thumbnailUrl: form.thumbnailUrl || undefined,
        price: Number(form.price),
        promoPrice: form.promoPrice ? Number(form.promoPrice) : undefined,
        isPromoActive: form.isPromoActive,
        priceUnit: form.priceUnit,
        status: form.status,
        featured: form.featured,
        courseId: form.type === "online" ? form.courseId : undefined,
        locationIds: form.type === "normal" ? form.locationIds : [],
        includesOnlineAccess: form.type === "normal" ? form.includesOnlineAccess : false,
        linkedCourseId: form.type === "normal" && form.includesOnlineAccess ? form.linkedCourseId : undefined,
        emailTemplate: form.type === "normal" ? form.emailTemplate || null : null,
        onlineAccessDays: form.type === "normal" && form.includesOnlineAccess && Number(form.onlineAccessDays) > 0 ? Number(form.onlineAccessDays) : null,
        durationDays: form.type === "normal" && Number(form.durationDays) > 0 ? Number(form.durationDays) : null,
      } as any;

      if (editingId) {
        await adminUpdateProduct(editingId, payload);
        toast({ title: "Gespeichert", description: "Produkt wurde aktualisiert" });
      } else {
        const created: any = await adminCreateProduct(payload);
        const newId = created?._id ?? created?.product?._id;
        // neue Präsenzschulung: Editor bleibt offen, damit direkt Termine angelegt werden können
        if (form.type === "normal" && newId) {
          toast({ title: "Erstellt", description: "Jetzt können Sie Termine anlegen." });
          await loadProducts();
          snapshot.current = JSON.stringify(form);
          setEditingId(newId);
          setTried(false);
          return;
        }
        toast({ title: "Erstellt", description: "Produkt wurde erstellt" });
      }

      leaveEditor();
      loadProducts();
    } catch (err: any) {
      toast({ title: "Fehler", description: err.message || "Speichern fehlgeschlagen", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (product: Product) => {
    if (!(await confirmDelete(confirm, "Produkt", `Das Produkt „${product.title.de || product.title.en}“ wird gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.`))) return;
    try {
      await adminDeleteProduct(product._id);
      toast({ title: "Gelöscht", description: "Produkt wurde entfernt" });
      if (isDialogOpen) leaveEditor();
      loadProducts();
    } catch (err: any) {
      toast({ title: "Fehler", description: err.message || "Löschen fehlgeschlagen", variant: "destructive" });
    }
  };

  const toggleFeatured = async (product: Product) => {
    try {
      await adminUpdateProduct(product._id, { featured: !product.featured });
      loadProducts();
    } catch (err: any) {
      toast({ title: "Fehler", description: err.message, variant: "destructive" });
    }
  };

  // skróty: N = nowy produkt (lista), Esc = zamknij edycję, Strg+S = zapisz
  const keys = useRef({ open: isDialogOpen, close: closeEditor, save: handleSave, create: openCreateDialog });
  keys.current = { open: isDialogOpen, close: closeEditor, save: handleSave, create: openCreateDialog };
  useEffect(() => {
    const onNew = () => { if (!keys.current.open) keys.current.create(); };
    const onKey = (e: KeyboardEvent) => {
      if (!keys.current.open || overlayOpen()) return;
      if (e.key === "Escape") {
        if (typing(e.target)) { (e.target as HTMLElement).blur(); return; }
        e.preventDefault(); keys.current.close();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); keys.current.save(); }
    };
    window.addEventListener(ADM_NEW, onNew);
    // faza przechwytywania: lista rozwijana lub okno jest jeszcze otwarte, gdy sprawdzamy overlayOpen (Esc zamyka najpierw je)
    window.addEventListener("keydown", onKey, true);
    return () => { window.removeEventListener(ADM_NEW, onNew); window.removeEventListener("keydown", onKey, true); };
  }, []);

  /* ── dane pochodne do kart i podglądu ── */
  const today = new Date().toISOString().slice(0, 10);
  const titleOf = (p: Product) => p.title.de || p.title.en || p.title.pl || p.title.uk || "(ohne Titel)";
  const courseName = (id?: string) => courses.find((c) => c._id === id)?.title ?? "";
  /** kommende Termine eines Produkts (wie im Shop): Termin ohne Zuordnung gilt für alle Produkte des Standorts */
  const datesOf = (p: Product) => locations.filter((l) => p.locationIds?.includes(l._id)).flatMap((l) =>
    (l.dates ?? []).filter((d) => (d.endDate || d.startDate) >= today && (!d.productIds?.length || d.productIds.includes(p._id))));
  const subOf = (p: Product) => p.type === "online"
    ? "Online-Zugang"
    : ["Praxis", p.durationDays ? `${p.durationDays} ${p.durationDays === 1 ? "Tag" : "Tage"}` : "", locations.filter((l) => p.locationIds?.includes(l._id)).map((l) => l.city).join(", ")].filter(Boolean).join(" · ");
  const activeCount = products.filter((p) => p.status === "active").length;

  const waiting = notifyRequests.filter((r) => !r.notified);
  const notified = notifyRequests.filter((r) => r.notified);
  const notifyList = notifyTab === "waiting" ? waiting : notified;
  const fmt = (d?: string) => (d ? new Date(d).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }) : "");
  const fmtShort = (d: string) => new Date(d).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });
  const fmtD = (x: string) => new Date(x + "T12:00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" });

  /* Termine der gewählten Standorte im Editor. Haken = der Kunde sieht den Termin bei diesem Produkt. */
  const pid = editingId ?? "__new__";
  const nameOf = (id: string) => products.find((p) => p._id === id)?.title.de ?? "";
  const dateRows = form.type !== "normal" ? [] : locations.filter((l) => form.locationIds.includes(l._id)).flatMap((l) =>
    (l.dates ?? []).filter((d) => (d.endDate || d.startDate) >= today).map((d) => ({ ...d, loc: l })))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const isOn = (r: (typeof dateRows)[number]) => !r.productIds?.length || r.productIds.includes(pid);
  /* Termin an einem Ort angelegt, den das Produkt noch nicht hatte: der Ort ist auf dem Server schon im Produkt (kein „ungespeichert“) */
  const placeAdded = (placeId: string) => {
    setForm((p) => (p.locationIds.includes(placeId) ? p : { ...p, locationIds: [...p.locationIds, placeId] }));
    try {
      const snap = JSON.parse(snapshot.current);
      if (!snap.locationIds.includes(placeId)) { snap.locationIds = [...snap.locationIds, placeId]; snapshot.current = JSON.stringify(snap); }
    } catch { /* leer */ }
    loadProducts();
  };
  const onRows = dateRows.filter(isOn);

  const pvTitle = form.title[activeLang] || form.title.de || form.title.en || form.title.pl || form.title.uk;
  const pvShort = form.shortDescription[activeLang] || form.shortDescription.de;
  const pvPromo = form.isPromoActive && form.promoPrice !== "" && Number(form.promoPrice) < Number(form.price);
  const headTitle = form.title.de || form.title.en || form.title.pl || form.title.uk || (editingId ? "(ohne Titel)" : "Neues Produkt");
  const termine = form.type === "normal" && (
    <ProductTermine key={editingId ?? "new"} productId={editingId} name={headTitle} durationDays={Number(form.durationDays) > 0 ? Number(form.durationDays) : undefined}
      locationIds={form.locationIds} savedLocationIds={products.find((p) => p._id === editingId)?.locationIds ?? []} products={products} onChanged={loadLocations} onPlaceAdded={placeAdded} />
  );

  /* ── lista ── */
  const list = (
    <div className="pr">
      {slot && createPortal(
        <>
          <button type="button" className="adm-tb" onClick={() => { loadProducts(); loadNotifyRequests(); }} aria-label="Aktualisieren" title="Aktualisieren">
            <RefreshCw className={loading ? "pr-spin" : undefined} />
          </button>
          <button type="button" className="adm-btn p" onClick={openCreateDialog}>
            <Plus /> Neues Produkt <kbd className="adm-key">N</kbd>
          </button>
        </>, slot)}

      <header className="adm-ph">
        <h1>Produkte</h1>
        <p>
          {loading && !products.length ? "Wird geladen" : <>
            <b>{products.length}</b> {products.length === 1 ? "Produkt" : "Produkte"}, davon <b>{activeCount}</b> aktiv im Shop
            {products.length > 1 && <span className="pr-hint"> · Reihenfolge im Shop: am Griff ziehen</span>}
          </>}
        </p>
      </header>

      {loading && !products.length ? (
        <div className="pr-grid" aria-busy="true" aria-label="Produkte werden geladen">
          {[0, 1, 2].map((i) => (
            <div key={i} className="pr-card pr-skel" aria-hidden="true">
              <span className="adm-sk" style={{ width: 40, height: 40 }} />
              <span className="adm-sk" style={{ width: "62%", height: 18, marginTop: 14 }} />
              <span className="adm-sk" style={{ width: "40%", height: 13, marginTop: 8 }} />
              <span className="adm-sk" style={{ width: "30%", height: 26, marginTop: 16 }} />
              <span className="adm-sk" style={{ width: "100%", height: 13, marginTop: 22 }} />
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="adm-card adm-empty">
          <span className="adm-empty-ic"><Forklift /></span>
          <h2>Noch keine Produkte</h2>
          <p>Ein Produkt ist eine Schulung vor Ort oder ein Online-Zugang, so wie er im Shop erscheint.</p>
          <button type="button" className="adm-btn p" onClick={openCreateDialog}><Plus /> Erstes Produkt anlegen</button>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={products.map((p) => p._id)} strategy={rectSortingStrategy}>
            <div className="pr-grid">
              {products.map((product) => {
                const promo = product.isPromoActive && product.promoPrice != null;
                const dates = product.type === "normal" ? datesOf(product) : [];
                const langs = [...new Set(dates.flatMap((d) => d.languages ?? []))].map((x) => x.toUpperCase());
                const linked = product.type === "online" ? courseName(product.courseId) : product.includesOnlineAccess ? courseName(product.linkedCourseId) : "";
                return (
                  <SortableProduct key={product._id} id={product._id}>
                    {(handle) => (
                      <article className="pr-card" data-status={product.status}>
                        <div className="pr-card-top">
                          <span className="pr-ico" aria-hidden="true">{product.type === "online" ? <MonitorPlay /> : <Forklift />}</span>
                          <span className="pr-tools">
                            <button
                              type="button" className="pr-tool" aria-pressed={product.featured}
                              onClick={() => toggleFeatured(product)}
                              aria-label="Auf Startseite hervorheben"
                              title={product.featured ? "Wird auf der Startseite hervorgehoben" : "Auf Startseite hervorheben"}
                            >
                              <Star />
                            </button>
                            {handle}
                          </span>
                        </div>
                        <h2 className="pr-name">
                          <button type="button" className="pr-open" onClick={() => openEditDialog(product)}>{titleOf(product)}</button>
                        </h2>
                        <p className="pr-sub">{subOf(product)}</p>
                        <p className="pr-price">
                          <b>{eur(promo ? product.promoPrice! : product.price)}</b>
                          {promo && <><s>{eur(product.price)}</s><span>Aktion</span></>}
                          <span>netto, {product.priceUnit === "monthly" ? "pro Monat" : "pro Person"}</span>
                        </p>
                        <div className="pr-facts">
                          <span className={`adm-st ${product.status === "active" ? "ok" : "none"}`}>{product.status === "active" ? "Aktiv im Shop" : "Entwurf, nicht sichtbar"}</span>
                          {product.type === "normal"
                            ? <span className="pr-fact"><b>{dates.length}</b> {dates.length === 1 ? "Termin" : "Termine"}{langs.length ? ` · ${langs.join(", ")}` : ""}{linked ? " · inkl. Online-Kurs" : ""}</span>
                            : <span className="pr-fact" title={linked}>{linked || "Kein Kurs verknüpft"}</span>}
                          <ChevronRight className="pr-go" aria-hidden="true" />
                        </div>
                      </article>
                    )}
                  </SortableProduct>
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* ── Anfragen: Benachrichtigung bei neuen Terminen ── */}
      <section className="adm-card pr-nf">
        <div className="pr-nf-hd">
          <div>
            <h2>Anfragen: Benachrichtigung bei neuen Terminen</h2>
            <p>Sobald Sie beim Standort einen Termin mit freien Plätzen anlegen, bekommen alle Wartenden automatisch eine E-Mail.</p>
          </div>
          <div className="adm-seg" role="group" aria-label="Anfragen filtern">
            <button type="button" aria-pressed={notifyTab === "waiting"} onClick={() => setNotifyTab("waiting")}>Wartet<span className="n">{waiting.length}</span></button>
            <button type="button" aria-pressed={notifyTab === "notified"} onClick={() => setNotifyTab("notified")}>Benachrichtigt<span className="n">{notified.length}</span></button>
          </div>
        </div>
        {notifyLoading && !notifyRequests.length ? (
          <div className="pr-nf-list" aria-busy="true">
            {[0, 1].map((i) => <div key={i} className="pr-nf-row"><span className="adm-sk" style={{ width: "70%", height: 14 }} /><span className="adm-sk" style={{ width: "50%", height: 13 }} /><span /></div>)}
          </div>
        ) : notifyList.length === 0 ? (
          <p className="pr-nf-none">
            <span className="adm-st none">{notifyTab === "waiting" ? "Niemand wartet gerade auf einen Termin" : "Noch niemand benachrichtigt"}</span>
          </p>
        ) : (
          <div className="pr-nf-list">
            {notifyList.map((r) => (
              <div key={r._id} className="pr-nf-row">
                <div className="pr-nf-who">
                  <b>{r.email}</b>
                  <span>{r.productTitle} · {r.locationCity || "alle Standorte"}</span>
                </div>
                <div className="pr-nf-when">
                  {r.notified ? (
                    <span className="adm-st ok">
                      {r.notifiedManually ? "Manuell erledigt" : "E-Mail gesendet"}{r.notifiedAt ? ` am ${fmt(r.notifiedAt)}` : ""}
                      {r.notifiedDates?.length ? ` · ${r.notifiedDates.map((d) => `${d.locationCity} ${fmtShort(d.startDate)}`).join(", ")}` : ""}
                    </span>
                  ) : <span>Wartet seit {fmt(r.createdAt)}</span>}
                  {!r.notified && r.lastError && <span className="pr-nf-err" title={r.lastError}>Versand fehlgeschlagen: {r.lastError}</span>}
                </div>
                <div className="pr-nf-act">
                  {!r.notified && (
                    <>
                      <button type="button" className="adm-btn o s" onClick={() => handleSendNotifyRequest(r._id)} disabled={sendingNotifyId === r._id} aria-busy={sendingNotifyId === r._id || undefined} title="Jetzt mit aktuellen Terminen benachrichtigen">
                        {sendingNotifyId === r._id ? <Loader2 className="pr-spin" /> : <Send />} Termine senden
                      </button>
                      <button type="button" className="adm-btn q s" onClick={() => handleMarkNotified(r._id)} title="Ohne E-Mail als erledigt markieren">Erledigt</button>
                    </>
                  )}
                  <button type="button" className="adm-btn q s ico" onClick={() => handleDeleteNotifyRequest(r._id)} aria-label={`Anfrage von ${r.email} löschen`} title="Anfrage löschen"><Trash2 /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );

  if (!isDialogOpen) return list;

  /* ── edycja: pełny widok z sekcjami i podglądem (zapis bez zmian: handleSave) ── */
  const invalid = (bad: boolean) => (tried && bad ? true : undefined);
  return (
    <div className="pr pr-editor">
      {crumb && createPortal(<><ChevronRight aria-hidden="true" /><span>{headTitle}</span></>, crumb)}
      {slot && createPortal(
        <>
          {dirty && <span className="adm-st none pr-dirty">Nicht gespeichert</span>}
          <button type="button" className="adm-btn q pr-cancel" onClick={closeEditor}>Abbrechen <kbd className="adm-key">Esc</kbd></button>
          <button type="button" className="adm-btn p" onClick={handleSave} disabled={isSaving} aria-busy={isSaving || undefined}>
            {isSaving && <Loader2 className="pr-spin" />} Speichern
          </button>
        </>, slot)}

      <header className="adm-ph">
        <button type="button" className="adm-back" onClick={closeEditor}><ChevronLeft aria-hidden="true" />Produkte</button>
        <h1>{headTitle}</h1>
        <p>{form.slug ? `/schulungen/${form.slug}` : "Die Adresse entsteht beim Speichern aus dem Titel"}</p>
      </header>

      <div className="pr-edit">
        <div className="pr-col">
          {editingId && termine}
          <section className="adm-card pr-sec">
            <h2>Grunddaten</h2>
            <div className="pr-fg">
              <div className="adm-f">
                <Label>Produkttyp</Label>
                <Select value={form.type} onValueChange={(v: string) => setForm((p) => ({ ...p, type: v as ProductType }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">Praktisch / Standort (inkl. Pakete)</SelectItem>
                    <SelectItem value="online">Online-Zugang</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="adm-f">
                <Label htmlFor="pr-slug">URL-Slug</Label>
                <Input id="pr-slug" value={form.slug} onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))} placeholder="wird automatisch generiert" />
                <small>Optional, sonst aus dem Titel</small>
              </div>
              <div className="adm-f w">
                <Label>Status</Label>
                <div className="adm-seg" role="group" aria-label="Status">
                  <button type="button" aria-pressed={form.status === "active"} onClick={() => setForm((p) => ({ ...p, status: "active" }))}>Aktiv, öffentlich sichtbar</button>
                  <button type="button" aria-pressed={form.status === "draft"} onClick={() => setForm((p) => ({ ...p, status: "draft" }))}>Entwurf, nicht sichtbar</button>
                </div>
              </div>
            </div>
          </section>

          <section className="adm-card pr-sec">
            <div className="pr-sec-hd">
              <h2>Inhalte</h2>
              <div className="adm-seg" role="group" aria-label="Sprache der Inhalte">
                {LANGS.map((l) => (
                  <button key={l.code} type="button" aria-pressed={activeLang === l.code} onClick={() => setActiveLang(l.code)}
                    title={form.title[l.code] ? `${l.label}: Titel vorhanden` : `${l.label}: noch kein Titel`}>
                    <span className="pr-lang-l">{l.label}</span><span className="pr-lang-s">{l.code.toUpperCase()}</span>
                    <i className={`pr-fill ${form.title[l.code] ? "on" : ""}`} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
            {LANGS.filter((l) => l.code === activeLang).map((l) => (
              <div key={l.code} className="pr-fg">
                <div className="adm-f w">
                  <Label htmlFor="pr-title">Titel ({l.label})</Label>
                  <Input id="pr-title" value={form.title[l.code]} onChange={(e) => updateLocalized("title", l.code, e.target.value)} placeholder="z.B. Basis-Ausbildung Frontstapler"
                    aria-invalid={invalid(!form.title.de && !form.title.en && !form.title.pl && !form.title.uk)} />
                </div>
                <div className="adm-f w">
                  <Label htmlFor="pr-short">Kurzbeschreibung ({l.label})</Label>
                  <Input id="pr-short" value={form.shortDescription[l.code]} onChange={(e) => updateLocalized("shortDescription", l.code, e.target.value)} placeholder="Kurzer Teaser-Text für die Karte" />
                </div>
                <div className="adm-f w">
                  <Label htmlFor="pr-desc">Ausführliche Beschreibung ({l.label})</Label>
                  <Textarea id="pr-desc" rows={5} value={form.description[l.code]} onChange={(e) => updateLocalized("description", l.code, e.target.value)} placeholder="Vollständige Beschreibung für die Detailseite" />
                </div>
                <div className="adm-f w">
                  <Label htmlFor="pr-ben">Vorteile / Leistungen ({l.label})</Label>
                  <Textarea id="pr-ben" rows={4} value={form.benefits[l.code].join("\n")} onChange={(e) => updateBenefits(l.code, e.target.value)} placeholder={"Theorie & Praxis inklusive\nStaplerschein nach DGUV\nZertifikat inklusive"} />
                  <small>Eine Zeile pro Punkt</small>
                </div>
              </div>
            ))}
          </section>

          <section className="adm-card pr-sec">
            <h2>Preis</h2>
            <div className="pr-fg">
              <div className="adm-f">
                <Label htmlFor="pr-price">Regulärer Preis (netto)</Label>
                <span className="adm-unit">
                  <Input id="pr-price" type="number" step="0.01" min="0" inputMode="decimal" value={form.price} onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))} aria-invalid={invalid(!form.price)} />
                  <em>€</em>
                </span>
              </div>
              <div className="adm-f">
                <Label>Abrechnung</Label>
                <Select value={form.priceUnit} onValueChange={(v: string) => setForm((p) => ({ ...p, priceUnit: v as "person" | "monthly" }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="person">pro Person</SelectItem>
                    <SelectItem value="monthly">pro Monat</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <label className="adm-tg w">
                <span><b>Aktionspreis</b><small>Der reguläre Preis erscheint im Shop durchgestrichen, daneben der reduzierte Preis (z.B. Pakete)</small></span>
                <Switch checked={form.isPromoActive} onCheckedChange={(checked) => setForm((p) => ({ ...p, isPromoActive: checked }))} aria-label="Aktionspreis aktiv" />
              </label>
              {form.isPromoActive && (
                <div className="adm-f">
                  <Label htmlFor="pr-promo">Aktionspreis (netto)</Label>
                  <span className="adm-unit">
                    <Input id="pr-promo" type="number" step="0.01" min="0" inputMode="decimal" value={form.promoPrice} onChange={(e) => setForm((p) => ({ ...p, promoPrice: e.target.value }))}
                      aria-invalid={invalid(!form.promoPrice || Number(form.promoPrice) >= Number(form.price))} />
                    <em>€</em>
                  </span>
                  <small>Muss niedriger sein als der reguläre Preis</small>
                </div>
              )}
              <label className="adm-tg w">
                <span><b>Auf Startseite hervorheben</b><small>Erscheint im Karussell auf der Startseite</small></span>
                <Switch checked={form.featured} onCheckedChange={(checked) => setForm((p) => ({ ...p, featured: checked }))} aria-label="Auf Startseite hervorheben" />
              </label>
            </div>
          </section>

          {form.type === "online" ? (
            <section className="adm-card pr-sec">
              <h2>Zugang</h2>
              <div className="pr-fg">
                <div className="adm-f w">
                  <Label>Verknüpfter Online-Kurs (Inhalt)</Label>
                  <Select value={form.courseId} onValueChange={(v) => setForm((p) => ({ ...p, courseId: v }))}>
                    <SelectTrigger aria-invalid={invalid(!form.courseId)}><SelectValue placeholder="Kurs wählen" /></SelectTrigger>
                    <SelectContent>
                      {courses.map((c) => <SelectItem key={c._id} value={c._id}>{c.title}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <small>Der Käufer erhält nach Zahlung automatisch 30 Tage Zugang zu diesem Kurs.</small>
                </div>
              </div>
            </section>
          ) : (
            <>
              <section className="adm-card pr-sec">
                <h2>Schulung</h2>
                <div className="pr-fg">
                  <div className="adm-f">
                    <Label htmlFor="pr-days">Dauer der Schulung (Tage)</Label>
                    <Input id="pr-days" type="number" min={1} max={30} inputMode="numeric" value={form.durationDays} placeholder="z. B. 2" onChange={(e) => setForm((p) => ({ ...p, durationDays: e.target.value }))} />
                    <small>Optional. Beim Anlegen eines Termins wird das Enddatum daraus berechnet.</small>
                  </div>
                  <div className="adm-f">
                    <Label>E-Mail-Vorlage (Buchungsbestätigung)</Label>
                    <Select value={form.emailTemplate || "auto"} onValueChange={(v) => setForm((p) => ({ ...p, emailTemplate: v === "auto" ? "" : v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">Automatisch nach Kursdauer</SelectItem>
                        {mailTemplates.map((t) => <SelectItem key={t.key} value={t.key}>{t.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <small>Texte bearbeiten unter „E-Mail-Vorlagen“. Die E-Mail geht in der Sprache, in der der Kunde gebucht hat.</small>
                  </div>
                  <div className="adm-f w">
                    <Label>Verfügbare Standorte</Label>
                    {locations.length === 0 ? (
                      <p className="pr-note">Keine Standorte vorhanden. Legen Sie zuerst Standorte unter „Standorte &amp; Termine“ an.</p>
                    ) : (
                      <div className="pr-locs">
                        {locations.map((loc) => (
                          <label key={loc._id} className="adm-chk">
                            <input type="checkbox" checked={form.locationIds.includes(loc._id)} onChange={() => toggleLocation(loc._id)} />
                            <span><b>{loc.city}</b><small>{loc.address}</small></span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                  <label className="adm-tg w">
                    <span><b>Paket: inkl. Zugang zum Online-Kurs</b><small>Für Pakete (z.B. Theorie online + Praxis vor Ort): der Käufer erhält zusätzlich Zugriff auf den gewählten Online-Kurs.</small></span>
                    <Switch checked={form.includesOnlineAccess} onCheckedChange={(checked) => setForm((p) => ({ ...p, includesOnlineAccess: checked }))} aria-label="Paket mit Online-Kurs" />
                  </label>
                  {form.includesOnlineAccess && (
                    <>
                      <div className="adm-f">
                        <Label>Online-Kurs, der mitgegeben wird</Label>
                        <Select value={form.linkedCourseId} onValueChange={(v) => setForm((p) => ({ ...p, linkedCourseId: v }))}>
                          <SelectTrigger><SelectValue placeholder="Kurs wählen" /></SelectTrigger>
                          <SelectContent>
                            {courses.map((c) => <SelectItem key={c._id} value={c._id}>{c.title}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="adm-f">
                        <Label htmlFor="pr-acc">Zugangsdauer (Tage ab Zahlung)</Label>
                        <Input id="pr-acc" type="number" min={1} max={365} inputMode="numeric" value={form.onlineAccessDays} placeholder="30" onChange={(e) => setForm((p) => ({ ...p, onlineAccessDays: e.target.value }))} />
                      </div>
                    </>
                  )}
                </div>
              </section>

              {!editingId && termine}
            </>
          )}
        </div>

        <aside className="pr-aside">
          <section className="adm-card pr-shop" aria-label="Vorschau">
            <h3>So sieht es im Shop aus</h3>
            <div className="pr-shop-img">
              {form.thumbnailUrl && imgOk !== form.thumbnailUrl ? <img src={form.thumbnailUrl} alt="" onError={() => setImgOk(form.thumbnailUrl)} /> : <ImageIcon aria-hidden="true" />}
            </div>
            <b className={`pr-shop-t ${pvTitle ? "" : "none"}`}>{pvTitle || "Titel fehlt noch"}</b>
            {pvShort && <span className="pr-shop-d">{pvShort}</span>}
            <p className="pr-price sm">
              <b className={form.price !== "" ? undefined : "none"}>{form.price !== "" ? eur(Number(pvPromo ? form.promoPrice : form.price)) : "Preis fehlt noch"}</b>
              {pvPromo && <s>{eur(Number(form.price))}</s>}
              <span>netto, {form.priceUnit === "monthly" ? "pro Monat" : "pro Person"}</span>
            </p>
            {form.type === "normal" ? (
              onRows.length ? <>
                {onRows.slice(0, 4).map((r) => (
                  <div key={dateKey(r.loc._id, r.id)} className="pr-shop-date">
                    <span><b>{fmtD(r.startDate)}{r.endDate && r.endDate !== r.startDate ? ` bis ${fmtD(r.endDate)}` : ""}</b><small>{[r.loc.city, (r.languages ?? []).map((x) => x.toUpperCase()).join(", ")].filter(Boolean).join(" · ")}</small></span>
                    <em>{r.availableSpots === 0 ? "ausgebucht" : `${r.availableSpots} frei`}</em>
                  </div>
                ))}
                {onRows.length > 4 && <span className="pr-shop-more">und {onRows.length - 4} weitere {onRows.length - 4 === 1 ? "Termin" : "Termine"}</span>}
              </> : <span className="pr-shop-more">Kein Termin gewählt</span>
            ) : (
              <span className="pr-shop-more">{courseName(form.courseId) || "Kein Kurs verknüpft"}</span>
            )}
            <span className={`adm-st ${form.status === "active" ? "ok" : "none"} pr-shop-st`}>{form.status === "active" ? "Aktiv im Shop" : "Entwurf, nicht sichtbar"}</span>
          </section>

          <section className="adm-card pr-sec pr-img">
            <h2>Titelbild</h2>
            <div className="pr-img-row">
              <label className={`adm-btn o s ${isUploadingImage ? "busy" : ""}`}>
                {isUploadingImage ? <Loader2 className="pr-spin" /> : <ImagePlus />} {form.thumbnailUrl ? "Bild ersetzen" : "Bild hochladen"}
                <input type="file" accept="image/*" className="sr-only" disabled={isUploadingImage}
                  onChange={(e) => { if (e.target.files?.[0]) handleImageUpload(e.target.files[0]); e.target.value = ""; }} />
              </label>
              {form.thumbnailUrl && <button type="button" className="adm-btn q s" onClick={() => setForm((p) => ({ ...p, thumbnailUrl: "" }))}>Entfernen</button>}
            </div>
          </section>

          {editingId && (
            <button type="button" className="adm-btn d pr-del" onClick={() => { const p = products.find((x) => x._id === editingId); if (p) handleDelete(p); }}>
              <Trash2 /> Produkt löschen
            </button>
          )}
        </aside>
      </div>
    </div>
  );
};

export default AdminProducts;
