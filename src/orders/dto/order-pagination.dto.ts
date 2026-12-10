import { Type } from 'class-transformer';
import { IsInt, Min, Max, IsOptional, IsEnum, IsMongoId } from 'class-validator';
import { orderStatus } from '../enum/order.enum.js';
export class OrderPaginationDto {
 @IsOptional() @Type(()=>Number) @IsInt() @Min(1) page=1;
 @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=10;
 @IsOptional() @IsEnum(orderStatus) status?:orderStatus;
 @IsMongoId() userId!:string;
}
