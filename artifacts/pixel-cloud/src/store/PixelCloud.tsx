import { useEffect, useMemo, useRef, useState } from "react";
import type { StoreCart } from "@workspace/api-client-react";
import { ArrowDownRight, ArrowLeft, ArrowRight, Heart, Menu, Minus, Plus, Search, ShoppingBag, Sparkles, X } from "lucide-react";
import "./_group.css";

type Category = "All" | "Keyboards" | "Audio" | "Mice" | "Studio";
type Product = {
  id: string;
  name: string;
  detail: string;
  category: Exclude<Category, "All">;
  price: number;
  image: string;
  badge: string;
};

const categories: Category[] = ["All", "Keyboards", "Audio", "Mice", "Studio"];
const formatKwd = (price: number) => `${price.toFixed(3)} KWD`;

function PixelCloudMark() {
  return (
    <svg className="pc-logo-mark" viewBox="0 0 40 36" fill="none" role="img" aria-label="Pixel Cloud mark">
      <path d="M8 23h4v-5h4v-5h8v4h5v4h5v8h-4v4H12v-4H8v-6Z" fill="currentColor" opacity=".16" />
      <path d="M8 23h4v-5h4v-5h8v4h5v4h5v8h-4v4H12v-4H8v-6Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M12 25h4v4h4v-4h4v4h4v-4h4" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M22 7v4m7-1-2 3m-12-3 2 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

type Props = {
  products: Product[];
  cart?: StoreCart;
  cartError: boolean;
  cartReady: boolean;
  busy: boolean;
  retryCart: () => void;
  changeLine: (productId: string, delta: number) => Promise<void>;
};

export function PixelCloud({ products, cart, cartError, cartReady, busy, retryCart, changeLine }: Props) {
  const [category, setCategory] = useState<Category>("All");
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem("pc_saved") || "[]");
      return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
    } catch { return []; }
  });
  const [savedOnly, setSavedOnly] = useState(false);
  const bag: Record<string, number> = Object.fromEntries((cart?.lines ?? []).map((line) => [line.productId, line.quantity]));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [query, setQuery] = useState("");
  const [slide, setSlide] = useState(0);
  const [toast, setToast] = useState("");
  const [help, setHelp] = useState("");
  const modalRef = useRef<HTMLElement>(null);
  const featured = [products.find((p) => p.id === "halo-75") ?? products[0], products.find((p) => p.id === "luna-audio") ?? products[0], products.find((p) => p.id === "drift-mouse") ?? products[0]];
  const audioFeature = products.find((p) => p.category === "Audio");

  const visibleProducts = useMemo(() => products.filter((product) => {
    const matchesCategory = category === "All" || product.category === category;
    const matchesSaved = !savedOnly || favorites.includes(product.id);
    const needle = query.trim().toLowerCase();
    const matchesSearch = !needle || `${product.name} ${product.detail} ${product.category}`.toLowerCase().includes(needle);
    return matchesCategory && matchesSaved && matchesSearch;
  }), [products, category, favorites, query, savedOnly]);
  const bagItems = (cart?.lines ?? []).map((line) => ({
    ...line.product, price: line.product.priceFils / 1000, unavailable: line.unavailable,
  }));
  const bagCount = Object.values(bag).reduce((sum, quantity) => sum + quantity, 0);
  const subtotal = (cart?.subtotalFils ?? 0) / 1000;
  const slides = products.length ? [
    { eyebrow: "A softer kind of power", title: <>Your cozy<br /><em>corner.</em></>, copy: "Meet the pieces that make every session feel a little more like you.", product: featured[0], image: featured[0].image, action: "Shop the signature" },
    { eyebrow: "Sound, softened", title: <>Stay in your<br /><em>own orbit.</em></>, copy: "A featherlight fit. A fuller sound. Nothing between you and the moment.", product: featured[1], image: featured[1].image, action: "Explore the collection" },
    { eyebrow: "Small details, big feeling", title: <>Make room<br /><em>for your flow.</em></>, copy: "A considered edit of gear for the hours, habits and worlds that are yours.", product: featured[2], image: featured[2].image, action: "Find your flow" },
  ] : [];
  const activeSlide = slides[slide];

  useEffect(() => {
    try { localStorage.setItem("pc_saved", JSON.stringify(favorites)); }
    catch { setToast("Saved pieces could not be stored on this browser."); }
  }, [favorites]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== "pc_saved") return;
      try {
        const next: unknown = JSON.parse(event.newValue || "[]");
        if (Array.isArray(next)) setFavorites(next.filter((id): id is string => typeof id === "string"));
      } catch { /* Keep the current shortlist if another tab wrote invalid data. */ }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.getElementById("pc-search")?.focus();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  useEffect(() => {
    if (!drawerOpen && !help) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setDrawerOpen(false); setHelp(""); }
      if (event.key === "Tab") {
        const focusable = Array.from(modalRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input') ?? []);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first) { event.preventDefault(); return; }
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = oldOverflow;
      previousFocus?.focus();
    };
  }, [drawerOpen, help]);

  const goToCategory = (nextCategory: Category) => {
    setCategory(nextCategory);
    setSavedOnly(false);
    setMobileMenu(false);
    document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" });
  };
  const addToBag = async (id: string) => {
    if (!cartReady || busy) return;
    const product = products.find((item) => item.id === id);
    try {
      await changeLine(id, 1);
      setToast(`${product?.name || "Item"} added to your bag`);
    } catch { setToast("Your bag wasn't changed. Please retry. Maximum 99 of each piece."); }
  };
  const toggleFavorite = (id: string) => {
    const wasFavorite = favorites.includes(id);
    setFavorites((current) => wasFavorite ? current.filter((item) => item !== id) : [...current, id]);
    setToast(wasFavorite ? "Removed from your saved pieces" : "Saved for your next session");
  };
  const changeQuantity = async (id: string, delta: number) => {
    if (!cartReady || busy) return;
    try { await changeLine(id, delta); }
    catch { setToast("Your bag wasn't changed. Please retry. Maximum 99 of each piece."); }
  };

  return (
    <main className="pc-store">
      <div className="pc-topline"><span>PIXEL CLOUD / KUWAIT</span><i /> A little more you in every detail <span className="pc-topline-side">THE SETUP EDIT</span></div>
      <header className="pc-header">
        <button className="pc-icon-button pc-menu-trigger" type="button" aria-label="Toggle navigation" aria-expanded={mobileMenu} onClick={() => setMobileMenu((open) => !open)}>
          {mobileMenu ? <X size={19} /> : <Menu size={19} />}
        </button>
        <a className="pc-brand" href="#top" aria-label="Pixel Cloud home"><PixelCloudMark /><span className="pc-brand-name">pixel cloud</span></a>
        <nav className={`pc-navlinks${mobileMenu ? " open" : ""}`} aria-label="Shop categories">
          {categories.map((item) => <button key={item} className={category === item && !savedOnly ? "selected" : ""} type="button" onClick={() => goToCategory(item)}>{item === "All" ? "Shop all" : item}</button>)}
          <a href="#our-world" onClick={() => setMobileMenu(false)}>Our world</a>
        </nav>
        <div className="pc-nav-actions">
          <button className={`pc-icon-button${savedOnly ? " is-favorite" : ""}`} type="button" aria-label={`Show saved products, ${favorites.length} saved`} aria-pressed={savedOnly} onClick={() => { setSavedOnly((saved) => !saved); setCategory("All"); document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" }); }}>
            <Heart size={19} strokeWidth={1.7} fill={savedOnly ? "currentColor" : "none"} />
            {favorites.length > 0 && <span className="pc-count">{favorites.length}</span>}
          </button>
          <button className="pc-bag-trigger" type="button" aria-label={`Open bag, ${bagCount} items`} onClick={() => setDrawerOpen(true)}>
            <ShoppingBag size={18} strokeWidth={1.7} /><span>Bag</span>{bagCount > 0 && <b>{bagCount}</b>}
          </button>
        </div>
      </header>

      <div className="pc-searchbar">
        <label className="pc-search" htmlFor="pc-search"><Search size={17} aria-hidden="true" /><input id="pc-search" type="search" aria-label="Search products" value={query} onChange={(event) => { setQuery(event.target.value); setSavedOnly(false); setCategory("All"); }} onKeyDown={(event) => { if (event.key === "Enter") document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" }); }} placeholder="Search keyboards, audio, mice..." /><span>⌘ K</span></label>
        <button className="pc-saved-shortcut" type="button" onClick={() => { setSavedOnly(true); setCategory("All"); document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" }); }}><Heart size={14} /> Saved pieces <span>{favorites.length}</span></button>
      </div>
      {cartError && <div className="pc-store-notice" role="alert">Your saved bag couldn’t load. Shopping actions are paused to protect it. <button type="button" onClick={retryCart}>Retry bag</button></div>}

      {activeSlide && <section className="pc-promo" id="top" aria-label="Featured collection">
        <div className="pc-promo-copy">
          <div className="pc-eyebrow"><span className="pc-live-dot" />{activeSlide.eyebrow}</div>
          <div className="pc-slide-count">0{slide + 1} <span>/ 03</span></div>
          <h1>{activeSlide.title}</h1>
          <p>{activeSlide.copy}</p>
          <div className="pc-promo-actions">
            <button className="pc-primary" type="button" onClick={() => goToCategory(activeSlide.product.category)}>{activeSlide.action}<ArrowRight size={15} /></button>
            <button className="pc-round-arrow" type="button" aria-label="Browse all categories" onClick={() => goToCategory("All")}><ArrowDownRight size={18} /></button>
          </div>
          <div className="pc-carousel-controls">
            <button type="button" aria-label="Previous promotion" onClick={() => setSlide((current) => (current + slides.length - 1) % slides.length)}><ArrowLeft size={16} /></button>
            <div className="pc-carousel-dots" aria-label={`Slide ${slide + 1} of ${slides.length}`}>{slides.map((item, index) => <button key={item.eyebrow} type="button" aria-label={`Show promotion ${index + 1}`} aria-current={index === slide ? "true" : undefined} onClick={() => setSlide(index)} />)}</div>
            <button type="button" aria-label="Next promotion" onClick={() => setSlide((current) => (current + 1) % slides.length)}><ArrowRight size={16} /></button>
          </div>
        </div>
        <div className="pc-promo-art" key={activeSlide.product.id}>
          <div className="pc-art-orbit pc-orbit-one" /><div className="pc-art-orbit pc-orbit-two" />
          <div className="pc-art-index">PC / 0{slide + 1}</div>
          <img src={activeSlide.image} alt={`${activeSlide.product.name} featured`} />
          <div className="pc-art-caption"><span>FEATURED PIECE</span><strong>{activeSlide.product.name}</strong><span>{formatKwd(activeSlide.product.price)}</span></div>
          <span className="pc-art-stamp">DESIGNED<br />TO FEEL<br />LIKE YOU</span>
        </div>
        <div className="pc-promo-foot"><span>01 — CONSIDERED GEAR FOR YOUR OWN LITTLE WORLD</span><span>SCROLL TO EXPLORE ↓</span></div>
      </section>}

      <section className="pc-shortcuts" aria-label="Shop by category">
        <div className="pc-shortcut-intro"><span className="pc-section-kicker">Find your frequency</span><h2>What are you<br />in the mood for?</h2><p>Start with the piece that changes everything.</p></div>
        {[
          { name: "Keyboards" as Category, note: "The satisfying kind of click", number: "01", image: "/images/pixel-cloud-hero.webp" },
          { name: "Audio" as Category, note: "Find your own orbit", number: "02", image: "/images/pixel-cloud-headset.webp" },
          { name: "Mice" as Category, note: "Light touch, quick thinking", number: "03", image: "/images/pixel-cloud-mouse.webp" },
          { name: "Studio" as Category, note: "Make a little more magic", number: "04", image: "/images/pixel-cloud-mic.webp" },
        ].map((item) => (
          <button className="pc-category-tile" type="button" key={item.name} onClick={() => goToCategory(item.name)}>
            <span className="pc-tile-number">{item.number} / 04</span><img src={item.image} alt="" loading="lazy" /><span className="pc-tile-info"><span><strong>{item.name}</strong><small>{item.note}</small></span><i><ArrowRight size={15} /></i></span>
          </button>
        ))}
      </section>

      <section className="pc-section" id="collection">
        <div className="pc-section-heading">
          <div><div className="pc-section-kicker">{savedOnly ? "Your little shortlist" : query ? "Search the collection" : "The Pixel Cloud edit / 01"}</div><h2>{savedOnly ? "Saved for later." : query ? `Results for “${query}”` : category === "All" ? "Good things, in their element." : `${category}, in their element.`}</h2></div>
          <p>{savedOnly ? `${favorites.length} saved ${favorites.length === 1 ? "piece" : "pieces"}` : "Considered gear for your everyday world."}</p>
        </div>
        <div className="pc-collection-toolbar">
          <div className="pc-filters" role="group" aria-label="Filter products by category">
            {categories.map((item) => <button key={item} type="button" className={`pc-filter${category === item && !savedOnly ? " active" : ""}`} aria-pressed={category === item && !savedOnly} onClick={() => { setCategory(item); setSavedOnly(false); }}>{item}</button>)}
          </div>
          <span className="pc-result-count">{visibleProducts.length} {visibleProducts.length === 1 ? "piece" : "pieces"}</span>
        </div>
        {visibleProducts.length ? <div className="pc-product-grid">
          {visibleProducts.map((product, index) => (
            <article className="pc-product-card" key={product.id}>
              <div className="pc-product-visual">
                <img src={product.image} alt={`${product.name}, ${product.detail}`} loading="lazy" />
                <span className="pc-product-badge">{product.badge}</span>
                <button className={`pc-fav${favorites.includes(product.id) ? " is-favorite" : ""}`} type="button" aria-label={`${favorites.includes(product.id) ? "Remove" : "Add"} ${product.name} ${favorites.includes(product.id) ? "from" : "to"} saved pieces`} aria-pressed={favorites.includes(product.id)} onClick={() => toggleFavorite(product.id)}><Heart size={17} strokeWidth={1.7} fill={favorites.includes(product.id) ? "currentColor" : "none"} /></button>
                <span className="pc-card-number">0{index + 1}</span>
                <button className="pc-quick-add" type="button" disabled={busy || !cartReady || bag[product.id] >= 99} onClick={() => void addToBag(product.id)}><span>{busy ? "Saving bag…" : bag[product.id] >= 99 ? "Bag limit reached" : "Add to bag"}</span><span>{formatKwd(product.price)} <Plus size={14} /></span></button>
              </div>
              <div className="pc-product-meta"><div><span className="pc-product-category">{product.category}</span><h3>{product.name}</h3><p>{product.detail}</p></div><span className="pc-price">{formatKwd(product.price)}</span></div>
            </article>
          ))}
        </div> : <div className="pc-empty-state"><div className="pc-empty-orbit"><Search size={22} /></div><span className="pc-section-kicker">{savedOnly ? "Your shortlist is waiting" : "Nothing in this orbit"}</span><h3>{savedOnly ? "Save a piece for later." : query ? "No matches just yet." : "A little quiet here."}</h3><p>{savedOnly ? "Tap the heart on anything that feels like you." : "Try another search or browse the full edit."}</p><button className="pc-primary" type="button" onClick={() => { setQuery(""); setSavedOnly(false); setCategory("All"); }}>Browse everything <ArrowRight size={15} /></button></div>}
        <button className="pc-view-all" type="button" onClick={() => { setCategory("All"); setSavedOnly(false); setQuery(""); }}>View the full edit <ArrowRight size={15} /></button>
      </section>

      {audioFeature && <section className="pc-feature">
        <div className="pc-feature-panel">
          <div className="pc-feature-copy"><div className="pc-section-kicker">The sound of your own space</div><h2>A little closer<br />to your world.</h2><p>{audioFeature.name} — {audioFeature.detail}</p><button className="pc-primary" type="button" onClick={() => goToCategory("Audio")}>Explore Audio <ArrowRight size={15} /></button></div>
          <div className="pc-feature-image"><img src={audioFeature.image} alt={audioFeature.name} loading="lazy" /><span className="pc-feature-index">PC SOUND STUDY / 02</span></div>
        </div>
      </section>}

      <section className="pc-note" id="our-world"><div><span className="pc-section-kicker">A space of your own</span><h2>Your setup should feel like <em>your space.</em></h2></div><p>Not an apology for it. We make high-performance gear for the whole picture: the frame you’re chasing, the playlist between rounds, the soft glow across your desk. Designed to work beautifully, and to belong beautifully.</p></section>

      <footer className="pc-footer">
        <div className="pc-footer-main"><div className="pc-footer-brand"><a className="pc-brand" href="#top"><PixelCloudMark /><span className="pc-brand-name">pixel cloud</span></a><p>Your cozy corner.</p></div><div className="pc-footer-links"><div><strong>Explore</strong><button type="button" onClick={() => goToCategory("All")}>Shop all</button><button type="button" onClick={() => goToCategory("Keyboards")}>Keyboards</button><button type="button" onClick={() => goToCategory("Audio")}>Audio</button></div><div><strong>Pixel Cloud</strong><a href="#our-world">Our world</a><a href="#our-world">Made to belong</a><a href="#collection">Find your setup</a></div><div><strong>A little help</strong><button type="button" onClick={() => setHelp("Product care")}>Product care</button><button type="button" onClick={() => setHelp("Get in touch")}>Get in touch</button><button type="button" onClick={() => setDrawerOpen(true)}>Your bag ({bagCount})</button></div></div></div>
        <div className="pc-footer-bottom"><span>© {new Date().getFullYear()} PIXEL CLOUD STUDIO</span><a href={`${import.meta.env.BASE_URL}merchant`}>Merchant catalog</a><span>MADE FOR YOUR OWN LITTLE WORLD</span></div>
      </footer>

      {drawerOpen && <div className="pc-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDrawerOpen(false); }}>
        <aside ref={modalRef} className="pc-drawer" role="dialog" aria-modal="true" aria-labelledby="pc-bag-title" aria-busy={busy}>
          <div className="pc-drawer-head"><div><span className="pc-section-kicker">Your edit so far</span><h2 id="pc-bag-title">Your bag <span>({bagCount})</span></h2></div><button className="pc-close" type="button" aria-label="Close bag" onClick={() => setDrawerOpen(false)}><X size={19} /></button></div>
          <div className="pc-bag-items">{cartError ? <div className="pc-bag-empty" role="alert"><p>Your bag couldn’t load.</p><button type="button" onClick={retryCart}>Retry bag</button></div> : !cartReady ? <p role="status">Loading your saved bag…</p> : bagItems.length ? bagItems.map((product) => (
            <div className="pc-bag-item" key={product.id}>
              <img src={product.image} alt="" />
              <div>
                <h3>{product.name}</h3><p>{product.detail}</p>
                {product.unavailable && <p role="status"><strong>No longer available.</strong> Kept in your bag; excluded from subtotal.</p>}
                <div className="pc-qty">
                  <button type="button" disabled={busy} aria-label={`Remove one ${product.name}`} onClick={() => void changeQuantity(product.id, -1)}><Minus size={12} /></button>
                  <span>{bag[product.id]}</span>
                  <button type="button" disabled={busy || product.unavailable || bag[product.id] >= 99} aria-label={`Add one ${product.name}`} onClick={() => void changeQuantity(product.id, 1)}><Plus size={12} /></button>
                </div>
                <button className="pc-remove-line" type="button" disabled={busy} aria-label={`Remove ${product.name} from bag`} onClick={() => void changeQuantity(product.id, -bag[product.id])}>Remove</button>
              </div>
              <span className="pc-bag-price">{product.unavailable ? "Unavailable" : formatKwd(product.price * bag[product.id])}</span>
            </div>
          )) : <div className="pc-bag-empty"><ShoppingBag size={26} /><p>Your next favorite is out there.</p><span>Start with something that feels like you.</span><button type="button" onClick={() => { setDrawerOpen(false); document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" }); }}>Explore the edit <ArrowRight size={15} /></button></div>}</div>
          <div className="pc-bag-total"><div><span>Subtotal</span><strong>{cartError || !cartReady ? "—" : formatKwd(subtotal)}</strong></div><button className="pc-primary" type="button" disabled>Checkout unavailable <ArrowRight size={14} /></button></div>
        </aside>
      </div>}
      {help && <div className="pc-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setHelp(""); }}>
        <aside ref={modalRef} className="pc-drawer" role="dialog" aria-modal="true" aria-labelledby="pc-help-title">
          <div className="pc-drawer-head"><h2 id="pc-help-title">{help}</h2><button type="button" className="pc-close" aria-label="Close help" onClick={() => setHelp("")}><X size={19} /></button></div>
          <div className="pc-help-copy">{help === "Product care" ? <><p>Disconnect your gear before cleaning. Use a soft, dry microfiber cloth and avoid spraying liquids directly onto electronics.</p><p>Follow the manufacturer’s instructions for your specific device. Detailed care guides will be added when the final products are confirmed.</p></> : <><p>Pixel Cloud’s customer support channel has not been configured yet.</p><p>Purchases are currently unavailable. No payments are accepted and no orders are placed through this store.</p></>}</div>
        </aside>
      </div>}
      {toast && <div className="pc-toast" role="status"><Sparkles size={14} />{toast}</div>}
    </main>
  );
}
