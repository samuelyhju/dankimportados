import {
  ArrowLeft,
  Check,
  Clock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  Wrench,
} from 'lucide-react';
import { Product, ProductSpec, STORE_INFO } from '../types/catalog';
import { buildProductWhatsappUrl, formatPriceBRL } from '../utils/whatsapp';
import { ProductMedia } from './ProductMedia';

interface ProductDetailViewProps {
  product: Product;
  relatedProducts: Product[];
  whatsappNumber: string;
  bagQuantity: number;
  getBagQty: (productId: string) => number;
  onAddToBag: (product: Product) => void;
  onOpenBag: () => void;
  onSelectProduct: (product: Product) => void;
  onBack: () => void;
}

export function ProductDetailView({
  product,
  relatedProducts,
  whatsappNumber,
  bagQuantity,
  getBagQty,
  onAddToBag,
  onOpenBag,
  onSelectProduct,
  onBack,
}: ProductDetailViewProps) {
  const whatsappUrl = buildProductWhatsappUrl(whatsappNumber, product);

  // Use structured specs when present, or fall back gracefully to splitting storageOrSpec
  const fallbackSpecs: ProductSpec[] = (product.storageOrSpec ?? '')
    .split(/[·•|/]/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part, idx) => ({
      label: idx === 0 ? 'Especificação principal' : `Detalhe ${idx + 1}`,
      value: part,
    }));

  const technicalSpecs: ProductSpec[] =
    product.specs && product.specs.length > 0 ? product.specs : fallbackSpecs;

  const quickHighlights = technicalSpecs.slice(0, 4);

  const generalRows: { label: string; value: string }[] = [
    { label: 'Marca', value: product.brand },
    { label: 'Categoria', value: product.category },
    { label: 'Condição', value: product.condition },
    {
      label: 'Disponibilidade',
      value: product.inStock ? 'Pronta entrega na loja' : 'Sob encomenda',
    },
  ];

  return (
    <div className="bg-[#0B0B0C] pb-24 md:pb-16">
      {/* Breadcrumb / Top Navigation Strip */}
      <div className="border-b border-white/10 bg-[#101014]">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 py-4">
          <div className="flex min-w-0 items-center gap-3 text-xs text-zinc-400">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 font-medium text-amber-400 transition-colors hover:text-amber-300 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Voltar ao catálogo</span>
            </button>
            <span aria-hidden="true" className="text-zinc-600">
              /
            </span>
            <span className="hidden sm:inline whitespace-nowrap shrink-0">
              {product.category}
            </span>
            <span aria-hidden="true" className="hidden text-zinc-600 sm:inline">
              /
            </span>
            <span className="truncate text-zinc-200">{product.name}</span>
          </div>
        </div>
      </div>

      {/* Main 2-Column E-Commerce Product Layout */}
      <div className="mx-auto max-w-[1200px] px-6 pt-8 lg:pt-12">
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Sticky Product Gallery + Store Guarantees */}
          <div className="lg:sticky lg:top-24 lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#141418]">
              <ProductMedia
                imageUrl={product.imageUrl}
                visualKey={product.visualKey}
                name={product.name}
                brand={product.brand}
                className="aspect-[4/3] w-full"
              />
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#141418] p-4">
                <div className="flex items-center gap-2.5 text-amber-400">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span className="text-xs font-semibold text-white">
                    Procedência garantida
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Aparelho conferido pela equipe técnica DANK Imports antes da entrega.
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#141418] p-4">
                <div className="flex items-center gap-2.5 text-amber-400">
                  <Wrench className="h-4 w-4 shrink-0" />
                  <span className="text-xs font-semibold text-white">
                    Suporte pós-venda local
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Assistência própria no Centro de Porto Nacional para qualquer suporte.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Contiguous Purchase & Key Highlights Module */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-white/10 bg-[#141418] p-6 sm:p-8">
              {/* Metadata Kicker */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <span>{product.brand}</span>
                <span aria-hidden="true">·</span>
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span>{product.condition}</span>
              </div>

              {/* Product Title */}
              <h1 className="mt-3 text-balance font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {product.name}
              </h1>

              {/* Price Block */}
              <div className="mt-6 border-t border-white/10 pt-6">
                <span className="block text-xs text-zinc-400">
                  Valor anunciado
                </span>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
                  <span className="font-mono text-3xl font-semibold tabular-nums text-white">
                    {formatPriceBRL(product.price)}
                  </span>
                  <span
                    className={`font-mono text-xs font-medium ${
                      product.inStock ? 'text-emerald-400' : 'text-zinc-400'
                    }`}
                  >
                    {product.inStock ? 'Pronta entrega' : 'Sob encomenda'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-zinc-400">
                  Consulte condições no PIX, cartão ou entrada do seu aparelho usado direto no WhatsApp.
                </p>
              </div>

              {/* Quick Spec Highlights */}
              {quickHighlights.length > 0 && (
                <div className="mt-6 border-t border-white/10 pt-6">
                  <span className="block text-xs font-medium text-zinc-400">
                    Principais destaques
                  </span>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {quickHighlights.map((spec) => (
                      <div
                        key={spec.label}
                        className="rounded-xl border border-white/10 bg-[#0B0B0C] px-3.5 py-2.5"
                      >
                        <span className="block text-[11px] text-zinc-400">
                          {spec.label}
                        </span>
                        <span className="mt-0.5 block font-mono text-xs font-medium text-white">
                          {spec.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Primary & Secondary Purchase Actions */}
              <div className="mt-6 border-t border-white/10 pt-6">
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => onAddToBag(product)}
                    className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0B0B0C] px-5 py-3.5 text-xs font-semibold text-white transition-colors hover:border-amber-400/60 hover:text-amber-300 whitespace-nowrap"
                  >
                    {bagQuantity > 0 ? (
                      <>
                        <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                        <span>Adicionar mais ({bagQuantity} na sacola)</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-4 w-4 shrink-0 text-amber-400" />
                        <span>Adicionar à sacola</span>
                      </>
                    )}
                  </button>

                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" />
                    <span>Comprar agora no WhatsApp</span>
                  </a>
                </div>

                {bagQuantity > 0 && (
                  <button
                    type="button"
                    onClick={onOpenBag}
                    className="mt-3 w-full rounded-xl border border-amber-400/30 bg-amber-400/10 py-2.5 text-center text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-400/20"
                  >
                    Ver sacola e enviar todos os itens no WhatsApp
                  </button>
                )}
              </div>

              {/* Separated Description */}
              <div className="mt-7 border-t border-white/10 pt-6">
                <h2 className="font-display text-sm font-semibold text-white">
                  Sobre este produto
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">
                  {product.description}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Dedicated Full-Width E-Commerce Technical Specifications Section */}
        <section
          aria-labelledby="tech-specs-heading"
          className="mt-14 border-t border-white/10 pt-12"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs text-amber-400">
                Especificações detalhadas
              </p>
              <h2
                id="tech-specs-heading"
                className="mt-1 font-display text-2xl font-bold text-white"
              >
                Ficha técnica de {product.name}
              </h2>
            </div>
          </div>

          <div className="mt-7 grid items-start gap-8 lg:grid-cols-12">
            {/* Detailed Hardware / Product Specs Table */}
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#141418] lg:col-span-8">
              <div className="border-b border-white/10 px-5 py-3.5">
                <h3 className="font-display text-sm font-semibold text-white">
                  Características técnicas
                </h3>
              </div>
              {technicalSpecs.length > 0 ? (
                <dl className="divide-y divide-white/10">
                  {technicalSpecs.map((row, index) => (
                    <div
                      key={`${row.label}-${index}`}
                      className={`grid gap-1.5 px-5 py-3.5 sm:grid-cols-12 sm:items-center sm:gap-4 ${
                        index % 2 === 0 ? 'bg-[#141418]' : 'bg-[#101014]'
                      }`}
                    >
                      <dt className="text-xs font-medium text-zinc-400 sm:col-span-4">
                        {row.label}
                      </dt>
                      <dd className="font-mono text-xs text-white sm:col-span-8">
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="px-5 py-6 text-xs text-zinc-400">
                  Consulte nossa equipe pelo WhatsApp para mais detalhes técnicos deste item.
                </p>
              )}
            </div>

            {/* General Info & Pickup Box */}
            <div className="space-y-6 lg:col-span-4">
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#141418]">
                <div className="border-b border-white/10 px-5 py-3.5">
                  <h3 className="font-display text-sm font-semibold text-white">
                    Informações gerais
                  </h3>
                </div>
                <dl className="divide-y divide-white/10">
                  {generalRows.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-4 px-5 py-3"
                    >
                      <dt className="text-xs text-zinc-400">{row.label}</dt>
                      <dd className="text-right font-mono text-xs font-medium text-white">
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#141418] p-5">
                <h3 className="font-display text-sm font-semibold text-white">
                  Retirada presencial
                </h3>
                <div className="mt-3 space-y-2.5 text-xs text-zinc-400">
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span>{STORE_INFO.address}</span>
                  </p>
                  <p className="flex items-start gap-2">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span>
                      {STORE_INFO.hoursWeek} · {STORE_INFO.hoursSaturday}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Related Products Section */}
        {relatedProducts.length > 0 && (
          <section className="mt-16 border-t border-white/10 pt-12">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-amber-400">
                  Continue explorando
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-white">
                  Outros destaques da loja
                </h2>
              </div>
              <button
                type="button"
                onClick={onBack}
                className="text-xs font-medium text-zinc-300 hover:text-amber-400 whitespace-nowrap"
              >
                Ver catálogo completo
              </button>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-3.5 sm:gap-6 md:grid-cols-3 xl:grid-cols-4">
              {relatedProducts.map((item) => {
                const qty = getBagQty(item.id);
                return (
                  <article
                    key={item.id}
                    className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#141418] transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/45"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProduct(item)}
                      className="block w-full text-left"
                    >
                      <ProductMedia
                        imageUrl={item.imageUrl}
                        visualKey={item.visualKey}
                        name={item.name}
                        brand={item.brand}
                        className="aspect-[4/3] w-full border-b border-white/10"
                      />
                      <div className="p-3.5 sm:p-5">
                        <div className="flex items-center gap-1.5 truncate text-[11px] text-zinc-400 sm:text-xs">
                          <span className="truncate">{item.category}</span>
                          <span aria-hidden="true" className="hidden sm:inline">·</span>
                          <span className="hidden sm:inline">{item.condition}</span>
                        </div>
                        <h3 className="mt-1.5 line-clamp-2 min-h-[2.25rem] font-display text-[13px] font-semibold leading-snug text-white group-hover:text-amber-300 sm:mt-2 sm:min-h-[2.75rem] sm:text-base">
                          {item.name}
                        </h3>
                        <p className="mt-2 font-mono text-sm font-bold tabular-nums text-amber-400 sm:text-base">
                          {formatPriceBRL(item.price)}
                        </p>
                      </div>
                    </button>
                    {qty > 0 && (
                      <div className="border-t border-white/10 bg-[#101014]/70 px-3.5 py-2 text-right font-mono text-[11px] text-amber-400 sm:px-5 sm:py-2.5">
                        {qty} na sacola
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Bottom Buy Bar (Compact <= 15% viewport) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#101014]/95 px-4 py-3 backdrop-blur-md md:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block truncate text-[11px] text-zinc-400">
              {product.name}
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-white">
              {formatPriceBRL(product.price)}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onAddToBag(product)}
              className="rounded-xl border border-white/15 bg-[#18181D] px-3 py-2.5 text-xs font-semibold text-white whitespace-nowrap"
            >
              {bagQuantity > 0 ? `+1 (${bagQuantity})` : 'Sacola'}
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-amber-400 px-3.5 py-2.5 text-xs font-semibold text-zinc-950 whitespace-nowrap"
            >
              Comprar agora
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
