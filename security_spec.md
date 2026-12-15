# Especificação de Segurança Firestore — DANK Imports

## 1. Invariantes de Dados
1. Apenas administradores verificados (`isAdmin()`) podem criar, editar ou remover documentos em `/products/{productId}`, `/settings/{settingId}`, `/admins/{adminId}` e `/productImages/{imageId}`.
2. Todos os IDs de documento devem corresponder a `^[a-zA-Z0-9_\-]+$` e ter no máximo 128 caracteres.
3. Campos imutáveis (`createdAt`, `createdBy`) nunca podem ser alterados após a criação; documentos de imagem (`/productImages`) são imutáveis após criação (`allow update: if false;`).
4. Timestamps (`createdAt`, `updatedAt`) devem obrigatoriamente corresponder a `request.time`.
5. Leituras públicas são permitidas apenas em dados de catálogo não sensíveis (`/products`, `/settings`, e `get` individual de `/productImages/{imageId}` sem `list`); dados de administradores (`/admins`) são isolados e legíveis apenas por administradores verificados ou pelo próprio UID autenticado.
6. Nenhuma operação aceita campos não declarados ("Shadow Fields") ou strings acima dos limites definidos no `firebase-blueprint.json`; `/productImages` aceita somente Data URLs `image/webp|jpeg|png` em base64 até 200.000 caracteres.

## 2. Dirty Dozen Payloads (Cenários Adversariais)
1. **Unauthenticated Product Create**: Visitante sem auth tenta criar produto em `/products/p1` -> `PERMISSION_DENIED`.
2. **Non-Admin Verified User Create**: Usuário autenticado comum tenta criar produto -> `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: Usuário com email do admin mas `email_verified: false` tenta criar/atualizar produto -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Admin envia campo extra `isAdminOverride: true` na criação de produto -> `PERMISSION_DENIED`.
5. **Immutable Field Tampering**: Admin tenta alterar `createdBy` ou `createdAt` durante `update` -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: Admin envia `createdAt` retroativo diferente de `request.time` -> `PERMISSION_DENIED`.
7. **Oversized String Exhaustion**: Admin tenta salvar `description` com 2000 caracteres (> 500) -> `PERMISSION_DENIED`.
8. **Negative Price Injection**: Admin tenta salvar `price: -100` -> `PERMISSION_DENIED`.
9. **Invalid Category Enum**: Admin envia `category: "Cars"` fora do conjunto permitido -> `PERMISSION_DENIED`.
10. **ID Poisoning**: Requisição para `/products/invalid$id*with#chars` -> `PERMISSION_DENIED`.
11. **Self-Assigned Admin Escalation**: Usuário comum tenta escrever seu próprio UID em `/admins/{uid}` -> `PERMISSION_DENIED`.
12. **PII Leak in Admins**: Usuário não-admin tenta listar `/admins` -> `PERMISSION_DENIED`.
