# Nuna's site (React)

Catálogo virtual y sistema de pedidos para Nuna's, emprendimiento de repostería artesanal ([@nunas_xm](https://www.instagram.com/nunas_xm/)).

Migración a React de [nunas-webapp](https://github.com/tsnjuancho/nunas-webapp). Proyecto del curso Desarrollo de Aplicaciones y Servicios Web, ULACIT.

El cliente ve el catálogo, arma su carrito, escoge la fecha de entrega (mínimo 2 días después), sube el comprobante del SINPE con el 50% de adelanto y avisa por WhatsApp. El equipo administra un catálogo y una lista de pedidos compartidos desde un panel privado.

Para ejecutar una copia propia, seguir [Instalación local en cada PC](#instalación-local-en-cada-pc). Hay instrucciones para Docker y para dos terminales, con un Firebase personal por integrante.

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
| `client/src/features/auth/` | Login, verificación de correo y aceptación de invitaciones |
| `client/src/features/team/` | domain, repository y ui de roles, equipo e invitaciones |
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

El catálogo de Nuna's es compartido y público. La administración requiere un usuario de Firebase Authentication con un perfil activo de rol `admin` o `sysadmin` en `admins`. Las rutas públicas y del panel conservan sus direcciones.

## Colecciones en Firestore

| Colección | Uso |
|---|---|
| `categories` | `name`, `description` |
| `products` | `name`, `categoryId`, `ingredients`, `price`, `imageUrl`, `imageDetailUrl`, `active` |
| `orders` | `number`, `customerName`, `phone`, `deliveryDate`, `notes`, `items`, `total`, `deposit`, `comprobante`, `status`, `createdAt` |
| `counters/orders` | consecutivo de los pedidos (#1, #2, ...) |
| `admins/{uid}` | rol, estado activo, correo y procedencia de cada miembro del equipo |
| `adminInvites/{hash}` | invitaciones por correo, vencimiento y datos de creación, aceptación o revocación |
| `orders/{id}/history/{eventId}` | estado anterior y nuevo, fecha, UID y correo del administrador, motivo de cancelación |

### Roles e invitaciones

| Permiso | Sysadmin | Admin |
| --- | --- | --- |
| Gestionar productos y categorías del catálogo compartido | Sí | Sí |
| Revisar SINPE, aprobar, cancelar y entregar pedidos | Sí | Sí |
| Consultar pedidos e historial | Sí | Sí |
| Crear y revocar invitaciones de administrador | Sí | No |
| Ver el equipo y habilitar o deshabilitar compañeros | Sí | No |
| Cambiar su propio rol o conceder sysadmin desde la aplicación | No | No |

**Configuración inicial del sysadmin:** en Firebase Console > Firestore > Datos, abrir el documento existente `admins/TU_UID` y añadir `role` (string) con valor `sysadmin` y `active` (boolean) con valor `true`. El UID se obtiene en Authentication > Users. Este paso se hace una sola vez con el acceso de propietario del proyecto; la aplicación no permite autoconcederse ese rol. Los documentos antiguos sin `role` continúan como admin para conservar el acceso durante la actualización.

En **Admin > Equipo e invitaciones**, el sysadmin escribe el correo del compañero y genera una URL de un solo uso que vence en 48 horas. El enlace se copia y se comparte manualmente; no se envían invitaciones por correo desde la aplicación. En Firestore se conserva el hash del token, no el token original. El token viaja en el fragmento de la URL, que no se envía al servidor HTTP.

El compañero abre el enlace, crea su cuenta o inicia sesión con el correo invitado, verifica ese correo mediante Firebase Authentication y acepta la invitación. La creación de su perfil admin y el consumo de la invitación son atómicos. Las reglas rechazan enlaces vencidos, revocados, reutilizados o destinados a otro correo, aunque se intente saltar la interfaz. Las invitaciones nunca conceden sysadmin.

El sysadmin puede deshabilitar y volver a habilitar admins. El perfil no se elimina y los movimientos de pedidos ya registrados conservan el UID y correo del actor. Un admin deshabilitado pierde los permisos de escritura, lectura de pedidos y acceso a comprobantes. No se permite deshabilitar el propio sysadmin desde el panel.

Productos, categorías y pedidos permanecen en las colecciones globales existentes; no se filtran por usuario ni se crean catálogos personales. El server verifica los permisos en `admins/{uid}` con el ID token del solicitante y las mismas reglas de Firestore, sin credenciales de servicio ni una segunda lista de UIDs. Los permisos se consultan de nuevo en cada descarga de comprobante.

**Despliegue de roles:** configurar el documento del sysadmin, publicar `firestore.rules` y reconstruir tanto el cliente como el server. `ADMIN_UIDS` ya no se utiliza; se puede quitar del `.env` del server. `FIREBASE_PROJECT_ID` debe seguir apuntando al mismo proyecto que usa el cliente.

```bash
cd ~/nunas-site-react
git pull origin main
cd server
docker compose up -d --build
cd ../client
docker compose up -d --build
```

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

**Al actualizar las reglas:** publicar el archivo actualizado `firestore.rules` en Firebase Console. Reiniciar Docker no publica las reglas de Firebase. Para esta versión con roles se reconstruyen ambos servicios, como se indica arriba.

Las pruebas de reglas usan únicamente el emulador local, con datos ficticios:

```bash
cd tests
npm install
npm test
```

Requieren Node.js 22.12 o posterior de la rama 22 y Java 21 o posterior. No usan el proyecto real ni sus credenciales.

## Instalación local en cada PC

Cada integrante clona esta repo, crea **su propio proyecto de Firebase** y configura sus archivos `.env`. Así tiene usuarios, catálogo y pedidos independientes. El sitio publicado en `https://www.nunas.site` utiliza el proyecto de producción; sus valores de Firebase no se usan en las copias locales.

Elegir uno de estos métodos:

| Método | Instalar en la PC | Tienda local | Servicio de comprobantes |
| --- | --- | --- | --- |
| Docker | Git, Docker y Docker Compose | `http://127.0.0.1:8085` | `http://127.0.0.1:8086` |
| Manual, dos terminales | Git, Node.js 22.12 o posterior de la rama 22, Python 3.12 | `http://127.0.0.1:5173` | `http://127.0.0.1:8000` |

`127.0.0.1` es la propia PC. No hace falta configurar un dominio, Cloudflare, Nginx Proxy Manager ni HTTPS para estas pruebas. Firebase Authentication y Firestore siguen en la nube: ambos métodos requieren Internet. Los comprobantes se guardan en la PC que ejecuta FastAPI.

### 1. Instalar Git y clonar

**Windows:** abrir PowerShell e instalar [Git para Windows](https://git-scm.com/install/windows):

```powershell
winget install --id Git.Git -e --source winget
```

Cerrar y volver a abrir PowerShell después de instalar. Los comandos de Windows de esta guía se ejecutan en PowerShell, no en CMD.

**macOS:** instalar las herramientas de línea de comandos y completar el instalador que aparece:

```bash
xcode-select --install
```

**Ubuntu:**

```bash
sudo apt-get update
sudo apt-get install -y git
```

**En cualquiera de los tres sistemas**, clonar en la carpeta personal:

```sh
cd ~
git --version
git clone https://github.com/tsnjuancho/nunas-site-react.git
cd nunas-site-react
```

Si ya se había clonado, entrar en esa copia; no repetir `git clone`. Los pasos siguientes suponen que está en `~/nunas-site-react` o `$HOME\nunas-site-react`.

### 2. Crear el Firebase personal

Este paso se realiza una vez por integrante y sirve para ambos métodos de instalación.

1. Entrar en [Firebase Console](https://console.firebase.google.com/), crear un proyecto de pruebas propio y registrar una **aplicación web**. Google Analytics es opcional.
2. En **Configuración del proyecto > General > Tus apps > Configuración del SDK**, copiar los valores de `firebaseConfig`. Se usarán en `client/.env`; no se necesita instalar Firebase Hosting.
3. En **Authentication > Sign-in method**, habilitar **Correo electrónico/contraseña**. No hace falta habilitar acceso mediante enlace sin contraseña.
4. En **Authentication > Users**, crear el usuario que administrará esta copia y copiar su **UID**. La contraseña del sistema anterior de Nuna's no crea una cuenta en Firebase.
5. En **Firestore Database**, crear la base de datos **`(default)`**, elegir una ubicación y seleccionar modo producción. En **Reglas**, reemplazar el contenido por el archivo [`firestore.rules`](firestore.rules) de esta repo y pulsar **Publicar**. Esto se hace en el proyecto personal, nunca en producción.
6. En **Firestore > Datos**, crear la colección `admins` y un documento cuyo ID sea exactamente el UID del paso 4. Agregar `role` de tipo **string**, con valor `sysadmin`, y `active` de tipo **boolean**, con valor `true`. No usar el correo como ID ni escribir `"true"` como texto.

No se necesita Firebase Storage, activar facturación ni descargar una clave de cuenta de servicio para esta instalación. Las fotos del catálogo utilizan las rutas o URL de las imágenes; los archivos SINPE se guardan mediante FastAPI. `FIREBASE_PROJECT_ID` del server debe coincidir con `VITE_FIREBASE_PROJECT_ID` del client.

Después de iniciar la tienda, abrir `/admin`, entrar con el usuario del Firebase personal y usar **Catálogo > Cargar el catálogo de Nuna's**. Esto carga seis postres y dos categorías en ese proyecto. Clonar, construir o reiniciar contenedores no carga el catálogo ni crea usuarios.

### 3. Crear y editar los archivos de configuración

Desde la raíz de la repo, copiar los ejemplos **solo la primera vez**. Repetir la copia reemplaza los valores que ya se hubieran configurado.

**Windows / PowerShell:**

```powershell
Copy-Item client/.env.example client/.env
Copy-Item server/.env.example server/.env
notepad client/.env
notepad server/.env
```

**macOS / Ubuntu:**

```bash
cp client/.env.example client/.env
cp server/.env.example server/.env
nano client/.env
nano server/.env
```

En `client/.env`, completar los seis valores del Firebase personal. Los nombres de la izquierda se mantienen; los valores de la derecha se sustituyen con los de la consola:

```dotenv
VITE_FIREBASE_API_KEY="valor de apiKey"
VITE_FIREBASE_AUTH_DOMAIN="valor de authDomain"
VITE_FIREBASE_PROJECT_ID="valor de projectId"
VITE_FIREBASE_STORAGE_BUCKET="valor de storageBucket"
VITE_FIREBASE_MESSAGING_SENDER_ID="valor de messagingSenderId"
VITE_FIREBASE_APP_ID="valor de appId"
```

`VITE_FIREBASE_AUTH_DOMAIN` conserva el dominio que entrega Firebase, por ejemplo `mi-proyecto.firebaseapp.com`; **no se cambia por la IP local**. Los valores `VITE_` forman parte del frontend; ahí no se colocan contraseñas, claves privadas ni credenciales de servicio. Mantener los `.env` fuera de Git.

Elegir los valores correspondientes al método que se va a usar:

| Archivo y variable | Docker | Manual |
| --- | --- | --- |
| `client/.env`: `VITE_COMPROBANTES_URL` | `"http://127.0.0.1:8086"` | `"http://127.0.0.1:8000"` |
| `server/.env`: `FIREBASE_PROJECT_ID` | ID del Firebase personal | El mismo ID del client |
| `server/.env`: `ALLOWED_ORIGINS` | `"http://127.0.0.1:8085"` | `"http://127.0.0.1:5173"` |
| `server/.env`: `COMPROBANTE_DIR` | `"./comprobantes"`; Compose lo sustituye por `/data/comprobantes` | `"./comprobantes"` |

El origen de CORS incluye protocolo, IP y puerto, sin `/` al final. `VITE_COMPROBANTES_URL` apunta al servicio, **sin añadir `/api/comprobantes`**; el cliente agrega esa ruta al enviar o consultar un comprobante.

Conservar también las variables de WhatsApp, SINPE, días de anticipación y porcentaje de adelanto de `client/.env.example`. Para practicar, usar datos propios de prueba: la acción de WhatsApp abre una conversación al número configurado.

Los valores iniciales del server son un máximo de **8 MiB por imagen** y **20 subidas por IP cada 600 segundos**, configurables con `MAX_COMPROBANTE_MB`, `UPLOADS_PER_WINDOW` y `WINDOW_SECONDS`.

### Método A: Docker

Docker construye React y ejecuta FastAPI; **no requiere instalar Node.js ni Python en la PC**. Completar primero los pasos 1 a 3 y elegir los valores de la columna Docker.

#### A.1. Instalar Docker

**Windows:**

1. Usar Windows compatible con [Docker Desktop y WSL 2](https://docs.docker.com/desktop/setup/install/windows-install/) y habilitar la virtualización en BIOS/UEFI si está desactivada.
2. Si WSL no está instalado, abrir PowerShell **como administrador**, ejecutar el siguiente comando y reiniciar Windows cuando se solicite:

   ```powershell
   wsl --install
   ```

3. Actualizar WSL y comprobar su instalación:

   ```powershell
   wsl --update
   wsl --version
   ```

4. Descargar e instalar **Docker Desktop para Windows** desde el enlace oficial anterior. Seleccionar el motor WSL 2 y contenedores Linux. Abrir Docker Desktop y esperar a que el motor esté listo.
5. Volver a una PowerShell normal para ejecutar los comandos de la repo. Esta guía utiliza las rutas de Windows; no mezclar estos comandos con una terminal dentro de WSL.

**macOS:** descargar [Docker Desktop para Mac](https://docs.docker.com/desktop/setup/install/mac-install/) según el procesador (**Apple silicon** o **Intel**), abrir el `.dmg`, arrastrar Docker a Aplicaciones y abrirlo. Completar la configuración y esperar a que el motor esté listo.

**Ubuntu:** para una instalación nueva, agregar el repositorio oficial e instalar Docker Engine con el plugin Compose. Si ya existe otra instalación de Docker, revisar primero los paquetes incompatibles en la [guía oficial para Ubuntu](https://docs.docker.com/engine/install/ubuntu/).

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
sudo tee /etc/apt/sources.list.d/docker.sources > /dev/null <<EOF_DOCKER
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF_DOCKER
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"
```

Cerrar la sesión de Ubuntu y volver a entrar para aplicar el grupo `docker`. Este grupo concede capacidad administrativa sobre Docker; los pasos están descritos en la [configuración posterior a la instalación](https://docs.docker.com/engine/install/linux-postinstall/).

**Verificación en los tres sistemas:**

```sh
docker version
docker compose version
docker run --rm hello-world
```

Continuar cuando los tres comandos funcionen. Se utiliza `docker compose` con espacio, no el ejecutable antiguo `docker-compose`.

#### A.2. Construir e iniciar

Desde la raíz de `nunas-site-react`, con los dos `.env` ya completos:

```sh
docker compose --env-file server/.env -f server/docker-compose.yml up -d --build
docker compose --env-file client/.env -f client/docker-compose.yml up -d --build
docker compose --env-file server/.env -f server/docker-compose.yml ps
docker compose --env-file client/.env -f client/docker-compose.yml ps
```

Deben aparecer `nunas-comprobantes` y `nunas-client` en ejecución. Abrir:

- Tienda: <http://127.0.0.1:8085>.
- Panel: <http://127.0.0.1:8085/admin>.
- Estado de FastAPI: <http://127.0.0.1:8086/health>, con respuesta `{"status":"ok"}`.

Cada carpeta tiene su propio Compose. No hay un `docker-compose.yml` en la raíz. El navegador accede a FastAPI por la IP y puerto de la PC; no se utiliza un nombre de servicio Docker como URL del frontend.

#### A.3. Logs, reinicio y actualización

Estos comandos también se ejecutan desde la raíz:

```sh
docker compose --env-file server/.env -f server/docker-compose.yml logs --tail 50 comprobantes
docker compose --env-file client/.env -f client/docker-compose.yml logs --tail 50 client
```

Para detener ambos:

```sh
docker compose --env-file client/.env -f client/docker-compose.yml stop
docker compose --env-file server/.env -f server/docker-compose.yml stop
```

Para volver a iniciarlos o aplicar cambios de código o `.env`, repetir los dos comandos `up -d --build` de A.2. **Cambiar una variable `VITE_` requiere reconstruir el client**; un `restart` no cambia los valores incluidos en el build.

El volumen `comprobantes` conserva las imágenes al detener o recrear el contenedor. `docker compose down` también conserva el volumen por defecto; `down -v` lo elimina y borra sus comprobantes. Los datos de Firestore permanecen en el proyecto personal y no se eliminan al apagar Docker.

### Método B: manual, con dos terminales

Completar primero los pasos 1 a 3 y elegir los valores de la columna Manual. No hace falta ejecutar Docker. Usar Node.js 22.12 o posterior de la rama 22 y Python 3.12, las ramas utilizadas por los Dockerfiles de la repo.

#### B.1. Instalar Node.js y Python

**Windows:** instalar Node.js 22 con npm desde [Node.js](https://nodejs.org/en/download) y Python 3.12 con el lanzador `py` desde [Python](https://www.python.org/downloads/windows/). Cerrar y abrir PowerShell después de instalar. Verificar:

```powershell
node --version
npm.cmd --version
py -3.12 --version
```

**macOS:** instalar Node.js 22 con npm desde [Node.js](https://nodejs.org/en/download) y Python 3.12 desde [Python para macOS](https://www.python.org/downloads/macos/). Abrir una terminal nueva y verificar:

```bash
node --version
npm --version
python3.12 --version
```

**Ubuntu 24.04:** instalar Python y sus herramientas de entornos virtuales:

```bash
sudo apt-get update
sudo apt-get install -y python3.12 python3.12-venv curl ca-certificates
```

Instalar Node.js 22 mediante [nvm](https://github.com/nvm-sh/nvm#installing-and-updating):

```bash
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh -o /tmp/nunas-install-nvm.sh
bash /tmp/nunas-install-nvm.sh
export NVM_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/nvm"
if [ -z "${XDG_CONFIG_HOME:-}" ]; then export NVM_DIR="$HOME/.nvm"; fi
. "$NVM_DIR/nvm.sh"
nvm install 22
nvm alias default 22
nvm use 22
node --version
npm --version
python3.12 --version
```

Para otras versiones de Ubuntu, utilizar el método Docker o instalar Python 3.12 con el procedimiento correspondiente a esa distribución; los paquetes anteriores corresponden a Ubuntu 24.04.

#### B.2. Terminal 1: FastAPI

Mantener esta terminal abierta mientras se use la aplicación.

**Windows / PowerShell:**

```powershell
cd "$HOME\nunas-site-react\server"
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --env-file .env --host 127.0.0.1 --port 8000 --reload
```

**macOS / Ubuntu:**

```bash
cd ~/nunas-site-react/server
python3.12 -m venv .venv
./.venv/bin/python -m pip install -r requirements.txt
./.venv/bin/python -m uvicorn app.main:app --env-file .env --host 127.0.0.1 --port 8000 --reload
```

Esperar `Application startup complete`. El parámetro **`--env-file .env` es necesario**: el servidor lee variables de entorno y no carga el archivo automáticamente. `COMPROBANTE_DIR="./comprobantes"` evita intentar escribir en `/data` durante la ejecución manual. La carpeta se crea dentro de `server` y queda excluida de Git.

#### B.3. Terminal 2: React

Abrir una segunda terminal y mantenerla abierta.

**Windows / PowerShell:**

```powershell
cd "$HOME\nunas-site-react\client"
npm.cmd install
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

**macOS / Ubuntu:**

```bash
cd ~/nunas-site-react/client
npm install
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

En Windows se usa `npm.cmd` para evitar que la política de PowerShell bloquee `npm.ps1`; no hace falta cambiar la política ni activar el entorno virtual de Python. La repo no incluye un lockfile de dependencias del client: usar `npm install`, no `npm ci`.

Abrir la tienda en <http://127.0.0.1:5173>, el panel en <http://127.0.0.1:5173/admin> y el estado de FastAPI en <http://127.0.0.1:8000/health>. `--strictPort` evita que Vite cambie de puerto sin que coincida la configuración de CORS.

Para detener, pulsar **Ctrl+C en cada terminal**. En siguientes arranques basta ejecutar el último comando de B.2 y el último de B.3 desde sus carpetas; la instalación de dependencias solo se repite al cambiarlas. Al editar `client/.env`, reiniciar Vite. Al editar `server/.env`, detener y volver a iniciar Uvicorn.

### Comprobar la instalación

1. Abrir `/health` en el puerto del método elegido y comprobar `{"status":"ok"}`. Consultar `/` o `/docs` en FastAPI devuelve 404 porque esas rutas no están habilitadas.
2. Entrar a `/admin` con el usuario creado en el Firebase personal. Si Firestore está vacío, cargar el catálogo inicial.
3. Verificar que los postres aparecen en la tienda. Agregar uno al carrito y crear un pedido con una imagen de prueba como comprobante. El SINPE de prueba no representa un pago real.
4. En el panel, comprobar que el pedido aparece en **Por aprobar**, que puede abrirse la imagen y que el cambio de estado registra al administrador en el historial.
5. Recargar el navegador: catálogo y pedidos permanecen en Firestore. Las imágenes permanecen en la carpeta local o en el volumen del server.

Una petición directa a un comprobante sin el token de un administrador debe rechazarse. Abrir su URL en una pestaña no sustituye la descarga autenticada desde el panel.

### Abrir desde otro equipo o celular de la misma red

`127.0.0.1` funciona únicamente en la PC que ejecuta el proyecto. Para acceder desde otro dispositivo, usar la **IP privada de esa PC**, por ejemplo `192.168.1.50`, no la IP del celular. Obtenerla con `ipconfig` en Windows, `ip -4 address` en Ubuntu o en **Ajustes del Sistema > Red > Detalles > TCP/IP** en macOS.

Sustituir la IP de ejemplo por la real:

| Configuración | Docker | Manual |
| --- | --- | --- |
| `client/.env`: `VITE_COMPROBANTES_URL` | `"http://192.168.1.50:8086"` | `"http://192.168.1.50:8000"` |
| `server/.env`: `ALLOWED_ORIGINS` | `"http://127.0.0.1:8085,http://192.168.1.50:8085"` | `"http://127.0.0.1:5173,http://192.168.1.50:5173"` |
| URL de la tienda | `http://192.168.1.50:8085` | `http://192.168.1.50:5173` |

Con Docker, reconstruir ambos servicios con A.2. Sus puertos ya se publican en las interfaces de la PC. En ejecución manual, reemplazar **`--host 127.0.0.1` por `--host 0.0.0.0`** en los comandos de Uvicorn y Vite; conservar el resto de los argumentos. `0.0.0.0` se usa para escuchar, no como URL en el navegador o en `.env`.

Permitir esos puertos en el firewall para la red privada si el sistema lo solicita. El otro dispositivo debe poder alcanzar la PC en la misma red. Si cambia la IP de la PC, actualizar los dos `.env` y reiniciar o reconstruir. Este acceso de pruebas no requiere publicar puertos en el router ni configurar un dominio público.

La creación y aceptación de invitaciones usa `crypto.subtle`, que requiere un [contexto seguro del navegador](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts). Para probar invitaciones, abrir el panel en `127.0.0.1` desde la PC que lo ejecuta. Una IP privada por HTTP no cumple ese requisito; para probar esa función desde otro dispositivo se necesita HTTPS con un certificado confiable.

### Problemas frecuentes

| Síntoma | Revisar |
| --- | --- |
| `docker` no existe o no conecta con el daemon | Reabrir la terminal; abrir Docker Desktop o iniciar Docker Engine. Comprobar `docker version`. |
| Docker indica permiso denegado en Ubuntu | Cerrar sesión y volver a entrar después de agregar el usuario al grupo `docker`. |
| Puerto ocupado o contenedor con el mismo nombre | Detener la otra copia local. Para otro puerto Docker, cambiar el número a la izquierda en `ports` y ajustar URL y CORS; para manual, cambiar `--port` y los `.env`. |
| Vite muestra configuración de Firebase incompleta | Completar `client/.env` con los datos de la app web y reiniciar Vite o reconstruir el client Docker. |
| `auth/invalid-credential` | Usar un usuario y contraseña del Firebase personal al que apunta esta copia. No son los del sistema anterior ni los de producción. |
| `auth/unauthorized-domain` | En Authentication > Settings > Authorized domains del Firebase personal, registrar el host usado, por ejemplo `127.0.0.1` o la IP privada, sin protocolo ni puerto. Si se elige `localhost`, agregarlo y ajustar también URL y CORS. |
| `Missing or insufficient permissions` | Publicar las reglas de la repo en el proyecto personal, comprobar su ID y revisar el documento `admins/{uid}`, su rol y `active` booleano. Reiniciar Docker no publica reglas. |
| Catálogo vacío | Cargar los datos iniciales en el panel del Firebase personal. Si hay un error de consulta, resolverlo antes; no significa que falten productos. |
| `Failed to fetch` o error de CORS al subir | FastAPI debe estar activo. Revisar `VITE_COMPROBANTES_URL` y que `ALLOWED_ORIGINS` coincida exactamente con la dirección del navegador, incluido el puerto. |
| `Permission denied` al crear comprobantes en manual | Arrancar desde `server`, usar `--env-file .env` y `COMPROBANTE_DIR="./comprobantes"` en una carpeta propia. No hace falta ejecutar Python como administrador. |
| 429 al subir imágenes | Se alcanzó el límite por IP; esperar a que termine la ventana de 600 segundos. |

## Producción

La instalación publicada en `https://www.nunas.site` es independiente de las copias locales y utiliza su propio Firebase y almacenamiento de comprobantes. Las instrucciones locales no requieren modificarla.

En un despliegue público, `ALLOWED_ORIGINS` incluye los orígenes HTTPS reales de la tienda, por ejemplo `https://nunas.site,https://www.nunas.site`. `VITE_COMPROBANTES_URL` debe ser la URL pública **HTTPS** del servicio de comprobantes, por ejemplo `https://api.nunas.site`, según la configuración del proxy. Una tienda HTTPS no puede subir archivos a una API HTTP por bloqueo de contenido mixto. Las variables `VITE_` se incorporan al build y requieren reconstruir el client cuando cambian.

## Actualizar la copia y trabajar en equipo

Desde la raíz, con los cambios propios guardados en su rama o commit:

```sh
git switch main
git pull --ff-only origin main
```

Para aportar cambios, crear una rama y abrir un pull request; `main` recibe los cambios que aprueba Juan:

```sh
git switch -c feat/descripcion-del-cambio
```

Después de actualizar, con Docker repetir A.2; en manual reinstalar dependencias si cambiaron y volver a iniciar las dos terminales. Si se actualizó `firestore.rules`, publicar su contenido en **cada Firebase personal**; descargar la repo o reiniciar FastAPI no actualiza las reglas de la nube.

## Seguridad

- El catálogo es público; solo los perfiles activos `admin` y `sysadmin` pueden crear, editar o borrar postres y categorías en el catálogo compartido.
- Cualquiera puede crear un pedido, pero las reglas revisan los campos, el formato del teléfono, de la fecha y del comprobante, y que el estado inicial sea "Por aprobar" (también admite "Por verificar" de clientes anteriores). Solo un admin puede leer los pedidos y efectuar las transiciones permitidas con su historial. No se permite borrar pedidos ni editar o borrar el historial desde la aplicación.
- Los precios del pedido se toman de Firestore al momento de enviarlo, no del carrito guardado en el navegador. Igual que antes, la dueña revisa el comprobante y la recepción del adelanto antes de aprobar el despacho.
- El comprobante se valida como imagen real, se vuelve a guardar como JPG (sin metadatos) y solo se puede ver con el token de Firebase de un admin.
- El envío de comprobantes tiene un límite de 20 por IP cada 10 minutos (`UPLOADS_PER_WINDOW` y `WINDOW_SECONDS`).
- Solo sysadmin administra invitaciones y habilita o deshabilita admins. El perfil del sysadmin se configura en Firebase Console y no se modifica desde el cliente.

## Pedidos de prueba

Ejecutar estas pruebas en el Firebase personal, con la tienda local abierta.

`scripts/pedidos-de-prueba.js` crea pedidos de prueba en estado "Por aprobar" con comprobantes simulados (marcados como documento sin validez). Se pega en la consola del navegador con la tienda abierta. Usa los productos activos de Firestore, sube cada comprobante al servicio y crea el pedido con las mismas reglas que un cliente. `CANTIDAD` define cuántos pedidos crear.

Las comprobaciones del server se ejecutan desde `server` con `python -m unittest discover -s tests -v`, después de instalar `requirements.txt`. Usan respuestas simuladas de Firebase y no consultan datos reales.
