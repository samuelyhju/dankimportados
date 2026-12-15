import { Product, STORE_INFO } from '../types/catalog';

export function formatPriceBRL(price: number): string {
  if (!price || price <= 0) {
    return 'Sob consulta';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(price);
}

export function formatWhatsappDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, '');
  if (clean.length === 13 && clean.startsWith('55')) {
    const ddd = clean.slice(2, 4);
    const part1 = clean.slice(4, 9);
    const part2 = clean.slice(9, 13);
    return `(${ddd}) ${part1}-${part2}`;
  }
  if (clean.length === 12 && clean.startsWith('55')) {
    const ddd = clean.slice(2, 4);
    const part1 = clean.slice(4, 8);
    const part2 = clean.slice(8, 12);
    return `(${ddd}) ${part1}-${part2}`;
  }
  return digits;
}

function getCleanWhatsappDigits(raw?: string): string {
  const digits = (raw ?? STORE_INFO.defaultWhatsapp).replace(/\D/g, '');
  if (!digits) return STORE_INFO.defaultWhatsapp;
  return digits.startsWith('55') ? digits : `55${digits}`;
}

export function buildWhatsappUrl(whatsappNumber: string | undefined, message: string): string {
  const digits = getCleanWhatsappDigits(whatsappNumber);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildProductWhatsappUrl(whatsappNumber: string | undefined, product: Product): string {
  const priceText = product.price > 0 ? formatPriceBRL(product.price) : 'Sob consulta';
  const noteLine = product.whatsappNote ? `\nObservação: ${product.whatsappNote}` : '';
  const specLine = product.storageOrSpec ? `\nEspecificação: ${product.storageOrSpec}` : '';

  const message = [
    `Olá, equipe DANK Imports! Gostaria de fechar a compra pelo site:`,
    ``,
    `Produto: ${product.name}`,
    `Categoria: ${product.category} (${product.condition})`,
    `Valor anunciado: ${priceText}${specLine}${noteLine}`,
    ``,
    `Pode confirmar a disponibilidade e formas de pagamento?`,
  ].join('\n');

  return buildWhatsappUrl(whatsappNumber, message);
}

export interface RepairRequestPayload {
  customerName: string;
  customerPhone: string;
  deviceBrandModel: string;
  serviceType: string;
  issueDescription: string;
  urgency: 'Normal' | 'Urgente (mesmo dia)';
}

export function buildRepairWhatsappUrl(
  whatsappNumber: string | undefined,
  payload: RepairRequestPayload
): string {
  const message = [
    `Olá, equipe de Assistência Técnica DANK Imports! Gostaria de solicitar um orçamento:`,
    ``,
    `Cliente: ${payload.customerName}`,
    `Telefone/WhatsApp: ${payload.customerPhone}`,
    `Aparelho: ${payload.deviceBrandModel}`,
    `Serviço desejado: ${payload.serviceType}`,
    `Prioridade: ${payload.urgency}`,
    `Relato do defeito: ${payload.issueDescription || 'Não detalhado'}`,
    ``,
    `Aguardo o retorno para agendar ou levar na loja.`,
  ].join('\n');

  return buildWhatsappUrl(whatsappNumber, message);
}

export interface BagItemInput {
  product: Product;
  quantity: number;
}

export function buildBagWhatsappUrl(
  whatsappNumber: string | undefined,
  items: BagItemInput[],
  customerName?: string,
  preference?: string
): string {
  const lines: string[] = [
    `Olá, equipe DANK Imports! Montei uma sacola no site com os seguintes produtos:`,
    ``,
  ];

  let knownTotal = 0;
  let hasConsultItem = false;

  items.forEach(({ product, quantity }, idx) => {
    const unitPrice = product.price > 0 ? formatPriceBRL(product.price) : 'Sob consulta';
    if (product.price > 0) {
      knownTotal += product.price * quantity;
    } else {
      hasConsultItem = true;
    }
    const spec = product.storageOrSpec ? ` · ${product.storageOrSpec}` : '';
    lines.push(
      `${idx + 1}. ${quantity}x ${product.name} (${product.condition}${spec}) — ${unitPrice}`
    );
  });

  const totalLabel =
    knownTotal > 0
      ? hasConsultItem
        ? `${formatPriceBRL(knownTotal)} + itens sob consulta`
        : formatPriceBRL(knownTotal)
      : 'Sob consulta';

  lines.push(``);
  lines.push(`Total estimado: ${totalLabel}`);

  if (customerName && customerName.trim().length > 0) {
    lines.push(`Nome: ${customerName.trim()}`);
  }
  if (preference && preference.trim().length > 0) {
    lines.push(`Preferência: ${preference.trim()}`);
  }

  lines.push(``);
  lines.push(`Pode confirmar a disponibilidade e formas de pagamento?`);

  return buildWhatsappUrl(whatsappNumber, lines.join('\n'));
}

