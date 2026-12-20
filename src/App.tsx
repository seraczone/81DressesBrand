import { useEffect, useMemo, useRef, useState } from 'react';
import { api, auth } from './lib/supabase';
import heroVideo from './assets/81dresses-hero.mp4';
import heroPoster from './assets/81dresses-hero-poster.png';
import bridalLook from './assets/garments/bridal-look.png';
import brandLogo from './assets/garments/logo.png';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Heart,
  Instagram,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';

type Category = {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  active?: boolean;
};
type Collection = {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  active?: boolean;
};
type Brand = {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  active?: boolean;
};
type Product = {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  price?: number;
  imageUrl?: string;
  imagePath?: string;
  categoryId?: string;
  collectionId?: string;
  brandId?: string;
  status?: string;
  published?: boolean;
  purchaseMode?: string;
  sizes?: string[];
  colours?: string[];
  featured?: boolean;
  isNewArrival?: boolean;
  bestSeller?: boolean;
  stock?: number;
};
type StoreData = {
  products: Product[];
  categories: Category[];
  collections: Collection[];
  brands: Brand[];
};
type CartLine = {
  productId: string;
  quantity: number;
  size?: string;
  colour?: string;
};

const emptyStore: StoreData = {
  products: [],
  categories: [],
  collections: [],
  brands: [],
};
const garmentImages = Object.entries(
  import.meta.glob<{ default: string }>(
    './assets/garments/*.{jpg,jpeg,webp}',
    { eager: true }
  )
)
  .sort(([first], [second]) => first.localeCompare(second))
  .map(([path, image], index) => ({
    src: image.default,
    alt: `81DRESSES atelier look ${index + 1}`,
    key: path,
  }));
const categoryImageIndexes: Record<string, number> = {
  bridal: 6,
  dresses: 1,
  eveningwear: 2,
  occasionwear: 4,
  'ready-to-wear': 5,
  'bespoke-custom': 3,
};
function imageForCategory(category: Category, index: number) {
  if (!garmentImages.length) return '';
  const slug = category.slug || category.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const imageIndex = categoryImageIndexes[slug] ?? index % garmentImages.length;
  return garmentImages[imageIndex % garmentImages.length]?.src || '';
}
const defaultFaqs = [
  {
    q: 'How do I enquire about a bespoke design?',
    a: 'Use the appointment request form or contact the atelier with your event details and inspiration. The team will review your enquiry and follow up to discuss the next steps.',
  },
  {
    q: 'Can I book a bridal consultation?',
    a: 'Yes. Submit an appointment request and share your preferred date. Your appointment is not confirmed until the atelier contacts you and approves the time.',
  },
  {
    q: 'Are all pieces available for immediate purchase?',
    a: 'Availability varies by design. Pieces marked as available to purchase can be added to your cart. Consultation-led and made-to-order designs require an enquiry.',
  },
  {
    q: 'How do I confirm sizing and fit?',
    a: 'Product-specific sizing and fitting guidance will be provided by the atelier. Please contact the team before ordering if you need help.',
  },
  {
    q: 'What are the delivery and return policies?',
    a: 'Delivery, alterations and return terms will be confirmed with you before an order is finalised. Please contact the atelier for details relating to your order.',
  },
];

function readCart(): CartLine[] {
  try {
    return JSON.parse(
      localStorage.getItem('81dresses-cart') || '[]'
    ) as CartLine[];
  } catch {
    return [];
  }
}
function money(value?: number) {
  return typeof value === 'number' && Number.isFinite(value)
    ? new Intl.NumberFormat('en-NG', {
        style: 'currency',
        currency: 'NGN',
        maximumFractionDigits: 0,
      }).format(value)
    : 'Price on request';
}
function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
function imageFor(product: Product) {
  return product.imageUrl || '';
}

function App() {
  const [route, setRoute] = useState(
    () => window.location.search.includes('admin=1')
      ? 'admin'
      : window.location.hash.replace(/^#/, '') || 'home'
  );
  const [store, setStore] = useState<StoreData>(emptyStore);
  const [cart, setCart] = useState<CartLine[]>(readCart);
  const [loading, setLoading] = useState(true);
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [shopMenuOpen, setShopMenuOpen] = useState(false);
  const [mobileShopOpen, setMobileShopOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [sort, setSort] = useState('featured');
  const [busy, setBusy] = useState(false);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const [reduceMotion, setReduceMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [heroVideoActive, setHeroVideoActive] = useState(false);

  const dismissLeadModal = () => {
    window.sessionStorage.setItem('81dresses-lead-dismissed', 'true');
    setLeadModalOpen(false);
  };

  const navigate = (next: string) => {
    window.location.hash = next;
    setRoute(next);
    setMobileOpen(false);
    setShopMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => {
      setReduceMotion(preference.matches);
      setHeroVideoActive(!preference.matches);
    };
    updatePreference();
    preference.addEventListener('change', updatePreference);
    return () => preference.removeEventListener('change', updatePreference);
  }, []);

  useEffect(() => {
    const video = heroVideoRef.current;
    if (!video) return;
    if (reduceMotion || !heroVideoActive) {
      video.pause();
      return;
    }
    void video.play().catch(() => setHeroVideoActive(false));
  }, [reduceMotion, heroVideoActive, route]);

  useEffect(() => {
    if (window.location.search.includes('admin=1')) {
      window.history.replaceState({}, '', window.location.pathname + window.location.hash);
    }
    const onHash = () => {
      setRoute(window.location.hash.replace(/^#/, '') || 'home');
      setMobileOpen(false);
      setShopMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        setShopMenuOpen(false);
        if (leadModalOpen) dismissLeadModal();
      }
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('keydown', onKey);
    };
  }, [leadModalOpen]);

  useEffect(() => {
    if (loading || route.startsWith('admin')) return;
    if (window.sessionStorage.getItem('81dresses-lead-dismissed') === 'true') return;
    const timer = window.setTimeout(() => setLeadModalOpen(true), 900);
    return () => window.clearTimeout(timer);
  }, [loading, route]);

  useEffect(() => {
    if (!leadModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [leadModalOpen]);

  useEffect(() => {
    localStorage.setItem('81dresses-cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const revealNodes = document.querySelectorAll<HTMLElement>('.reveal, .reveal-left, .reveal-right, .scroll-reveal-section');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      revealNodes.forEach(node => node.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -45px 0px' });
    revealNodes.forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [route, loading, store.products.length]);

  useEffect(() => {
    let alive = true;
    api
      .get('/api/storefront')
      .then(({ data }) => {
        if (alive) setStore({ ...emptyStore, ...data });
      })
      .catch(() => {
        if (alive)
          setToast(
            'The catalogue is temporarily unavailable. Please try again shortly.'
          );
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (route.startsWith('admin')) {
      auth
        .getUser()
        .then(setUser)
        .catch(() => setUser(null));
    }
  }, [route]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 3800);
    return () => window.clearTimeout(id);
  }, [toast]);

  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const productRoute = route.match(/^product\/(.+)$/);
  const selectedProduct = productRoute
    ? store.products.find(p => p.id === productRoute[1])
    : undefined;
  const activeProducts = store.products.filter(
    p => p.published !== false && p.status !== 'archived'
  );
  const featuredProducts = activeProducts.filter(product => product.featured).slice(0, 4);
  const newArrivalProducts = activeProducts.filter(product => product.isNewArrival).slice(0, 8);
  const bestSellerProducts = activeProducts.filter(product => product.bestSeller).slice(0, 8);
  const filteredProducts = useMemo(() => {
    let items = [...activeProducts];
    if (categoryFilter !== 'all')
      items = items.filter(p => p.categoryId === categoryFilter);
    if (brandFilter !== 'all')
      items = items.filter(p => p.brandId === brandFilter);
    if (search.trim())
      items = items.filter(p =>
        (p.name + ' ' + (p.description || ''))
          .toLowerCase()
          .includes(search.toLowerCase())
      );
    if (sort === 'price-low')
      items.sort((a, b) => (a.price || 0) - (b.price || 0));
    if (sort === 'price-high')
      items.sort((a, b) => (b.price || 0) - (a.price || 0));
    if (sort === 'newest') items.reverse();
    if (sort === 'featured')
      items.sort(
        (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured))
      );
    return items;
  }, [activeProducts, categoryFilter, brandFilter, search, sort]);

  const addToCart = (product: Product, size?: string, colour?: string) => {
    if (product.purchaseMode === 'enquiry') {
      navigate('contact');
      return;
    }
    setCart(current => {
      const found = current.find(
        line =>
          line.productId === product.id &&
          line.size === size &&
          line.colour === colour
      );
      if (found)
        return current.map(line =>
          line === found ? { ...line, quantity: line.quantity + 1 } : line
        );
      return [...current, { productId: product.id, quantity: 1, size, colour }];
    });
    setToast('Added to your bag.');
  };
  const updateQuantity = (line: CartLine, quantity: number) => {
    setCart(current =>
      quantity < 1
        ? current.filter(
            item =>
              !(
                item.productId === line.productId &&
                item.size === line.size &&
                item.colour === line.colour
              )
          )
        : current.map(item =>
            item.productId === line.productId &&
            item.size === line.size &&
            item.colour === line.colour
              ? { ...item, quantity }
              : item
          )
    );
  };
  const getProduct = (id: string) => store.products.find(p => p.id === id);
  const cartSubtotal = cart.reduce(
    (sum, line) =>
      sum + (getProduct(line.productId)?.price || 0) * line.quantity,
    0
  );

  const submitForm = async (
    event: React.FormEvent<HTMLFormElement>,
    endpoint: string,
    success: string
  ) => {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form).entries());
    setBusy(true);
    try {
      await api.post(endpoint, payload);
      form.reset();
      setToast(success);
      if (endpoint === '/api/orders') {
        setCart([]);
        navigate('home');
      }
    } catch (err: any) {
      setToast(
        err?.response?.data?.error ||
          'We could not submit your request. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const submitLeadForm = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    setBusy(true);
    try {
      await api.post('/api/enquiries', {
        ...values,
        type: 'Website updates',
        message: 'Subscribed to receive new arrival and atelier updates.',
      });
      form.reset();
      dismissLeadModal();
      setToast('Thank you. You are on the 81DRESSES update list.');
    } catch {
      setToast('We could not save your details. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const shopMenu = (
    <div className="mega-menu" role="region" aria-label="Shop navigation">
      <div className="mega-column">
        <p className="eyebrow">Browse by category</p>
        {store.categories
          .filter(c => c.active !== false)
          .map(item => (
            <button
              key={item.id}
              onClick={() => {
                setCategoryFilter(item.id);
                navigate('shop');
              }}
            >
              {item.name}
              <ArrowUpRight size={13} />
            </button>
          ))}
        <button
          className="mega-all"
          onClick={() => {
            setCategoryFilter('all');
            navigate('shop');
          }}
        >
          All categories <ArrowRight size={14} />
        </button>
      </div>
      <div className="mega-column">
        <p className="eyebrow">Collections</p>
        {store.collections
          .filter(c => c.active !== false)
          .map(item => (
            <button
              key={item.id}
              onClick={() => navigate('collection/' + item.id)}
            >
              {item.name}
              <ArrowUpRight size={13} />
            </button>
          ))}
        <button className="mega-all" onClick={() => navigate('collections')}>
          Explore collections <ArrowRight size={14} />
        </button>
      </div>
      <div className="mega-column">
        <p className="eyebrow">Designers & brands</p>
        {store.brands
          .filter(b => b.active !== false)
          .map(item => (
            <button key={item.id} onClick={() => navigate('brand/' + item.id)}>
              {item.name}
              <ArrowUpRight size={13} />
            </button>
          ))}
        <button className="mega-all" onClick={() => navigate('brands')}>
          Discover all brands <ArrowRight size={14} />
        </button>
      </div>
      <div className="mega-feature">
        <span className="eyebrow">The 81DRESSES edit</span>
        <strong>
          Considered pieces.
          <br />
          Made to be remembered.
        </strong>
        <button onClick={() => navigate('shop')}>
          Discover the shop <ArrowUpRight size={15} />
        </button>
      </div>
    </div>
  );

  const header = (
    <header className="site-header">
      <div className="header-inner">
        <button
          className="brand-mark"
          onClick={() => navigate('home')}
          aria-label="81DRESSES home"
        >
          <img src={brandLogo} alt="" />
          <span className="brand-full-name">81DRESSES</span>
        </button>
        <nav className="desktop-nav" aria-label="Main navigation">
          <button onClick={() => navigate('home')}>Home</button>
          <button onClick={() => navigate('atelier')}>Atelier</button>
          <div
            className="nav-shop-wrap"
            onMouseEnter={() => setShopMenuOpen(true)}
            onMouseLeave={() => setShopMenuOpen(false)}
          >
            <button
              className={shopMenuOpen ? 'nav-active' : ''}
              aria-expanded={shopMenuOpen}
              onClick={() => setShopMenuOpen(v => !v)}
            >
              Shop <ChevronDown size={13} />
            </button>
            {shopMenuOpen && shopMenu}
          </div>
          <button onClick={() => navigate('contact')}>Contact</button>
          <button onClick={() => navigate('faq')}>FAQ</button>
        </nav>
        <div className="header-actions">
          <button
            className="icon-button search-toggle"
            aria-label="Search products"
            onClick={() => navigate('shop')}
          >
            <Search size={19} />
          </button>
          <button
            className="icon-button bag-button"
            aria-label={'Shopping bag, ' + cartCount + ' items'}
            onClick={() => navigate('cart')}
          >
            <ShoppingBag size={19} />
            <span className="bag-count">{cartCount}</span>
          </button>
          <button
            className="mobile-menu-button"
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={23} />
          </button>
        </div>
      </div>
    </header>
  );

  const mobileDrawer = mobileOpen ? (
    <div
      className="drawer-layer"
      onMouseDown={e => {
        if (e.target === e.currentTarget) setMobileOpen(false);
      }}
    >
      <aside className="mobile-drawer" aria-label="Mobile navigation">
        <div className="drawer-top">
          <button className="brand-mark" onClick={() => navigate('home')}>
            <img src={brandLogo} alt="" />
            <span className="brand-full-name">81DRESSES</span>
          </button>
          <button
            className="icon-button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X />
          </button>
        </div>
        <nav className="mobile-nav">
          <button onClick={() => navigate('home')}>
            Home <ArrowUpRight size={16} />
          </button>
          <button onClick={() => navigate('atelier')}>
            Atelier <ArrowUpRight size={16} />
          </button>
          <button
            className="mobile-shop-toggle"
            aria-expanded={mobileShopOpen}
            onClick={() => setMobileShopOpen(v => !v)}
          >
            Shop{' '}
            <ChevronDown className={mobileShopOpen ? 'rotate' : ''} size={17} />
          </button>
          {mobileShopOpen && (
            <div className="mobile-subnav">
              <button
                onClick={() => {
                  setCategoryFilter('all');
                  navigate('shop');
                }}
              >
                All products
              </button>
              <span>Categories</span>
              {store.categories
                .filter(c => c.active !== false)
                .map(c => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setCategoryFilter(c.id);
                      navigate('shop');
                    }}
                  >
                    {c.name}
                  </button>
                ))}
              <span>Collections</span>
              {store.collections
                .filter(c => c.active !== false)
                .map(c => (
                  <button
                    key={c.id}
                    onClick={() => navigate('collection/' + c.id)}
                  >
                    {c.name}
                  </button>
                ))}
              <span>Brands</span>
              {store.brands
                .filter(b => b.active !== false)
                .map(b => (
                  <button key={b.id} onClick={() => navigate('brand/' + b.id)}>
                    {b.name}
                  </button>
                ))}
            </div>
          )}
          <button onClick={() => navigate('contact')}>
            Contact <ArrowUpRight size={16} />
          </button>
          <button onClick={() => navigate('faq')}>
            FAQ <ArrowUpRight size={16} />
          </button>
        </nav>
        <button
          className="button button-dark drawer-cta"
          onClick={() => navigate('appointment')}
        >
          Book an appointment <ArrowUpRight size={16} />
        </button>
        <p className="drawer-note">Abuja, Nigeria · By appointment</p>
      </aside>
    </div>
  ) : null;

  const footer = (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <div className="brand-mark footer-mark">
            <img src={brandLogo} alt="" />
            <span className="brand-full-name">81DRESSES</span>
          </div>
          <p>A considered approach to bridal, bespoke and occasion dressing.</p>
        </div>
        <div>
          <p className="eyebrow">Explore</p>
          <button onClick={() => navigate('atelier')}>The Atelier</button>
          <button onClick={() => navigate('shop')}>Shop all</button>
          <button onClick={() => navigate('collections')}>Collections</button>
          <button onClick={() => navigate('brands')}>Designers & brands</button>
        </div>
        <div>
          <p className="eyebrow">Client care</p>
          <button onClick={() => navigate('appointment')}>Appointments</button>
          <button onClick={() => navigate('faq')}>FAQs</button>
          <button onClick={() => navigate('contact')}>Contact</button>
        </div>
        <div>
          <p className="eyebrow">Visit the atelier</p>
          <p>
            B25 Broadway Mall,
            <br />
            by Prince and Princess,
            <br />
            2nd Gate, Abuja, Nigeria
          </p>
          <a
            href="https://wa.me/2348022220724"
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp the atelier <ArrowUpRight size={13} />
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} 81DRESSES. All rights reserved.
        </span>
        <span>Designed by Seraczone Technology Limited.</span>
      </div>
    </footer>
  );

  const productCard = (product: Product) => (
    <article className="product-card" key={product.id}>
      <button
        className="product-image"
        onClick={() => navigate('product/' + product.id)}
        aria-label={'View ' + product.name}
      >
        {imageFor(product) ? (
          <img src={imageFor(product)} alt={product.name} />
        ) : (
          <div className="image-placeholder">
            <span>81DRESSES</span>
            <i>Image coming soon</i>
          </div>
        )}
        {product.featured && <span className="product-tag">Featured</span>}
        <span className="product-quick-view">
          View piece <ArrowUpRight size={14} />
        </span>
      </button>
      <div className="product-meta">
        <div>
          <h3>{product.name}</h3>
          <p>
            {store.brands.find(b => b.id === product.brandId)?.name ||
              '81DRESSES'}
          </p>
        </div>
        <strong>{money(product.price)}</strong>
      </div>
      <button
        className="text-link product-link"
        onClick={() => navigate('product/' + product.id)}
      >
        Discover piece <ArrowRight size={14} />
      </button>
    </article>
  );

  const homepageProductGrid = (products: Product[], imageOffset: number, label: string) => {
    const items = products.slice(0, 8);
    const fillerCount = Math.max(0, 8 - items.length);
    return (
      <div className="product-grid home-product-grid reveal">
        {items.map(productCard)}
        {Array.from({ length: fillerCount }, (_, index) => {
          const image = garmentImages[(imageOffset + index) % garmentImages.length];
          return image ? (
            <figure className="product-card homepage-photo-card" key={`${label}-${image.key}-${index}`}>
              <div className="product-image">
                <img src={image.src} alt={image.alt} loading="lazy" />
              </div>
              <figcaption>{label} · 81DRESSES</figcaption>
            </figure>
          ) : null;
        })}
      </div>
    );
  };

  const homePage = (
    <>
      <section
        className="hero-section"
        style={{ '--hero-poster': `url("${heroPoster}")` } as React.CSSProperties}
      >
        <video
          ref={heroVideoRef}
          className="hero-video"
          muted
          loop
          playsInline
          preload="metadata"
          poster={heroPoster}
          aria-hidden="true"
        >
          <source src={heroVideo} type="video/mp4" />
        </video>
        <div className="hero-scrim" aria-hidden="true" />
        <div className="hero-copy">
          <p className="eyebrow">81DRESSES · ABUJA, NIGERIA</p>
          <h1>
            DRESS WITH
            <br />
            <em>INTENTION.</em>
          </h1>
          <p className="hero-description">
            Bridal, bespoke and considered occasionwear for moments that matter.
          </p>
          <div className="hero-actions">
            <button
              className="button button-dark"
              onClick={() => navigate('shop')}
            >
              Explore the collection <ArrowUpRight size={16} />
            </button>
            <button
              className="button button-line"
              onClick={() => navigate('appointment')}
            >
              Visit the atelier
            </button>
          </div>
        </div>
      </section>
      <div className="service-marquee" aria-label="Nationwide shipping and delivery, atelier appointments, bespoke tailoring, modest by design">
        <div className="service-marquee-track">
          {[0, 1].map(copy => (
            <div className="service-marquee-group" key={copy} aria-hidden={copy === 1}>
              <span>NATIONWIDE SHIPPING</span><i>✦</i>
              <span>DELIVERY NATIONWIDE</span><i>✦</i>
              <span>ATELIER APPOINTMENTS</span><i>✦</i>
              <span>BESPOKE TAILORING</span><i>✦</i>
              <span>MODEST BY DESIGN</span><i>✦</i>
            </div>
          ))}
        </div>
      </div>
      <section className="section-block scroll-reveal-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DISCOVER 81DRESSES</p>
            <h2>Explore by <em>category.</em></h2>
          </div>
          <button className="text-link" onClick={() => navigate('shop')}>
            Shop all pieces <ArrowRight size={15} />
          </button>
        </div>
        <div className="category-grid home-category-grid">
          {[
            { label: 'RTW', categoryMatch: /rtw|ready[- ]?to[- ]?wear/i },
            { label: 'BRIDALS', categoryMatch: /bridal/i },
            { label: 'BESPOKE', categoryMatch: /bespoke/i },
          ].map(({ label, categoryMatch }, index) => {
            const imageSrc = label === 'BRIDALS'
              ? bridalLook
              : garmentImages.find(item => item.key.toLowerCase().includes(label === 'RTW' ? 'n160,000' : 'bespoke'))?.src;
            const category = store.categories.find(item =>
              item.active !== false && categoryMatch.test(`${item.slug || ''} ${item.name}`)
            );
            return (
              <button
                className={'category-tile category-tone-' + (index % 4)}
                key={label}
                onClick={() => {
                  setCategoryFilter(category?.id || 'all');
                  navigate('shop');
                }}
              >
                {imageSrc && (
                  <img
                    className="category-image"
                    src={imageSrc}
                    alt={`${label} fashion look`}
                    loading="lazy"
                  />
                )}
                <span className="category-title">{label}</span>
                <span className="category-explore">
                  Explore {label} <ArrowUpRight size={15} />
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="home-edit-section section-block scroll-reveal-section">
        <div className="section-heading reveal">
          <div>
            <p className="eyebrow">JUST ARRIVED</p>
            <h2>New <em>arrivals.</em></h2>
            <p className="section-subtitle">The latest pieces added to the 81DRESSES edit.</p>
          </div>
          <button className="text-link" onClick={() => { setSort('newest'); navigate('shop'); }}>Explore new arrivals <ArrowRight size={15} /></button>
        </div>
        {homepageProductGrid(newArrivalProducts, 0, 'New from the atelier')}
      </section>
      <section className="home-edit-section section-block best-seller-section scroll-reveal-section">
        <div className="section-heading reveal">
          <div>
            <p className="eyebrow">THE HOUSE FAVOURITES</p>
            <h2>Best <em>sellers.</em></h2>
            <p className="section-subtitle">Pieces recognised by the 81DRESSES community.</p>
          </div>
          <button className="text-link" onClick={() => navigate('shop')}>Discover the edit <ArrowRight size={15} /></button>
        </div>
        {homepageProductGrid(bestSellerProducts, 1, 'House favourite')}
      </section>
      <section className="atelier-home-banner scroll-reveal-section">
        <img
          className="atelier-home-banner-image"
          src={bridalLook}
          alt="Turquoise bridal gown from the 81DRESSES atelier"
          loading="lazy"
        />
        <div className="atelier-home-banner-copy">
          <p className="eyebrow">FROM THE ATELIER</p>
          <h2>Pieces with <em>presence.</em></h2>
          <p>Explore considered ready-to-wear and bespoke looks from 81DRESSES.</p>
          <button className="button button-light" onClick={() => navigate('shop')}>
            Explore the collection <ArrowUpRight size={16} />
          </button>
        </div>
      </section>
      <section className="why-81-section scroll-reveal-section">
        <div className="why-81-inner">
          <div className="why-81-heading reveal-left">
            <p className="eyebrow">THE 81DRESSES DIFFERENCE</p>
            <h2>Why choose <em>81DRESSES?</em></h2>
            <p>Because what you wear should feel as considered as the moment itself.</p>
            <button className="button button-light" onClick={() => navigate('atelier')}>Discover our approach <ArrowUpRight size={16} /></button>
          </div>
          <div className="why-81-points">
            <article className="why-point reveal"><div><h3>Designed around you</h3><p>A personal conversation shapes the direction of your bridal, bespoke or occasionwear enquiry.</p></div></article>
            <article className="why-point reveal"><div><h3>Made for the occasion</h3><p>From bridal moments to special celebrations, each brief begins with the purpose and feeling of the day.</p></div></article>
            <article className="why-point reveal"><div><h3>Thoughtful attention to detail</h3><p>Fit, finish and the details that make a design feel personal remain part of the atelier conversation.</p></div></article>
          </div>
        </div>
        <div className="why-81-marquee" aria-hidden="true"><span>FORM · FIT · FINISH · PERSONAL EXPRESSION · FORM · FIT · FINISH ·</span></div>
      </section>
      <section className="reviews-section section-block scroll-reveal-section">
        <div className="reviews-heading reveal">
          <p className="eyebrow">NOTES FROM OUR COMMUNITY</p>
          <h2>Words that <em>matter.</em></h2>
          <p>Customer experiences and verified ratings will be shared here.</p>
        </div>
        <div className="reviews-empty reveal">
          <div className="reviews-stars" aria-label="Customer rating not yet available">☆ ☆ ☆ ☆ ☆</div>
          <h3>Our client stories are being gathered.</h3>
          <p>We will publish customer reviews and an overall rating when verified feedback is available. Every story deserves to be genuine.</p>
          <button className="text-link" onClick={() => navigate('contact')}>Share an enquiry with us <ArrowUpRight size={15} /></button>
        </div>
      </section>
      <section className="atelier-feature">
        <div className="atelier-feature-art">
          {garmentImages[3] && <img className="atelier-photo" src={garmentImages[3].src} alt="An 81DRESSES atelier look" loading="lazy" />}
          <span>THE ATELIER</span>
          <div className="atelier-art-shape" />
        </div>
        <div className="atelier-feature-copy">
          <p className="eyebrow">MADE WITH INTENTION</p>
          <h2>
            A personal approach
            <br />
            to <em>occasion dressing.</em>
          </h2>
          <p>
            From bridal appointments to considered custom pieces, the atelier
            experience begins with a conversation about you, your occasion and
            the details that matter.
          </p>
          <button
            className="button button-dark"
            onClick={() => navigate('atelier')}
          >
            Discover the atelier <ArrowUpRight size={16} />
          </button>
        </div>
      </section>
      <section className="appointment-band">
        <p className="eyebrow">YOUR MOMENT, YOUR DESIGN</p>
        <h2>
          Let's make something
          <br />
          <em>meaningful.</em>
        </h2>
        <button
          className="button button-light"
          onClick={() => navigate('appointment')}
        >
          Request an appointment <ArrowUpRight size={16} />
        </button>
      </section>
    </>
  );

  const shopPage = (
    <main className="page-shell">
      <div className="page-hero compact">
        <p className="eyebrow">THE 81DRESSES EDIT</p>
        <h1>
          Shop <em>the collection.</em>
        </h1>
        <p>Explore pieces by category, collection and designer.</p>
      </div>
      <div className="shop-toolbar">
        <div className="shop-search">
          <Search size={17} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search pieces, styles..."
            aria-label="Search products"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          {store.categories.map(c => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={brandFilter}
          onChange={e => setBrandFilter(e.target.value)}
          aria-label="Filter by brand"
        >
          <option value="all">All brands</option>
          {store.brands.map(b => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={e => setSort(e.target.value)}
          aria-label="Sort products"
        >
          <option value="featured">Featured</option>
          <option value="newest">Newest</option>
          <option value="price-low">Price: low to high</option>
          <option value="price-high">Price: high to low</option>
        </select>
      </div>
      <div className="shop-results">
        <span>
          {filteredProducts.length}{' '}
          {filteredProducts.length === 1 ? 'piece' : 'pieces'}
        </span>
        <button
          className="text-link"
          onClick={() => {
            setCategoryFilter('all');
            setBrandFilter('all');
            setSearch('');
            setSort('featured');
          }}
        >
          Clear filters
        </button>
      </div>
      {loading ? (
        <div className="loading-state">Preparing the collection…</div>
      ) : filteredProducts.length ? (
        <div className="product-grid">{filteredProducts.map(productCard)}</div>
      ) : (
        <div className="catalogue-empty">
          <span className="empty-number">81</span>
          <h2>
            The edit is being <em>curated.</em>
          </h2>
          <p>
            There are no published pieces in this selection yet. Browse our
            collections or contact the atelier for a personal enquiry.
          </p>
          <button
            className="button button-dark"
            onClick={() => navigate('appointment')}
          >
            Enquire with the atelier <ArrowUpRight size={16} />
          </button>
        </div>
      )}
      <div className="shop-discovery-links">
        <button onClick={() => navigate('collections')}>
          Explore collections <ArrowRight size={16} />
        </button>
        <button onClick={() => navigate('brands')}>
          Discover brands <ArrowRight size={16} />
        </button>
      </div>
    </main>
  );

  const atelierPage = (
    <main className="page-shell">
      <div className="page-hero">
        <p className="eyebrow">THE HOUSE OF 81</p>
        <h1>
          The <em>Atelier.</em>
        </h1>
        <p>
          A place for considered design, personal service and the details that
          make a look your own.
        </p>
      </div>
      <div className="atelier-story-grid">
        <div className="story-art">
          {garmentImages[1] && <img className="story-photo" src={garmentImages[1].src} alt="A detailed 81DRESSES occasionwear look" loading="lazy" />}
          <span>81 / ATELIER</span>
          <div className="story-art-circle" />
        </div>
        <div className="story-copy">
          <p className="eyebrow">A MORE PERSONAL EXPERIENCE</p>
          <h2>
            Designed around
            <br />
            <em>your occasion.</em>
          </h2>
          <p>
            81DRESSES brings together bridal, bespoke and occasion dressing in a
            personal atelier setting. Begin with a conversation, explore the
            possibilities and work with the team to understand the design and
            fitting journey.
          </p>
          <p>
            Our approach is appointment-led, allowing each enquiry to receive
            the attention it deserves.
          </p>
          <button
            className="button button-dark"
            onClick={() => navigate('appointment')}
          >
            Request a consultation <ArrowUpRight size={16} />
          </button>
        </div>
      </div>
      <div className="service-grid">
        <article>
          <span>01</span>
          <h3>Bridal</h3>
          <p>
            Explore bridal enquiries, consultation and a considered approach to
            your wedding look.
          </p>
          <button className="text-link" onClick={() => navigate('appointment')}>
            Begin a bridal enquiry <ArrowRight size={14} />
          </button>
        </article>
        <article>
          <span>02</span>
          <h3>Bespoke & custom</h3>
          <p>
            Discuss a custom design shaped around your preferences, fit and
            occasion.
          </p>
          <button className="text-link" onClick={() => navigate('appointment')}>
            Discuss your design <ArrowRight size={14} />
          </button>
        </article>
        <article>
          <span>03</span>
          <h3>Occasionwear</h3>
          <p>
            Discover considered dressing for celebrations, events and meaningful
            moments.
          </p>
          <button className="text-link" onClick={() => navigate('shop')}>
            Explore the shop <ArrowRight size={14} />
          </button>
        </article>
      </div>
      <div className="portfolio-note">
        <p className="eyebrow">THE WORK</p>
        <h2>
          Portfolio & <em>craft.</em>
        </h2>
        <p>
          Owner-approved atelier photography and finished work will be presented
          here as the portfolio is added.
        </p>
        <button
          className="button button-line"
          onClick={() => navigate('contact')}
        >
          Request a portfolio enquiry <ArrowUpRight size={15} />
        </button>
      </div>
    </main>
  );

  const contactPage = (
    <main className="page-shell">
      <div className="page-hero compact">
        <p className="eyebrow">WE WOULD LOVE TO HEAR FROM YOU</p>
        <h1>
          Get in <em>touch.</em>
        </h1>
        <p>
          For product enquiries, collaborations and general questions, send the
          atelier a message.
        </p>
      </div>
      <div className="contact-layout">
        <form
          className="form-card"
          onSubmit={e =>
            submitForm(
              e,
              '/api/enquiries',
              'Your message has been sent to the atelier.'
            )
          }
        >
          <p className="eyebrow">SEND AN ENQUIRY</p>
          <div className="form-grid">
            <label>
              Full name
              <input name="name" required placeholder="Your name" />
            </label>
            <label>
              Email address
              <input name="email" type="email" placeholder="you@example.com" />
            </label>
            <label>
              Phone / WhatsApp
              <input name="phone" required placeholder="+234..." />
            </label>
            <label>
              Enquiry type
              <select name="type">
                <option>General enquiry</option>
                <option>Product enquiry</option>
                <option>Bridal</option>
                <option>Bespoke / custom</option>
                <option>Collaboration</option>
              </select>
            </label>
            <label className="full-field">
              How can we help?
              <textarea
                name="message"
                required
                rows={5}
                placeholder="Tell us a little about your enquiry..."
              />
            </label>
          </div>
          <label className="consent">
            <input type="checkbox" name="consent" value="yes" required /> I
            agree to be contacted about this enquiry.
          </label>
          <button className="button button-dark" disabled={busy}>
            {busy ? 'Sending…' : 'Send enquiry'} <ArrowUpRight size={16} />
          </button>
        </form>
        <aside className="contact-aside">
          <p className="eyebrow">VISIT THE ATELIER</p>
          <h2>
            81DRESSES
            <br />
            <em>Abuja.</em>
          </h2>
          <p>
            B25 Broadway Mall,
            <br />
            by Prince and Princess,
            <br />
            2nd Gate, Abuja, Nigeria
          </p>
          <a
            className="contact-link"
            href="https://wa.me/2348022220724"
            target="_blank"
            rel="noreferrer"
          >
            Continue on WhatsApp <ArrowUpRight size={15} />
          </a>
          <div className="contact-rule" />
          <p className="eyebrow">APPOINTMENTS</p>
          <p>
            Atelier consultations are by appointment. Submit your preferred date
            and the team will follow up to confirm availability.
          </p>
          <button className="text-link" onClick={() => navigate('appointment')}>
            Request an appointment <ArrowRight size={15} />
          </button>
        </aside>
      </div>
    </main>
  );

  const appointmentPage = (
    <main className="page-shell">
      <div className="page-hero compact">
        <p className="eyebrow">A CONVERSATION WITH THE ATELIER</p>
        <h1>
          Request an <em>appointment.</em>
        </h1>
        <p>
          Tell us about your occasion and preferred time. Your appointment is
          not confirmed until the atelier approves it.
        </p>
      </div>
      <form
        className="form-card appointment-form"
        onSubmit={e =>
          submitForm(
            e,
            '/api/appointments',
            'Your appointment request has been received. The atelier will follow up to confirm.'
          )
        }
      >
        <div className="form-grid">
          <label>
            Full name
            <input name="name" required placeholder="Your name" />
          </label>
          <label>
            Email address
            <input name="email" type="email" placeholder="you@example.com" />
          </label>
          <label>
            Phone / WhatsApp
            <input name="phone" required placeholder="+234..." />
          </label>
          <label>
            Appointment type
            <select name="type">
              <option>Bridal consultation</option>
              <option>Bespoke / custom design</option>
              <option>Occasionwear consultation</option>
              <option>Product consultation</option>
            </select>
          </label>
          <label>
            Event date (optional)
            <input name="eventDate" type="date" />
          </label>
          <label>
            Preferred appointment date
            <input name="preferredDate" type="date" required />
          </label>
          <label>
            Preferred time
            <select name="preferredTime">
              <option>Morning</option>
              <option>Afternoon</option>
              <option>Flexible</option>
            </select>
          </label>
          <label className="full-field">
            Tell us about your occasion
            <textarea
              name="message"
              rows={5}
              placeholder="Event details, design ideas or anything you would like us to know..."
            />
          </label>
        </div>
        <label className="consent">
          <input type="checkbox" name="consent" value="yes" required /> I agree
          to be contacted about this appointment request.
        </label>
        <button className="button button-dark" disabled={busy}>
          {busy ? 'Submitting…' : 'Submit appointment request'}{' '}
          <ArrowUpRight size={16} />
        </button>
        <p className="form-footnote">
          This is a request only. The appointment becomes confirmed after the
          atelier contacts you.
        </p>
      </form>
    </main>
  );

  const faqPage = (
    <main className="page-shell">
      <div className="page-hero compact">
        <p className="eyebrow">CLIENT CARE</p>
        <h1>
          Frequently <em>asked.</em>
        </h1>
        <p>Helpful information about shopping, appointments and the atelier.</p>
      </div>
      <div className="faq-list">
        {defaultFaqs.map((item, index) => (
          <details key={item.q} className="faq-item">
            <summary>
              <span>0{index + 1}</span>
              {item.q}
              <Plus size={17} />
            </summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
      <div className="faq-contact">
        <p>Still have a question?</p>
        <button className="text-link" onClick={() => navigate('contact')}>
          Contact the atelier <ArrowUpRight size={15} />
        </button>
      </div>
    </main>
  );

  const cartPage = (
    <main className="page-shell">
      <div className="page-hero compact">
        <p className="eyebrow">YOUR SELECTION</p>
        <h1>
          Your <em>bag.</em>
        </h1>
        <p>Review your selected pieces before sending an order request.</p>
      </div>
      {cart.length ? (
        <div className="cart-layout">
          <div className="cart-lines">
            {cart.map((line, index) => {
              const product = getProduct(line.productId);
              if (!product) return null;
              return (
                <div className="cart-line" key={line.productId + index}>
                  <div className="cart-thumb">
                    {imageFor(product) ? (
                      <img src={imageFor(product)} alt={product.name} />
                    ) : (
                      <span>81</span>
                    )}
                  </div>
                  <div className="cart-line-info">
                    <h3>{product.name}</h3>
                    <p>
                      {line.size ? 'Size ' + line.size : ''}
                      {line.colour ? ' · ' + line.colour : ''}
                    </p>
                    <strong>{money(product.price)}</strong>
                    <div className="quantity-control">
                      <button
                        aria-label="Decrease quantity"
                        onClick={() => updateQuantity(line, line.quantity - 1)}
                      >
                        <Minus size={13} />
                      </button>
                      <span>{line.quantity}</span>
                      <button
                        aria-label="Increase quantity"
                        onClick={() => updateQuantity(line, line.quantity + 1)}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                  <button
                    className="remove-line"
                    onClick={() => updateQuantity(line, 0)}
                  >
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
          <aside className="checkout-card">
            <p className="eyebrow">ORDER SUMMARY</p>
            <div className="summary-row">
              <span>Subtotal</span>
              <strong>{money(cartSubtotal)}</strong>
            </div>
            <p className="checkout-disclaimer">
              This first release accepts order requests only. Payment and
              delivery arrangements will be confirmed directly by the atelier
              before an order is finalised.
            </p>
            <form
              onSubmit={e =>
                submitForm(
                  e,
                  '/api/orders',
                  'Your order request has been received. The atelier will contact you to confirm details.'
                )
              }
            >
              <input type="hidden" name="items" value={JSON.stringify(cart)} />
              <label>
                Full name
                <input name="name" required placeholder="Your name" />
              </label>
              <label>
                Email address
                <input
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                />
              </label>
              <label>
                Phone / WhatsApp
                <input name="phone" required placeholder="+234..." />
              </label>
              <label>
                Delivery / collection note
                <textarea
                  name="note"
                  rows={3}
                  placeholder="Preferred delivery or collection details"
                />
              </label>
              <button
                className="button button-dark button-full"
                disabled={busy}
              >
                {busy ? 'Submitting…' : 'Send order request'}{' '}
                <ArrowUpRight size={16} />
              </button>
            </form>
          </aside>
        </div>
      ) : (
        <div className="catalogue-empty">
          <ShoppingBag size={30} />
          <h2>
            Your bag is <em>waiting.</em>
          </h2>
          <p>Explore the shop and add a piece to begin your selection.</p>
          <button
            className="button button-dark"
            onClick={() => navigate('shop')}
          >
            Explore the shop <ArrowUpRight size={16} />
          </button>
        </div>
      )}
    </main>
  );

  const collectionsPage = (
    <main className="page-shell">
      <div className="page-hero compact">
        <p className="eyebrow">CURATED FOR YOU</p>
        <h1>
          The <em>collections.</em>
        </h1>
        <p>Explore the edits and stories shaping the 81DRESSES catalogue.</p>
      </div>
      <div className="collection-grid">
        {store.collections
          .filter(c => c.active !== false)
          .map((c, i) => (
            <button
              className={'collection-tile category-tone-' + i}
              key={c.id}
              onClick={() => navigate('collection/' + c.id)}
            >
              <span className="eyebrow">COLLECTION 0{i + 1}</span>
              <strong>{c.name}</strong>
              <span>
                {c.description || 'Discover the edit'}{' '}
                <ArrowUpRight size={15} />
              </span>
            </button>
          ))}
      </div>
    </main>
  );

  const brandsPage = (
    <main className="page-shell">
      <div className="page-hero compact">
        <p className="eyebrow">DESIGNERS & LABELS</p>
        <h1>
          Discover <em>brands.</em>
        </h1>
        <p>
          Explore the labels and designers represented in the 81DRESSES edit.
        </p>
      </div>
      <div className="brand-list">
        {store.brands
          .filter(b => b.active !== false)
          .map(b => (
            <button key={b.id} onClick={() => navigate('brand/' + b.id)}>
              <span>{b.name}</span>
              <ArrowUpRight />
            </button>
          ))}
      </div>
    </main>
  );

  const collectionMatch = route.match(/^collection\/(.+)$/);
  const brandMatch = route.match(/^brand\/(.+)$/);
  const categoryMatch = route.match(/^category\/(.+)$/);
  const collection = collectionMatch
    ? store.collections.find(c => c.id === collectionMatch[1])
    : undefined;
  const brand = brandMatch
    ? store.brands.find(b => b.id === brandMatch[1])
    : undefined;
  const category = categoryMatch
    ? store.categories.find(c => c.id === categoryMatch[1])
    : undefined;
  const detailProducts = collection
    ? activeProducts.filter(p => p.collectionId === collection.id)
    : brand
      ? activeProducts.filter(p => p.brandId === brand.id)
      : category
        ? activeProducts.filter(p => p.categoryId === category.id)
        : [];
  const detailTitle =
    collection?.name || brand?.name || category?.name || 'Discover';
  const detailPage =
    collectionMatch || brandMatch || categoryMatch ? (
      <main className="page-shell">
        <div className="page-hero compact">
          <p className="eyebrow">
            {collection
              ? 'COLLECTION'
              : brand
                ? 'DESIGNER / BRAND'
                : 'CATEGORY'}
          </p>
          <h1>
            {detailTitle.split(' ')[0]}{' '}
            <em>{detailTitle.split(' ').slice(1).join(' ')}</em>
          </h1>
          <p>
            {collection?.description ||
              brand?.description ||
              category?.description ||
              'Explore the pieces in this edit.'}
          </p>
        </div>
        {detailProducts.length ? (
          <div className="product-grid">{detailProducts.map(productCard)}</div>
        ) : (
          <div className="catalogue-empty">
            <h2>
              This edit is being <em>curated.</em>
            </h2>
            <p>
              Pieces will appear here when they are published by the atelier.
            </p>
            <button
              className="button button-dark"
              onClick={() => navigate('shop')}
            >
              Browse all products <ArrowRight size={15} />
            </button>
          </div>
        )}
      </main>
    ) : null;

  const productPage = selectedProduct ? (
    <main className="page-shell product-detail">
      <button className="back-link" onClick={() => navigate('shop')}>
        <ArrowLeft size={15} /> Back to shop
      </button>
      <div className="product-detail-grid">
        <div className="product-detail-image">
          {imageFor(selectedProduct) ? (
            <img src={imageFor(selectedProduct)} alt={selectedProduct.name} />
          ) : (
            <div className="image-placeholder detail-placeholder">
              <span>81DRESSES</span>
              <i>Product photography will appear here</i>
            </div>
          )}
        </div>
        <div className="product-detail-copy">
          <p className="eyebrow">
            {store.brands.find(b => b.id === selectedProduct.brandId)?.name ||
              '81DRESSES'}
          </p>
          <h1>{selectedProduct.name}</h1>
          <strong className="detail-price">
            {money(selectedProduct.price)}
          </strong>
          <p>
            {selectedProduct.description ||
              'A piece from the 81DRESSES edit. Contact the atelier for further details.'}
          </p>
          {selectedProduct.sizes?.length ? (
            <label className="detail-select">
              Select size
              <select id="product-size">
                <option value="">Choose a size</option>
                {selectedProduct.sizes.map(s => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          ) : null}
          {selectedProduct.colours?.length ? (
            <label className="detail-select">
              Select colour
              <select id="product-colour">
                <option value="">Choose a colour</option>
                {selectedProduct.colours.map(c => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          ) : null}
          <button
            className="button button-dark button-full"
            onClick={() =>
              addToCart(
                selectedProduct,
                (
                  document.getElementById(
                    'product-size'
                  ) as HTMLSelectElement | null
                )?.value,
                (
                  document.getElementById(
                    'product-colour'
                  ) as HTMLSelectElement | null
                )?.value
              )
            }
          >
            {selectedProduct.purchaseMode === 'enquiry'
              ? 'Enquire about this piece'
              : 'Add to bag'}{' '}
            <ShoppingBag size={16} />
          </button>
          <p className="detail-note">
            Availability and final order arrangements are confirmed by the
            atelier.
          </p>
        </div>
      </div>
    </main>
  ) : (
    <main className="page-shell">
      <div className="catalogue-empty">
        <h2>
          Piece not <em>found.</em>
        </h2>
        <button className="button button-dark" onClick={() => navigate('shop')}>
          Return to shop
        </button>
      </div>
    </main>
  );

  const adminPage = <AdminPage user={user} setUser={setUser} toast={setToast} />;

  let page: React.ReactNode = homePage;
  if (route === 'shop') page = shopPage;
  else if (route === 'atelier') page = atelierPage;
  else if (route === 'contact') page = contactPage;
  else if (route === 'appointment') page = appointmentPage;
  else if (route === 'faq') page = faqPage;
  else if (route === 'cart') page = cartPage;
  else if (route === 'collections') page = collectionsPage;
  else if (route === 'brands') page = brandsPage;
  else if (productRoute) page = productPage;
  else if (collectionMatch || brandMatch || categoryMatch) page = detailPage;
  else if (route.startsWith('admin')) page = adminPage;

  return (
    <div className="app-shell">
      {loading && (
        <div className="site-preloader" role="status" aria-label="Loading 81DRESSES">
          <img src={brandLogo} alt="81DRESSES" />
        </div>
      )}
      {header}
      {mobileDrawer}
      <div className="page-content">{page}</div>
      {footer}
      {leadModalOpen && (
        <div
          className="lead-modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) dismissLeadModal();
          }}
        >
          <section className="lead-modal" role="dialog" aria-modal="true" aria-labelledby="lead-modal-title">
            <button className="lead-modal-close" type="button" onClick={dismissLeadModal} aria-label="Close signup">
              <X size={19} />
            </button>
            <p className="eyebrow">A NOTE FROM THE ATELIER</p>
            <h2 id="lead-modal-title">Be first to <em>discover.</em></h2>
            <p className="lead-modal-copy">Receive new arrivals, thoughtful style notes and news from 81DRESSES.</p>
            <form className="lead-modal-form" onSubmit={submitLeadForm}>
              <label>
                Your name
                <input name="name" autoComplete="name" required placeholder="Full name" />
              </label>
              <label>
                Email address
                <input name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
              </label>
              <label>
                Phone / WhatsApp <span>(optional)</span>
                <input name="phone" type="tel" autoComplete="tel" placeholder="+234..." />
              </label>
              <label className="lead-modal-consent">
                <input name="consent" type="checkbox" required />
                I agree to receive occasional updates from the atelier.
              </label>
              <button className="button button-dark" type="submit" disabled={busy}>
                {busy ? 'Joining…' : 'Keep me updated'} <ArrowUpRight size={16} />
              </button>
            </form>
            <p className="lead-modal-footnote">You can close this window and continue browsing at any time.</p>
          </section>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast('')}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function AdminPage({
  user,
  setUser,
  toast,
}: {
  user: any;
  setUser: (user: any) => void;
  toast: (message: string) => void;
}) {
  const [tab, setTab] = useState('products');
  const [data, setData] = useState<any>({
    products: [],
    categories: [],
    collections: [],
    brands: [],
    enquiries: [],
    appointments: [],
    orders: [],
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>({
    name: '',
    description: '',
    price: '',
    imageUrl: '',
    categoryId: '',
    brandId: '',
    collectionId: '',
    purchaseMode: 'purchase',
    published: true,
    featured: false,
  });
  const [mediaBusy, setMediaBusy] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data: result } = await api.get('/api/admin/data');
      setData(result);
    } catch {
      toast(
        'Could not load studio data. Confirm your studio access and Supabase configuration.'
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (user) load();
  }, [user]);

  const startNew = () => {
    setEditing(null);
    setForm({
      name: '',
      description: '',
      price: '',
      imageUrl: '',
      categoryId: '',
      brandId: '',
      collectionId: '',
      purchaseMode: 'purchase',
      published: true,
      featured: false,
    });
  };
  const editItem = (item: any) => {
    setEditing(item);
    setForm({
      ...item,
      price: item.price ?? '',
      published: item.published !== false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const saveItem = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    const type = tab;
    const payload: Record<string, unknown> = {
      name: form.name,
      slug: slugify(form.name || ''),
      description: form.description || '',
    };
    if (type === 'products') Object.assign(payload, {
      price: form.price === '' ? null : Number(form.price),
      imageUrl: form.imageUrl || '',
      imagePath: form.imagePath || null,
      categoryId: form.categoryId || null,
      brandId: form.brandId || null,
      collectionId: form.collectionId || null,
      purchaseMode: form.purchaseMode || 'purchase',
      published: Boolean(form.published),
      active: form.active !== false,
      featured: Boolean(form.featured),
      stock: Number(form.stock) || 0,
      status: form.published ? 'published' : 'draft',
    });
    else Object.assign(payload, { active: form.active !== false });
    try {
      if (editing)
        await api.put('/api/admin/catalog/' + type + '/' + editing.id, payload);
      else await api.post('/api/admin/catalog/' + type, payload);
      toast(editing ? 'Changes saved.' : 'New item created.');
      startNew();
      await load();
    } catch {
      toast(
        'Unable to save this item. Check the required fields and try again.'
      );
    } finally {
      setSaving(false);
    }
  };
  const removeItem = async (item: any) => {
    if (!window.confirm('Remove this item? This action cannot be undone.'))
      return;
    try {
      await api.delete('/api/admin/catalog/' + tab + '/' + item.id);
      toast('Item removed.');
      await load();
    } catch {
      toast('Unable to remove this item.');
    }
  };
  const changeOrderStatus = async (order: any, status: string) => {
    try {
      await api.put('/api/admin/orders/' + order.id + '/status', { status });
      toast('Order status updated.');
      await load();
    } catch {
      toast('Could not update order status.');
    }
  };
  const uploadImage = async (file?: File) => {
    if (!file) return;
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 3 * 1024 * 1024
    ) {
      toast('Choose a JPG, PNG or WebP image under 3 MB.');
      return;
    }
    setMediaBusy(true);
    try {
      const { data: result } = await api.post('/api/admin/media', {
        file,
      });
      setForm((current: any) => ({
        ...current,
        imagePath: result.path,
        imageUrl: result.url,
      }));
      toast('Image uploaded. Save the product to attach it.');
    } catch {
      toast('Image upload failed. Please try again.');
    } finally {
      setMediaBusy(false);
    }
  };

  if (!user)
    return (
      <main className="page-shell admin-login">
        <div className="page-hero compact">
          <p className="eyebrow">81DRESSES STUDIO</p>
          <h1>
            Studio <em>access.</em>
          </h1>
          <p>
            Sign in with your authorized studio email to manage the store.
          </p>
        </div>
        <form className="form-card" onSubmit={async event => {
          event.preventDefault();
          try {
            await auth.signInWithEmail(adminEmail);
            toast('Check your email for a secure sign-in link.');
          } catch {
            toast('Sign-in could not start. Check the email and try again.');
          }
        }}>
          <label>Email address<input required type="email" value={adminEmail} onChange={event => setAdminEmail(event.target.value)} placeholder="you@example.com" /></label>
          <button className="button button-dark">Email me a sign-in link <ArrowUpRight size={16} /></button>
        </form>
        <p className="form-footnote">
          Access is limited to accounts granted studio access in Supabase.
        </p>
      </main>
    );

  const tabs = [
    'products',
    'categories',
    'collections',
    'brands',
    'enquiries',
    'appointments',
    'orders',
  ];
  const isCatalogue = [
    'products',
    'categories',
    'collections',
    'brands',
  ].includes(tab);
  const list = data[tab] || [];
  const nameLabel =
    tab === 'products'
      ? 'Product name'
      : tab === 'brands'
        ? 'Brand name'
        : tab === 'collections'
          ? 'Collection name'
          : 'Category name';

  return (
    <main className="page-shell admin-shell">
      <div className="admin-heading">
        <div>
          <p className="eyebrow">81DRESSES / STUDIO</p>
          <h1>
            Control <em>room.</em>
          </h1>
          <p>Manage the catalogue, customer enquiries and order requests.</p>
        </div>
        <button
          className="button button-line"
          onClick={async () => {
            await auth.signOut();
            setUser(null);
          }}
        >
          Sign out
        </button>
      </div>
      <div className="admin-tabs">
        {tabs.map(t => (
          <button
            key={t}
            className={tab === t ? 'selected' : ''}
            onClick={() => {
              setTab(t);
              startNew();
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {isCatalogue && (
        <form className="admin-form" onSubmit={saveItem}>
          <div className="admin-form-title">
            <div>
              <p className="eyebrow">{editing ? 'EDIT ENTRY' : 'NEW ENTRY'}</p>
              <h2>
                {editing ? 'Update' : 'Add'} {tab.slice(0, -1)}.
              </h2>
            </div>
            {editing && (
              <button type="button" className="text-link" onClick={startNew}>
                Cancel edit
              </button>
            )}
          </div>
          <div className="form-grid">
            <label className="full-field">
              {nameLabel}
              <input
                required
                value={form.name || ''}
                onChange={e => setForm({ ...form, name: e.target.value })}
              />
            </label>
            {tab === 'products' && (
              <>
                <label>
                  Description
                  <textarea
                    rows={3}
                    value={form.description || ''}
                    onChange={e =>
                      setForm({ ...form, description: e.target.value })
                    }
                  />
                </label>
                <label>
                  Price (NGN)
                  <input
                    type="number"
                    min="0"
                    value={form.price}
                    onChange={e => setForm({ ...form, price: e.target.value })}
                  />
                </label>
                <label>
                  Category
                  <select
                    value={form.categoryId || ''}
                    onChange={e =>
                      setForm({ ...form, categoryId: e.target.value })
                    }
                  >
                    <option value="">Select category</option>
                    {data.categories.map((x: any) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Brand
                  <select
                    value={form.brandId || ''}
                    onChange={e =>
                      setForm({ ...form, brandId: e.target.value })
                    }
                  >
                    <option value="">Select brand</option>
                    {data.brands.map((x: any) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Collection
                  <select
                    value={form.collectionId || ''}
                    onChange={e =>
                      setForm({ ...form, collectionId: e.target.value })
                    }
                  >
                    <option value="">Select collection</option>
                    {data.collections.map((x: any) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Purchase method
                  <select
                    value={form.purchaseMode || 'purchase'}
                    onChange={e =>
                      setForm({ ...form, purchaseMode: e.target.value })
                    }
                  >
                    <option value="purchase">Add to bag</option>
                    <option value="enquiry">Enquiry only</option>
                  </select>
                </label>
                <label>
                  Image URL (optional)
                  <input
                    value={form.imageUrl || ''}
                    onChange={e =>
                      setForm({
                        ...form,
                        imageUrl: e.target.value,
                        imagePath: '',
                      })
                    }
                    placeholder="https://..."
                  />
                </label>
                <label>
                  Upload image
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={e => uploadImage(e.target.files?.[0])}
                  />
                  <small>
                    {mediaBusy ? 'Uploading…' : 'JPG, PNG or WebP · max 3 MB'}
                  </small>
                </label>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={Boolean(form.featured)}
                    onChange={e =>
                      setForm({ ...form, featured: e.target.checked })
                    }
                  />{' '}
                  Feature on homepage
                </label>
              </>
            )}
            {tab !== 'products' && (
              <label>
                Description
                <textarea
                  rows={3}
                  value={form.description || ''}
                  onChange={e =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </label>
            )}
            <label className="check-label">
              <input
                type="checkbox"
                checked={form.published !== false}
                onChange={e =>
                  setForm({
                    ...form,
                    published: e.target.checked,
                    active: e.target.checked,
                  })
                }
              />{' '}
              Visible on website
            </label>
          </div>
          <button className="button button-dark" disabled={saving || mediaBusy}>
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Create entry'}{' '}
            <Check size={15} />
          </button>
        </form>
      )}
      <div className="admin-list-heading">
        <h2>{tab.charAt(0).toUpperCase() + tab.slice(1)}</h2>
        <span>{list.length} records</span>
      </div>
      {loading ? (
        <p className="loading-state">Loading studio data…</p>
      ) : (
        <div className="admin-records">
          {list.length ? (
            list.map((item: any) => (
              <div className="admin-record" key={item.id}>
                <div>
                  <strong>
                    {item.name || item.subject || item.type || 'Request'}
                  </strong>
                  <p>
                    {item.email ||
                      item.phone ||
                      item.status ||
                      (item.createdAt &&
                        new Date(item.createdAt).toLocaleDateString()) ||
                      item.description ||
                      ''}
                  </p>
                </div>
                <div className="admin-record-actions">
                  {tab === 'orders' ? (
                    <select
                      value={item.status || 'received'}
                      onChange={e => changeOrderStatus(item, e.target.value)}
                    >
                      <option value="received">Received</option>
                      <option value="contacted">Contacted</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  ) : isCatalogue ? (
                    <>
                      <button onClick={() => editItem(item)}>Edit</button>
                      <button
                        className="danger-link"
                        onClick={() => removeItem(item)}
                      >
                        Remove
                      </button>
                    </>
                  ) : (
                    <span className="status-pill">{item.status || 'New'}</span>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="admin-empty">No records in this section yet.</div>
          )}
        </div>
      )}
      <p className="admin-security-note">
        Studio access and data changes are protected by Supabase Auth and row-level security.
      </p>
    </main>
  );
}

void AdminPage;

export default App;
