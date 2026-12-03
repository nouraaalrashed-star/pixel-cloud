import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth, useClerk, useUser } from '@clerk/react';
import { Link, useLocation } from 'wouter';
import {
  ArrowLeft, Check, CloudUpload, Eye, ImageOff, LockKeyhole, LogOut, Plus, RefreshCw,
  RotateCcw, Search, ShieldAlert, Store, Trash2, TriangleAlert, Undo2,
} from 'lucide-react';
import {
  useGetMerchantCatalog,
  getGetMerchantCatalogQueryKey,
  useSaveProductDraft,
  usePublishProductDraft,
  useDiscardProductDraft,
  getListStoreProductsQueryKey,
  getGetStoreCartQueryKey,
  type ProductDraft,
  type ProductInput,
  type StoreProduct,
  ProductInputCategory,
} from '@workspace/api-client-react';
import { useToast } from '@/hooks/use-toast';
import { PcMark } from './PcMark';
import './merchant.css';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const CATEGORIES = Object.values(ProductInputCategory);
type Category = ProductInput['category'];

type FormState = {
  name: string; detail: string; category: Category; price: string;
  image: string; badge: string; position: string; retired: boolean;
};
type Errors = Partial<Record<keyof FormState, string>>;
type Editing = { id: string; isNew: boolean; draftRev: number; baseRev: number; baseline: FormState };

const EMPTY: FormState = { name: '', detail: '', category: 'Keyboards', price: '', image: '', badge: '', position: '0', retired: false };

const statusOf = (e: unknown) => (e && typeof e === 'object' && 'status' in e ? Number((e as { status: unknown }).status) : 0);
const filsToKwd = (f: number) => (f / 1000).toFixed(3);
const kwdToFils = (s: string): number | null => {
  const t = s.trim();
  if (!/^\d{1,6}(\.\d{1,3})?$/.test(t)) return null;
  const [w, d = ''] = t.split('.');
  return Number(w) * 1000 + Number(d.padEnd(3, '0'));
};
const imgSrc = (s: string) => (s.startsWith('/') ? `${basePath}${s}` : s);
const toForm = (p: ProductInput): FormState => ({
  name: p.name, detail: p.detail, category: p.category, price: filsToKwd(p.priceFils),
  image: p.image, badge: p.badge, position: String(p.position), retired: p.retired,
});
const sameForm = (a: FormState, b: FormState) => JSON.stringify(a) === JSON.stringify(b);
const pickInput = (p: StoreProduct): ProductInput => ({
  name: p.name, detail: p.detail, category: p.category, priceFils: p.priceFils,
  image: p.image, badge: p.badge, position: p.position, retired: p.retired,
});

function validate(f: FormState): { errors: Errors; input?: ProductInput } {
  const e: Errors = {};
  const name = f.name.trim(); const detail = f.detail.trim(); const image = f.image.trim(); const badge = f.badge.trim();
  if (!name) e.name = 'Give the piece a name.'; else if (name.length > 120) e.name = 'Keep it under 120 characters.';
  if (!detail) e.detail = 'Add a short description.'; else if (detail.length > 500) e.detail = 'Keep it under 500 characters.';
  const fils = kwdToFils(f.price);
  if (fils === null) e.price = 'Use KWD with up to three decimals, e.g. 34.500.';
  else if (fils < 1 || fils > 100000000) e.price = 'Price must be between 0.001 and 100000.000 KWD.';
  if (!image) e.image = 'Add an image URL or /images/ path.';
  else if (image.length > 2000) e.image = 'Image address is too long.';
  else {
    let valid = /^\/images\/[a-zA-Z0-9/_-]+\.(webp|png|jpe?g|avif)$/i.test(image);
    try { const url = new URL(image); valid ||= url.protocol === 'https:' && !url.username && !url.password; } catch { /* Local image paths are checked above. */ }
    if (!valid) e.image = 'Use an https:// link or an existing /images/ image file.';
  }
  if (badge.length > 60) e.badge = 'Keep the badge under 60 characters.';
  const pos = f.position.trim();
  if (!/^\d+$/.test(pos) || Number(pos) > 100000) e.position = 'Whole number from 0 to 100000.';
  if (Object.keys(e).length) return { errors: e };
  return { errors: e, input: { name, detail, category: f.category, priceFils: fils!, image, badge, position: Number(pos), retired: f.retired } };
}

/* ---------- shell ---------- */

function TopBar({ onNavigate, right }: { onNavigate: (fn: () => void) => void; right?: ReactNode }) {
  const [, setLocation] = useLocation();
  const { signOut } = useClerk();
  const { user } = useUser();
  const { isSignedIn } = useAuth();
  return (
    <header className="mc-top">
      <button type="button" className="mc-brand" style={{ border: 0, background: 'none', cursor: 'pointer' }} onClick={() => onNavigate(() => setLocation('/'))} data-testid="link-brand-home">
        <PcMark /> <span>pixel cloud</span>
      </button>
      <span className="mc-top-tag">CATALOG STUDIO</span>
      <div className="mc-top-right">
        {right}
        {isSignedIn && <span className="mc-user" data-testid="text-user-email">{user?.primaryEmailAddress?.emailAddress}</span>}
        <button type="button" className="mc-btn small" onClick={() => onNavigate(() => setLocation('/'))} data-testid="link-storefront">
          <Store size={14} /> <span>Storefront</span>
        </button>
        {isSignedIn && (
          <button type="button" className="mc-btn small" onClick={() => onNavigate(() => void signOut({ redirectUrl: basePath || '/' }))} data-testid="button-sign-out">
            <LogOut size={14} /> <span>Sign out</span>
          </button>
        )}
      </div>
    </header>
  );
}

function CenterState({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="mc-center">
      <div className="mc-center-box">
        <div className="mc-orb">{icon}</div>
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  );
}

function Modal({ title, kicker, children, foot, wide, onClose }: { title: string; kicker?: string; children: ReactNode; foot: ReactNode; wide?: boolean; onClose: () => void }) {
  const modal = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modal.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key !== 'Tab') return;
      const elements = Array.from(modal.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]') ?? []);
      const first = elements[0], last = elements[elements.length - 1];
      if (!first) { e.preventDefault(); return; }
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', k);
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return (
    <div className="mc-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={modal} className={`mc-modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="mc-modal-title">
        {kicker && <p className="mc-kicker">{kicker}</p>}
        <h3 id="mc-modal-title">{title}</h3>
        {children}
        <div className="mc-modal-foot">{foot}</div>
      </div>
    </div>
  );
}

/* ---------- page ---------- */

export function MerchantCatalog() {
  const { isLoaded, isSignedIn } = useAuth();
  const noop = useCallback((fn: () => void) => fn(), []);
  if (!isLoaded) {
    return <div className="mc"><TopBar onNavigate={noop} /><LoadingShelf /></div>;
  }
  if (!isSignedIn) {
    return (
      <div className="mc">
        <TopBar onNavigate={noop} />
        <CenterState icon={<LockKeyhole size={28} />} title="Merchant sign in required">
          <p>The catalog studio is for Pixel Cloud merchants. Sign in with the account the owner granted access to.</p>
          <Link href="/sign-in" className="mc-btn primary" data-testid="link-sign-in">Sign in</Link>
          <Link href="/" className="mc-ghost-link" data-testid="link-back-store"><ArrowLeft size={14} /> Back to the storefront</Link>
        </CenterState>
      </div>
    );
  }
  return <Studio />;
}

function LoadingShelf() {
  return (
    <div className="mc-body" aria-busy="true" aria-label="Loading catalog">
      <aside className="mc-shelf">
        <div className="mc-shelf-head"><div className="mc-sk" style={{ height: 28, width: 160 }} /><div className="mc-sk" style={{ height: 30 }} /></div>
        <div className="mc-list">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="mc-sk" style={{ height: 62, borderRadius: 16 }} />)}</div>
      </aside>
      <section className="mc-stage">
        <div className="mc-sk" style={{ height: 36, width: 280, marginBottom: 24 }} />
        <div className="mc-sk" style={{ height: 420, borderRadius: 24 }} />
      </section>
    </div>
  );
}

type Row = { id: string; product?: StoreProduct; draft?: ProductDraft; view: ProductInput };

function Studio() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const catalog = useGetMerchantCatalog({
    query: { queryKey: getGetMerchantCatalogQueryKey(), refetchInterval: 20000, refetchOnWindowFocus: true, retry: (n, e) => ![401, 403].includes(statusOf(e)) && n < 2 },
  });
  const save = useSaveProductDraft();
  const publish = usePublishProductDraft();
  const discard = useDiscardProductDraft();

  const [editing, setEditing] = useState<Editing | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [conflict, setConflict] = useState<string | null>(null);
  const [pendingNav, setPendingNav] = useState<(() => void) | null>(null);
  const [confirmReload, setConfirmReload] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState<ProductDraft | null>(null);
  const [review, setReview] = useState<{ draft: ProductDraft; published?: StoreProduct } | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'All' | 'Drafts' | 'Live' | 'Retired'>('All');

  const dirty = !!editing && !sameForm(form, editing.baseline);
  const busy = save.isPending || publish.isPending || discard.isPending;

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const guard = useCallback((fn: () => void) => { if (busy) return; if (dirty) setPendingNav(() => fn); else fn(); }, [dirty, busy]);

  const data = catalog.data;
  const rows: Row[] = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, Row>();
    for (const p of data.products) map.set(p.id, { id: p.id, product: p, view: pickInput(p) });
    for (const d of data.drafts) {
      const r = map.get(d.id);
      if (r) { r.draft = d; r.view = d.product; } else map.set(d.id, { id: d.id, draft: d, view: d.product });
    }
    return [...map.values()].sort((a, b) => a.view.position - b.view.position || a.view.name.localeCompare(b.view.name));
  }, [data]);

  const visible = rows.filter((r) => {
    if (query && !`${r.view.name} ${r.view.category} ${r.view.badge}`.toLowerCase().includes(query.toLowerCase())) return false;
    if (filter === 'Drafts') return !!r.draft;
    if (filter === 'Live') return !!r.product && !r.product.retired;
    if (filter === 'Retired') return r.view.retired;
    return true;
  });

  const openRow = useCallback((id: string) => {
    if (!data) return;
    const draft = data.drafts.find((d) => d.id === id);
    const pub = data.products.find((p) => p.id === id);
    const src = draft?.product ?? (pub ? pickInput(pub) : undefined);
    if (!src) return;
    const f = toForm(src);
    setEditing({ id, isNew: false, draftRev: draft?.revision ?? 0, baseRev: draft?.baseRevision ?? pub?.revision ?? 0, baseline: f });
    setForm(f); setErrors({}); setConflict(null);
  }, [data]);

  const openNew = () => {
    const f = { ...EMPTY, position: String((rows.reduce((m, r) => Math.max(m, r.view.position), 0) || 0) + 10) };
    setEditing({ id: crypto.randomUUID(), isNew: true, draftRev: 0, baseRev: 0, baseline: f });
    setForm(f); setErrors({}); setConflict(null);
  };

  const serverDraft = editing ? data?.drafts.find((d) => d.id === editing.id) : undefined;
  const serverPub = editing ? data?.products.find((p) => p.id === editing.id) : undefined;
  const driftedDraft = !!editing && (serverDraft?.revision ?? 0) !== editing.draftRev;
  const driftedPub = !!editing && !serverDraft && !editing.isNew && editing.draftRev === 0 && (serverPub?.revision ?? 0) !== editing.baseRev;
  const vanished = !!editing && !editing.isNew && data && !serverDraft && !serverPub;
  const savedCurrent = !!editing && !!serverDraft && serverDraft.revision === editing.draftRev && !dirty;

  const invalidateAll = () => Promise.all([
    qc.invalidateQueries({ queryKey: getGetMerchantCatalogQueryKey() }),
    qc.invalidateQueries({ queryKey: getListStoreProductsQueryKey() }),
    qc.invalidateQueries({ queryKey: getGetStoreCartQueryKey() }),
  ]);

  const handleErr = (e: unknown, what: string) => {
    const s = statusOf(e);
    if (s === 409) setConflict(`Someone saved or published a newer version while you were editing, so the ${what} was refused. Your edits are still in the form.`);
    else if (s === 401 || s === 403) toast({ title: 'Access changed', description: 'Your merchant access could not be confirmed. Reload the page.', variant: 'destructive' });
    else toast({ title: `Could not ${what}`, description: e instanceof Error ? e.message : 'Try again in a moment.', variant: 'destructive' });
  };

  const doSave = (overrides?: Partial<FormState>) => {
    if (!editing) return;
    const next = { ...form, ...overrides };
    const { errors: errs, input } = validate(next);
    setErrors(errs);
    if (!input) { toast({ title: 'Check the highlighted fields' }); return; }
    const ed = editing;
    save.mutate({ id: ed.id, data: { product: input, expectedRevision: ed.draftRev, baseRevision: ed.baseRev } }, {
      onSuccess: (draft) => {
        const f = toForm(draft.product);
        setEditing({ ...ed, isNew: false, draftRev: draft.revision, baseRev: draft.baseRevision, baseline: f });
        setForm(f); setConflict(null);
        qc.setQueryData(getGetMerchantCatalogQueryKey(), (old: typeof data) => old ? { ...old, drafts: [...old.drafts.filter((d) => d.id !== draft.id), draft] } : old);
        void qc.invalidateQueries({ queryKey: getGetMerchantCatalogQueryKey() });
        toast({ title: 'Draft saved', description: `Revision ${draft.revision} is stored. Review it before publishing.` });
      },
      onError: (e) => handleErr(e, 'save'),
    });
  };

  const openReview = () => {
    if (!serverDraft || !savedCurrent) return;
    setReview({ draft: serverDraft, published: serverPub });
  };

  const doPublish = () => {
    if (!review) return;
    const rv = review;
    publish.mutate({ id: rv.draft.id, data: { expectedRevision: rv.draft.revision } }, {
      onSuccess: async (prod) => {
        setReview(null);
        await invalidateAll();
        const f = toForm(pickInput(prod));
        setEditing({ id: prod.id, isNew: false, draftRev: 0, baseRev: prod.revision, baseline: f });
        setForm(f); setErrors({}); setConflict(null);
        toast({ title: 'Published', description: prod.retired ? `${prod.name} is retired. Existing bags keep it marked unavailable.` : `${prod.name} is live in the storefront at revision ${prod.revision}.` });
      },
      onError: (e) => { setReview(null); handleErr(e, 'publish'); },
    });
  };

  const doDiscard = () => {
    if (!confirmDiscard) return;
    const d = confirmDiscard;
    discard.mutate({ id: d.id, data: { expectedRevision: d.revision } }, {
      onSuccess: async () => {
        setConfirmDiscard(null);
        await invalidateAll();
        const pub = qc.getQueryData<typeof data>(getGetMerchantCatalogQueryKey())?.products.find((p) => p.id === d.id);
        if (pub) {
          const f = toForm(pickInput(pub));
          setEditing({ id: pub.id, isNew: false, draftRev: 0, baseRev: pub.revision, baseline: f });
          setForm(f);
        } else { setEditing(null); }
        setErrors({}); setConflict(null);
        toast({ title: 'Draft discarded', description: pub ? 'Showing the published version.' : 'The unpublished piece was removed.' });
      },
      onError: (e) => { setConfirmDiscard(null); handleErr(e, 'discard'); },
    });
  };

  const reloadLatest = async () => {
    setConfirmReload(false);
    if (!editing) return;
    const res = await catalog.refetch();
    const fresh = res.data;
    if (!fresh) return;
    const id = editing.id;
    const draft = fresh.drafts.find((d) => d.id === id);
    const pub = fresh.products.find((p) => p.id === id);
    const src = draft?.product ?? (pub ? pickInput(pub) : undefined);
    if (!src) { setEditing(null); setConflict(null); toast({ title: 'This piece no longer exists on the server' }); return; }
    const f = toForm(src);
    setEditing({ id, isNew: false, draftRev: draft?.revision ?? 0, baseRev: draft?.baseRevision ?? pub?.revision ?? 0, baseline: f });
    setForm(f); setErrors({}); setConflict(null);
    toast({ title: 'Loaded the latest server version' });
  };

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  /* ---- states ---- */
  if (catalog.isLoading) return <div className="mc"><TopBar onNavigate={guard} /><LoadingShelf /></div>;
  if (catalog.isError && !data) {
    const s = statusOf(catalog.error);
    return (
      <div className="mc">
        <TopBar onNavigate={guard} />
        {s === 403 ? (
          <CenterState icon={<ShieldAlert size={28} />} title="This account is not a merchant">
            <p>You are signed in, but this account has not been granted merchant access to the Pixel Cloud catalog. Ask the store owner to assign the role, then reload.</p>
            <div className="mc-actions" style={{ justifyContent: 'center' }}>
              <button type="button" className="mc-btn" onClick={() => void catalog.refetch()} data-testid="button-retry-access"><RefreshCw size={14} /> Check again</button>
              <Link href="/" className="mc-btn primary" data-testid="link-store-denied">Go to storefront</Link>
            </div>
          </CenterState>
        ) : s === 401 ? (
          <CenterState icon={<LockKeyhole size={28} />} title="Your session has ended">
            <p>Sign in again to continue editing the catalog.</p>
            <Link href="/sign-in" className="mc-btn primary" data-testid="link-sign-in-again">Sign in</Link>
          </CenterState>
        ) : (
          <CenterState icon={<TriangleAlert size={28} />} title="The catalog did not load">
            <p>Something interrupted the connection to the store server.</p>
            <button type="button" className="mc-btn primary" onClick={() => void catalog.refetch()} data-testid="button-retry"><RefreshCw size={14} /> Try again</button>
          </CenterState>
        )}
      </div>
    );
  }

  const draftCount = data?.drafts.length ?? 0;
  const v = validate(form);
  const previewPrice = kwdToFils(form.price);

  return (
    <div className="mc">
      <TopBar onNavigate={guard} />
      <div className={`mc-body${editing ? ' editing' : ''}`}>
        <aside className="mc-shelf" aria-label="Catalog pieces">
          <div className="mc-shelf-head">
            <p className="mc-kicker">{rows.length} pieces &middot; {draftCount} draft{draftCount === 1 ? '' : 's'}</p>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <h1>The shelf</h1>
              <button type="button" className="mc-btn primary small" onClick={() => guard(openNew)} data-testid="button-new-product"><Plus size={14} /> New piece</button>
            </div>
            <label className="mc-search">
              <Search size={14} aria-hidden />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, category, badge" aria-label="Search catalog" data-testid="input-search" />
            </label>
            <div className="mc-filters" role="group" aria-label="Filter">
              {(['All', 'Drafts', 'Live', 'Retired'] as const).map((f) => (
                <button key={f} type="button" className="mc-chip" aria-pressed={filter === f} onClick={() => setFilter(f)} data-testid={`filter-${f.toLowerCase()}`}>{f}</button>
              ))}
            </div>
          </div>
          <div className="mc-list">
            {editing?.isNew && (
              <div className="mc-row" aria-current="true">
                <span className="mc-thumb" />
                <div><div className="mc-row-name">{form.name || 'Untitled piece'}</div><div className="mc-row-sub">not saved yet</div></div>
                <div className="mc-tags"><span className="mc-tag new">new</span></div>
              </div>
            )}
            {visible.map((r) => (
              <button key={r.id} type="button" className={`mc-row${r.view.retired ? ' retired' : ''}`} aria-current={editing?.id === r.id} onClick={() => { if (editing?.id !== r.id) guard(() => openRow(r.id)); }} data-testid={`row-product-${r.id}`}>
                <img className="mc-thumb" src={imgSrc(r.view.image)} alt="" loading="lazy" onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden'; }} />
                <div style={{ minWidth: 0 }}>
                  <div className="mc-row-name">{r.view.name}</div>
                  <div className="mc-row-sub">{r.view.category} &middot; {filsToKwd(r.view.priceFils)} KWD</div>
                </div>
                <div className="mc-tags">
                  {!r.product && <span className="mc-tag new">unpublished</span>}
                  {r.draft && <span className="mc-tag draft">draft r{r.draft.revision}</span>}
                  {r.view.retired && <span className="mc-tag retired">retired</span>}
                </div>
              </button>
            ))}
            {rows.length > 0 && visible.length === 0 && <p className="mc-hint" style={{ padding: 12 }}>Nothing matches this filter.</p>}
          </div>
        </aside>

        <section className="mc-stage" key={editing?.id ?? 'empty'}>
          {!editing ? (
            <div className="mc-empty">
              <div className="mc-center-box">
                <div className="mc-orb"><PcMark size={34} /></div>
                <h1>{rows.length ? 'Pick a piece to tend' : 'The shelf is empty'}</h1>
                <p>{rows.length ? 'Choose any product from the shelf to edit it, or start a new one. Changes save as drafts and only go live when you publish.' : 'Add the first keyboard, headset, mouse or studio piece. It stays a private draft until you review and publish it.'}</p>
                <button type="button" className="mc-btn primary" onClick={openNew} data-testid="button-new-empty"><Plus size={14} /> New piece</button>
              </div>
            </div>
          ) : (
            <>
              <button type="button" className="mc-ghost-link mc-back-mobile" onClick={() => guard(() => setEditing(null))} data-testid="button-back-shelf"><ArrowLeft size={14} /> Shelf</button>
              <div className="mc-stage-head">
                <div>
                  <p className="mc-kicker">{editing.isNew ? 'New piece' : serverPub ? `Published r${serverPub.revision}` : 'Unpublished'}{serverDraft ? ` / draft r${serverDraft.revision}` : ''}</p>
                  <h2 data-testid="text-editing-title">{form.name.trim() || 'Untitled piece'}</h2>
                  <div className="mc-id">ID {editing.id}</div>
                </div>
                <div className="mc-actions">
                  {serverDraft && (
                    <button type="button" className="mc-btn danger small" disabled={busy} onClick={() => setConfirmDiscard(serverDraft)} data-testid="button-discard"><Trash2 size={14} /> Discard draft</button>
                  )}
                  <button type="button" className="mc-btn soft small" disabled={!savedCurrent || busy} onClick={openReview} title={dirty ? 'Save your edits first' : !serverDraft ? 'No saved draft to publish' : undefined} data-testid="button-review"><Eye size={14} /> Review and publish</button>
                </div>
              </div>

              {conflict && (
                <div className="mc-banner bad" role="alert">
                  <TriangleAlert size={18} />
                  <div><strong>Version conflict</strong>{conflict}
                    <div className="mc-actions"><button type="button" className="mc-btn small" onClick={() => setConfirmReload(true)} data-testid="button-reload-conflict"><RotateCcw size={13} /> Load latest version</button></div>
                  </div>
                </div>
              )}
              {!conflict && (driftedDraft || driftedPub || vanished) && (
                <div className="mc-banner warn" role="status">
                  <RefreshCw size={18} />
                  <div><strong>Changed on the server</strong>
                    {vanished ? 'This piece no longer has a draft or published version on the server.' : 'A newer version was saved or published elsewhere since you opened this piece. Your form is untouched; saving will be refused until you load the latest.'}
                    <div className="mc-actions"><button type="button" className="mc-btn small" onClick={() => setConfirmReload(true)} data-testid="button-reload-drift"><RotateCcw size={13} /> Load latest version</button></div>
                  </div>
                </div>
              )}
              {serverDraft && !dirty && !driftedDraft && (
                <div className="mc-banner info"><CloudUpload size={18} /><div>Draft revision {serverDraft.revision} is saved but not live. Review it against {serverPub ? `published revision ${serverPub.revision}` : 'an empty storefront slot'} before publishing.</div></div>
              )}

              <div className="mc-grid">
                <form className="mc-card" noValidate onSubmit={(e) => { e.preventDefault(); doSave(); }}>
                  <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
                  <div className="mc-fields">
                    <Field id="name" label="Name" count={`${form.name.length}/120`} error={errors.name} full>
                      <input id="name" className="mc-input" value={form.name} maxLength={120} onChange={(e) => set('name', e.target.value)} aria-invalid={!!errors.name} data-testid="input-name" />
                    </Field>
                    <Field id="detail" label="Detail" count={`${form.detail.length}/500`} error={errors.detail} full>
                      <textarea id="detail" className="mc-input" value={form.detail} maxLength={500} onChange={(e) => set('detail', e.target.value)} aria-invalid={!!errors.detail} data-testid="input-detail" />
                    </Field>
                    <div className="mc-field full">
                      <span className="lbl" id="cat-label">Category</span>
                      <div className="mc-seg" role="group" aria-labelledby="cat-label">
                        {CATEGORIES.map((c) => (
                          <button key={c} type="button" aria-pressed={form.category === c} onClick={() => set('category', c)} data-testid={`button-category-${c.toLowerCase()}`}>{c}</button>
                        ))}
                      </div>
                    </div>
                    <Field id="price" label="Price" count="KWD, 3 decimals" error={errors.price}>
                      <div className="mc-price">
                        <input id="price" className="mc-input" inputMode="decimal" placeholder="34.500" value={form.price} onChange={(e) => set('price', e.target.value)}
                          onBlur={() => { const f = kwdToFils(form.price); if (f !== null) set('price', filsToKwd(f)); }} aria-invalid={!!errors.price} data-testid="input-price" />
                        <span>KWD</span>
                      </div>
                    </Field>
                    <Field id="position" label="Shelf position" count="0 to 100000" error={errors.position}>
                      <input id="position" className="mc-input" inputMode="numeric" value={form.position} onChange={(e) => set('position', e.target.value)} aria-invalid={!!errors.position} data-testid="input-position" />
                    </Field>
                    <Field id="image" label="Image" count="https:// or /images/" error={errors.image} full>
                      <input id="image" className="mc-input" value={form.image} placeholder="/images/pixel-cloud-headset.webp" onChange={(e) => set('image', e.target.value)} aria-invalid={!!errors.image} data-testid="input-image" />
                    </Field>
                    <Field id="badge" label="Badge" count={`${form.badge.length}/60, optional`} error={errors.badge} full>
                      <input id="badge" className="mc-input" value={form.badge} maxLength={60} placeholder="New in, Studio pick" onChange={(e) => set('badge', e.target.value)} aria-invalid={!!errors.badge} data-testid="input-badge" />
                    </Field>
                    <div className="mc-field full">
                      <div className="mc-toggle">
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13 }} id="retired-label">{form.retired ? 'Retired when published' : 'Active when published'}</div>
                          <div className="mc-hint">Retiring hides the piece from shoppers once published. Reactivate any time.</div>
                        </div>
                        <button type="button" role="switch" className="mc-switch" aria-checked={form.retired} aria-labelledby="retired-label" onClick={() => set('retired', !form.retired)} data-testid="switch-retired" />
                      </div>
                    </div>
                  </div>
                  <div className="mc-formfoot">
                    <span className="mc-state" data-testid="status-form">
                      <span className={`mc-dot${dirty ? ' dirty' : ''}`} />
                      {save.isPending ? 'Saving draft' : dirty ? 'Unsaved edits' : serverDraft ? `Saved as draft r${serverDraft.revision}` : 'Matches published'}
                    </span>
                    <div className="mc-actions">
                      <button type="button" className="mc-btn" disabled={!dirty || busy} onClick={() => { setForm(editing.baseline); setErrors({}); }} data-testid="button-revert"><Undo2 size={14} /> Revert edits</button>
                      <button type="submit" className="mc-btn primary" disabled={(!dirty && !editing.isNew) || busy} data-testid="button-save-draft">
                        {save.isPending ? <RefreshCw size={14} className="animate-spin" /> : <Check size={14} />} Save draft
                      </button>
                    </div>
                  </div>
                  </fieldset>
                </form>

                <aside className="mc-preview" aria-label="Storefront preview">
                  <p className="mc-kicker">Storefront preview</p>
                  <div className={`mc-pcard${form.retired ? ' retired' : ''}`}>
                    {form.badge.trim() && <span className="mc-pbadge">{form.badge.trim()}</span>}
                    {form.image.trim() && !v.errors.image ? <PreviewImg src={imgSrc(form.image.trim())} /> : <ImageOff size={28} aria-hidden />}
                  </div>
                  <div className="mc-pmeta">
                    <div>
                      <span className="mc-row-sub">{form.category.toUpperCase()}{form.retired ? ' / RETIRED' : ''}</span>
                      <h3>{form.name.trim() || 'Untitled piece'}</h3>
                      <p>{form.detail.trim() || 'Description appears here.'}</p>
                    </div>
                    <span className="price">{previewPrice !== null ? `${filsToKwd(previewPrice)} KWD` : '-- KWD'}</span>
                  </div>
                </aside>
              </div>
            </>
          )}
        </section>
      </div>

      {pendingNav && (
        <Modal kicker="Unsaved edits" title="Leave without saving?" onClose={() => setPendingNav(null)}
          foot={<>
            <button type="button" className="mc-btn" onClick={() => setPendingNav(null)} data-testid="button-stay">Keep editing</button>
            <button type="button" className="mc-btn danger" onClick={() => { const fn = pendingNav; setPendingNav(null); if (editing) setForm(editing.baseline); fn(); }} data-testid="button-leave">Leave and lose edits</button>
          </>}>
          <p>The changes in this form have not been saved as a draft. They will be lost if you continue.</p>
        </Modal>
      )}

      {confirmReload && (
        <Modal kicker="Reload" title="Replace the form with the server version?" onClose={() => setConfirmReload(false)}
          foot={<>
            <button type="button" className="mc-btn" onClick={() => setConfirmReload(false)} data-testid="button-cancel-reload">Cancel</button>
            <button type="button" className="mc-btn primary" onClick={() => void reloadLatest()} data-testid="button-confirm-reload"><RotateCcw size={14} /> Load latest</button>
          </>}>
          <p>{dirty ? 'Your unsaved edits in this form will be replaced. Copy anything you want to keep first.' : 'The form will show the newest saved draft or published version.'}</p>
        </Modal>
      )}

      {confirmDiscard && (
        <Modal kicker="Discard" title={`Discard draft r${confirmDiscard.revision}?`} onClose={() => !discard.isPending && setConfirmDiscard(null)}
          foot={<>
            <button type="button" className="mc-btn" disabled={discard.isPending} onClick={() => setConfirmDiscard(null)} data-testid="button-cancel-discard">Keep draft</button>
            <button type="button" className="mc-btn danger" disabled={discard.isPending} onClick={doDiscard} data-testid="button-confirm-discard">{discard.isPending ? 'Discarding' : 'Discard draft'}</button>
          </>}>
          <p>{serverPub ? 'The storefront keeps showing the published version. Only this exact saved draft is removed.' : 'This piece was never published, so it will be removed entirely.'}{dirty ? ' Your unsaved form edits will be lost too.' : ''}</p>
        </Modal>
      )}

      {review && (
        <Modal wide kicker={`Review draft r${review.draft.revision}`} title="Compare before it goes live" onClose={() => !publish.isPending && setReview(null)}
          foot={<>
            <button type="button" className="mc-btn" disabled={publish.isPending} onClick={() => setReview(null)} data-testid="button-cancel-publish">Not yet</button>
            <button type="button" className="mc-btn primary" disabled={publish.isPending} onClick={doPublish} data-testid="button-confirm-publish">
              <CloudUpload size={14} /> {publish.isPending ? 'Publishing' : `Publish revision ${review.draft.revision}`}
            </button>
          </>}>
          <p>This is the exact saved draft on the server. Only revision {review.draft.revision} will be published; if anything newer is saved meanwhile, publishing is refused.</p>
          <DiffTable draft={review.draft.product} published={review.published} />
        </Modal>
      )}
    </div>
  );
}

function Field({ id, label, count, error, full, children }: { id: string; label: string; count?: string; error?: string; full?: boolean; children: ReactNode }) {
  return (
    <div className={`mc-field${full ? ' full' : ''}`}>
      <label htmlFor={id}>{label}{count && <small>{count}</small>}</label>
      {children}
      {error && <span className="mc-err" role="alert" data-testid={`error-${id}`}>{error}</span>}
    </div>
  );
}

function PreviewImg({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  const last = useRef(src);
  if (last.current !== src) { last.current = src; if (failed) setFailed(false); }
  return failed ? <span className="mc-hint">Image could not load</span> : <img src={src} alt="Product preview" onError={() => setFailed(true)} />;
}

function DiffTable({ draft, published }: { draft: ProductInput; published?: StoreProduct }) {
  const fmt = (k: keyof ProductInput, p?: ProductInput | StoreProduct): string => {
    if (!p) return '(not published)';
    const val = p[k];
    if (k === 'priceFils') return `${filsToKwd(val as number)} KWD`;
    if (k === 'retired') return val ? 'Retired' : 'Active';
    return String(val) || '(none)';
  };
  const keys: [keyof ProductInput, string][] = [['name', 'Name'], ['detail', 'Detail'], ['category', 'Category'], ['priceFils', 'Price'], ['image', 'Image'], ['badge', 'Badge'], ['position', 'Position'], ['retired', 'Status']];
  return (
    <div className="mc-diff" data-testid="table-diff">
      <div className="mc-diff-row"><span>Field</span><span>Published{published ? ` r${published.revision}` : ''}</span><span>Saved draft</span></div>
      {keys.map(([k, l]) => {
        const changed = !published || published[k] !== draft[k];
        return (
          <div key={k} className={`mc-diff-row${changed ? ' changed' : ''}`}>
            <span className="k">{l}{changed ? ' *' : ''}</span>
            <span className="old">{fmt(k, published)}</span>
            <span className="new">{fmt(k, draft)}</span>
          </div>
        );
      })}
    </div>
  );
}
