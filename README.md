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

```
nunas-site-react/
├── firestore.rules            reglas de seguridad de Firestore
├── client/                    app de React
│   ├── public/img/            fotos de los postres
│   ├── src/
│   │   ├── components/        SiteLayout, AdminLayout (ruta protegida), Logo
│   │   ├── contexts/          AuthContext (admin), CartContext (carrito)
│   │   ├── services/          authService, comprobanteService
│   │   ├── lib/               firebase, config, format, alert
│   │   ├── data/seed.js       catálogo inicial de Nuna's
│   │   └── features/
│   │       ├── catalog/       catálogo y detalle del postre
│   │       ├── cart/          carrito y envío del pedido
│   │       ├── products/      domain, repository y ui del catálogo (admin)
│   │       ├── orders/        reglas de negocio y repository de pedidos
│   │       └── admin/         login, resumen, pedidos y detalle
│   ├── Dockerfile
│   └── docker-compose.yml
└── server/                    servicio de comprobantes
    ├── app/
    ├── Dockerfile
    └── docker-compose.yml
```

## Colecciones en Firestore

| Colección | Uso |
|---|---|
| `categories` | `name`, `description` |
| `products` | `name`, `categoryId`, `ingredients`, `price`, `imageUrl`, `imageDetailUrl`, `active` |
| `orders` | `number`, `customerName`, `phone`, `deliveryDate`, `notes`, `items`, `total`, `deposit`, `comprobante`, `status`, `createdAt` |
| `counters/orders` | consecutivo de los pedidos (#1, #2, ...) |
| `admins/{uid}` | usuarios con acceso al panel |

Estados de un pedido: Por verificar, En producción, Listo para entrega, Entregado y Cancelado.

## Configuración de Firebase

1. Crear el proyecto en la [consola de Firebase](https://console.firebase.google.com) y registrar una app web.
2. **Authentication > Sign-in method:** habilitar Correo electrónico/contraseña.
3. **Authentication > Users:** agregar el usuario de la dueña y copiar su UID.
4. **Firestore Database:** crear la base de datos.
5. **Firestore > Reglas:** pegar el contenido de `firestore.rules` y publicar.
6. **Firestore > Datos:** crear la colección `admins` con un documento cuyo ID sea el UID del paso 3 (por ejemplo con el campo `name`).

El catálogo inicial se carga desde el panel: **Catálogo > Cargar el catálogo de Nuna's** (solo aparece si no hay postres).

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
- En `server/.env`, `ALLOWED_ORIGINS` debe tener el dominio público de la tienda.
- En `client/.env`, `VITE_COMPROBANTES_URL` debe ser el URL público del servicio de comprobantes. Las variables `VITE_` se meten en el build, así que cualquier cambio necesita `--build`.

## Seguridad

- El catálogo es público; solo los usuarios de `admins` pueden crear, editar o borrar postres y categorías.
- Cualquiera puede crear un pedido, pero las reglas revisan los campos, el formato del teléfono, de la fecha y del comprobante, y que el estado inicial sea "Por verificar". Solo un admin puede leer los pedidos y cambiarles el estado.
- Los precios del pedido se toman de Firestore al momento de enviarlo, no del carrito guardado en el navegador. Igual que antes, la dueña revisa el comprobante antes de pasar el pedido a producción.
- El comprobante se valida como imagen real, se vuelve a guardar como JPG (sin metadatos) y solo se puede ver con el token de Firebase de un admin.
- El envío de comprobantes tiene un límite de 5 por IP cada 10 minutos.
