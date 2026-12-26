# HATTORI · Tienda

Tienda web para vender piezas de reventa con pocas unidades (3 o 4 por producto).

## Qué hace

- **Catálogo** con foto, precio en CLP y disponibilidad: "Quedan 3", "¡Última unidad!" o "Agotado".
- **Stock real**: al comprar, las unidades se descuentan en el servidor. Nunca se vende más de lo que hay,
  aunque dos personas compren al mismo tiempo. Si un producto del carro no alcanza, el pedido completo se rechaza
  y se avisa cuántas quedan.
- **Reservas**: un pedido sin pagar reserva las piezas por un tiempo (24 h por transferencia, 30 min con Mercado Pago).
  Si vence sin pago, las piezas vuelven a la venta solas.
- **Pagos**:
  - *Transferencia* (siempre activa): el cliente ve tus datos bancarios y un botón para mandar el comprobante por WhatsApp.
    Tú marcas el pedido como "Pagado" en el panel.
  - *Mercado Pago* (opcional): se activa al configurar `MP_ACCESS_TOKEN`. El pago se confirma solo.
- **Panel** en `/admin` (protegido con contraseña): agregar productos con foto, cambiar precio/stock, ocultar productos,
  ver pedidos y marcarlos pagados o cancelados (cancelar devuelve el stock).

> El número de stock que ves en el panel es lo **disponible para vender**; las unidades reservadas en pedidos
> pendientes ya están descontadas.

## Usarla en tu computador

Necesitas Node.js 22.13 o más nuevo.

```bash
npm install
ADMIN_PASSWORD=una-clave-segura npm start
```

Abre http://localhost:3000 (tienda) y http://localhost:3000/admin (usuario: cualquiera, clave: la que pusiste).
La primera vez se crean 3 productos de ejemplo que puedes editar u ocultar.

## Configuración (variables de entorno)

| Variable | Para qué |
|---|---|
| `ADMIN_PASSWORD` | Clave del panel `/admin`. Sin ella el panel queda bloqueado. |
| `DATOS_TRANSFERENCIA` | Texto con tus datos bancarios (banco, tipo y número de cuenta, RUT, nombre, correo). |
| `WHATSAPP` | Tu número con código país, ej. `56912345678`. |
| `MP_ACCESS_TOKEN` | Access token de producción de Mercado Pago (Tu negocio → Credenciales). Opcional. |
| `BASE_URL` | Dirección pública de la tienda, ej. `https://oren.cl`. Necesaria para Mercado Pago. |
| `DATA_DIR` | Carpeta donde se guardan la base de datos y las fotos (por defecto `./data`). |
| `RESERVA_TRANSFERENCIA_MIN` / `RESERVA_MERCADOPAGO_MIN` | Minutos que dura una reserva (1440 y 30 por defecto). |

## Publicarla en internet

Sirve cualquier servicio que corra Node y tenga **disco persistente** (ahí viven la base de datos y las fotos),
por ejemplo Render (Web Service + Disk) o Railway (con Volume). Configura `DATA_DIR` apuntando a ese disco.

## Pruebas

```bash
npm test
```

Incluye pruebas de que no se vende más del stock, de compras simultáneas, de reservas vencidas y de pagos tardíos.
