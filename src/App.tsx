import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Clock,
  Instagram,
  MapPin,
  Menu,
  MessageCircle,
  Search,
  ShoppingBag,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { BagDrawer, BagEntry } from './components/BagDrawer';
import { DankLogo } from './components/DankLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProductMedia } from './components/ProductMedia';
import { ProductDetailView } from './components/ProductDetailView';
import { RepairSection } from './components/RepairSection';
import { SEED_PRODUCTS } from './data/seedProducts';
import {
  subscribeToProducts,
  subscribeToStoreSettings,
} from './services/catalogService';
import {
  PRODUCT_CATEGORIES,
  Product,
  STORE_INFO,
  StoreSettings,
} from './types/catalog';
import {
  buildProductWhatsappUrl,
  buildWhatsappUrl,
  formatPriceBRL,
  formatWhatsappDisplay,
} from './utils/whatsapp';

const HERO_IMAGE = '/assets/aistudio/Captura_de_tela_2026-12-10_205944_15daab36.png';
const OWNER_ROUTE_SLUG = 'painel-dank-988';
const BAG_STORAGE_KEY = 'dank_imports_bag_v1';

interface StoredBagItem {
  productId: string;
  quantity: number;
}

function loadStoredBag(): StoredBagItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BAG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.productId === 'string' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

function isOwnerRouteActive(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  const queryAccess = new URLSearchParams(window.location.search).get('acesso')?.toLowerCase();
  return (
    hash === OWNER_ROUTE_SLUG ||
    path === OWNER_ROUTE_SLUG ||
    queryAccess === OWNER_ROUTE_SLUG
  );
}

function StorefrontContent() {
  const [viewMode, setViewMode] = useState<'store' | 'admin'>(() =>
    isOwnerRouteActive() ? 'admin' : 'store'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live Firestore state
  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loadError, setLoadError] = useState(false);

  // Storefront filters, detail modal & shopping bag
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [storedBag, setStoredBag] = useState<StoredBagItem[]>(loadStoredBag);
  const [bagOpen, setBagOpen] = useState(false);
  const [bagToast, setBagToast] = useState<string | null>(null);

  useEffect(() => {
    const unsubSettings = subscribeToStoreSettings(
      (data) => {
        setSettings(data);
      },
      () => {
        setLoadError(true);
      }
    );

    const unsubProducts = subscribeToProducts(
      (items) => {
        setFirestoreProducts(items);
        setProductsLoaded(true);
        setLoadError(false);
      },
      () => {
        setProductsLoaded(true);
        setLoadError(true);
      }
    );

    return () => {
      unsubSettings();
      unsubProducts();
    };
  }, []);

  useEffect(() => {
    const syncRoute = () => {
      setViewMode(isOwnerRouteActive() ? 'admin' : 'store');
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const catalogSeeded = Boolean(settings?.catalogSeeded);
  const whatsappNumber = settings?.whatsappNumber || STORE_INFO.defaultWhatsapp;

  const usingSeedFallback =
    firestoreProducts.length === 0 && !catalogSeeded;

  const displayedCatalog = useMemo(() => {
    if (firestoreProducts.length > 0) {
      return firestoreProducts;
    }
    if (!catalogSeeded) {
      return SEED_PRODUCTS;
    }
    return [];
  }, [firestoreProducts, catalogSeeded]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return displayedCatalog.filter((item) => {
      const catOk =
        selectedCategory === 'Todos' || item.category === selectedCategory;
      const queryOk =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        (item.storageOrSpec ?? '').toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return catOk && queryOk;
    });
  }, [displayedCatalog, selectedCategory, searchQuery]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(storedBag));
    } catch {
      // ignore storage quota errors
    }
  }, [storedBag]);

  useEffect(() => {
    if (!bagToast) return;
    const timer = window.setTimeout(() => setBagToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [bagToast]);

  const bagEntries: BagEntry[] = useMemo(() => {
    const productMap = new Map(displayedCatalog.map((p) => [p.id, p]));
    return storedBag
      .map((entry) => {
        const product = productMap.get(entry.productId);
        return product ? { product, quantity: entry.quantity } : null;
      })
      .filter((entry): entry is BagEntry => entry !== null);
  }, [storedBag, displayedCatalog]);

  const totalBagCount = useMemo(
    () => bagEntries.reduce((sum, entry) => sum + entry.quantity, 0),
    [bagEntries]
  );

  function getBagQty(productId: string): number {
    return storedBag.find((item) => item.productId === productId)?.quantity ?? 0;
  }

  function handleAddToBag(product: Product) {
    setStoredBag((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: Math.min(20, item.quantity + 1) }
            : item
        );
      }
      return [...prev, { productId: product.id, quantity: 1 }];
    });
    setBagToast(`${product.name} adicionado à sacola`);
  }

  function handleUpdateBagQuantity(productId: string, delta: number) {
    setStoredBag((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function handleRemoveFromBag(productId: string) {
    setStoredBag((prev) => prev.filter((item) => item.productId !== productId));
  }

  function handleClearBag() {
    setStoredBag([]);
  }

  function openProductDetail(product: Product) {
    setActiveProduct(product);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const relatedProducts = useMemo(() => {
    if (!activeProduct) return [];
    const sameCategory = displayedCatalog.filter(
      (p) => p.id !== activeProduct.id && p.category === activeProduct.category
    );
    const others = displayedCatalog.filter(
      (p) => p.id !== activeProduct.id && p.category !== activeProduct.category
    );
    return [...sameCategory, ...others].slice(0, 4);
  }, [activeProduct, displayedCatalog]);

  function exitAdminView() {
    setViewMode('store');
    window.history.replaceState(null, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (viewMode === 'admin') {
    return (
      <AdminPanel
        products={displayedCatalog}
        usingSeedFallback={usingSeedFallback}
        whatsappNumber={whatsappNumber}
        catalogSeeded={catalogSeeded}
        onExit={exitAdminView}
      />
    );
  }

  const generalWhatsappUrl = buildWhatsappUrl(
    whatsappNumber,
    'Olá, equipe DANK Imports! Vim pelo site e gostaria de um atendimento.'
  );

  return (
    <div id="inicio" className="min-h-screen bg-[#0B0B0C] text-[#F5F5F7]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0B0C]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Brand wordmark */}
          <a
            href="#inicio"
            onClick={() => setActiveProduct(null)}
            className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <DankLogo />
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-7 text-sm font-medium text-zinc-300 md:flex"
          >
            <a
              href="#inicio"
              onClick={() => setActiveProduct(null)}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-amber-400"
            >
              Início
            </a>
            <a
              href="#catalogo"
              onClick={() => setActiveProduct(null)}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-amber-400"
            >
              Catálogo
            </a>
            <a
              href="#assistencia"
              onClick={() => setActiveProduct(null)}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-amber-400"
            >
              Assistência
            </a>
            <a
              href="#localizacao"
              onClick={() => setActiveProduct(null)}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-amber-400"
            >
              Localização
            </a>
          </nav>

          {/* Zone 3: 1 Primary CTA (Bag) + Mobile menu toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              aria-label={`Abrir sacola com ${totalBagCount} itens`}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                totalBagCount > 0
                  ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
                  : 'border border-white/15 bg-[#141418] text-white hover:border-amber-400/50'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              <span>
                Sacola{totalBagCount > 0 ? ` (${totalBagCount})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-zinc-200 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-white/10 bg-[#111114] px-6 py-4 md:hidden">
            <nav className="flex flex-col gap-3 text-sm font-medium text-zinc-200">
              <a
                href="#catalogo"
                onClick={() => {
                  setActiveProduct(null);
                  setMobileMenuOpen(false);
                }}
                className="py-1.5 hover:text-amber-400"
              >
                Catálogo de Produtos
              </a>
              <a
                href="#assistencia"
                onClick={() => {
                  setActiveProduct(null);
                  setMobileMenuOpen(false);
                }}
                className="py-1.5 hover:text-amber-400"
              >
                Assistência Técnica
              </a>
              <a
                href="#localizacao"
                onClick={() => {
                  setActiveProduct(null);
                  setMobileMenuOpen(false);
                }}
                className="py-1.5 hover:text-amber-400"
              >
                Endereço & Horários
              </a>
            </nav>
          </div>
        )}
      </header>

      <main>
        {activeProduct ? (
          <ProductDetailView
            product={activeProduct}
            relatedProducts={relatedProducts}
            whatsappNumber={whatsappNumber}
            bagQuantity={getBagQty(activeProduct.id)}
            getBagQty={getBagQty}
            onAddToBag={handleAddToBag}
            onOpenBag={() => setBagOpen(true)}
            onSelectProduct={openProductDetail}
            onBack={() => setActiveProduct(null)}
          />
        ) : (
          <>
            {/* SECTION 1: HERO SHOWCASE */}
            <section className="border-b border-white/10 bg-[#0B0B0C] py-12 lg:py-20">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="flex flex-col justify-between py-2 lg:col-span-6">
                <div>
                  <p className="font-mono text-xs font-medium tracking-wider text-amber-400">
                    Porto Nacional · Tocantins
                  </p>
                  <h1 className="mt-4 text-balance font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.25rem]">
                    Tecnologia original e assistência técnica de confiança
                  </h1>
                  <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-400">
                    Há mais de 6 anos levando iPhone, Xiaomi, iPad, Smartwatch, kits Starlink e gravações a laser personalizadas até você. Escolha seu aparelho no catálogo e feche o atendimento direto pelo nosso WhatsApp.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-5">
                    <a
                      href="#catalogo"
                      className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
                    >
                      <span>Explorar Catálogo</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                    <a
                      href="#assistencia"
                      className="inline-flex items-center gap-2 text-sm font-medium text-zinc-200 transition-colors hover:text-amber-400 whitespace-nowrap"
                    >
                      <Wrench className="h-4 w-4 text-amber-400" />
                      <span>Orçamento de Assistência</span>
                    </a>
                  </div>
                </div>

                <div className="mt-10 border-t border-white/10 pt-5 text-xs text-zinc-400">
                  <span>{STORE_INFO.address}</span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-[360px] overflow-hidden rounded-2xl border border-white/10 bg-[#141418] sm:h-[420px] lg:h-full lg:max-h-[460px]">
                  <img
                    src={HERO_IMAGE}
                    alt="Interior da loja DANK Imports com iPads, iPhones, Xiaomi, capas e estúdio de gravação a laser"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-[50%_62%]"
                  />
                </div>
              </div>
            </div>

            {/* 4-Column Proof Strip */}
            <div className="mt-12 grid grid-cols-2 gap-4 border-t border-white/10 pt-8 sm:grid-cols-4 sm:gap-6">
              <div>
                <p className="font-mono text-xl font-semibold tabular-nums text-white sm:text-2xl">
                  +6 anos
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  De tradição levando tecnologia em Porto Nacional
                </p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold tabular-nums text-amber-400 sm:text-2xl">
                  8.693+
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Clientes e seguidores acompanhando no Instagram
                </p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold tabular-nums text-white sm:text-2xl">
                  Pronta entrega
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Aparelhos lacrados, seminovos revisados e Starlink
                </p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold tabular-nums text-white sm:text-2xl">
                  Laboratório próprio
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Troca de tela, bateria, placa e gravação a laser
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: PRODUCT CATALOG */}
        <section id="catalogo" className="py-14 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div>
                <p className="font-mono text-xs font-medium tracking-wider text-amber-400">
                  Vitrine DANK Imports
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Catálogo de Produtos
                </h2>
                <p className="mt-2 max-w-xl text-sm text-zinc-400">
                  Selecione o produto desejado para falar diretamente com nossa equipe no WhatsApp e consultar formas de pagamento ou troca.
                </p>
              </div>

              <div className="relative w-full md:w-72">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar modelo ou marca..."
                  aria-label="Buscar produtos no catálogo"
                  className="w-full rounded-xl border border-white/10 bg-[#141418] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Category Filter Controls: single-row horizontal rail on mobile, clean wrap on desktop */}
            <div
              role="tablist"
              aria-label="Filtrar por categoria"
              className="mt-6 flex items-center gap-2 overflow-x-auto border-b border-white/10 pb-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mt-8 sm:flex-wrap sm:overflow-visible sm:pb-6"
            >
              {['Todos', ...PRODUCT_CATEGORIES].map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:px-4 ${
                      active
                        ? 'bg-amber-400 text-zinc-950'
                        : 'bg-[#141418] text-zinc-300 border border-white/10 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {loadError && (
              <p className="mt-4 text-xs text-zinc-500">
                Exibindo catálogo local temporário enquanto sincronizamos com a loja.
              </p>
            )}

            {/* Product Grid: 2 balanced columns on mobile, 3 on tablet/laptop, 4 on wide desktop */}
            {!productsLoaded && firestoreProducts.length === 0 && catalogSeeded ? (
              <div className="mt-6 grid grid-cols-2 gap-3.5 sm:mt-10 sm:gap-6 md:grid-cols-3 xl:grid-cols-4">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="h-[300px] rounded-2xl border border-white/10 bg-[#141418] sm:h-[380px]"
                  />
                ))}
              </div>
            ) : filteredCatalog.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-white/10 bg-[#141418] p-8 text-center sm:mt-10 sm:p-12">
                <p className="text-base font-medium text-white">
                  Nenhum produto encontrado nesta busca
                </p>
                <p className="mt-2 text-sm text-zinc-400">
                  Tente outra categoria ou chame nossa equipe no WhatsApp para encomendar um modelo específico.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('Todos');
                      setSearchQuery('');
                    }}
                    className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-medium text-white hover:border-amber-400/50"
                  >
                    Mostrar todos os itens
                  </button>
                  <a
                    href={generalWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-amber-300"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Consultar no WhatsApp</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-2 gap-3.5 sm:mt-10 sm:gap-6 md:grid-cols-3 xl:grid-cols-4">
                {filteredCatalog.map((product) => {
                  const buyUrl = buildProductWhatsappUrl(whatsappNumber, product);
                  const bagQty = getBagQty(product.id);
                  return (
                    <article
                      key={product.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#141418] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-amber-400/45"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => openProductDetail(product)}
                          className="block w-full text-left focus-visible:outline-2 focus-visible:outline-amber-400"
                        >
                          <ProductMedia
                            imageUrl={product.imageUrl}
                            visualKey={product.visualKey}
                            name={product.name}
                            brand={product.brand}
                            className="aspect-[4/3] w-full border-b border-white/10"
                          />
                        </button>

                        <div className="p-3.5 sm:p-5">
                          <div className="flex items-center gap-1.5 truncate text-[11px] text-zinc-400 sm:text-xs">
                            <span className="truncate">{product.category}</span>
                            <span aria-hidden="true" className="hidden sm:inline">
                              ·
                            </span>
                            <span className="hidden sm:inline">{product.condition}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`shrink-0 ${
                                product.inStock ? 'text-emerald-400' : 'text-zinc-500'
                              }`}
                            >
                              {product.inStock ? 'Pronta entrega' : 'Encomenda'}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => openProductDetail(product)}
                            className="mt-1.5 block w-full text-left sm:mt-2"
                          >
                            <h3 className="line-clamp-2 min-h-[2.25rem] font-display text-[13px] font-semibold leading-snug text-white transition-colors group-hover:text-amber-300 sm:min-h-[2.85rem] sm:text-base lg:text-[17px]">
                              {product.name}
                            </h3>
                          </button>

                          {product.storageOrSpec && (
                            <p className="mt-1 truncate font-mono text-[11px] text-zinc-400 sm:mt-1.5 sm:text-xs">
                              {product.storageOrSpec}
                            </p>
                          )}

                          <p className="mt-2 hidden text-xs leading-relaxed text-zinc-400 sm:line-clamp-2 sm:block">
                            {product.description}
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-white/10 bg-[#101014]/70 p-3 sm:px-5 sm:py-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="min-w-0">
                            <span className="hidden text-[11px] text-zinc-500 sm:block">
                              Valor à vista
                            </span>
                            <span className="block truncate font-mono text-base font-bold tabular-nums tracking-tight text-white sm:text-lg">
                              {formatPriceBRL(product.price)}
                            </span>
                          </div>
                          {bagQty > 0 && (
                            <button
                              type="button"
                              onClick={() => setBagOpen(true)}
                              className="shrink-0 font-mono text-[11px] font-medium text-amber-400 hover:underline"
                            >
                              {bagQty} na sacola
                            </button>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center gap-2 sm:mt-3.5 sm:grid sm:grid-cols-2">
                          <button
                            type="button"
                            onClick={() => handleAddToBag(product)}
                            aria-label={
                              bagQty > 0
                                ? `Adicionar mais ${product.name} à sacola (${bagQty} itens)`
                                : `Adicionar ${product.name} à sacola`
                            }
                            title="Adicionar à sacola"
                            className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap sm:h-auto sm:w-full sm:py-2.5 ${
                              bagQty > 0
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                : 'border-white/15 bg-[#0B0B0C] text-zinc-100 hover:border-amber-400/60 hover:text-amber-300'
                            }`}
                          >
                            {bagQty > 0 ? (
                              <>
                                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                <span className="sm:hidden">{bagQty}</span>
                                <span className="hidden sm:inline">+1 sacola</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="h-4 w-4 shrink-0 text-amber-400 sm:h-3.5 sm:w-3.5" />
                                <span className="hidden sm:inline">Na sacola</span>
                              </>
                            )}
                          </button>

                          <a
                            href={buyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-300 whitespace-nowrap sm:h-auto sm:w-full sm:py-2.5"
                          >
                            <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                            <span className="sm:hidden">Comprar</span>
                            <span className="hidden sm:inline">Comprar agora</span>
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 3: TECHNICAL ASSISTANCE */}
        <RepairSection whatsappNumber={whatsappNumber} />

        {/* SECTION 4: LASER PERSONALIZATION & STORE LOCATION */}
        <section
          id="localizacao"
          className="border-t border-white/10 bg-[#0B0B0C] py-20 lg:py-24"
        >
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="grid gap-8 lg:grid-cols-12">
              {/* Store Location Card */}
              <div className="rounded-2xl border border-white/10 bg-[#141418] p-7 sm:p-9 lg:col-span-7">
                <div className="flex items-center gap-2.5 text-amber-400">
                  <MapPin className="h-5 w-5" />
                  <span className="font-mono text-xs font-medium">
                    Visite nossa loja física
                  </span>
                </div>

                <h2 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">
                  DANK Imports no Centro de Porto Nacional
                </h2>
                <p className="mt-3 text-base text-zinc-300">
                  {STORE_INFO.address}
                </p>

                <div className="mt-6 grid gap-4 border-t border-white/10 pt-6 sm:grid-cols-2">
                  <div className="flex items-start gap-3">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <div className="text-sm text-zinc-400">
                      <p className="font-medium text-white">Horário de funcionamento</p>
                      <p className="mt-1">{STORE_INFO.hoursWeek}</p>
                      <p>{STORE_INFO.hoursSaturday}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <div className="text-sm text-zinc-400">
                      <p className="font-medium text-white">WhatsApp de vendas</p>
                      <p className="mt-1 font-mono text-zinc-300">
                        {formatWhatsappDisplay(whatsappNumber)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-7 flex flex-wrap gap-3">
                  <a
                    href={STORE_INFO.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-300"
                  >
                    <MapPin className="h-4 w-4" />
                    <span>Traçar rota no Google Maps</span>
                  </a>
                  <a
                    href="https://instagram.com/dankimportsd"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-xs font-medium text-white transition-colors hover:border-amber-400/50"
                  >
                    <Instagram className="h-4 w-4 text-amber-400" />
                    <span>@dankimportsd</span>
                  </a>
                </div>
              </div>

              {/* Laser Engraving & Accessories Highlight */}
              <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#141418] p-7 sm:p-9 lg:col-span-5">
                <div>
                  <div className="flex items-center gap-2.5 text-amber-400">
                    <Sparkles className="h-5 w-5" />
                    <span className="font-mono text-xs font-medium">
                      {STORE_INFO.laserHandle}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-bold text-white">
                    Gravações a laser e acessórios completos
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                    Além de smartphones, iPads, smartwatches e Starlink, aqui você encontra tudo para o seu aparelho: cases, películas, carregadores originais, fones e garrafas térmicas personalizadas a laser na hora.
                  </p>
                </div>

                <div className="mt-8 border-t border-white/10 pt-6">
                  <a
                    href={buildWhatsappUrl(
                      whatsappNumber,
                      'Olá! Gostaria de saber mais sobre acessórios e gravação a laser na DANK Personaliza.'
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-5 py-3 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-400 hover:text-zinc-950"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Consultar acessórios e personalização</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#09090B] py-10">
        <div className="mx-auto flex max-w-[1200px] flex-col justify-between gap-6 px-6 sm:flex-row sm:items-center">
          <div>
            <DankLogo compact />
            <p className="mt-2 text-xs text-zinc-500">
              {STORE_INFO.address} · {STORE_INFO.yearsActive}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-zinc-400">
            <a
              href="#catalogo"
              onClick={() => setActiveProduct(null)}
              className="hover:text-white"
            >
              Catálogo
            </a>
            <a
              href="#assistencia"
              onClick={() => setActiveProduct(null)}
              className="hover:text-white"
            >
              Assistência Técnica
            </a>
            <a
              href="#localizacao"
              onClick={() => setActiveProduct(null)}
              className="hover:text-white"
            >
              Localização
            </a>
          </div>
        </div>
      </footer>

      {/* Non-blocking bag feedback toast */}
      {bagToast && !bagOpen && (
        <div className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-xl border border-amber-400/40 bg-[#141418] px-4 py-3 text-xs shadow-2xl">
          <span className="max-w-[200px] truncate font-medium text-white">
            {bagToast}
          </span>
          <button
            type="button"
            onClick={() => {
              setBagToast(null);
              setBagOpen(true);
            }}
            className="rounded-lg bg-amber-400 px-3 py-1.5 font-semibold text-zinc-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
          >
            Ver sacola ({totalBagCount})
          </button>
        </div>
      )}

      <BagDrawer
        open={bagOpen}
        items={bagEntries}
        whatsappNumber={whatsappNumber}
        onClose={() => setBagOpen(false)}
        onUpdateQuantity={handleUpdateBagQuantity}
        onRemoveItem={handleRemoveFromBag}
        onClearBag={handleClearBag}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontContent />
    </ErrorBoundary>
  );
}
