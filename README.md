# Nuna's site (React)

Catálogo virtual y sistema de pedidos para Nuna's, emprendimiento de repostería artesanal ([@nunas_xm](https://www.instagram.com/nunas_xm/)).

Migración a React de [nunas-webapp](https://github.com/tsnjuancho/nunas-webapp). Proyecto del curso Desarrollo de Aplicaciones y Servicios Web, ULACIT.

El cliente ve el catálogo, arma su carrito, escoge la fecha de entrega (mínimo 2 días después), sube el comprobante del SINPE con el 50% de adelanto y avisa por WhatsApp. La dueña administra postres, categorías y pedidos desde un panel privado.

## Tecnologías

| Parte | Tecnología |
|---|---|
| Frontend | React 19, Vite, React Router, SweetAlert2 |
| Datos | Cloud Firestore |
| Login del panel | Firebase Authentication (correo y contraseña) |
| Comprobantes SINPE | FastAPI, guardados en un volumen de Docker |

## Estructura

| Ruta | Responsabilidad |
|---|---|
| `client/src/App.jsx` | Rutas con React Router |
| `client/src/pages/` | Inicio con catálogo, resumen administrativo y página no encontrada |
| `client/src/components/` | AppLayout, AppNavbar, AdminLayout y Logo |
| `client/src/features/auth/` | Login y mensajes de autenticación |
| `client/src/features/products/domain/` | Modelo, normalización y validación de postres |
| `client/src/features/products/repository/` | Consultas y escrituras de productos y categorías en Firestore |
| `client/src/features/products/ui/` | ProductPage, ProductForm, ProductTable, detalle y vista previa de imágenes |
| `client/src/features/orders/` | domain, repository y ui de los pedidos |
| `client/src/features/cart/` | Carrito y checkout |
| `client/src/contexts/` | AuthContext y CartContext |
| `client/src/services/` | Autenticación y solicitudes al servicio de comprobantes |
| `client/src/lib/` | Firebase, configuración, alertas y formatos |
| `client/src/data/seed.js` | Seis postres y dos categorías para la carga inicial |
| `client/public/img/` | Logos y fotos de la tienda |
| `server/app/` | Servicio FastAPI de comprobantes |
| `firestore.rules` | Permisos de lectura y escritura de la base de datos |

El CRUD sigue el patrón del laboratorio: ProductPage coordina las suscripciones, la búsqueda y las operaciones; ProductForm recibe `productToEdit`, `onSave` y `onCancel`; ProductTable recibe la lista y los callbacks de las acciones. La validación queda en domain y las llamadas a Firestore en repository.

El catálogo de Nuna's es compartido y público. La administración requiere un usuario de Firebase Authentication cuyo UID esté en `admins`. Las rutas públicas y del panel conservan sus direcciones.

## Colecciones en Firestore

| Colección | Uso |
|---|---|
| `categories` | `name`, `description` |
| `products` | `name`, `categoryId`, `ingredients`, `price`, `imageUrl`, `imageDetailUrl`, `active` |
| `orders` | `number`, `customerName`, `phone`, `deliveryDate`, `notes`, `items`, `total`, `deposit`, `comprobante`, `status`, `createdAt` |
| `counters/orders` | consecutivo de los pedidos (#1, #2, ...) |
| `admins/{uid}` | usuarios con acceso al panel |
| `orders/{id}/history/{eventId}` | estado anterior y nuevo, fecha, UID y correo del administrador, motivo de cancelación |

### Aprobación e historial de pedidos

El checkout registra cada pedido en `orders/{id}` con un consecutivo, los datos del cliente, los productos y la referencia al comprobante. El archivo JPG sigue en el volumen privado del server; Firestore guarda su nombre. Cambiar un estado conserva el mismo documento, su número y sus productos.

| Estado | Acción del administrador |
| --- | --- |
| Por aprobar | Revisar el comprobante y confirmar que el adelanto fue recibido, o cancelar con un motivo |
| Despacho | SINPE validado y pedido aprobado; se puede marcar entregado o cancelar con un motivo |
| Entregado | Pedido cerrado, disponible para consulta |
| Cancelado | Pedido cerrado con el motivo visible, disponible para consulta |

La validación del SINPE es manual: la imagen no verifica por sí sola un depósito bancario. El detalle exige cargar y revisar el comprobante y confirmar la recepción del adelanto antes de habilitar la aprobación. El panel incluye Todos, Por aprobar, Despacho, Entregado y Cancelado, con búsqueda, filtros y actualizaciones en tiempo real desde Firestore. Los pendientes no se contabilizan como ventas aprobadas.

Cada cambio crea un documento inmutable en `orders/{id}/history/{eventId}` con estado anterior, estado nuevo, fecha del servidor, UID y correo del administrador; las cancelaciones incluyen su motivo. La aprobación añade al pedido `paymentStatus`, `paymentReviewedAt` y `paymentReviewedBy`. La actualización y su evento se escriben en una misma transacción, y las reglas exigen ambas escrituras. Una acción con un estado desactualizado se rechaza para que otro administrador no sobrescriba una decisión anterior.

Los pedidos anteriores con `Por verificar` aparecen como Por aprobar; `En producción` y `Listo para entrega` aparecen en Despacho. Se conserva su estado original hasta el siguiente movimiento. No se inventan validaciones de pago ni identidades para cambios anteriores a este historial.

**Al desplegar esta versión:** publicar primero el archivo actualizado `firestore.rules` en Firebase Console y luego reconstruir el cliente. Reiniciar Docker no publica las reglas de Firebase.

Las pruebas de reglas usan únicamente el emulador local, con datos ficticios:

```bash
cd tests
npm install
npm test
```

Requieren Node.js 20 o posterior y Java 21. No usan el proyecto real ni sus credenciales.

## Configuración de Firebase

1. Crear el proyecto en la [consola de Firebase](https://console.firebase.google.com) y registrar una app web.
2. **Authentication > Sign-in method:** habilitar Correo electrónico/contraseña.
3. **Authentication > Users:** agregar el usuario de la dueña y copiar su UID.
4. **Firestore Database:** crear la base de datos.
5. **Firestore > Reglas:** pegar el contenido de `firestore.rules` y publicar.
6. **Firestore > Datos:** crear la colección `admins` con un documento cuyo ID sea el UID del paso 3 (por ejemplo con el campo `name`).

El catálogo inicial se carga desde el panel: **Catálogo > Cargar el catálogo de Nuna's**. Agrega seis postres activos y dos categorías en Firestore; el botón solo aparece después de una lectura correcta si no hay postres.

Clonar, construir o reiniciar Docker no carga esos datos. Una falla al consultar Firestore se muestra como error y no como un catálogo vacío. El botón **Reintentar** vuelve a conectar las consultas de la tienda.

## Desarrollo local

### Servicio de comprobantes

```bash
cd server
cp .env.example .env
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

En `server/.env`: `FIREBASE_PROJECT_ID` con el ID del proyecto, `ADMIN_UIDS` con el UID de la dueña (si son varios, separados por coma) y `COMPROBANTE_DIR=./comprobantes`.

### App de React

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

En `client/.env` van los valores de la app web de Firebase, el URL del servicio de comprobantes y los datos del negocio (WhatsApp, SINPE, días de anticipación y porcentaje de adelanto).

Abrir http://localhost:5173. El panel está en http://localhost:5173/admin.

## Despliegue

Cada carpeta tiene su propio `docker-compose.yml` y se levanta por separado.

```bash
cd ~/nunas-site-react/server
cp .env.example .env
docker compose up -d --build
```

```bash
cd ~/nunas-site-react/client
cp .env.example .env
docker compose up -d --build
```

- `server` queda en el puerto 8086 y `client` en el 8085.
- El Compose del server fija `COMPROBANTE_DIR=/data/comprobantes`, la ruta del volumen. Así una ruta relativa usada durante desarrollo no impide arrancar el contenedor.
- En `server/.env`, `ALLOWED_ORIGINS` debe tener el dominio público de la tienda.
- En `client/.env`, `VITE_COMPROBANTES_URL` debe ser el URL público del servicio de comprobantes. Las variables `VITE_` se meten en el build, así que cualquier cambio necesita `--build`.

## Seguridad

- El catálogo es público; solo los usuarios de `admins` pueden crear, editar o borrar postres y categorías.
- Cualquiera puede crear un pedido, pero las reglas revisan los campos, el formato del teléfono, de la fecha y del comprobante, y que el estado inicial sea "Por aprobar" (también admite "Por verificar" de clientes anteriores). Solo un admin puede leer los pedidos y efectuar las transiciones permitidas con su historial. No se permite borrar pedidos ni editar o borrar el historial desde la aplicación.
- Los precios del pedido se toman de Firestore al momento de enviarlo, no del carrito guardado en el navegador. Igual que antes, la dueña revisa el comprobante y la recepción del adelanto antes de aprobar el despacho.
- El comprobante se valida como imagen real, se vuelve a guardar como JPG (sin metadatos) y solo se puede ver con el token de Firebase de un admin.
- El envío de comprobantes tiene un límite de 5 por IP cada 10 minutos.
