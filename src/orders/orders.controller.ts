import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { OrdersService } from './orders.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrderPaginationDto } from './dto/order-pagination.dto.js';
@Controller()
export class OrdersController {
 constructor(private readonly orders:OrdersService) {}
 @MessagePattern('createOrder') create(@Payload() dto:CreateOrderDto){return this.orders.create(dto);}
 @MessagePattern('findAllOrders') list(@Payload() dto:OrderPaginationDto){return this.orders.findAll(dto);}
 @MessagePattern('findOneOrder') one(@Payload() p:{id:string,userId:string}){return this.orders.findOne(p.id,p.userId);}
 @MessagePattern('order.checkout') checkout(@Payload() p:{id:string,userId:string}){return this.orders.checkout(p.id,p.userId);}
 @MessagePattern('order.confirm') confirm(@Payload() p:{id:string,userId:string}){return this.orders.confirm(p.id,p.userId);}
 @MessagePattern('order.cancel') cancel(@Payload() p:{id:string,userId:string}){return this.orders.cancel(p.id,p.userId);}
 @MessagePattern('order.availability') availability(@Payload() p:{roomId:number,checkIn:string,checkOut:string}){return this.orders.availability(p);}
}
