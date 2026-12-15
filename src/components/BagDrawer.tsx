import { useState } from 'react';
import {
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { Product } from '../types/catalog';
import { buildBagWhatsappUrl, formatPriceBRL } from '../utils/whatsapp';
import { ProductMedia } from './ProductMedia';

export interface BagEntry {
  product: Product;
  quantity: number;
}

interface BagDrawerProps {
  open: boolean;
  items: BagEntry[];
  whatsappNumber: string;
  onClose: () => void;
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearBag: () => void;
}

const PREFERENCES = [
  'Retirar na loja',
  'Combinar entrega',
  'Consultar parcelamento',
] as const;

export function BagDrawer({
  open,
  items,
  whatsappNumber,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearBag,
}: BagDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [preference, setPreference] = useState<string>(PREFERENCES[0]);

  if (!open) return null;

  const totalCount = items.reduce((sum, entry) => sum + entry.quantity, 0);
  const knownSubtotal = items.reduce(
    (sum, entry) =>
      entry.product.price > 0 ? sum + entry.product.price * entry.quantity : sum,
    0
  );
  const hasConsultItem = items.some((entry) => entry.product.price <= 0);

  const subtotalText =
    knownSubtotal > 0
      ? hasConsultItem
        ? `${formatPriceBRL(knownSubtotal)} + consulta`
        : formatPriceBRL(knownSubtotal)
      : 'Sob consulta';

  const whatsappUrl = buildBagWhatsappUrl(
    whatsappNumber,
    items,
    customerName,
    preference
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bag-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#121216] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-400">
              <ShoppingBag className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="bag-drawer-title"
                className="font-display text-lg font-bold text-white"
              >
                Sua Sacola
              </h2>
              <p className="font-mono text-xs text-zinc-400">
                {totalCount === 0
                  ? 'Nenhum item selecionado'
                  : `${totalCount} ${totalCount === 1 ? 'aparelho' : 'aparelhos'} na lista`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar sacola"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-zinc-300 transition-colors hover:border-amber-400/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-[#18181D] text-amber-400">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-display text-lg font-semibold text-white">
              Sua sacola está vazia
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Adicione um ou mais aparelhos e acessórios do catálogo para enviar tudo em uma única mensagem para o WhatsApp da loja.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-300"
            >
              Explorar catálogo
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {items.map(({ product, quantity }) => (
                <div
                  key={product.id}
                  className="flex gap-3.5 rounded-xl border border-white/10 bg-[#17171C] p-3.5"
                >
                  <ProductMedia
                    imageUrl={product.imageUrl}
                    visualKey={product.visualKey}
                    name={product.name}
                    brand={product.brand}
                    className="h-20 w-20 shrink-0 rounded-lg border border-white/10"
                  />

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] text-zinc-400">
                          {product.category} · {product.condition}
                        </p>
                        <h3 className="truncate font-display text-sm font-semibold text-white">
                          {product.name}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        aria-label={`Remover ${product.name} da sacola`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/5 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold tabular-nums text-amber-400">
                        {product.price > 0
                          ? formatPriceBRL(product.price * quantity)
                          : 'Sob consulta'}
                      </span>

                      <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#0B0B0C]">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, -1)}
                          aria-label={`Diminuir quantidade de ${product.name}`}
                          className="flex h-8 w-8 items-center justify-center text-zinc-300 transition-colors hover:text-white"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs font-medium tabular-nums text-white">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, 1)}
                          aria-label={`Aumentar quantidade de ${product.name}`}
                          className="flex h-8 w-8 items-center justify-center text-zinc-300 transition-colors hover:text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {/* Customer preferences for WhatsApp message */}
              <div className="space-y-4 border-t border-white/10 pt-5">
                <div>
                  <label
                    htmlFor="bag-customer-name"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Seu nome (opcional)
                  </label>
                  <input
                    id="bag-customer-name"
                    type="text"
                    maxLength={80}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Como prefere ser chamado(a)?"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-zinc-300">
                    Atendimento desejado
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {PREFERENCES.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setPreference(opt)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          preference === opt
                            ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                            : 'border-white/10 bg-[#0B0B0C] text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="border-t border-white/10 bg-[#0E0E12] px-6 py-5">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-xs text-zinc-400">Total estimado</span>
                <span className="font-mono text-xl font-semibold tabular-nums text-white">
                  {subtotalText}
                </span>
              </div>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex w-full items-center justify-center gap-2.5 rounded-xl bg-amber-400 px-5 py-3.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>Enviar mensagem no WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={onClearBag}
                className="mt-3 w-full py-1.5 text-center text-xs text-zinc-400 transition-colors hover:text-white"
              >
                Limpar sacola
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
