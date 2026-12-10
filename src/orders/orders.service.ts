import { Inject, Injectable, Logger } from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma, Order } from '../generated/prisma/client.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrderPaginationDto } from './dto/order-pagination.dto.js';
import { reservationDates } from './reservation-dates.js';
import { envs } from '../config/envs.js';
type Room={id:number;name:string;available:boolean;capacity:number;price:number};
type Session={id:string;url:string|null;status:string;paymentStatus:string;amount:number;orderId:string;currency:string};
function fail(status:number,message:string):never {throw new RpcException({status,message});}
@Injectable()
export class OrdersService {
 private readonly logger=new Logger(OrdersService.name);
 constructor(private readonly prisma:PrismaService,@Inject('NATS_SERVICE') private readonly client:ClientProxy){}
 private dates(start:string,end:string){try{return reservationDates(start,end);}catch(e){return fail(400,(e as Error).message);}}
 async availability(p:{roomId:number;checkIn:string;checkOut:string}){
  const {checkIn,checkOut}=this.dates(p.checkIn,p.checkOut);
  const conflict=await this.prisma.order.findFirst({where:{roomId:p.roomId,status:{not:'CANCELLED'},checkIn:{lt:checkOut},checkOut:{gt:checkIn}}});
  return {available:!conflict};
 }
 async create(dto:CreateOrderDto){
  const {checkIn,checkOut,nights}=this.dates(dto.checkIn,dto.checkOut);
  let room:Room;
  try {room=await firstValueFrom(this.client.send<Room>('findOneRoom',{id:dto.roomId}).pipe(timeout(5000)));}catch(e:any){return fail(e?.status===404?404:503,'No se pudo consultar la habitación');}
  if(!room.available||dto.guests>room.capacity) return fail(400,'Habitación no disponible o capacidad excedida');
  if(!(await this.availability(dto)).available) return fail(409,'La habitación ya está reservada en esas fechas');
  try {
   return await this.prisma.order.create({data:{...dto,checkIn,checkOut,roomName:room.name,nightlyRate:room.price,totalItem:nights,totalAmount:Math.round(room.price*100)*nights/100,status:'PENDING'}});
  } catch(e:any) {
   if(['P2002','P2004','P2010','P2034','P2039'].includes(e.code)||String(e.message).includes('Order_no_overlap')) return fail(409,'La habitación ya está reservada en esas fechas');
   throw e;
  }
 }
 async findAll({userId,page=1,limit=10,status}:OrderPaginationDto){
  const where={userId,...(status?{status}:{})};
  const [data,total]=await Promise.all([this.prisma.order.findMany({where,skip:(page-1)*limit,take:limit,orderBy:{createdAt:'desc'}}),this.prisma.order.count({where})]);
  return {data,meta:{total,page,lastPage:Math.ceil(total/limit)}};
 }
 async findOne(id:string,userId:string){
  const order=await this.prisma.order.findFirst({where:{id,userId}});
  if(!order) return fail(404,'Reservación no encontrada');
  return order;
 }
 private async request(path:string,body?:object):Promise<Session>{
  try{
   const res=await fetch(envs.paymentsUrl+path,{method:body?'POST':'GET',headers:{'content-type':'application/json','x-internal-key':envs.paymentsKey},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)});
   const data=await res.json();if(!res.ok) return fail(502,typeof data.message==='string'?data.message:'Error del servicio de pagos');
   return data as Session;
  }catch(e){if(e instanceof RpcException)throw e;return fail(503,'Servicio de pagos no disponible');}
 }
 private async locked<T>(id:string,userId:string,fn:(tx:Prisma.TransactionClient,order:Order)=>Promise<T>){
  return this.prisma.$transaction(async tx=>{
   await tx.$queryRaw`SELECT id FROM "Order" WHERE id=${id} AND "userId"=${userId} FOR UPDATE`;
   const order=await tx.order.findFirst({where:{id,userId}});if(!order)return fail(404,'Reservación no encontrada');
   return fn(tx,order);
  },{timeout:30000,maxWait:5000});
 }
 async checkout(id:string,userId:string){
  return this.locked(id,userId,async(tx,order)=>{
   if(order.status!=='PENDING'||order.paid)return fail(409,'La reservación no admite pagos');
   const session=order.stripeSessionId?await this.request('/payments/session/'+order.stripeSessionId):await this.request('/payments/create-payment-session',{orderId:id,amount:Math.round(order.totalAmount*100),name:order.roomName,email:order.guestEmail});
   if(session.orderId!==id||session.amount!==Math.round(order.totalAmount*100)||session.currency!=='mxn')return fail(502,'Sesión de pago incorrecta');
   if(!order.stripeSessionId)await tx.order.update({where:{id},data:{stripeSessionId:session.id}});
   if(session.status!=='open'||!session.url)return {url:null,status:session.status};
   return {url:session.url,status:session.status};
  });
 }
 async confirm(id:string,userId:string){
  const result=await this.locked(id,userId,async(tx,order)=>{
   if(order.paid)return {order,changed:false};
   if(order.status==='CANCELLED'||!order.stripeSessionId)return fail(409,'No hay un pago activo');
   const session=await this.request('/payments/session/'+order.stripeSessionId);
   if(session.paymentStatus!=='paid'||session.status!=='complete'||session.orderId!==id||session.amount!==Math.round(order.totalAmount*100)||session.currency!=='mxn')return fail(409,'El pago todavía no está confirmado por Stripe');
   const updated=await tx.order.update({where:{id},data:{paid:true,paidAt:new Date(),status:'PROCESSING'}});
   return {order:updated,changed:true};
  });
  if(result.changed)await this.sendConfirmation(result.order);
  return result.order;
 }
 async cancel(id:string,userId:string){
  return this.locked(id,userId,async(tx,order)=>{
   if(order.status==='CANCELLED')return order;
   if(order.paid||order.status!=='PENDING')return fail(409,'No se puede cancelar una reservación pagada');
   if(order.stripeSessionId){
    const session=await this.request('/payments/session/'+order.stripeSessionId+'/expire',{});
    if(session.status!=='expired'||session.paymentStatus==='paid')return fail(409,'El pago está completado o no pudo cancelarse');
   }
   return tx.order.update({where:{id},data:{status:'CANCELLED'}});
  });
 }
 private async sendConfirmation(order:Order){
  if(!envs.mailKey||!envs.mailFrom){this.logger.log('Correo opcional desactivado');return;}
  try{
   const res=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+envs.mailKey,'Content-Type':'application/json','Idempotency-Key':'hotel/'+order.id},body:JSON.stringify({from:envs.mailFrom,to:[order.guestEmail],subject:'Reservación confirmada',text:`Hola ${order.guestName}. Tu reservación ${order.id} en ${order.roomName} está pagada. Entrada: ${order.checkIn.toISOString().slice(0,10)}. Salida: ${order.checkOut.toISOString().slice(0,10)}. Total: $${order.totalAmount} MXN.`}),signal:AbortSignal.timeout(5000)});
   if(!res.ok)throw new Error('HTTP '+res.status);
   this.logger.log('Correo de confirmación enviado');
  }catch(e){this.logger.warn('No se pudo enviar el correo: '+(e as Error).message);}
 }
}
