import { useEffect, useState } from "react";
import { ArrowRight, Heart, Menu, Minus, Plus, ShoppingBag, Sparkles, X } from "lucide-react";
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

const products: Product[] = [
  { id: "halo-75", name: "Halo 75", detail: "Wireless mechanical keyboard", category: "Keyboards", price: 229, image: "/__mockup/images/pixel-cloud-hero.png", badge: "Bestseller" },
  { id: "luna-audio", name: "Luna Audio", detail: "Studio-grade wireless headset", category: "Audio", price: 189, image: "/__mockup/images/pixel-cloud-headset.png", badge: "New arrival" },
  { id: "drift-mouse", name: "Drift", detail: "Ultra-light wireless mouse", category: "Mice", price: 119, image: "/__mockup/images/pixel-cloud-mouse.png", badge: "Editor's pick" },
  { id: "echo-mic", name: "Echo Studio", detail: "USB condenser microphone", category: "Studio", price: 159, image: "/__mockup/images/pixel-cloud-mic.png", badge: "Small batch" },
];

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

export function PixelCloud() {
  const [category, setCategory] = useState<Category>("All");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [bag, setBag] = useState<Record<string, number>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState("");

  const visibleProducts = category === "All" ? products : products.filter((product) => product.category === category);
  const bagItems = products.filter((product) => bag[product.id]);
  const bagCount = Object.values(bag).reduce((sum, quantity) => sum + quantity, 0);
  const subtotal = bagItems.reduce((sum, product) => sum + product.price * bag[product.id], 0);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const addToBag = (id: string) => {
    setBag((current) => ({ ...current, [id]: (current[id] || 0) + 1 }));
    const product = products.find((item) => item.id === id);
    setToast(`${product?.name || "Item"} added to your bag`);
  };

  const toggleFavorite = (id: string) => {
    const wasFavorite = favorites.includes(id);
    setFavorites((current) => wasFavorite ? current.filter((item) => item !== id) : [...current, id]);
    setToast(wasFavorite ? "Removed from your saved pieces" : "Saved to your favorites");
  };

  const changeQuantity = (id: string, delta: number) => {
    setBag((current) => {
      const nextQuantity = (current[id] || 0) + delta;
      const next = { ...current };
      if (nextQuantity <= 0) delete next[id];
      else next[id] = nextQuantity;
      return next;
    });
  };

  return (
    <main className="pc-store">
      <div className="pc-topline">COMPLIMENTARY SHIPPING ON ORDERS OVER $150 <span>— A LITTLE SOMETHING FOR YOUR SETUP</span></div>
      <header className="pc-nav">
        <button className="pc-icon-button pc-menu-trigger" type="button" aria-label="Toggle navigation" aria-expanded={mobileMenu} onClick={() => setMobileMenu((open) => !open)}>
          {mobileMenu ? <X size={18} strokeWidth={1.5} /> : <Menu size={18} strokeWidth={1.5} />}
        </button>
        <a className="pc-brand" href="#top" aria-label="Pixel Cloud home">
          <PixelCloudMark /><span className="pc-brand-name">pixel cloud</span>
        </a>
        <nav className={`pc-navlinks${mobileMenu ? " open" : ""}`} aria-label="Main navigation">
          <a href="#collection" onClick={() => setMobileMenu(false)}>Shop all</a>
          <a href="#collection" onClick={() => { setCategory("Keyboards"); setMobileMenu(false); }}>Keyboards</a>
          <a href="#collection" onClick={() => { setCategory("Audio"); setMobileMenu(false); }}>Audio</a>
          <a href="#our-world" onClick={() => setMobileMenu(false)}>Our world</a>
        </nav>
        <div className="pc-nav-actions">
          <button className={`pc-icon-button${favorites.length ? " is-favorite" : ""}`} type="button" aria-label={`Favorites, ${favorites.length} saved`} onClick={() => { setCategory("All"); document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" }); setToast(favorites.length ? `${favorites.length} piece${favorites.length === 1 ? "" : "s"} saved for later` : "Tap a heart to save a favorite"); }}>
            <Heart size={18} strokeWidth={1.5} fill={favorites.length ? "currentColor" : "none"} />
            {favorites.length > 0 && <span className="pc-count">{favorites.length}</span>}
          </button>
          <button className="pc-icon-button" type="button" aria-label={`Open bag, ${bagCount} items`} onClick={() => setDrawerOpen(true)}>
            <ShoppingBag size={18} strokeWidth={1.5} />
            {bagCount > 0 && <span className="pc-count">{bagCount}</span>}
          </button>
        </div>
      </header>

      <section className="pc-hero" id="top">
        <div className="pc-hero-copy">
          <div className="pc-eyebrow">A new atmosphere for play</div>
          <h1>Play in your<br /><em>own element.</em></h1>
          <p>Considered gaming essentials for the space you’ve made your own. Quietly powerful. Entirely yours.</p>
          <div className="pc-cta-row">
            <a className="pc-primary" href="#collection">Explore the collection <ArrowRight size={14} /></a>
            <a className="pc-text-link" href="#our-world">Meet Pixel Cloud</a>
          </div>
        </div>
        <div className="pc-hero-art">
          <img className="pc-hero-image" src="/__mockup/images/pixel-cloud-hero.png" alt="Pearl and lavender mechanical keyboard on a sculptural glass surface" />
          <span className="pc-orbit-label">HALO 75 · SOFT LILAC</span>
          <span className="pc-caption">MADE FOR THE HOURS THAT ARE YOURS</span>
        </div>
      </section>

      <div className="pc-marquee" aria-label="Designed for focus, built for comfort, made to belong">
        <div className="pc-marquee-track">
          <span>DESIGNED FOR FOCUS <i /> BUILT FOR COMFORT <i /> MADE TO BELONG <i /> PERFORMANCE, PERSONALIZED <i /></span>
          <span aria-hidden="true">DESIGNED FOR FOCUS <i /> BUILT FOR COMFORT <i /> MADE TO BELONG <i /> PERFORMANCE, PERSONALIZED <i /></span>
        </div>
      </div>

      <section className="pc-section" id="collection">
        <div className="pc-section-heading">
          <div><div className="pc-section-kicker">The considered collection / 01</div><h2>Good things, in their element.</h2></div>
          <p>Tools for a setup that feels like you.</p>
        </div>
        <div className="pc-filters" role="group" aria-label="Filter products">
          {(["All", "Keyboards", "Audio", "Mice", "Studio"] as Category[]).map((item) => (
            <button key={item} type="button" className={`pc-filter${category === item ? " active" : ""}`} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
        <div className="pc-product-grid">
          {visibleProducts.map((product) => (
            <article className="pc-product-card" key={product.id}>
              <div className="pc-product-visual">
                <img src={product.image} alt={`${product.name}, ${product.detail}`} loading="lazy" />
                <span className="pc-product-badge">{product.badge}</span>
                <button className={`pc-fav${favorites.includes(product.id) ? " is-favorite" : ""}`} type="button" aria-label={`${favorites.includes(product.id) ? "Remove" : "Add"} ${product.name} ${favorites.includes(product.id) ? "from" : "to"} favorites`} onClick={() => toggleFavorite(product.id)}>
                  <Heart size={16} strokeWidth={1.5} fill={favorites.includes(product.id) ? "currentColor" : "none"} />
                </button>
                <button className="pc-quick-add" type="button" onClick={() => addToBag(product.id)}>Add to bag — ${product.price}</button>
              </div>
              <div className="pc-product-meta">
                <div><h3>{product.name}</h3><p>{product.detail}</p></div>
                <span className="pc-price">${product.price}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="pc-feature">
        <div className="pc-feature-panel">
          <div className="pc-feature-copy">
            <div className="pc-section-kicker">Meet your new main character</div>
            <h2>Sound that<br />stays with you.</h2>
            <p>Luna Audio brings every detail into focus, with a featherlight fit that lets you stay in your world for a little longer.</p>
            <button className="pc-primary" type="button" onClick={() => { setCategory("Audio"); document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" }); }}>Discover Luna Audio <ArrowRight size={14} /></button>
          </div>
          <div className="pc-feature-image">
            <img src="/__mockup/images/pixel-cloud-headset.png" alt="Luna Audio over-ear headset in pearl, silver, and lilac" loading="lazy" />
            <span className="pc-feature-tag">01 / SOUND, SOFTENED</span>
          </div>
        </div>
      </section>

      <section className="pc-section pc-note" id="our-world">
        <div className="pc-note-quote">Your setup should feel like <span>your space.</span><br />Not an apology for it.</div>
        <div className="pc-note-body"><strong>Room for every kind of player</strong>We make high-performance gear for the whole picture: the frame you’re chasing, the playlist between rounds, the soft glow across your desk. Designed to work beautifully, and to belong beautifully.</div>
      </section>

      <footer className="pc-footer">
        <div className="pc-footer-main">
          <div className="pc-footer-brand"><a className="pc-brand" href="#top"><PixelCloudMark /><span className="pc-brand-name">pixel cloud</span></a><p>Make room for play.</p></div>
          <div className="pc-footer-links">
            <div><strong>Explore</strong><a href="#collection">Shop all</a><a href="#collection" onClick={() => setCategory("Keyboards")}>Keyboards</a><a href="#collection" onClick={() => setCategory("Audio")}>Audio</a></div>
            <div><strong>Pixel Cloud</strong><a href="#our-world">Our story</a><a href="#our-world">Made to belong</a><a href="#collection">Find your setup</a></div>
            <div><strong>A little help</strong><a href="#collection">Shipping & returns</a><a href="#our-world">Care guide</a><a href="#top">Get in touch</a></div>
          </div>
        </div>
        <div className="pc-footer-bottom"><span>© 2025 PIXEL CLOUD STUDIO</span><span>MADE FOR YOUR OWN LITTLE WORLD</span><span>PROTOTYPE STORE · CHECKOUT DISABLED</span></div>
      </footer>

      {drawerOpen && (
        <div className="pc-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDrawerOpen(false); }}>
          <aside className="pc-drawer" role="dialog" aria-modal="true" aria-labelledby="pc-bag-title">
            <div className="pc-drawer-head"><h2 id="pc-bag-title">Your bag <span style={{ color: "#9892aa", fontSize: 14 }}>({bagCount})</span></h2><button className="pc-close" type="button" aria-label="Close bag" onClick={() => setDrawerOpen(false)}><X size={19} strokeWidth={1.5} /></button></div>
            <div className="pc-bag-items">
              {bagItems.length ? bagItems.map((product) => (
                <div className="pc-bag-item" key={product.id}>
                  <img src={product.image} alt="" />
                  <div><h3>{product.name}</h3><p>{product.detail}</p><div className="pc-qty"><button type="button" aria-label={`Remove one ${product.name}`} onClick={() => changeQuantity(product.id, -1)}><Minus size={11} /></button><span>{bag[product.id]}</span><button type="button" aria-label={`Add one ${product.name}`} onClick={() => changeQuantity(product.id, 1)}><Plus size={11} /></button></div></div>
                  <span className="pc-bag-price">${product.price * bag[product.id]}</span>
                </div>
              )) : <div className="pc-bag-empty"><ShoppingBag size={25} strokeWidth={1.2} /><p>Your next favorite is out there.</p><span>Start with something that feels like you.</span></div>}
            </div>
            <div className="pc-bag-total">
              <div><span>Subtotal</span><span>${subtotal}</span></div>
              <button className="pc-primary" type="button" onClick={() => setToast("Prototype only — checkout isn't connected.")}>Continue to checkout <ArrowRight size={14} /></button>
              <p className="pc-prototype-note">A local design prototype. No payment details are collected and checkout is not connected.</p>
            </div>
          </aside>
        </div>
      )}
      {toast && <div className="pc-toast" role="status"><Sparkles size={13} style={{ verticalAlign: "-2px", marginRight: 7 }} />{toast}</div>}
    </main>
  );
}
