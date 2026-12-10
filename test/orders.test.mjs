import { test } from 'node:test';
import assert from 'node:assert/strict';
import { of } from 'rxjs';
import { reservationDates } from '../dist/orders/reservation-dates.js';
import { OrdersService } from '../dist/orders/orders.service.js';

test('date validation and exclusive checkout',()=>{
 assert.equal(reservationDates('2030-03-01','2030-03-03','2030-03-01').nights,2);
 for(const [a,b] of [['2030-02-30','2030-03-03'],['2030-03-03','2030-03-03'],['2030-03-04','2030-03-03'],['2029-02-01','2029-02-02'],['2030-03-01','2030-05-01']])assert.throws(()=>reservationDates(a,b,'2030-03-01'));
});
test('server-side price and capacity, conflicts and ownership',async()=>{
 const db={order:{findFirst:async()=>null,create:async({data})=>data}};
 const client={send:()=>of({id:1,name:'Habitación 101',capacity:2,price:850,available:true})};
 const service=new OrdersService(db,client);
 const dto={roomId:1,checkIn:'2030-03-01',checkOut:'2030-03-03',guests:2,guestName:'Ana',guestEmail:'ana@example.com',userId:'507f1f77bcf86cd799439011'};
 const order=await service.create(dto);
 assert.equal(order.totalAmount,1700);assert.equal(order.totalItem,2);assert.equal(order.status,'PENDING');
 await assert.rejects(service.create({...dto,guests:3}));
 await assert.rejects(service.findOne('booking','507f1f77bcf86cd799439012'));
 db.order.findFirst=async()=>({id:'other'});
 await assert.rejects(service.create(dto),e=>e.getError().status===409);
});
test('only trusted paid Stripe state confirms a reservation and prevents cancellation',async()=>{
 const order={id:'booking',userId:'user',totalAmount:850,roomName:'101',guestEmail:'a@example.com',guestName:'Ana',checkIn:new Date('2030-03-01'),checkOut:new Date('2030-03-02'),status:'PENDING',paid:false,stripeSessionId:null};
 const tx={$queryRaw:async()=>[],order:{findFirst:async()=>order,update:async({data})=>Object.assign(order,data)}};
 const service=new OrdersService({$transaction:async f=>f(tx)},{});
 const original=globalThis.fetch;
 let session={id:'cs_test_123',url:'https://checkout.stripe.com/example',status:'open',paymentStatus:'unpaid',orderId:order.id,amount:85000,currency:'mxn'};
 globalThis.fetch=async()=>({ok:true,json:async()=>session});
 try{
  assert.equal((await service.checkout(order.id,order.userId)).url,session.url);
  await assert.rejects(service.confirm(order.id,order.userId));
  session={...session,status:'complete',paymentStatus:'paid',amount:123};await assert.rejects(service.confirm(order.id,order.userId));
  session={...session,amount:85000};assert.equal((await service.confirm(order.id,order.userId)).paid,true);
  await assert.rejects(service.cancel(order.id,order.userId));
 }finally{globalThis.fetch=original;}
});

test('Orders accepts MongoDB user ObjectIds and rejects UUIDs for userId', async()=>{
 const { validateSync }=await import('class-validator');
 const { CreateOrderDto }=await import('../dist/orders/dto/create-order.dto.js');
 const { OrderPaginationDto }=await import('../dist/orders/dto/order-pagination.dto.js');
 const userId='507f1f77bcf86cd799439011';
 const reservation=Object.assign(new CreateOrderDto(),{userId,guestEmail:'ana@example.com',roomId:1,checkIn:'2030-03-01',checkOut:'2030-03-03',guests:2,guestName:'Ana'});
 const query=Object.assign(new OrderPaginationDto(),{userId});
 assert.equal(validateSync(reservation).length,0);
 assert.equal(validateSync(query).length,0);
 reservation.userId=query.userId='94787049-7c6c-4d92-b481-e18b5c34a397';
 assert.ok(validateSync(reservation).some(e=>e.property==='userId'));
 assert.ok(validateSync(query).some(e=>e.property==='userId'));
});
