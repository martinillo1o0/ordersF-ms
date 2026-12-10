# Orders MS | Casa Oliva

Reservaciones, fechas, precio calculado, control de traslapes, pagos verificados y correo opcional. PostgreSQL (hotel_orders), Prisma 7.

## Inicio

Requiere los servicios de infraestructura del proyecto (consulta la guía principal del backend).

```powershell
Copy-Item .env.template .env
npm ci
# Solo si tiene Prisma
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

Configura los valores privados de .env con los de tu entorno, sin subir el archivo al repositorio.

## Patrones / rutas

createOrder, findAllOrders, findOneOrder, order.availability, order.checkout, order.confirm, order.cancel

## Pruebas

```powershell
npm run test:hotel
```
