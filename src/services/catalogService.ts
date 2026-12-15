import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { SEED_PRODUCTS } from '../data/seedProducts';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AdminUserRecord,
  PRODUCT_CATEGORIES,
  PRODUCT_CONDITIONS,
  Product,
  ProductFormInput,
  ProductSpec,
  STORE_INFO,
  StoreSettings,
  VISUAL_KEY_OPTIONS,
} from '../types/catalog';

export const FIRESTORE_IMAGE_PREFIX = 'firestore-img:';

const imageCache = new Map<string, string>();
const pendingImageReads = new Map<string, Promise<string | null>>();

export function extractFirestoreImageId(imageUrl?: string): string | null {
  if (!imageUrl || !imageUrl.startsWith(FIRESTORE_IMAGE_PREFIX)) return null;
  const id = imageUrl.slice(FIRESTORE_IMAGE_PREFIX.length).trim();
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id) ? id : null;
}

export function getCachedProductImage(imageId: string): string | null {
  return imageCache.get(imageId) ?? null;
}

export async function getProductImageDataUrl(imageId: string): Promise<string | null> {
  const cached = imageCache.get(imageId);
  if (cached) return cached;

  const existingPromise = pendingImageReads.get(imageId);
  if (existingPromise) return existingPromise;

  const path = `productImages/${imageId}`;
  const promise = (async () => {
    try {
      const snap = await getDoc(doc(db, 'productImages', imageId));
      if (!snap.exists()) return null;
      const dataUrl = snap.data()?.dataUrl;
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
        imageCache.set(imageId, dataUrl);
        return dataUrl;
      }
      return null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    } finally {
      pendingImageReads.delete(imageId);
    }
  })();

  pendingImageReads.set(imageId, promise);
  return promise;
}

export async function uploadProductImage(dataUrl: string, uid: string): Promise<string> {
  const trimmed = dataUrl.trim();
  if (
    trimmed.length < 20 ||
    trimmed.length > 200000 ||
    !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  ) {
    throw new Error('Imagem inválida ou acima do limite permitido.');
  }

  const ref = doc(collection(db, 'productImages'));
  const path = `productImages/${ref.id}`;
  try {
    await setDoc(ref, {
      dataUrl: trimmed,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    imageCache.set(ref.id, trimmed);
    return `${FIRESTORE_IMAGE_PREFIX}${ref.id}`;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteProductImageByUrl(imageUrl?: string): Promise<void> {
  const imageId = extractFirestoreImageId(imageUrl);
  if (!imageId) return;
  imageCache.delete(imageId);
  try {
    await deleteDoc(doc(db, 'productImages', imageId));
  } catch {
    // Cleanup is best-effort after product update/delete
  }
}

function sanitizeString(value: string | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function sanitizeSpecs(specs: ProductSpec[] | undefined): ProductSpec[] {
  if (!Array.isArray(specs)) return [];
  return specs
    .map((item) => ({
      label: sanitizeString(item?.label, 60),
      value: sanitizeString(item?.value, 160),
    }))
    .filter((item) => item.label.length > 0 && item.value.length > 0)
    .slice(0, 16);
}

function sanitizeProductPayload(input: ProductFormInput) {
  const category = PRODUCT_CATEGORIES.includes(input.category)
    ? input.category
    : 'iPhone';
  const condition = PRODUCT_CONDITIONS.includes(input.condition)
    ? input.condition
    : 'Novo Lacrado';
  const validVisualKeys = VISUAL_KEY_OPTIONS.map((v) => v.value);
  const visualKey = validVisualKeys.includes(input.visualKey)
    ? input.visualKey
    : 'iphone';
  const numericPrice = Number.isFinite(Number(input.price))
    ? Math.min(1000000, Math.max(0, Number(input.price)))
    : 0;

  return {
    name: sanitizeString(input.name, 120),
    category,
    brand: sanitizeString(input.brand || 'Apple', 60),
    price: numericPrice,
    condition,
    storageOrSpec: sanitizeString(input.storageOrSpec, 80),
    specs: sanitizeSpecs(input.specs),
    description: sanitizeString(input.description, 500),
    imageUrl: sanitizeString(input.imageUrl, 500),
    visualKey,
    inStock: Boolean(input.inStock),
    featured: Boolean(input.featured),
    whatsappNote: sanitizeString(input.whatsappNote, 200),
  };
}

export function subscribeToProducts(
  onData: (products: Product[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'products';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Product[] = snapshot.docs.map((d) => {
        const data = d.data();
        const rawSpecs = Array.isArray(data.specs)
          ? (data.specs as ProductSpec[])
              .filter(
                (s) =>
                  s &&
                  typeof s.label === 'string' &&
                  typeof s.value === 'string' &&
                  s.label.trim().length > 0 &&
                  s.value.trim().length > 0
              )
              .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
          : [];
        return {
          id: d.id,
          name: String(data.name ?? ''),
          category: data.category,
          brand: String(data.brand ?? ''),
          price: Number(data.price ?? 0),
          condition: data.condition,
          storageOrSpec: data.storageOrSpec ? String(data.storageOrSpec) : '',
          specs: rawSpecs,
          description: String(data.description ?? ''),
          imageUrl: data.imageUrl ? String(data.imageUrl) : '',
          visualKey: data.visualKey ?? 'iphone',
          inStock: Boolean(data.inStock),
          featured: Boolean(data.featured),
          whatsappNote: data.whatsappNote ? String(data.whatsappNote) : '',
          createdBy: data.createdBy ? String(data.createdBy) : undefined,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
          isLocalSeed: false,
        };
      });

      items.sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return a.name.localeCompare(b.name, 'pt-BR');
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToStoreSettings(
  onData: (settings: StoreSettings | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'settings/store';
  const ref = doc(db, 'settings', 'store');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        whatsappNumber: String(data.whatsappNumber ?? STORE_INFO.defaultWhatsapp),
        catalogSeeded: Boolean(data.catalogSeeded),
        updatedBy: data.updatedBy ? String(data.updatedBy) : undefined,
        updatedAt: data.updatedAt,
      });
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function createProduct(
  input: ProductFormInput,
  uid: string
): Promise<string> {
  const clean = sanitizeProductPayload(input);
  const ref = doc(collection(db, 'products'));
  const path = `products/${ref.id}`;
  try {
    await setDoc(ref, {
      ...clean,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  productId: string,
  input: ProductFormInput
): Promise<void> {
  const clean = sanitizeProductPayload(input);
  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncSeedCatalogToFirestore(
  uid: string,
  currentWhatsapp: string,
  overrideProducts?: Product[]
): Promise<void> {
  const itemsToSave = overrideProducts ?? SEED_PRODUCTS;
  const batch = writeBatch(db);
  const digits = currentWhatsapp.replace(/\D/g, '').slice(0, 15) || STORE_INFO.defaultWhatsapp;

  for (const item of itemsToSave) {
    const docRef = doc(db, 'products', item.id);
    const clean = sanitizeProductPayload({
      name: item.name,
      category: item.category,
      brand: item.brand,
      price: item.price,
      condition: item.condition,
      storageOrSpec: item.storageOrSpec ?? '',
      specs: item.specs ?? [],
      description: item.description,
      imageUrl: item.imageUrl ?? '',
      visualKey: item.visualKey ?? 'iphone',
      inStock: item.inStock,
      featured: item.featured,
      whatsappNote: item.whatsappNote ?? '',
    });
    batch.set(docRef, {
      ...clean,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'settings', 'store'), {
    whatsappNumber: digits.length >= 10 ? digits : STORE_INFO.defaultWhatsapp,
    catalogSeeded: true,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function saveStoreSettings(
  whatsappNumber: string,
  catalogSeeded: boolean,
  uid: string
): Promise<void> {
  const digits = whatsappNumber.replace(/\D/g, '').slice(0, 15);
  if (digits.length < 10) {
    throw new Error('Informe um número de WhatsApp válido com DDI e DDD (mínimo 10 dígitos).');
  }
  const path = 'settings/store';
  const ref = doc(db, 'settings', 'store');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        whatsappNumber: digits,
        catalogSeeded,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        whatsappNumber: digits,
        catalogSeeded,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkIsUserAdmin(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (email === 'samuelnetolopesdecarvalho@gmail.com' && emailVerified) {
    return true;
  }
  if (!emailVerified) return false;
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listAdmins(): Promise<AdminUserRecord[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, path), limit(30)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        email: String(data.email ?? ''),
        role: data.role === 'owner' ? 'owner' : 'manager',
        addedBy: String(data.addedBy ?? ''),
        createdAt: data.createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAdminRecord(
  targetUid: string,
  email: string,
  role: 'owner' | 'manager',
  currentUid: string
): Promise<void> {
  const cleanUid = sanitizeString(targetUid, 128);
  const cleanEmail = sanitizeString(email, 120);
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      email: cleanEmail,
      role,
      addedBy: currentUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminRecord(targetUid: string): Promise<void> {
  const path = `admins/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'admins', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
