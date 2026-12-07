import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { StoreCart } from "@workspace/api-client-react";
import { ArrowRight, Heart, LogOut, Minus, Plus, Search, ShoppingBag, Sparkles, X } from "lucide-react";
import "./_group.css";

export type Product = {
  id: string;
  name: string;
  detail: string;
  category: string;
  price: number;
  image: string;
  badge: string;
};

type AuthMode = "login" | "signup";

const defaultCategories = ["All", "Keyboards", "Audio", "Mice", "Studio"];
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
  userEmail: string | null;
  authReady: boolean;
  favorites: string[];
  favoritesBusy: boolean;
  onToggleFavorite: (productId: string, currentlyFavorite: boolean) => Promise<void>;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (email: string, password: string) => Promise<{ needsConfirmation: boolean }>;
  onSignOut: () => Promise<void>;
};

export function PixelCloud({
  products,
  cart,
  cartError,
  cartReady,
  busy,
  retryCart,
  changeLine,
  userEmail,
  authReady,
  favorites,
  favoritesBusy,
  onToggleFavorite,
  onSignIn,
  onSignUp,
  onSignOut,
}: Props) {
  const [category, setCategory] = useState<string>("All");
  const [savedOnly, setSavedOnly] = useState(false);
  const bag: Record<string, number> = Object.fromEntries((cart?.lines ?? []).map((line) => [line.productId, line.quantity]));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState("");
  const [help, setHelp] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authPrompt, setAuthPrompt] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authInfo, setAuthInfo] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [pendingFavoriteId, setPendingFavoriteId] = useState<string | null>(null);
  const modalRef = useRef<HTMLElement>(null);

  const categories = useMemo(() => {
    const extra = products.map((p) => p.category).filter((c) => !defaultCategories.includes(c));
    return [...defaultCategories, ...Array.from(new Set(extra))];
  }, [products]);

  const featured = products.find((p) => p.name.trim().toLowerCase() === "halo 75") ?? products[0];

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

  useEffect(() => {
    if (!userEmail) {
      setSavedOnly(false);
    }
  }, [userEmail]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  useEffect(() => {
    if (searchOpen) document.getElementById("pc-search")?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (!drawerOpen && !help && !authOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const initialTarget = authOpen
      ? modalRef.current?.querySelector<HTMLElement>("input")
      : modalRef.current?.querySelector<HTMLElement>("button");
    initialTarget?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        setHelp("");
        setAuthOpen(false);
        setPendingFavoriteId(null);
      }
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
  }, [drawerOpen, help, authOpen]);

  const openAuthModal = (mode: AuthMode, prompt = "", productToFavorite: string | null = null) => {
    setSearchOpen(false);
    setAuthMode(mode);
    setAuthPrompt(prompt);
    setAuthError("");
    setAuthInfo("");
    setAuthPassword("");
    setPendingFavoriteId(productToFavorite);
    setAuthOpen(true);
  };

  const closeAuthModal = () => {
    setAuthOpen(false);
    setAuthError("");
    setAuthInfo("");
    setPendingFavoriteId(null);
  };

  const handleAuthSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const email = authEmail.trim();
    if (!email || !authPassword) {
      setAuthError("Please enter both your email and password.");
      return;
    }
    setAuthSubmitting(true);
    setAuthError("");
    setAuthInfo("");
    try {
      if (authMode === "login") {
        await onSignIn(email, authPassword);
        const queuedId = pendingFavoriteId;
        closeAuthModal();
        setAuthPassword("");
        if (queuedId) {
          try {
            await onToggleFavorite(queuedId, false);
            setToast("Logged in and saved to your favorites");
          } catch {
            setToast("Logged in");
          }
        } else {
          setToast("Welcome back");
        }
      } else {
        const { needsConfirmation } = await onSignUp(email, authPassword);
        if (needsConfirmation) {
          setAuthInfo("Check your email to confirm your account, then log in.");
          setAuthPassword("");
        } else {
          const queuedId = pendingFavoriteId;
          closeAuthModal();
          setAuthPassword("");
          if (queuedId) {
            try {
              await onToggleFavorite(queuedId, false);
              setToast("Account created and saved to your favorites");
            } catch {
              setToast("Account created");
            }
          } else {
            setToast("Welcome to Pixel Cloud");
          }
        }
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Authentication failed. Please try again.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setAuthSubmitting(true);
    try {
      await onSignOut();
      setSavedOnly(false);
      setToast("Logged out");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not log out. Please try again.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const goToCategory = (nextCategory: string) => {
    setCategory(nextCategory);
    setSavedOnly(false);
    setQuery("");
    setSearchOpen(false);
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
  const toggleFavorite = async (id: string) => {
    if (!userEmail) {
      openAuthModal("login", "Log in or sign up to save favorites to your account.", id);
      return;
    }
    if (favoritesBusy) return;
    const wasFavorite = favorites.includes(id);
    try {
      await onToggleFavorite(id, wasFavorite);
      setToast(wasFavorite ? "Removed from your saved pieces" : "Saved for your next session");
    } catch {
      setToast("Could not update your favorites. Please try again.");
    }
  };
  const changeQuantity = async (id: string, delta: number) => {
    if (!cartReady || busy) return;
    try { await changeLine(id, delta); }
    catch { setToast("Your bag wasn't changed. Please retry. Maximum 99 of each piece."); }
  };

  return (
    <main className="pc-store">
      <header className="pc-header">
        <a className="pc-brand" href="#top" aria-label="Pixel Cloud home"><PixelCloudMark /><span className="pc-brand-name">pixel cloud</span></a>
        <nav className="pc-navlinks" aria-label="Main navigation">
          <button type="button" onClick={() => goToCategory("All")}>Shop</button>
          <a href="#our-world" onClick={() => setSearchOpen(false)}>About</a>
        </nav>
        <div className="pc-nav-actions">
          {authReady && (userEmail ? (
            <div className="pc-account-bar">
              <span className="pc-user-email" title={userEmail}>{userEmail}</span>
              <button className="pc-auth-btn" type="button" disabled={authSubmitting} onClick={() => void handleSignOut()} aria-label="Log out">
                <LogOut size={14} strokeWidth={1.8} />
                <span>Log out</span>
              </button>
            </div>
          ) : (
            <button className="pc-auth-btn" type="button" onClick={() => openAuthModal("login")}>
              Log in
            </button>
          ))}
          <button className="pc-icon-button" type="button" aria-label={searchOpen ? "Close search" : "Search products"} aria-expanded={searchOpen} aria-controls="pc-search-panel" onClick={() => setSearchOpen((open) => !open)}>
            {searchOpen ? <X size={19} /> : <Search size={19} strokeWidth={1.7} />}
          </button>
          <button className="pc-bag-trigger" type="button" aria-label={`Open bag, ${bagCount} items`} onClick={() => { setSearchOpen(false); setDrawerOpen(true); }}>
            <ShoppingBag size={18} strokeWidth={1.7} />{bagCount > 0 && <b>{bagCount}</b>}
          </button>
        </div>
        {searchOpen && <div className="pc-searchbar" id="pc-search-panel" onKeyDown={(event) => { if (event.key === "Escape") { setSearchOpen(false); document.querySelector<HTMLButtonElement>('[aria-controls="pc-search-panel"]')?.focus(); } }}>
          <label className="pc-search" htmlFor="pc-search"><Search size={17} aria-hidden="true" /><input id="pc-search" type="search" aria-label="Search products" value={query} onChange={(event) => { setQuery(event.target.value); setSavedOnly(false); setCategory("All"); }} onKeyDown={(event) => { if (event.key === "Enter") { setSearchOpen(false); document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" }); } }} placeholder="Search keyboards, audio, mice..." /></label>
        </div>}
      </header>

      <section className="pc-promo" id="top" aria-label="Featured collection">
        <div className="pc-promo-copy">
          <h1>Your cozy<br /><em>corner.</em></h1>
          <p>Considered gaming gear for a space that feels like you.</p>
          <div className="pc-promo-actions">
            <button className="pc-primary" type="button" onClick={() => goToCategory("All")}>Shop now<ArrowRight size={15} /></button>
          </div>
        </div>
        <div className="pc-promo-art">
          <div className="pc-art-orbit pc-orbit-one" /><div className="pc-art-orbit pc-orbit-two" />
          <img src={featured?.image ?? `${import.meta.env.BASE_URL}images/pixel-cloud-hero.webp`} alt={featured?.name ?? "Pixel Cloud lavender gaming keyboard"} fetchPriority="high" />
        </div>
      </section>

      <section className="pc-section" id="collection">
        {cartError && <div className="pc-store-notice" role="alert">Your saved bag couldn’t load. Shopping actions are paused to protect it. <button type="button" onClick={retryCart}>Retry bag</button></div>}
        <div className="pc-section-heading">
          <div><div className="pc-section-kicker">{savedOnly ? "Your little shortlist" : query ? "Search the collection" : "The Pixel Cloud edit / 01"}</div><h2>{savedOnly ? "Saved for later." : query ? `Results for “${query}”` : category === "All" ? "Good things, in their element." : `${category}, in their element.`}</h2></div>
          <p>{savedOnly ? `${favorites.length} saved ${favorites.length === 1 ? "piece" : "pieces"}` : "Considered gear for your everyday world."}</p>
        </div>
        <div className="pc-collection-toolbar">
          <div className="pc-filters" role="group" aria-label="Filter products by category">
            {categories.map((item) => <button key={item} type="button" className={`pc-filter${category === item && !savedOnly ? " active" : ""}`} aria-pressed={category === item && !savedOnly} onClick={() => { setCategory(item); setSavedOnly(false); }}>{item}</button>)}
          </div>
          <div className="pc-collection-summary">
            <button
              className="pc-saved-shortcut"
              type="button"
              aria-pressed={savedOnly}
              onClick={() => {
                if (!userEmail) {
                  openAuthModal("login", "Log in or sign up to view your saved favorites.");
                  return;
                }
                setSavedOnly((saved) => !saved);
                setCategory("All");
              }}
            >
              <Heart size={14} fill={savedOnly ? "currentColor" : "none"} /> Saved pieces <span>{favorites.length}</span>
            </button>
            <span className="pc-result-count" aria-live="polite">{visibleProducts.length} {visibleProducts.length === 1 ? "piece" : "pieces"}</span>
          </div>
        </div>
        {visibleProducts.length ? <div className="pc-product-grid">
          {visibleProducts.map((product, index) => (
            <article className="pc-product-card" key={product.id}>
              <div className="pc-product-visual">
                <img src={product.image} alt={`${product.name}, ${product.detail}`} loading="lazy" />
                {product.badge && <span className="pc-product-badge">{product.badge}</span>}
                <button
                  className={`pc-fav${favorites.includes(product.id) ? " is-favorite" : ""}`}
                  type="button"
                  disabled={favoritesBusy}
                  aria-label={`${favorites.includes(product.id) ? "Remove" : "Add"} ${product.name} ${favorites.includes(product.id) ? "from" : "to"} saved pieces`}
                  aria-pressed={favorites.includes(product.id)}
                  onClick={() => void toggleFavorite(product.id)}
                >
                  <Heart size={17} strokeWidth={1.7} fill={favorites.includes(product.id) ? "currentColor" : "none"} />
                </button>
                <span className="pc-card-number">0{index + 1}</span>
                <button className="pc-quick-add" type="button" disabled={busy || !cartReady || bag[product.id] >= 99} onClick={() => void addToBag(product.id)}><span>{busy ? "Saving bag…" : bag[product.id] >= 99 ? "Bag limit reached" : "Add to bag"}</span><span>{formatKwd(product.price)} <Plus size={14} /></span></button>
              </div>
              <div className="pc-product-meta"><div><span className="pc-product-category">{product.category}</span><h3>{product.name}</h3><p>{product.detail}</p></div><span className="pc-price">{formatKwd(product.price)}</span></div>
            </article>
          ))}
        </div> : <div className="pc-empty-state"><div className="pc-empty-orbit"><Search size={22} /></div><span className="pc-section-kicker">{savedOnly ? "Your shortlist is waiting" : "Nothing in this orbit"}</span><h3>{savedOnly ? "Save a piece for later." : query ? "No matches just yet." : "A little quiet here."}</h3><p>{savedOnly ? "Tap the heart on anything that feels like you." : "Try another search or browse the full edit."}</p><button className="pc-primary" type="button" onClick={() => { setQuery(""); setSavedOnly(false); setCategory("All"); }}>Browse everything <ArrowRight size={15} /></button></div>}
      </section>

      <section className="pc-note" id="our-world"><div><span className="pc-section-kicker">About Pixel Cloud</span><h2>Your setup should feel like <em>your space.</em></h2></div><p>Pixel Cloud brings together thoughtful gaming gear for your own little world. From your first match to your late-night playlist, every piece is chosen to work beautifully and belong beautifully.</p></section>

      <footer className="pc-footer">
        <div className="pc-footer-main"><div className="pc-footer-brand"><a className="pc-brand" href="#top"><PixelCloudMark /><span className="pc-brand-name">pixel cloud</span></a><p>Your cozy corner.</p></div><div className="pc-footer-links"><div><strong>A little help</strong><button type="button" onClick={() => setHelp("Product care")}>Product care</button><button type="button" onClick={() => setHelp("Get in touch")}>Get in touch</button></div></div></div>
        <div className="pc-footer-bottom"><span>© {new Date().getFullYear()} PIXEL CLOUD STUDIO</span><a href={`${import.meta.env.BASE_URL}merchant`}>Merchant catalog</a><span>MADE FOR YOUR OWN LITTLE WORLD</span></div>
      </footer>

      {authOpen && <div className="pc-overlay pc-overlay-center" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeAuthModal(); }}>
        <section ref={modalRef} className="pc-auth-modal" role="dialog" aria-modal="true" aria-labelledby="pc-auth-title">
          <div className="pc-drawer-head">
            <div>
              <span className="pc-section-kicker">Pixel Cloud account</span>
              <h2 id="pc-auth-title">{authMode === "login" ? "Welcome back." : "Create your account."}</h2>
            </div>
            <button className="pc-close" type="button" aria-label="Close account dialog" onClick={closeAuthModal}><X size={19} /></button>
          </div>
          <div className="pc-auth-tabs" role="tablist" aria-label="Account mode">
            <button
              type="button"
              role="tab"
              aria-selected={authMode === "login"}
              className={authMode === "login" ? "active" : ""}
              onClick={() => { setAuthMode("login"); setAuthError(""); setAuthInfo(""); }}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === "signup"}
              className={authMode === "signup" ? "active" : ""}
              onClick={() => { setAuthMode("signup"); setAuthError(""); setAuthInfo(""); }}
            >
              Sign up
            </button>
          </div>
          {authPrompt && <p className="pc-auth-prompt">{authPrompt}</p>}
          <form className="pc-auth-form" onSubmit={(event) => void handleAuthSubmit(event)}>
            <label className="pc-auth-field">
              <span>Email</span>
              <input
                type="email"
                autoComplete="email"
                required
                value={authEmail}
                onChange={(event) => setAuthEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </label>
            <label className="pc-auth-field">
              <span>Password</span>
              <input
                type="password"
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                required
                minLength={6}
                value={authPassword}
                onChange={(event) => setAuthPassword(event.target.value)}
                placeholder={authMode === "signup" ? "At least 6 characters" : "Your password"}
              />
            </label>
            {authError && <p className="pc-auth-error" role="alert">{authError}</p>}
            {authInfo && <p className="pc-auth-info" role="status">{authInfo}</p>}
            <button className="pc-primary pc-auth-submit" type="submit" disabled={authSubmitting}>
              {authSubmitting
                ? (authMode === "login" ? "Logging in…" : "Creating account…")
                : (authMode === "login" ? "Log in" : "Sign up")}
              <ArrowRight size={15} />
            </button>
          </form>
        </section>
      </div>}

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
