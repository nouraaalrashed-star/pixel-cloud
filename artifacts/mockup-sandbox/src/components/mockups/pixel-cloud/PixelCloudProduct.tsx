import { useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, Check, ChevronDown, Heart, Minus, Plus, ShoppingBag, Sparkles, Trash2, X } from "lucide-react";
import "./_group.css";
import "./_product.css";

type Finish = "Lilac haze" | "Cloud white" | "After hours";

const finishes: { name: Finish; note: string; className: string }[] = [
  { name: "Lilac haze", note: "Lavender / silver", className: "lilac" },
  { name: "Cloud white", note: "Pearl / soft silver", className: "cloud" },
  { name: "After hours", note: "Midnight / lilac", className: "midnight" },
];
const gallery = [
  { src: "/__mockup/images/pixel-cloud-halo-editorial.png", alt: "Halo 75 in a sculptural lavender studio setting", label: "01 / The silhouette" },
  { src: "/__mockup/images/pixel-cloud-halo-detail.png", alt: "Close-up of Halo 75 keycaps and brushed metal frame", label: "02 / The details" },
  { src: "/__mockup/images/pixel-cloud-hero.png", alt: "Halo 75 wireless mechanical keyboard, full view", label: "03 / The whole picture" },
];
const price = 42.9;
const money = (n: number) => `${n.toFixed(3)} KWD`;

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

export function PixelCloudProduct() {
  const [finish, setFinish] = useState<Finish>("Lilac haze");
  const [imageIndex, setImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [bag, setBag] = useState<Partial<Record<Finish, number>>>({});
  const [bagOpen, setBagOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [toast, setToast] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const activeFinish = finishes.find((item) => item.name === finish)!;
  const bagQuantity = Object.values(bag).reduce((total, count) => total + (count ?? 0), 0);
  const updateBag = (name: Finish, change: number) => {
    setBag((current) => ({ ...current, [name]: Math.max(0, (current[name] ?? 0) + change) }));
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!bagOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setBagOpen(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [bagOpen]);

  const addToBag = () => {
    updateBag(finish, quantity);
    setToast(`${quantity} Halo 75 added to your bag`);
    setBagOpen(true);
  };

  return (
    <main className="pc-store pc-product-page">
      <div className="pc-topline"><span>PIXEL CLOUD / KUWAIT</span><i /> A little more you in every detail <span className="pc-topline-side">THE SETUP EDIT · 2025</span></div>
      <header className="pc-header">
        <a className="pc-brand" href="#product-top" aria-label="Pixel Cloud home"><PixelCloudMark /><span className="pc-brand-name">pixel cloud</span></a>
        <nav className="pc-product-nav" aria-label="Product navigation"><a href="#product-top">Keyboards</a><span>/</span><a href="#specifications">Halo 75</a></nav>
        <div className="pc-nav-actions">
          <button className={`pc-icon-button pc-save-product${saved ? " is-favorite" : ""}`} type="button" aria-label={saved ? "Remove Halo 75 from saved pieces" : "Save Halo 75"} aria-pressed={saved} onClick={() => { setSaved((value) => !value); setToast(saved ? "Removed from your saved pieces" : "Halo 75 saved for later"); }}><Heart size={18} fill={saved ? "currentColor" : "none"} /></button>
          <button className="pc-bag-trigger" type="button" aria-label={`Open bag, ${bagQuantity} items`} onClick={() => setBagOpen(true)}><ShoppingBag size={17} /><span>Bag</span>{bagQuantity > 0 && <b>{bagQuantity}</b>}</button>
        </div>
      </header>

      <section className="pc-product-hero" id="product-top">
        <div className="pc-product-gallery">
          <div className={`pc-product-stage pc-finish-${activeFinish.className}`}>
            <div className="pc-stage-index">PC / OBJECT STUDY 01</div>
            <div className="pc-stage-halo" />
            <img key={`${imageIndex}-${finish}`} src={gallery[imageIndex].src} alt={gallery[imageIndex].alt} />
            <span className="pc-stage-caption">{gallery[imageIndex].label}</span>
            <button type="button" className="pc-gallery-arrow pc-gallery-prev" aria-label="Previous product image" onClick={() => setImageIndex((imageIndex + gallery.length - 1) % gallery.length)}><ArrowLeft size={16} /></button>
            <button type="button" className="pc-gallery-arrow pc-gallery-next" aria-label="Next product image" onClick={() => setImageIndex((imageIndex + 1) % gallery.length)}><ArrowRight size={16} /></button>
            <span className="pc-photo-count">0{imageIndex + 1} <i>/ 03</i></span>
          </div>
          <div className="pc-thumbnails" role="tablist" aria-label="Product images">
            {gallery.map((image, index) => <button type="button" key={image.src} className={imageIndex === index ? "active" : ""} aria-label={`Show image ${index + 1}: ${image.label}`} aria-selected={imageIndex === index} role="tab" onClick={() => setImageIndex(index)}><img src={image.src} alt="" /></button>)}
            <span className="pc-gallery-note">Swipe into the details <ArrowRight size={13} /></span>
          </div>
        </div>

        <div className="pc-product-info">
          <div className="pc-product-crumb"><span>KEYBOARDS</span><i /> SIGNATURE SERIES / 01</div>
          <div className="pc-product-overline"><span className="pc-live-dot" /> THE ONE YOU COME BACK TO</div>
          <h1>Halo <em>75</em></h1>
          <p className="pc-product-subtitle">Wireless mechanical keyboard</p>
          <div className="pc-product-price">{money(price)} <span>· Kuwait Dinar</span></div>
          <p className="pc-product-intro">A considered little centerpiece. A satisfying, softened sound. Halo 75 brings the feeling of a fresh start to every desk and every session.</p>

          <div className="pc-finish-select">
            <div className="pc-choice-label"><span>Choose your finish</span><strong>{finish}</strong></div>
            <div className="pc-finish-options" role="radiogroup" aria-label="Keyboard finish">
              {finishes.map((option) => <button type="button" key={option.name} className={`pc-finish-choice ${option.className}${finish === option.name ? " selected" : ""}`} role="radio" aria-checked={finish === option.name} aria-label={`${option.name}, ${option.note}`} onClick={() => setFinish(option.name)}><span className="pc-swatch"><i /></span><span className="pc-swatch-copy"><b>{option.name}</b><small>{option.note}</small></span>{finish === option.name && <Check className="pc-selected-check" size={15} />}</button>)}
            </div>
          </div>

          <div className="pc-purchase-row">
            <div className="pc-quantity-control" aria-label="Quantity">
              <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus size={14} /></button><span aria-live="polite">{quantity}</span><button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => value + 1)}><Plus size={14} /></button>
            </div>
            <button className="pc-add-button" type="button" onClick={addToBag}><span>Add to bag</span><span>{money(price * quantity)} <ArrowRight size={16} /></span></button>
          </div>
          <div className="pc-prototype-inline"><Sparkles size={14} /> A shopping prototype — no checkout or live stock.</div>
          <div className="pc-fulfillment"><span><i /> Ready to ship</span><span>Complimentary delivery over 35 KWD</span></div>
          <button className="pc-details-toggle" type="button" aria-expanded={detailsOpen} onClick={() => setDetailsOpen((open) => !open)}><span>Why Halo feels different</span><ChevronDown size={16} /></button>
          {detailsOpen && <div className="pc-details-reveal"><p>Every key is tuned for a cushioned landing and a clear, composed sound. The compact 75% layout keeps the keys you reach for, with a little more room for your mouse and your ideas.</p><a href="#specifications">See the full specifications <ArrowDown size={13} /></a></div>}
        </div>
      </section>

      <section className="pc-product-specs" id="specifications">
        <div className="pc-spec-intro"><span className="pc-section-kicker">Made for the in-between moments</span><h2>Good to look at.<br /><em>Better to live with.</em></h2><p>A little more intention in every detail, from the first tap to the last round.</p></div>
        <div className="pc-spec-list">
          <div><span>01 / Layout</span><strong>75% compact</strong><small>82 keys, including dedicated arrows</small></div>
          <div><span>02 / Connection</span><strong>Three ways to connect</strong><small>Bluetooth · 2.4 GHz · USB-C wired</small></div>
          <div><span>03 / Feel</span><strong>Quiet linear switches</strong><small>Pre-lubed, smooth, and satisfying</small></div>
          <div><span>04 / Battery</span><strong>Up to 80 hours</strong><small>Rechargeable · USB-C cable included</small></div>
          <div><span>05 / Compatibility</span><strong>Mac + Windows</strong><small>Easy mode switch on the back</small></div>
        </div>
        <div className="pc-spec-foot"><span>DESIGNED TO MAKE ROOM FOR YOU</span><span>HALO 75 / TECHNICAL STUDY</span></div>
      </section>

      <section className="pc-product-coda">
        <div className="pc-coda-image"><img src={gallery[1].src} alt="A close study of the Halo 75's soft-touch keycaps and aluminum body" /><span>TOUCH IS PART OF THE SOUND</span></div>
        <div className="pc-coda-copy"><span className="pc-section-kicker">A softer kind of power</span><h2>Let the little<br />things <em>click.</em></h2><p>Cloud-soft PBT keycaps. A brushed aluminum top plate. A low, warm sound that makes the next hour feel like yours.</p><button type="button" className="pc-text-link" onClick={() => document.getElementById("product-top")?.scrollIntoView({ behavior: "smooth" })}>Back to the beginning <ArrowUpIcon /></button></div>
      </section>

      <footer className="pc-product-footer"><a className="pc-brand" href="#product-top"><PixelCloudMark /><span className="pc-brand-name">pixel cloud</span></a><span>MAKE ROOM FOR PLAY.</span><span>DESIGN PROTOTYPE · NO CHECKOUT OR LIVE AVAILABILITY</span></footer>

      {bagOpen && <div className="pc-overlay pc-product-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setBagOpen(false); }}>
        <aside className="pc-drawer pc-product-drawer" role="dialog" aria-modal="true" aria-labelledby="pc-product-bag-title">
          <div className="pc-drawer-head"><div><span className="pc-section-kicker">A little setup in progress</span><h2 id="pc-product-bag-title">Your bag <span>({bagQuantity})</span></h2></div><button className="pc-close" type="button" aria-label="Close bag" onClick={() => setBagOpen(false)}><X size={19} /></button></div>
          <div className="pc-bag-items">{bagQuantity > 0 ? finishes.filter((option) => (bag[option.name] ?? 0) > 0).map((option) => <div className="pc-bag-item" key={option.name}>
            <img src={gallery[0].src} alt="" /><div><h3>Halo 75</h3><p>{option.name} · Wireless mechanical keyboard</p><div className="pc-qty"><button type="button" aria-label={`Remove one ${option.name} Halo 75`} onClick={() => updateBag(option.name, -1)}><Minus size={12} /></button><span>{bag[option.name]}</span><button type="button" aria-label={`Add one ${option.name} Halo 75`} onClick={() => updateBag(option.name, 1)}><Plus size={12} /></button></div></div><div className="pc-bag-line-end"><span className="pc-bag-price">{money(price * (bag[option.name] ?? 0))}</span><button type="button" className="pc-remove-item" aria-label={`Remove ${option.name} Halo 75 from bag`} onClick={() => { updateBag(option.name, -(bag[option.name] ?? 0)); setToast("Halo 75 removed from your bag"); }}><Trash2 size={14} /></button></div>
          </div>) : <div className="pc-bag-empty"><ShoppingBag size={26} /><p>Your bag is taking a breather.</p><span>When something feels right, it will be here.</span><button type="button" onClick={() => setBagOpen(false)}>Back to Halo 75 <ArrowRight size={14} /></button></div>}</div>
          <div className="pc-bag-total"><div><span>Subtotal</span><strong>{money(price * bagQuantity)}</strong></div><button className="pc-primary" type="button" onClick={() => setToast("Prototype only — checkout is not available.")}>Checkout unavailable <ArrowRight size={14} /></button><p className="pc-prototype-note">This is a design prototype. No payment, delivery or inventory is live.</p></div>
        </aside>
      </div>}
      {toast && <div className="pc-toast" role="status"><Sparkles size={14} />{toast}</div>}
    </main>
  );
}

function ArrowUpIcon() {
  return <ArrowDown size={14} className="pc-arrow-up" />;
}
