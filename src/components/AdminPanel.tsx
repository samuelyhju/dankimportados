import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Star,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { SEED_PRODUCTS } from '../data/seedProducts';
import { auth, FIREBASE_PROJECT_ID } from '../lib/firebase';
import {
  addAdminRecord,
  checkIsUserAdmin,
  createProduct,
  deleteProduct,
  deleteProductImageByUrl,
  extractFirestoreImageId,
  listAdmins,
  removeAdminRecord,
  saveStoreSettings,
  syncSeedCatalogToFirestore,
  updateProduct,
  uploadProductImage,
} from '../services/catalogService';
import {
  AdminUserRecord,
  PRODUCT_CATEGORIES,
  PRODUCT_CONDITIONS,
  Product,
  ProductCategory,
  ProductFormInput,
  ProductSpec,
  SPEC_TEMPLATES_BY_CATEGORY,
  STORE_INFO,
  VISUAL_KEY_OPTIONS,
} from '../types/catalog';
import { processProductImageFile } from '../utils/imageUpload';
import { formatPriceBRL, formatWhatsappDisplay } from '../utils/whatsapp';
import { DankLogo } from './DankLogo';
import { ProductMedia } from './ProductMedia';

interface AdminPanelProps {
  products: Product[];
  usingSeedFallback: boolean;
  whatsappNumber: string;
  catalogSeeded: boolean;
  onExit: () => void;
}

function buildSpecTemplate(category: ProductCategory): ProductSpec[] {
  return SPEC_TEMPLATES_BY_CATEGORY[category].map((label) => ({
    label,
    value: '',
  }));
}

const EMPTY_FORM: ProductFormInput = {
  name: '',
  category: 'iPhone',
  brand: 'Apple',
  price: 0,
  condition: 'Novo Lacrado',
  storageOrSpec: '',
  specs: buildSpecTemplate('iPhone'),
  description: '',
  imageUrl: VISUAL_KEY_OPTIONS[0].defaultImage,
  visualKey: 'iphone',
  inStock: true,
  featured: false,
  whatsappNote: '',
};

type AdminTab = 'catalog' | 'settings' | 'admins';

export function AdminPanel({
  products,
  usingSeedFallback,
  whatsappNumber,
  catalogSeeded,
  onExit,
}: AdminPanelProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authHint, setAuthHint] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  // Dashboard tabs & filters
  const [activeTab, setActiveTab] = useState<AdminTab>('catalog');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('Todos');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  // Product modal editor
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formState, setFormState] = useState<ProductFormInput>(EMPTY_FORM);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stagedImageDataUrl, setStagedImageDataUrl] = useState<string | null>(null);
  const [stagedImageSizeKb, setStagedImageSizeKb] = useState<number | null>(null);
  const [processingImage, setProcessingImage] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Store settings
  const [whatsappInput, setWhatsappInput] = useState(whatsappNumber);

  // Admin records
  const [adminRecords, setAdminRecords] = useState<AdminUserRecord[]>([]);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'owner' | 'manager'>('manager');

  useEffect(() => {
    setWhatsappInput(whatsappNumber);
  }, [whatsappNumber]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }
      setCheckingRole(true);
      try {
        const allowed = await checkIsUserAdmin(
          currentUser.uid,
          currentUser.email,
          currentUser.emailVerified
        );
        setIsAdmin(allowed);
      } catch {
        setIsAdmin(false);
      } finally {
        setCheckingRole(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !isAdmin || activeTab !== 'admins') return;
    listAdmins()
      .then(setAdminRecords)
      .catch(() => {
        setAdminRecords([]);
      });
  }, [authReady, isAdmin, activeTab]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((item) => {
      const matchesCat = filterCategory === 'Todos' || item.category === filterCategory;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        (item.storageOrSpec ?? '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, searchTerm, filterCategory]);

  const stats = useMemo(() => {
    const total = products.length;
    const inStockCount = products.filter((p) => p.inStock).length;
    const featuredCount = products.filter((p) => p.featured).length;
    const outOfStockCount = total - inStockCount;
    return { total, inStockCount, featuredCount, outOfStockCount };
  }, [products]);

  async function handleEmailSignIn(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthHint('');
    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'O login por e-mail e senha ainda não foi ativado neste projeto Firebase.'
        );
        setAuthHint(
          `Abra o Console do Firebase > Authentication > Sign-in method, ative "E-mail/senha" e cadastre o usuário do proprietário em "Users".`
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setAuthError('E-mail ou senha incorretos. Verifique as credenciais e tente novamente.');
      } else if (code === 'auth/too-many-requests') {
        setAuthError('Muitas tentativas seguidas. Aguarde alguns instantes antes de tentar novamente.');
      } else {
        setAuthError('Não foi possível entrar agora. Tente novamente ou use o acesso com Google.');
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setAuthError('');
    setAuthHint('');
    setAuthLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch {
      setAuthError('Não foi possível concluir o login com Google.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleResendVerification() {
    if (!user) return;
    setAuthError('');
    try {
      await sendEmailVerification(user);
      setVerificationSent(true);
    } catch {
      setAuthError('Aguarde alguns segundos antes de solicitar outro e-mail de verificação.');
    }
  }

  async function handleRefreshAuth() {
    if (!user) return;
    setCheckingRole(true);
    await reload(user);
    const refreshed = auth.currentUser;
    if (refreshed) {
      const allowed = await checkIsUserAdmin(
        refreshed.uid,
        refreshed.email,
        refreshed.emailVerified
      );
      setUser({ ...refreshed });
      setIsAdmin(allowed);
    }
    setCheckingRole(false);
  }

  function showSuccess(msg: string) {
    setActionError('');
    setFeedbackMessage(msg);
    setTimeout(() => {
      setFeedbackMessage((curr) => (curr === msg ? '' : curr));
    }, 4500);
  }

  function resetPhotoStaging() {
    setStagedImageDataUrl(null);
    setStagedImageSizeKb(null);
    setProcessingImage(false);
    setDragActive(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function openNewProductModal() {
    setEditingProduct(null);
    setFormState({
      ...EMPTY_FORM,
      specs: buildSpecTemplate('iPhone'),
    });
    resetPhotoStaging();
    setActionError('');
    setEditorOpen(true);
  }

  function openEditProductModal(product: Product) {
    setEditingProduct(product);
    const existingSpecs =
      product.specs && product.specs.length > 0
        ? product.specs.map((s) => ({ ...s }))
        : buildSpecTemplate(product.category);
    setFormState({
      name: product.name,
      category: product.category,
      brand: product.brand,
      price: product.price,
      condition: product.condition,
      storageOrSpec: product.storageOrSpec ?? '',
      specs: existingSpecs,
      description: product.description,
      imageUrl: product.imageUrl ?? '',
      visualKey: product.visualKey ?? 'iphone',
      inStock: product.inStock,
      featured: product.featured,
      whatsappNote: product.whatsappNote ?? '',
    });
    resetPhotoStaging();
    setActionError('');
    setEditorOpen(true);
  }

  async function handlePhotoFileSelected(file: File | undefined) {
    if (!file) return;
    setProcessingImage(true);
    setActionError('');
    try {
      const result = await processProductImageFile(file);
      setStagedImageDataUrl(result.dataUrl);
      setStagedImageSizeKb(result.sizeKb);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Não foi possível processar esta foto.'
      );
    } finally {
      setProcessingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleClearCustomPhoto() {
    const preset = VISUAL_KEY_OPTIONS.find((v) => v.value === formState.visualKey);
    resetPhotoStaging();
    setFormState((prev) => ({
      ...prev,
      imageUrl: preset ? preset.defaultImage : '',
    }));
  }

  function handleApplyCategoryTemplate(category: ProductCategory) {
    const existingMap = new Map(
      formState.specs
        .filter((s) => s.label.trim().length > 0 && s.value.trim().length > 0)
        .map((s) => [s.label.trim().toLowerCase(), s.value.trim()])
    );
    const templateRows = SPEC_TEMPLATES_BY_CATEGORY[category].map((label) => ({
      label,
      value: existingMap.get(label.toLowerCase()) ?? '',
    }));
    const templateLower = new Set(
      SPEC_TEMPLATES_BY_CATEGORY[category].map((l) => l.toLowerCase())
    );
    const extraCustomRows = formState.specs.filter(
      (s) =>
        s.label.trim().length > 0 &&
        s.value.trim().length > 0 &&
        !templateLower.has(s.label.trim().toLowerCase())
    );
    setFormState((prev) => ({
      ...prev,
      specs: [...templateRows, ...extraCustomRows].slice(0, 16),
    }));
  }

  function handleSpecChange(index: number, field: 'label' | 'value', val: string) {
    setFormState((prev) => ({
      ...prev,
      specs: prev.specs.map((row, idx) =>
        idx === index ? { ...row, [field]: val } : row
      ),
    }));
  }

  function handleAddSpecRow() {
    setFormState((prev) => {
      if (prev.specs.length >= 16) return prev;
      return {
        ...prev,
        specs: [...prev.specs, { label: '', value: '' }],
      };
    });
  }

  function handleRemoveSpecRow(index: number) {
    setFormState((prev) => ({
      ...prev,
      specs: prev.specs.filter((_, idx) => idx !== index),
    }));
  }

  async function handleSyncSeedNow() {
    if (!user) return;
    setBusyAction(true);
    setActionError('');
    try {
      await syncSeedCatalogToFirestore(user.uid, whatsappNumber);
      showSuccess('Os 12 produtos de exemplo foram publicados na nuvem com sucesso.');
    } catch {
      setActionError('Erro ao sincronizar catálogo inicial.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (formState.name.trim().length < 2) {
      setActionError('O nome do produto precisa ter pelo menos 2 caracteres.');
      return;
    }
    if (formState.description.trim().length < 2) {
      setActionError('Adicione uma descrição breve para o produto.');
      return;
    }

    setBusyAction(true);
    setActionError('');
    try {
      const previousImageUrl = editingProduct?.imageUrl;
      let finalImageUrl = formState.imageUrl;

      if (stagedImageDataUrl) {
        finalImageUrl = await uploadProductImage(stagedImageDataUrl, user.uid);
      }

      const payloadToSave: ProductFormInput = {
        ...formState,
        imageUrl: finalImageUrl,
      };

      if (editingProduct) {
        if (editingProduct.isLocalSeed && usingSeedFallback) {
          const updatedList = SEED_PRODUCTS.map((item) =>
            item.id === editingProduct.id
              ? { ...item, ...payloadToSave, isLocalSeed: false }
              : item
          );
          await syncSeedCatalogToFirestore(user.uid, whatsappNumber, updatedList);
          showSuccess('Catálogo inicial salvo na nuvem e produto atualizado.');
        } else {
          await updateProduct(editingProduct.id, payloadToSave);
          showSuccess('Produto atualizado em tempo real.');
        }

        if (
          previousImageUrl &&
          previousImageUrl !== finalImageUrl &&
          extractFirestoreImageId(previousImageUrl)
        ) {
          await deleteProductImageByUrl(previousImageUrl);
        }
      } else {
        if (usingSeedFallback && !catalogSeeded) {
          await syncSeedCatalogToFirestore(user.uid, whatsappNumber);
        }
        await createProduct(payloadToSave, user.uid);
        showSuccess('Novo produto cadastrado no catálogo.');
      }
      resetPhotoStaging();
      setEditorOpen(false);
    } catch (err) {
      setActionError(
        err instanceof Error && err.message
          ? err.message
          : 'Não foi possível salvar o produto. Verifique sua permissão e os campos.'
      );
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDeleteProduct(product: Product) {
    if (!user) return;
    setBusyAction(true);
    setActionError('');
    try {
      if (product.isLocalSeed && usingSeedFallback) {
        const remaining = SEED_PRODUCTS.filter((item) => item.id !== product.id);
        await syncSeedCatalogToFirestore(user.uid, whatsappNumber, remaining);
        showSuccess('Produto removido e catálogo sincronizado.');
      } else {
        await deleteProduct(product.id);
        await deleteProductImageByUrl(product.imageUrl);
        showSuccess('Produto removido do catálogo.');
      }
      setConfirmDeleteId(null);
    } catch {
      setActionError('Não foi possível excluir este produto.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleQuickToggle(
    product: Product,
    field: 'inStock' | 'featured'
  ) {
    if (!user) return;
    setBusyAction(true);
    try {
      const nextValue = !product[field];
      if (product.isLocalSeed && usingSeedFallback) {
        const updatedList = SEED_PRODUCTS.map((item) =>
          item.id === product.id ? { ...item, [field]: nextValue } : item
        );
        await syncSeedCatalogToFirestore(user.uid, whatsappNumber, updatedList);
      } else {
        await updateProduct(product.id, {
          name: product.name,
          category: product.category,
          brand: product.brand,
          price: product.price,
          condition: product.condition,
          storageOrSpec: product.storageOrSpec ?? '',
          specs: product.specs ?? [],
          description: product.description,
          imageUrl: product.imageUrl ?? '',
          visualKey: product.visualKey ?? 'iphone',
          inStock: field === 'inStock' ? nextValue : product.inStock,
          featured: field === 'featured' ? nextValue : product.featured,
          whatsappNote: product.whatsappNote ?? '',
        });
      }
      showSuccess('Status atualizado instantaneamente.');
    } catch {
      setActionError('Falha ao atualizar status.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusyAction(true);
    setActionError('');
    try {
      await saveStoreSettings(whatsappInput, catalogSeeded, user.uid);
      showSuccess('WhatsApp oficial atualizado para toda a loja.');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Erro ao salvar configurações.'
      );
    } finally {
      setBusyAction(false);
    }
  }

  async function handleAddAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!newAdminUid.trim() || !newAdminEmail.trim()) {
      setActionError('Informe o UID e o e-mail do administrador.');
      return;
    }
    setBusyAction(true);
    setActionError('');
    try {
      await addAdminRecord(
        newAdminUid.trim(),
        newAdminEmail.trim(),
        newAdminRole,
        user.uid
      );
      const refreshed = await listAdmins();
      setAdminRecords(refreshed);
      setNewAdminUid('');
      setNewAdminEmail('');
      showSuccess('Administrador autorizado.');
    } catch {
      setActionError('Erro ao autorizar administrador.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleRemoveAdmin(targetUid: string) {
    setBusyAction(true);
    try {
      await removeAdminRecord(targetUid);
      setAdminRecords((prev) => prev.filter((a) => a.id !== targetUid));
      showSuccess('Acesso de administrador removido.');
    } catch {
      setActionError('Não foi possível remover o administrador.');
    } finally {
      setBusyAction(false);
    }
  }

  // --- Loading Auth ---
  if (!authReady || checkingRole) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0C] px-6 text-white">
        <div className="flex items-center gap-3 text-sm text-zinc-400">
          <RefreshCw className="h-4 w-4 animate-spin text-amber-400" />
          <span>Verificando credenciais do painel...</span>
        </div>
      </div>
    );
  }

  // --- Unauthenticated Login Screen ---
  if (!user) {
    return (
      <div className="min-h-screen bg-[#0B0B0C] px-6 py-10 text-white">
        <div className="mx-auto max-w-[1100px]">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 text-sm font-medium text-zinc-400 transition-colors hover:text-amber-400"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar para a vitrine</span>
          </button>

          <div className="mx-auto mt-10 grid max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-[#141418] md:grid-cols-12">
            {/* Brand column */}
            <div className="flex flex-col justify-between border-b border-white/10 bg-[#101014] p-8 md:col-span-5 md:border-b-0 md:border-r">
              <div>
                <DankLogo />
                <h1 className="mt-8 font-display text-2xl font-bold text-white">
                  Área Exclusiva do Proprietário
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                  Gerencie estoque, preços, destaques da vitrine e o número de WhatsApp oficial da DANK Imports em tempo real.
                </p>
              </div>

              <div className="mt-8 border-t border-white/10 pt-5 text-xs text-zinc-500">
                <p>Alterações publicadas refletem instantaneamente no catálogo aberto aos clientes.</p>
              </div>
            </div>

            {/* Auth Form column */}
            <div className="p-8 md:col-span-7">
              <div className="flex items-center gap-2 text-amber-400">
                <KeyRound className="h-4 w-4" />
                <span className="font-mono text-xs font-medium">Acesso Administrativo</span>
              </div>

              <form onSubmit={handleEmailSignIn} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="admin-email" className="block text-xs font-medium text-zinc-300">
                    E-mail do proprietário
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="dono@dankimports.com.br"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="admin-password" className="block text-xs font-medium text-zinc-300">
                    Senha
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-4 py-3 pr-11 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {authError && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
                    <p className="font-medium">{authError}</p>
                    {authHint && <p className="mt-1.5 text-rose-300/90">{authHint}</p>}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full rounded-xl bg-amber-400 px-5 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 disabled:opacity-60"
                >
                  {authLoading ? 'Entrando...' : 'Entrar com E-mail e Senha'}
                </button>
              </form>

              <div className="my-5 flex items-center gap-3 text-xs text-zinc-500">
                <span className="h-px flex-1 bg-white/10" />
                <span>ou</span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authLoading}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-[#0B0B0C] px-5 py-3 text-sm font-medium text-white transition-colors hover:border-amber-400/50 hover:bg-zinc-900 disabled:opacity-60"
              >
                <span>Entrar com Conta Google Autorizada</span>
              </button>

              <details className="mt-6 rounded-xl border border-white/10 bg-[#0B0B0C] p-4 text-xs text-zinc-400">
                <summary className="cursor-pointer font-medium text-zinc-200">
                  Como habilitar o login por E-mail e Senha para o dono?
                </summary>
                <ol className="mt-3 list-decimal space-y-1.5 pl-4 leading-relaxed">
                  <li>
                    Acesse o painel Authentication do projeto{' '}
                    <span className="font-mono text-zinc-200">{FIREBASE_PROJECT_ID}</span>.
                  </li>
                  <li>
                    Em <strong>Sign-in method</strong>, ative o provedor <strong>E-mail/senha</strong>.
                  </li>
                  <li>
                    Na aba <strong>Users</strong>, clique em <strong>Add user</strong> e cadastre o e-mail e a senha do proprietário.
                  </li>
                  <li>
                    Para novos e-mails além do administrador principal, entre com o administrador principal e adicione o UID do novo usuário na aba <strong>Administradores</strong> deste painel.
                  </li>
                </ol>
                <a
                  href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 font-medium text-amber-400 hover:text-amber-300"
                >
                  <span>Abrir Authentication no Firebase Console</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </details>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- Signed in, but email not verified ---
  if (!user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#0B0B0C] px-6 py-12 text-white">
        <div className="mx-auto max-w-lg rounded-2xl border border-white/10 bg-[#141418] p-8">
          <ShieldAlert className="h-8 w-8 text-amber-400" />
          <h2 className="mt-4 font-display text-xl font-bold">
            Confirme seu e-mail para liberar a edição
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            Por segurança, as regras do catálogo exigem que o e-mail{' '}
            <span className="font-medium text-white">{user.email}</span> esteja verificado antes de gravar alterações.
          </p>
          {verificationSent && (
            <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              E-mail de verificação enviado. Após clicar no link recebido, atualize a verificação abaixo.
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleResendVerification}
              className="rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-amber-300"
            >
              Enviar e-mail de verificação
            </button>
            <button
              type="button"
              onClick={handleRefreshAuth}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-medium text-white hover:bg-zinc-900"
            >
              Já verifiquei, atualizar
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-xs text-zinc-400 hover:text-white"
            >
              Sair
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Signed in, verified, but not an authorized admin ---
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#0B0B0C] px-6 py-12 text-white">
        <div className="mx-auto max-w-lg rounded-2xl border border-white/10 bg-[#141418] p-8">
          <ShieldAlert className="h-8 w-8 text-rose-400" />
          <h2 className="mt-4 font-display text-xl font-bold">
            Conta sem permissão administrativa
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            A conta <span className="text-white">{user.email}</span> não está autorizada a editar o catálogo da DANK Imports.
          </p>
          <div className="mt-4 rounded-xl border border-white/10 bg-[#0B0B0C] p-3 font-mono text-xs text-zinc-300">
            UID: {user.uid}
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            Peça ao proprietário para autorizar este UID na aba Administradores.
          </p>
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-amber-300"
            >
              Trocar de conta
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-xs text-zinc-300 hover:text-white"
            >
              Voltar à vitrine
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Authenticated Admin Dashboard ---
  return (
    <div className="min-h-screen bg-[#0B0B0C] text-white">
      {/* Admin Top Bar */}
      <header className="border-b border-white/10 bg-[#111114]">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-6 px-6 py-4">
          <div className="flex items-center gap-6">
            <DankLogo compact />
            <span className="hidden text-sm font-medium text-zinc-400 sm:inline">
              Painel do Proprietário
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-xs text-zinc-400 md:inline">
              {user.email}
            </span>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-amber-400/50 hover:text-white whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Ver Vitrine</span>
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-400 transition-colors hover:text-white whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-6 py-8">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-[#141418] p-4">
            <span className="text-xs text-zinc-400">Produtos no catálogo</span>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
              {stats.total}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141418] p-4">
            <span className="text-xs text-zinc-400">Pronta entrega</span>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
              {stats.inStockCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141418] p-4">
            <span className="text-xs text-zinc-400">Destaques na vitrine</span>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-400">
              {stats.featuredCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141418] p-4">
            <span className="text-xs text-zinc-400">Sob encomenda</span>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-zinc-300">
              {stats.outOfStockCount}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'catalog'
                  ? 'bg-amber-400 text-zinc-950'
                  : 'bg-[#141418] text-zinc-300 hover:text-white'
              }`}
            >
              Catálogo de Produtos
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'settings'
                  ? 'bg-amber-400 text-zinc-950'
                  : 'bg-[#141418] text-zinc-300 hover:text-white'
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              <span>WhatsApp & Loja</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('admins')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'admins'
                  ? 'bg-amber-400 text-zinc-950'
                  : 'bg-[#141418] text-zinc-300 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Administradores</span>
            </button>
          </div>

          {activeTab === 'catalog' && (
            <button
              type="button"
              onClick={openNewProductModal}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Cadastrar Produto</span>
            </button>
          )}
        </div>

        {/* Feedback / Error banners */}
        {feedbackMessage && (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedbackMessage}</span>
          </div>
        )}
        {actionError && (
          <div className="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300">
            {actionError}
          </div>
        )}

        {/* TAB 1: CATALOG */}
        {activeTab === 'catalog' && (
          <div className="mt-6 space-y-6">
            {usingSeedFallback && !catalogSeeded && (
              <div className="flex flex-col justify-between gap-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-5 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-semibold text-amber-300">
                    Catálogo inicial pronto para publicar na nuvem
                  </p>
                  <p className="mt-1 text-xs text-zinc-300">
                    Os 12 produtos de exemplo já aparecem para os clientes. Clique para salvá-los no banco em tempo real ou edite qualquer item diretamente.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={handleSyncSeedNow}
                  className="shrink-0 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-300 disabled:opacity-60 whitespace-nowrap"
                >
                  {busyAction ? 'Publicando...' : 'Salvar 12 Exemplos no Banco'}
                </button>
              </div>
            )}

            {/* Search & Category Filter */}
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="relative w-full md:max-w-sm">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por modelo, marca ou capacidade..."
                  className="w-full rounded-xl border border-white/10 bg-[#141418] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {['Todos', ...PRODUCT_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCategory(cat)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      filterCategory === cat
                        ? 'bg-zinc-800 text-amber-400 border border-amber-400/40'
                        : 'bg-[#141418] text-zinc-400 border border-white/5 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Product List */}
            {filteredProducts.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#141418] p-12 text-center">
                <p className="text-sm text-zinc-400">
                  Nenhum produto encontrado com esses filtros.
                </p>
                <button
                  type="button"
                  onClick={openNewProductModal}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-semibold text-zinc-950"
                >
                  <Plus className="h-4 w-4" />
                  <span>Cadastrar primeiro produto</span>
                </button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#141418]">
                <div className="divide-y divide-white/10">
                  {filteredProducts.map((product) => (
                    <div
                      key={product.id}
                      className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <ProductMedia
                          imageUrl={product.imageUrl}
                          visualKey={product.visualKey}
                          name={product.name}
                          brand={product.brand}
                          className="h-16 w-20 shrink-0 rounded-lg border border-white/10"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs text-zinc-400">
                            <span>{product.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{product.condition}</span>
                            {product.isLocalSeed && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-400">Exemplo</span>
                              </>
                            )}
                          </div>
                          <h3 className="mt-0.5 truncate font-display text-base font-semibold text-white">
                            {product.name}
                          </h3>
                          <p className="mt-0.5 font-mono text-sm font-medium tabular-nums text-amber-400">
                            {formatPriceBRL(product.price)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleQuickToggle(product, 'inStock')}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            product.inStock
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-white/10 bg-zinc-900 text-zinc-400'
                          }`}
                        >
                          {product.inStock ? 'Em estoque' : 'Sob encomenda'}
                        </button>

                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleQuickToggle(product, 'featured')}
                          aria-label="Alternar destaque"
                          className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            product.featured
                              ? 'border-amber-400/40 bg-amber-400/15 text-amber-300'
                              : 'border-white/10 bg-zinc-900 text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Star className="h-3.5 w-3.5" />
                          <span>Destaque</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditProductModal(product)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:border-amber-400/50 whitespace-nowrap"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Editar</span>
                        </button>

                        {confirmDeleteId === product.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleDeleteProduct(product)}
                              className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 whitespace-nowrap"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(product.id)}
                            aria-label={`Excluir ${product.name}`}
                            className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-zinc-900 p-2 text-zinc-400 transition-colors hover:border-rose-500/40 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: STORE SETTINGS */}
        {activeTab === 'settings' && (
          <div className="mt-6 max-w-2xl rounded-2xl border border-white/10 bg-[#141418] p-6 sm:p-8">
            <h2 className="font-display text-lg font-bold text-white">
              Canal de Atendimento WhatsApp
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Todos os botões de compra no catálogo e o formulário de assistência técnica redirecionam o cliente para este número.
            </p>

            <form onSubmit={handleSaveSettings} className="mt-6 space-y-5">
              <div>
                <label htmlFor="wa-number" className="block text-xs font-medium text-zinc-300">
                  Número do WhatsApp (com DDI 55 e DDD, somente dígitos)
                </label>
                <input
                  id="wa-number"
                  type="text"
                  required
                  maxLength={15}
                  value={whatsappInput}
                  onChange={(e) => setWhatsappInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="5563992929822"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-4 py-3 font-mono text-sm text-white focus:border-amber-400 focus:outline-none"
                />
                <p className="mt-1.5 text-xs text-zinc-500">
                  Prévia de exibição: {formatWhatsappDisplay(whatsappInput || STORE_INFO.defaultWhatsapp)}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#0B0B0C] p-4 text-xs text-zinc-400 space-y-1">
                <p className="font-medium text-zinc-200">Endereço físico exibido no site</p>
                <p>{STORE_INFO.address}</p>
                <p>{STORE_INFO.hoursWeek} · {STORE_INFO.hoursSaturday}</p>
              </div>

              <button
                type="submit"
                disabled={busyAction}
                className="rounded-xl bg-amber-400 px-5 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 disabled:opacity-60"
              >
                {busyAction ? 'Salvando...' : 'Salvar WhatsApp Oficial'}
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: ADMINS */}
        {activeTab === 'admins' && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-white/10 bg-[#141418] p-6 lg:col-span-5">
              <h2 className="font-display text-lg font-bold text-white">
                Autorizar Administrador
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Adicione o UID e e-mail de outro usuário já cadastrado no Firebase Authentication para gerenciar o catálogo.
              </p>
              <form onSubmit={handleAddAdmin} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="new-admin-uid" className="block text-xs font-medium text-zinc-300">
                    UID do Usuário
                  </label>
                  <input
                    id="new-admin-uid"
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="Ex: xYz123Abc..."
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-4 py-2.5 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="new-admin-email" className="block text-xs font-medium text-zinc-300">
                    E-mail do Usuário
                  </label>
                  <input
                    id="new-admin-email"
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="gerente@dankimports.com.br"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-4 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="new-admin-role" className="block text-xs font-medium text-zinc-300">
                    Perfil
                  </label>
                  <select
                    id="new-admin-role"
                    value={newAdminRole}
                    onChange={(e) =>
                      setNewAdminRole(e.target.value === 'owner' ? 'owner' : 'manager')
                    }
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-4 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="manager">Gerente de Catálogo</option>
                    <option value="owner">Proprietário</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-amber-300 disabled:opacity-60"
                >
                  Autorizar Acesso
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#141418] p-6 lg:col-span-7">
              <h3 className="font-display text-lg font-bold text-white">
                Administradores Ativos
              </h3>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-white">
                      samuelnetolopesdecarvalho@gmail.com
                    </p>
                    <p className="font-mono text-xs text-amber-400">
                      Administrador Principal · Acesso automático verificado
                    </p>
                  </div>
                </div>

                {adminRecords.map((admin) => (
                  <div
                    key={admin.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B0B0C] px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">{admin.email}</p>
                      <p className="font-mono text-xs text-zinc-500">
                        {admin.role} · UID: {admin.id}
                      </p>
                    </div>
                    {admin.id !== user.uid && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAdmin(admin.id)}
                        className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-rose-400 hover:border-rose-500/40"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Product Create / Edit Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditorOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#141418] p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-xl font-bold text-white">
              {editingProduct ? `Editar: ${editingProduct.name}` : 'Cadastrar Novo Produto'}
            </h2>

            <form onSubmit={handleSaveProduct} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="prod-name" className="block text-xs font-medium text-zinc-300">
                    Nome do produto
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    required
                    maxLength={120}
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder="Ex: iPhone 16 Pro 256GB"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="prod-brand" className="block text-xs font-medium text-zinc-300">
                    Marca
                  </label>
                  <input
                    id="prod-brand"
                    type="text"
                    required
                    maxLength={60}
                    value={formState.brand}
                    onChange={(e) => setFormState({ ...formState, brand: e.target.value })}
                    placeholder="Ex: Apple, Xiaomi, Starlink"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="prod-cat" className="block text-xs font-medium text-zinc-300">
                    Categoria
                  </label>
                  <select
                    id="prod-cat"
                    value={formState.category}
                    onChange={(e) => {
                      const nextCategory = e.target.value as ProductCategory;
                      const hasAnySpecValue = formState.specs.some(
                        (s) => s.value.trim().length > 0
                      );
                      setFormState({
                        ...formState,
                        category: nextCategory,
                        specs:
                          !editingProduct && !hasAnySpecValue
                            ? buildSpecTemplate(nextCategory)
                            : formState.specs,
                      });
                    }}
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="prod-cond" className="block text-xs font-medium text-zinc-300">
                    Condição
                  </label>
                  <select
                    id="prod-cond"
                    value={formState.condition}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        condition: e.target.value as ProductFormInput['condition'],
                      })
                    }
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                  >
                    {PRODUCT_CONDITIONS.map((cond) => (
                      <option key={cond} value={cond}>
                        {cond}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="prod-price" className="block text-xs font-medium text-zinc-300">
                    Preço em R$ (0 = Sob consulta)
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min={0}
                    max={1000000}
                    step="1"
                    value={formState.price}
                    onChange={(e) =>
                      setFormState({ ...formState, price: Number(e.target.value) || 0 })
                    }
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-3.5 py-2.5 font-mono text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prod-spec" className="block text-xs font-medium text-zinc-300">
                  Resumo rápido do card (exibido na grade da vitrine)
                </label>
                <input
                  id="prod-spec"
                  type="text"
                  maxLength={80}
                  value={formState.storageOrSpec}
                  onChange={(e) =>
                    setFormState({ ...formState, storageOrSpec: e.target.value })
                  }
                  placeholder="Ex: 256GB · Titânio Deserto · Tela 6,9&quot;"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* Dynamic Technical Specifications Section */}
              <div className="rounded-xl border border-white/10 bg-[#0F0F12] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="block text-xs font-semibold text-white">
                      Ficha técnica detalhada (página do produto)
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      Preencha apenas os campos que se aplicam a este aparelho; campos vazios são ignorados.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleApplyCategoryTemplate(formState.category)}
                    className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-[11px] font-medium text-amber-300 transition-colors hover:bg-amber-400/20 whitespace-nowrap"
                  >
                    Usar modelo de {formState.category}
                  </button>
                </div>

                <div className="mt-4 space-y-2.5">
                  {formState.specs.map((spec, index) => (
                    <div
                      key={index}
                      className="grid grid-cols-12 items-center gap-2"
                    >
                      <input
                        type="text"
                        maxLength={60}
                        value={spec.label}
                        onChange={(e) =>
                          handleSpecChange(index, 'label', e.target.value)
                        }
                        placeholder="Campo (ex: Memória RAM)"
                        className="col-span-5 rounded-lg border border-white/10 bg-[#0B0B0C] px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={160}
                        value={spec.value}
                        onChange={(e) =>
                          handleSpecChange(index, 'value', e.target.value)
                        }
                        placeholder="Valor (ex: 8 GB)"
                        className="col-span-6 rounded-lg border border-white/10 bg-[#0B0B0C] px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveSpecRow(index)}
                        aria-label="Remover especificação"
                        className="col-span-1 flex h-8 items-center justify-center rounded-lg border border-white/10 text-zinc-400 transition-colors hover:border-rose-500/40 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {formState.specs.length < 16 && (
                  <button
                    type="button"
                    onClick={handleAddSpecRow}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Adicionar outra característica</span>
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="prod-desc" className="block text-xs font-medium text-zinc-300">
                  Descrição comercial
                </label>
                <textarea
                  id="prod-desc"
                  rows={3}
                  required
                  maxLength={500}
                  value={formState.description}
                  onChange={(e) =>
                    setFormState({ ...formState, description: e.target.value })
                  }
                  placeholder="Detalhes importantes que o cliente precisa saber antes de chamar no WhatsApp."
                  className="mt-1.5 w-full resize-none rounded-xl border border-white/10 bg-[#0B0B0C] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* Product Photo Uploader */}
              <div className="rounded-xl border border-white/10 bg-[#0F0F12] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="block text-xs font-semibold text-white">
                      Foto do produto
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      Envie uma foto real do seu aparelho ou escolha uma imagem padrão do estúdio DANK.
                    </span>
                  </div>
                  {(stagedImageDataUrl || extractFirestoreImageId(formState.imageUrl)) && (
                    <button
                      type="button"
                      onClick={handleClearCustomPhoto}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:border-rose-500/40 hover:text-rose-300"
                    >
                      <X className="h-3 w-3" />
                      <span>Remover foto enviada</span>
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  id="prod-photo-upload"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhotoFileSelected(e.target.files?.[0])}
                />

                <div className="mt-4 grid items-center gap-4 sm:grid-cols-12">
                  {/* Live Thumbnail Preview */}
                  <div className="sm:col-span-4">
                    <div className="overflow-hidden rounded-xl border border-white/10 bg-[#141418]">
                      {stagedImageDataUrl ? (
                        <img
                          src={stagedImageDataUrl}
                          alt={formState.name || 'Prévia da foto'}
                          className="aspect-[4/3] w-full object-cover"
                        />
                      ) : (
                        <ProductMedia
                          imageUrl={formState.imageUrl}
                          visualKey={formState.visualKey}
                          name={formState.name || 'Prévia do produto'}
                          brand={formState.brand}
                          className="aspect-[4/3] w-full"
                        />
                      )}
                    </div>
                  </div>

                  {/* Upload Dropzone + Preset Selector */}
                  <div className="space-y-3 sm:col-span-8">
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragActive(false);
                        handlePhotoFileSelected(e.dataTransfer.files?.[0]);
                      }}
                      className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-4 text-center transition-colors ${
                        dragActive
                          ? 'border-amber-400 bg-amber-400/10'
                          : 'border-white/20 bg-[#0B0B0C] hover:border-amber-400/50'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={processingImage}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-300 disabled:opacity-60"
                      >
                        {processingImage ? (
                          <>
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                            <span>Otimizando foto...</span>
                          </>
                        ) : (
                          <>
                            <Upload className="h-3.5 w-3.5" />
                            <span>
                              {stagedImageDataUrl || extractFirestoreImageId(formState.imageUrl)
                                ? 'Trocar foto enviada'
                                : 'Fazer upload de foto'}
                            </span>
                          </>
                        )}
                      </button>

                      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-zinc-400">
                        <ImagePlus className="h-3.5 w-3.5 text-zinc-500" />
                        <span>
                          Clique para escolher da galeria/computador ou arraste a imagem aqui (JPG, PNG, WebP)
                        </span>
                      </p>

                      {stagedImageDataUrl && stagedImageSizeKb !== null && (
                        <p className="mt-1.5 font-mono text-[11px] text-emerald-400">
                          Foto otimizada ({stagedImageSizeKb} KB) pronta para salvar
                        </p>
                      )}
                      {!stagedImageDataUrl && extractFirestoreImageId(formState.imageUrl) && (
                        <p className="mt-1.5 font-mono text-[11px] text-amber-300">
                          Foto personalizada salva no catálogo
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="prod-visual" className="block text-[11px] font-medium text-zinc-400">
                        Ou escolher imagem padrão do estúdio DANK
                      </label>
                      <select
                        id="prod-visual"
                        value={formState.visualKey}
                        onChange={(e) => {
                          const selected = VISUAL_KEY_OPTIONS.find(
                            (v) => v.value === e.target.value
                          );
                          resetPhotoStaging();
                          setFormState({
                            ...formState,
                            visualKey: e.target.value as ProductFormInput['visualKey'],
                            imageUrl: selected ? selected.defaultImage : '',
                          });
                        }}
                        className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                      >
                        {VISUAL_KEY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="prod-wa-note" className="block text-xs font-medium text-zinc-300">
                  Texto pré-preenchido extra para o WhatsApp (opcional)
                </label>
                <input
                  id="prod-wa-note"
                  type="text"
                  maxLength={200}
                  value={formState.whatsappNote}
                  onChange={(e) =>
                    setFormState({ ...formState, whatsappNote: e.target.value })
                  }
                  placeholder="Ex: Consultar opção de troca no meu aparelho usado."
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-6 pt-2">
                <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-zinc-200">
                  <input
                    type="checkbox"
                    checked={formState.inStock}
                    onChange={(e) =>
                      setFormState({ ...formState, inStock: e.target.checked })
                    }
                    className="h-4 w-4 accent-amber-400"
                  />
                  <span>Disponível a pronta entrega</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-zinc-200">
                  <input
                    type="checkbox"
                    checked={formState.featured}
                    onChange={(e) =>
                      setFormState({ ...formState, featured: e.target.checked })
                    }
                    className="h-4 w-4 accent-amber-400"
                  />
                  <span>Destacar no topo do catálogo</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-5">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-medium text-zinc-300 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-amber-300 disabled:opacity-60"
                >
                  {busyAction ? 'Salvando...' : 'Salvar Produto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
