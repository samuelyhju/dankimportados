export type ProductCategory =
  | 'iPhone'
  | 'Xiaomi'
  | 'iPad'
  | 'Smartwatch'
  | 'Starlink'
  | 'Acessórios & Térmicas';

export type ProductCondition = 'Novo Lacrado' | 'Seminovo Premium' | 'Original';

export type ProductVisualKey =
  | 'iphone'
  | 'xiaomi'
  | 'ipad'
  | 'smartwatch'
  | 'starlink'
  | 'audio'
  | 'thermal'
  | 'accessory';

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  brand: string;
  price: number;
  condition: ProductCondition;
  storageOrSpec?: string;
  specs?: ProductSpec[];
  description: string;
  imageUrl?: string;
  visualKey?: ProductVisualKey;
  inStock: boolean;
  featured: boolean;
  whatsappNote?: string;
  createdBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isLocalSeed?: boolean;
}

export interface ProductFormInput {
  name: string;
  category: ProductCategory;
  brand: string;
  price: number;
  condition: ProductCondition;
  storageOrSpec: string;
  specs: ProductSpec[];
  description: string;
  imageUrl: string;
  visualKey: ProductVisualKey;
  inStock: boolean;
  featured: boolean;
  whatsappNote: string;
}

export interface StoreSettings {
  whatsappNumber: string;
  catalogSeeded: boolean;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface AdminUserRecord {
  id: string;
  email: string;
  role: 'owner' | 'manager';
  addedBy: string;
  createdAt?: unknown;
}

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'iPhone',
  'Xiaomi',
  'iPad',
  'Smartwatch',
  'Starlink',
  'Acessórios & Térmicas',
];

export const PRODUCT_CONDITIONS: ProductCondition[] = [
  'Novo Lacrado',
  'Seminovo Premium',
  'Original',
];

export const SPEC_TEMPLATES_BY_CATEGORY: Record<ProductCategory, string[]> = {
  iPhone: [
    'Tela',
    'Armazenamento',
    'Memória RAM',
    'Processador',
    'Câmera Traseira',
    'Câmera Frontal',
    'Bateria e Recarga',
    'Acabamento e Proteção',
    'Conectividade',
    'Garantia',
  ],
  Xiaomi: [
    'Tela',
    'Armazenamento',
    'Memória RAM',
    'Processador',
    'Câmera Principal',
    'Bateria e Carregador',
    'Conectividade',
    'Sistema / Versão',
  ],
  iPad: [
    'Tela',
    'Armazenamento',
    'Memória RAM',
    'Chip / Processador',
    'Câmeras',
    'Compatibilidade',
    'Conectividade',
    'Garantia',
  ],
  Smartwatch: [
    'Tamanho da Caixa',
    'Tela',
    'Armazenamento',
    'Autonomia de Bateria',
    'Resistência à Água',
    'Sensores e GPS',
    'Compatibilidade',
  ],
  Starlink: [
    'Geração / Antena',
    'Roteador Incluso',
    'Velocidade Estimada',
    'Latência Média',
    'Resistência Climática',
    'Cabo Incluso',
    'Indicação de Uso',
  ],
  'Acessórios & Térmicas': [
    'Capacidade / Modelo',
    'Material / Acabamento',
    'Autonomia / Conservação',
    'Conexão / Personalização',
    'Conteúdo da Embalagem',
  ],
};

export const VISUAL_KEY_OPTIONS: { value: ProductVisualKey; label: string; defaultImage: string }[] = [
  { value: 'iphone', label: 'iPhone Studio', defaultImage: '/src/assets/images/product_iphone_titanium_1796946015113.jpg' },
  { value: 'xiaomi', label: 'Xiaomi Studio', defaultImage: '/src/assets/images/product_xiaomi_pro_1796946015195.jpg' },
  { value: 'ipad', label: 'iPad Studio', defaultImage: '/src/assets/images/product_ipad_pro_1796946017092.jpg' },
  { value: 'smartwatch', label: 'Smartwatch Studio', defaultImage: '/src/assets/images/product_smartwatch_ultra_1796946015160.jpg' },
  { value: 'starlink', label: 'Starlink Studio', defaultImage: '/src/assets/images/product_starlink_kit_1796946015446.jpg' },
  { value: 'audio', label: 'Áudio / Fones (Ilustração Studio)', defaultImage: '' },
  { value: 'thermal', label: 'Térmica @dankpersonaliza (Ilustração Studio)', defaultImage: '' },
  { value: 'accessory', label: 'Carregador / Capa / Película (Ilustração Studio)', defaultImage: '' },
];

export const STORE_INFO = {
  brandName: 'DANK Imports',
  handle: '@dankimportsd',
  laserHandle: '@dankpersonaliza',
  yearsActive: '+ de 6 anos levando tecnologia até você',
  address: 'R. Feira, 988 - Centro, Porto Nacional - TO, 77500-000',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=R.+Feira,+988+-+Centro,+Porto+Nacional+-+TO,+77500-000',
  hoursWeek: 'Segunda a sexta: 8h às 18h',
  hoursSaturday: 'Sábado: 8h às 13h',
  defaultWhatsapp: '5563992929822',
};

export const REPAIR_SERVICES = [
  'Troca de Tela',
  'Troca de Bateria',
  'Troca de Conector e Periféricos',
  'Erros de Software e Sistema',
  'Recuperação de Celular Molhado',
  'Desbloqueio de iCloud',
  'Reparos em Placa e Diagnóstico Geral',
] as const;
